import { index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { statuses, type Item } from '../orders/catalog.mjs';

export const orderStatus = pgEnum('order_status', statuses);

export const orders = pgTable('orders', {
  requestId: uuid('request_id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  phone: text('phone').notNull(),
  items: jsonb('items').$type<Item[]>().notNull(),
  total: integer('total').notNull(),
  status: orderStatus('status').notNull().default('Pending'),
  createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
}, (table) => [index('orders_recent_idx').on(table.createdAt, table.orderNumber)]);
