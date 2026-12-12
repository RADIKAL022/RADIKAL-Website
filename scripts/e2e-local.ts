import { execFileSync, spawn } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scratchDir = path.join(root, '.wrangler');
await mkdir(scratchDir, { recursive: true });
const resolvedScratch = await realpath(scratchDir);
const tempDir = await mkdtemp(path.join(resolvedScratch, 'e2e-'));
const stateDir = path.join(tempDir, 'wrangler-state');
const seedFile = path.join(tempDir, 'content-seed.sql');
const wrangler = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const dbArgs = ['--env', 'local', '--local', '--persist-to', stateDir];

async function cleanupTempDir(): Promise<void> {
  const resolved = await realpath(tempDir);
  if (path.dirname(resolved) !== resolvedScratch || !path.basename(resolved).startsWith('e2e-')) {
    throw new Error('The test state directory is outside the generated workspace.');
  }
  const maxAttempts = 8;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      await rm(resolved, { recursive: true, force: true });
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (!['EBUSY', 'ENOTEMPTY', 'EPERM'].includes(code ?? '') || attempt === maxAttempts - 1) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    }
  }
}

function runWrangler(args: string[]): void {
  execFileSync(process.execPath, [wrangler, ...args], { cwd: root, stdio: 'inherit' });
}

try {
  runWrangler(['d1', 'migrations', 'apply', 'radikal-local', ...dbArgs]);
  const seedSql = execFileSync(
    process.execPath,
    [path.join(root, 'scripts', 'export-d1-content-seed.ts')],
    { cwd: root, encoding: 'utf8' },
  );
  await writeFile(seedFile, seedSql, 'utf8');
  runWrangler(['d1', 'execute', 'radikal-local', ...dbArgs, '--file', seedFile]);

  const playwrightCli = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');
  const child = spawn(process.execPath, [playwrightCli, 'test', ...process.argv.slice(2)], {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      E2E_LOCAL_STATE: stateDir,
      E2E_PORT: process.env.E2E_PORT ?? '8787',
    },
  });
  const exitCode = await new Promise<number>((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => {
      resolve(code ?? 1);
    });
  });
  process.exitCode = exitCode;
} finally {
  await cleanupTempDir();
}
