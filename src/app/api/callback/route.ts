import { handleCallbackRequest } from '@/lib/auth/handlers';
import { runtimeDeps } from '@/lib/auth/runtime';

export const dynamic = 'force-dynamic';

/** Completes the GitHub login and hands the token to Decap CMS. */
export function GET(request: Request): Promise<Response> {
  return handleCallbackRequest(request, runtimeDeps());
}
