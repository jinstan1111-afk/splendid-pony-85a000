import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { orderDatabase } from '../db/index.js';
import { orders } from '../db/schema.js';
import { normalizePhone, priceItems } from './catalog.mjs';
import { failure, json, readJson } from './http.mjs';
import { publicFields } from './queries.mjs';

export default async function createOrder(request: Request) {
  if (request.method !== 'POST') return failure('Method not allowed.', 405, { Allow: 'POST' });

  const body = await readJson(request);
  const phone = normalizePhone(body?.phone);
  const priced = priceItems(body?.quantities);
  const requestId = body?.requestId;
  if (!phone) return failure('Enter a valid phone number.', 400);
  if (!priced) return failure('Choose between 1 and 999 of at least one drink.', 400);
  if (typeof requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
    return failure('Invalid checkout. Close the form and try again.', 400);
  }

  try {
    const db = orderDatabase();
    const [inserted] = await db.insert(orders).values({
      requestId,
      orderNumber: `MKC-${randomBytes(8).toString('hex').toUpperCase()}`,
      phone,
      ...priced,
    }).onConflictDoNothing({ target: orders.requestId }).returning(publicFields);

    if (inserted) return json({ order: inserted }, 201);

    const [existing] = await db.select({ ...publicFields, phone: orders.phone }).from(orders)
      .where(eq(orders.requestId, requestId)).limit(1);
    if (!existing) return failure('The order could not be saved right now. Please try again.', 503);
    const { phone: savedPhone, ...order } = existing;
    if (savedPhone !== phone || order.total !== priced.total || order.items.length !== priced.items.length ||
        !order.items.every((item, index) => {
          const expected = priced.items[index];
          return item.name === expected.name && item.quantity === expected.quantity && item.unitPrice === expected.unitPrice;
        })) return failure('This checkout was already used for a different order.', 409);

    return json({ order });
  } catch {
    return failure('The order could not be saved right now. Please try again.', 503);
  }
}

