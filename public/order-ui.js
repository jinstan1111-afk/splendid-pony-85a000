export const money = (amount) => `${amount.toLocaleString('en-US')}៛`;

export async function orderRequest(path, method = 'GET', body) {
  const response = await fetch(path, {
    method,
    cache: 'no-store',
    ...(body === undefined ? {} : {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const fallback = response.status === 429 ? 'Too many attempts. Try again shortly.' : 'The request could not be completed. Please try again.';
    throw Object.assign(new Error(data?.error || fallback), { status: response.status });
  }
  return data;
}

export function notice(element, message = '', isError = false) {
  element.textContent = message;
  element.hidden = !message;
  element.classList.toggle('is-error', isError);
}

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function orderDetails(order) {
  const card = element('article', undefined, 'order-record');
  const heading = element('div', undefined, 'order-record-head');
  heading.append(element('h3', order.orderNumber), element('span', order.status, `order-badge status-${order.status.toLowerCase()}`));
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.createdAt));
  const dateLabel = element('time', date, 'order-help');
  dateLabel.dateTime = order.createdAt;

  const items = element('ul', undefined, 'order-items');
  for (const item of order.items) {
    const line = element('li');
    line.append(element('span', `${item.name} × ${item.quantity}`), element('span', money(item.unitPrice * item.quantity)));
    items.append(line);
  }
  const total = element('div', undefined, 'order-record-total');
  total.append(element('span', 'Total'), element('strong', money(order.total)));
  card.append(heading, dateLabel, items, total);
  return card;
}
