import { handleOrderRequest } from '@/lib/customer/orders';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<Response> {
  return handleOrderRequest(request);
}

export function POST(request: Request): Promise<Response> {
  return handleOrderRequest(request);
}
