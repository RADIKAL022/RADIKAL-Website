import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateStoredContent } from '../src/lib/storage/validation.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentRoot = path.join(root, 'content');
const pagesRoot = path.join(contentRoot, 'pages');

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

async function main(): Promise<void> {
  const pageNames = (await readdir(pagesRoot))
    .filter((name) => /^[a-z0-9-]+\.json$/.test(name))
    .sort();
  const sources = [
    'site.json',
    'shop.json',
    'voice.json',
    ...pageNames.map((name) => path.posix.join('pages', name)),
  ];
  const statements: string[] = [];
  for (const relative of sources) {
    const documentPath = `content/${relative.replaceAll(path.sep, '/')}`;
    const raw = await readFile(path.join(contentRoot, relative), 'utf8');
    validateStoredContent(documentPath, raw);
    const statement = `INSERT INTO content_documents (path, raw, revision) VALUES (${sqlString(documentPath)}, ${sqlString(raw)}, 1) ON CONFLICT(path) DO NOTHING;`;
    if (Buffer.byteLength(statement) > 100_000) {
      throw new Error(
        `Seed document ${documentPath} exceeds the SQL statement limit. Import it with a bound parameter.`,
      );
    }
    statements.push(statement);
  }

  process.stdout.write(
    ['-- Generated from content/*.json. Source files are unchanged.', ...statements, ''].join('\n'),
  );
}

await main();
