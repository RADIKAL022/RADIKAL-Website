import { handleAuthRequest } from '@/lib/auth/handlers';
import { runtimeDeps } from '@/lib/auth/runtime';

export const dynamic = 'force-dynamic';

/** Starts the GitHub login for Decap CMS. */
export function GET(request: Request): Response {
  return handleAuthRequest(request, runtimeDeps());
}
