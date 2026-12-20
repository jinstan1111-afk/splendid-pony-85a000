export const statuses = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'] as const;

const products = [
  { name: 'Passion Mint Tea', unitPrice: 1500 },
  { name: 'Roselle Tea', unitPrice: 1500 },
  { name: 'Jasmine Lemon Tea', unitPrice: 1500 },
];

export type Item = { name: string; quantity: number; unitPrice: number };

export function priceItems(quantities: unknown) {
  if (!Array.isArray(quantities) || quantities.length !== products.length ||
      !quantities.every((quantity) => Number.isSafeInteger(quantity) && quantity >= 0 && quantity <= 999)) return null;

  const items = products.flatMap((product, index) => quantities[index] ? [{ ...product, quantity: quantities[index] }] : []);
  if (!items.length) return null;
  return { items, total: items.reduce((total, item) => total + item.unitPrice * item.quantity, 0) };
}

export function normalizePhone(value: unknown) {
  if (typeof value !== 'string' || value.length > 40 || !/^\+?[\d\s().-]+$/.test(value.trim())) return null;
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (!value.trim().startsWith('+') && digits.startsWith('0')) digits = `855${digits.slice(1)}`;
  return /^[1-9]\d{6,14}$/.test(digits) ? digits : null;
}

export function normalizeOrderNumber(value: unknown) {
  if (typeof value !== 'string' || value.length > 32) return null;
  const orderNumber = value.trim().toUpperCase();
  return /^MKC-[0-9A-F]{16}$/.test(orderNumber) ? orderNumber : null;
}
