import { orders } from '../db/schema.js';

export const publicFields = {
  orderNumber: orders.orderNumber,
  items: orders.items,
  total: orders.total,
  status: orders.status,
  createdAt: orders.createdAt,
  updatedAt: orders.updatedAt,
};
