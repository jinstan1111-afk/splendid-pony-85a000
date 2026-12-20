import type { Config, Context } from '@netlify/functions';
import createOrder from '../../orders/create.mjs';
import trackOrder from '../../orders/track.mjs';
import { failure } from '../../orders/http.mjs';

export default function customerOrders(request: Request, context: Context) {
  if (context.params.action === 'create') return createOrder(request);
  if (context.params.action === 'track') return trackOrder(request);
  return failure('Not found.', 404);
}

export const config: Config = {
  path: '/api/orders/:action',
  rateLimit: { windowSize: 60, windowLimit: 20, aggregateBy: ['ip', 'domain'] },
};
