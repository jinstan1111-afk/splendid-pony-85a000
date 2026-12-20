import type { Config } from '@netlify/functions';
import { getUser, verifyRequestOrigin } from '@netlify/identity';
import { and, desc, eq, lt, or } from 'drizzle-orm';
import { orderDatabase } from '../../db/index.js';
import { orders } from '../../db/schema.js';
import { normalizeOrderNumber, statuses } from '../../orders/catalog.mjs';
import { failure, json, readJson } from '../../orders/http.mjs';
import { publicFields } from '../../orders/queries.mjs';

export default async function adminOrders(request: Request) {
  if (!['GET', 'PATCH'].includes(request.method)) return failure('Method not allowed.', 405, { Allow: 'GET, PATCH' });
  if (request.method === 'PATCH') {
    try { verifyRequestOrigin(request); }
    catch { return failure('Cross-origin request refused.', 403); }
  }

  const user = await getUser();
  if (!user) return failure('Sign in to view orders.', 401);
  if (!user.roles?.includes('admin')) return failure('This account does not have shop admin access.', 403);

  try {
    const db = orderDatabase();
    const adminFields = { ...publicFields, phone: orders.phone };
    if (request.method === 'GET') {
      const after = new URL(request.url).searchParams.get('after');
      const pageSize = 20;
      let olderThan;
      if (after !== null) {
        const cursor = normalizeOrderNumber(after);
        if (!cursor) return failure('Invalid orders page.', 400);
        const [anchor] = await db.select({ createdAt: orders.createdAt }).from(orders).where(eq(orders.orderNumber, cursor));
        if (!anchor) return failure('Invalid orders page.', 400);
        olderThan = or(lt(orders.createdAt, anchor.createdAt),
          and(eq(orders.createdAt, anchor.createdAt), lt(orders.orderNumber, cursor)));
      }
      const results = await db.select(adminFields).from(orders).where(olderThan)
        .orderBy(desc(orders.createdAt), desc(orders.orderNumber)).limit(pageSize + 1);
      return json({ orders: results.slice(0, pageSize), next: results.length > pageSize ? results[pageSize - 1].orderNumber : null });
    }

    const body = await readJson(request);
    const orderNumber = normalizeOrderNumber(body?.orderNumber);
    const status = statuses.find((value) => value === body?.status);
    const previousStatus = statuses.find((value) => value === body?.previousStatus);
    if (!orderNumber || !status || !previousStatus) return failure('Select a valid order status.', 400);

    const [order] = await db.update(orders).set({ status, updatedAt: new Date() })
      .where(and(eq(orders.orderNumber, orderNumber), eq(orders.status, previousStatus))).returning(adminFields);
    return order ? json({ order }) : failure('This order changed. Refresh the list and try again.', 409);
  } catch {
    return failure('Orders are unavailable right now. Please try again.', 503);
  }
}

export const config: Config = { path: '/api/admin/orders' };
