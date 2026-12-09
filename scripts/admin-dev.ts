/**
 * `npm run admin`: local editing in one command. Starts Decap's local backend (saves edits to
 * this working copy, no GitHub login) and the Next.js dev server, then prints where to go.
 * Ctrl+C stops both.
 */
import { type ChildProcess, spawn } from 'node:child_process';

const children: ChildProcess[] = [];

function run(script: string): void {
  // `shell` lets Windows resolve npm.cmd; the arguments are fixed strings, never user input.
  const child = spawn('npm', ['run', script], { stdio: 'inherit', shell: true });
  child.on('exit', (code) => {
    stopAll();
    process.exitCode = code ?? 0;
  });
  children.push(child);
}

function stopAll(): void {
  for (const child of children) {
    if (child.exitCode === null) child.kill();
  }
}

process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

run('cms:server');
// `--start` serves the production build instead of the dev server (run `npm run build` first).
run(process.argv.includes('--start') ? 'start' : 'dev');
console.warn('\n[admin] Open http://localhost:3000/admin and click "Login". Ctrl+C to stop.\n');
