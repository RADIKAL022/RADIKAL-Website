import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wrangler = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const backupDir = path.join(root, 'backups');

const targets = {
  local: { database: 'radikal-local', args: ['--env', 'local', '--local'] },
  staging: { database: 'radikal-staging', args: ['--env', 'staging', '--remote'] },
} as const;

type Target = keyof typeof targets;

function isTarget(value: string): value is Target {
  return Object.prototype.hasOwnProperty.call(targets, value);
}

const argument = process.argv[2];
const extraArguments = process.argv.slice(3);

if (argument === undefined || extraArguments.length > 0 || !isTarget(argument)) {
  console.error('Usage: node scripts/d1-backup.ts <local|staging>');
  console.error('Only "local" and "staging" are allowed. Production backups are not set up yet.');
  process.exitCode = 1;
} else {
  const { database, args } = targets[argument];
  // Example: 2026-12-17T09-30-00Z (UTC, safe for file names)
  const timestamp = new Date()
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z')
    .replace(/:/g, '-');
  const outputFile = path.join(backupDir, `${database}-${timestamp}.sql`);

  await mkdir(backupDir, { recursive: true });
  execFileSync(
    process.execPath,
    [wrangler, 'd1', 'export', database, ...args, '--output', outputFile],
    { cwd: root, stdio: 'inherit' },
  );
  process.stdout.write(`Backup written to ${outputFile}\n`);
  process.stdout.write(
    'This file contains customer personal data. Keep it private and do not commit it.\n',
  );
}
