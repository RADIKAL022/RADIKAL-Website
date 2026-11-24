import type { AuthDeps } from './handlers';
import { createRateLimiter } from './rate-limit';

/** Ten requests per minute per address and route is plenty for a person logging in. */
const rateLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

/** Production dependencies for the auth route handlers. */
export function runtimeDeps(): AuthDeps {
  return { env: process.env, fetch: (input, init) => fetch(input, init), rateLimiter };
}
