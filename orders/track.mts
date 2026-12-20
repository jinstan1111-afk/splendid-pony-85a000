import { and, eq } from 'drizzle-orm';
import { orderDatabase } from '../db/index.js';
import { orders } from '../db/schema.js';
import { normalizeOrderNumber, normalizePhone } from './catalog.mjs';
import { failure, json, readJson } from './http.mjs';
import { publicFields } from './queries.mjs';

export default async function trackOrder(request: Request) {
  if (request.method !== 'POST') return failure('Method not allowed.', 405, { Allow: 'POST' });

  const body = await readJson(request);
  const orderNumber = normalizeOrderNumber(body?.orderNumber);
  const phone = normalizePhone(body?.phone);
  const notFound = 'No order matches that order number and phone number.';
  if (!orderNumber || !phone) return failure(notFound, 404);

  try {
    const [order] = await orderDatabase().select(publicFields).from(orders)
      .where(and(eq(orders.orderNumber, orderNumber), eq(orders.phone, phone))).limit(1);
    return order ? json({ order }) : failure(notFound, 404);
  } catch {
    return failure('Order lookup is unavailable right now. Please try again.', 503);
  }
}

