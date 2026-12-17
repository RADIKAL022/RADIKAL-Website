/** Starts a local admin session against Wrangler's isolated D1/R2 bindings. */
import { type ChildProcess, spawn } from 'node:child_process';
import { createServer } from 'node:net';

const children: ChildProcess[] = [];
const productionPreview = process.argv.includes('--start');
const defaultPort = process.env.npm_lifecycle_event === 'admin:start' ? 8787 : 3000;
const port = Number(process.env.PORT ?? process.env.E2E_PORT ?? defaultPort);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid local admin port: ${process.env.PORT}`);
}
const localOrigin = `http://127.0.0.1:${port}`;

// Check the usual port before starting another runtime on the same local database.
try {
  await new Promise<void>((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(port, '127.0.0.1', () => {
      probe.close(() => {
        resolve();
      });
    });
  });
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error;
  console.error(`[admin] Port ${port} is already in use. Stop the running local server first.`);
  process.exit(1);
}

function run(script: string): void {
  const npmCli = process.env.npm_execpath;
  if (!npmCli) throw new Error('Run the local admin launcher through npm.');
  const args = [
    'run',
    script,
    '--',
    ...(productionPreview ? ['--ip'] : ['--hostname']),
    '127.0.0.1',
  ];
  args.push('--port', String(port));
  if (productionPreview) {
    for (const value of [
      'CMS_LOCAL_ADMIN:1',
      // Without an email provider, sign-in codes are printed here instead (local only).
      'CUSTOMER_LOG_CODES:1',
      `NEXT_PUBLIC_SITE_URL:${localOrigin}`,
      `NEXT_PUBLIC_ADMIN_URL:${localOrigin}`,
    ]) {
      args.push('--var', value);
    }
    if (process.env.E2E_LOCAL_STATE) {
      args.push('--persist-to', process.env.E2E_LOCAL_STATE);
      // The tests sign customers in without any local settings file (CI has none). An empty
      // email host keeps them from ever sending real mail.
      args.push('--var', 'CUSTOMER_AUTH_SECRET:e2e-only-secret-not-used-anywhere-else');
      args.push('--var', 'SMTP_HOST:');
      // PayPal stays off in tests even when a developer has sandbox keys locally.
      args.push('--var', 'PAYPAL_CLIENT_ID:');
    }
  }
  const child = spawn(process.execPath, [npmCli, ...args], {
    stdio: 'inherit',
    env: {
      ...process.env,
      CMS_LOCAL_ADMIN: '1',
      CUSTOMER_LOG_CODES: '1',
      NEXT_PUBLIC_ADMIN_URL: localOrigin,
      NEXT_PUBLIC_SITE_URL: localOrigin,
      PORT: String(port),
    },
  });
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

// `--start` previews the OpenNext Worker against the same local D1/R2 state.
run(productionPreview ? 'preview' : 'dev');
console.warn(`\n[admin] Open ${localOrigin}/admin. Ctrl+C to stop.\n`);
