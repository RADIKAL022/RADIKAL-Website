import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateStoredContent } from '../src/lib/storage/validation.ts';

/**
 * Copies the content edited on staging into the production database and bucket.
 *
 *   node scripts/copy-staging-to-production.ts            # dry run: reads, validates, reports
 *   node scripts/copy-staging-to-production.ts --apply    # backs up production, then copies
 *
 * Only `content_documents` rows and the `cms/` images those rows use are copied. Customer data,
 * orders and sessions are never read. Staging is only ever read. Production is only written with
 * --apply, after a backup. Set CLOUDFLARE_ACCOUNT_ID to the account that owns both databases.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wrangler = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');

const STAGING_DB = 'radikal-staging';
const STAGING_BUCKET = 'radikal-media-staging';
const PRODUCTION_DB = 'radikal-production';
const PRODUCTION_BUCKET = 'radikal-media-production';
const MAX_STATEMENT_BYTES = 100_000;
// Same key shape the editor's upload route creates (see src/lib/storage/media.ts).
const imageKeyPattern =
  /^cms\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.(?:jpg|png|webp|gif|avif)$/;

function say(message = ''): void {
  process.stdout.write(`${message}\n`);
}

const contentTypes: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
};

interface Doc {
  path: string;
  raw: string;
}

function run(args: string[], options: { quiet?: boolean } = {}): string {
  return execFileSync(process.execPath, [wrangler, ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', options.quiet ? 'pipe' : 'inherit'],
  });
}

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function rows(output: string): Doc[] {
  const parsed = JSON.parse(output.slice(output.indexOf('['))) as {
    results?: Doc[];
    success?: boolean;
  }[];
  return parsed.flatMap((part) => part.results ?? []);
}

/** The production config is written to a temp file so the checked-in Wrangler config stays as it is. */
async function productionConfig(directory: string): Promise<string> {
  const file = path.join(directory, 'wrangler.production.jsonc');
  await writeFile(
    file,
    JSON.stringify({
      name: 'radikal-copy-tool',
      compatibility_date: '2026-11-11',
      d1_databases: [{ binding: 'DB', database_name: PRODUCTION_DB, database_id: databaseId() }],
    }),
  );
  return file;
}

function databaseId(): string {
  const list = JSON.parse(run(['d1', 'list', '--json'], { quiet: true })) as {
    uuid: string;
    name: string;
  }[];
  const found = list.find((database) => database.name === PRODUCTION_DB);
  if (!found) throw new Error(`The ${PRODUCTION_DB} database does not exist on this account.`);
  return found.uuid;
}

function imageKeys(docs: readonly Doc[]): string[] {
  const keys = new Set<string>();
  for (const doc of docs) {
    for (const match of doc.raw.matchAll(/\/images\/cms\/([A-Za-z0-9._-]+)/g)) {
      const key = `cms/${match[1] ?? ''}`;
      if (imageKeyPattern.test(key)) keys.add(key);
    }
  }
  return [...keys].sort();
}

function upsertStatement(doc: Doc): string {
  const statement = `INSERT INTO content_documents (path, raw, revision) VALUES (${sqlString(doc.path)}, ${sqlString(doc.raw)}, 1) ON CONFLICT(path) DO UPDATE SET raw = excluded.raw, revision = content_documents.revision + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE content_documents.raw <> excluded.raw;`;
  if (Buffer.byteLength(statement) > MAX_STATEMENT_BYTES) {
    throw new Error(`${doc.path} is too large for one SQL statement.`);
  }
  return statement;
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const unknown = process.argv.slice(2).filter((argument) => argument !== '--apply');
  if (unknown.length > 0) throw new Error(`Unknown option: ${unknown.join(' ')}`);
  if (!process.env.CLOUDFLARE_ACCOUNT_ID) {
    throw new Error('Set CLOUDFLARE_ACCOUNT_ID to the account that owns both databases first.');
  }

  const work = await mkdtemp(path.join(tmpdir(), 'radikal-copy-'));
  try {
    say('Reading staging content (read only)…');
    const staging = rows(
      run(
        [
          'd1',
          'execute',
          STAGING_DB,
          '--env',
          'staging',
          '--remote',
          '--json',
          '--command',
          'SELECT path, raw FROM content_documents ORDER BY path',
        ],
        { quiet: true },
      ),
    );
    if (staging.length === 0) throw new Error('Staging has no content documents. Nothing to copy.');
    for (const doc of staging) validateStoredContent(doc.path, doc.raw);
    say(`  ${staging.length} documents, all valid.`);

    const config = await productionConfig(work);
    let production: Doc[] = [];
    let productionReady = true;
    try {
      production = rows(
        run(
          [
            'd1',
            'execute',
            PRODUCTION_DB,
            '--config',
            config,
            '--remote',
            '--json',
            '--command',
            'SELECT path, raw FROM content_documents',
          ],
          { quiet: true },
        ),
      );
    } catch {
      productionReady = false;
    }

    const existing = new Map(production.map((doc) => [doc.path, doc.raw]));
    const added = staging.filter((doc) => !existing.has(doc.path));
    const changed = staging.filter(
      (doc) => existing.has(doc.path) && existing.get(doc.path) !== doc.raw,
    );
    const keys = imageKeys(staging);
    say('');
    say(
      `Production database: ${productionReady ? 'ready' : 'NOT READY (no content_documents table yet)'}`,
    );
    say(`  new documents:       ${added.length}`);
    say(`  changed documents:   ${changed.length}`);
    say(`  unchanged documents: ${staging.length - added.length - changed.length}`);
    for (const doc of [...added, ...changed]) say(`    ${doc.path}`);
    say(`  uploaded images used by the content: ${keys.length}`);

    if (!apply) {
      say('\nDry run only. Nothing was written. Re-run with --apply to copy.');
      return;
    }
    if (!productionReady) {
      throw new Error(
        'Production has no content_documents table. Apply the migrations to radikal-production first.',
      );
    }

    await mkdir(path.join(root, 'backups'), { recursive: true });
    const backup = path.join(
      root,
      'backups',
      `${PRODUCTION_DB}-${new Date()
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z')
        .replace(/:/g, '-')}.sql`,
    );
    say(`\nBacking up production to ${backup}`);
    run(['d1', 'export', PRODUCTION_DB, '--config', config, '--remote', '--output', backup]);

    // Images first, so no document ever points at a file that is not there yet.
    for (const key of keys) {
      const extension = key.split('.').pop()?.toLowerCase() ?? '';
      const contentType = contentTypes[extension];
      if (!contentType) throw new Error(`Unexpected image type for ${key}.`);
      const file = path.join(work, key.replaceAll('/', '_'));
      run(['r2', 'object', 'get', `${STAGING_BUCKET}/${key}`, '--remote', '--file', file], {
        quiet: true,
      });
      run(
        [
          'r2',
          'object',
          'put',
          `${PRODUCTION_BUCKET}/${key}`,
          '--remote',
          '--file',
          file,
          '--content-type',
          contentType,
        ],
        { quiet: true },
      );
      say(`  copied ${key}`);
    }

    const sqlFile = path.join(work, 'copy.sql');
    await writeFile(sqlFile, `${[...added, ...changed].map(upsertStatement).join('\n')}\n`);
    if (added.length + changed.length > 0) {
      run(['d1', 'execute', PRODUCTION_DB, '--config', config, '--remote', '--file', sqlFile]);
    }
    say(`\nDone: ${added.length} added, ${changed.length} updated, ${keys.length} images.`);
    say('The backup file holds production data. Keep it private and do not commit it.');
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

await main();
