import { money, notice, orderDetails, orderRequest } from './order-ui.js';

const accountLink = new URLSearchParams(window.location.hash.slice(1));
const callback = ['invite_token', 'recovery_token'].find((key) => accountLink.has(key));
if (callback) window.location.replace(`/admin/#${new URLSearchParams({ [callback]: accountLink.get(callback) })}`);

const quantities = [0, 0, 0];
const price = 1500;
const orderButton = document.querySelector('#order');
const checkout = document.querySelector('#checkout');
const checkoutForm = document.querySelector('#checkout-form');
const checkoutPhone = document.querySelector('#checkout-phone');
const checkoutNotice = document.querySelector('#checkout-notice');
const saved = document.querySelector('#checkout-saved');
const savedNumber = document.querySelector('#saved-number');
const openTelegram = document.querySelector('#open-telegram');
const tracking = document.querySelector('#tracking');
const trackingForm = document.querySelector('#tracking-form');
const trackingNumber = document.querySelector('#tracking-number');
const trackingPhone = document.querySelector('#tracking-phone');
const trackingNotice = document.querySelector('#tracking-notice');
const trackingResult = document.querySelector('#tracking-result');
let checkoutAttempt;
let saving = false;
let lookupGeneration = 0;

function updateCart() {
  const count = quantities.reduce((sum, quantity) => sum + quantity, 0);
  document.querySelector('#total').textContent = money(count * price);
  document.querySelector('#count').textContent = count ? `${count} drink(s) selected.` : 'No items selected yet.';
  orderButton.disabled = count === 0;
}

window.change = (index, amount) => {
  quantities[index] = Math.max(0, Math.min(999, quantities[index] + amount));
  document.getElementById(`q${index}`).textContent = quantities[index];
  updateCart();
};

window.sendOrder = () => {
  if (orderButton.disabled) return;
  document.querySelector('#checkout-total').textContent = `Order total: ${document.querySelector('#total').textContent}`;
  checkoutForm.hidden = false;
  saved.hidden = true;
  notice(checkoutNotice);
  checkout.showModal();
  checkoutPhone.focus();
};

function openTracking(orderNumber = '') {
  trackingForm.reset();
  trackingNumber.value = orderNumber;
  trackingResult.replaceChildren();
  notice(trackingNotice);
  tracking.showModal();
  (orderNumber ? trackingPhone : trackingNumber).focus();
}

document.querySelector('#my-orders').addEventListener('click', () => openTracking());
document.querySelector('#track-saved').addEventListener('click', () => {
  checkout.close();
  openTracking(savedNumber.textContent);
});

for (const dialog of [checkout, tracking]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
}
checkout.addEventListener('cancel', (event) => { if (saving) event.preventDefault(); });
tracking.addEventListener('close', () => {
  lookupGeneration += 1;
  trackingForm.reset();
  trackingForm.querySelector('button').disabled = false;
  trackingResult.replaceChildren();
  notice(trackingNotice);
});

checkoutForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (saving) return;

  const selection = [...quantities];
  const phone = checkoutPhone.value.trim();
  const checkoutKey = JSON.stringify({ phone, quantities: selection });
  if (checkoutAttempt?.key !== checkoutKey) checkoutAttempt = { key: checkoutKey, requestId: crypto.randomUUID() };
  const submit = checkoutForm.querySelector('button');
  const close = checkout.querySelector('[data-close]');
  saving = submit.disabled = close.disabled = checkoutPhone.readOnly = true;
  notice(checkoutNotice, 'Saving your order…');

  try {
    const { order } = await orderRequest('/api/orders/create', 'POST', { phone, quantities: selection, requestId: checkoutAttempt.requestId });
    const lines = order.items.map((item) => `${item.name} x ${item.quantity} = ${money(item.unitPrice * item.quantity)}`);
    const message = `Hello! I would like to place an order:\nOrder Number: ${order.orderNumber}\n${lines.join('\n')}\nTotal: ${money(order.total)}\n\nPlease confirm my order.\nShop: @madamKartcrafts`;
    openTelegram.href = `https://t.me/madamKartcrafts?text=${encodeURIComponent(message)}`;
    savedNumber.textContent = order.orderNumber;
    checkoutForm.reset();
    checkoutForm.hidden = true;
    checkoutAttempt = undefined;
    quantities.forEach((quantity, index) => window.change(index, -quantity));
    notice(checkoutNotice);
    saved.hidden = false;
    openTelegram.focus();
    window.location.assign(openTelegram.href);
  } catch (error) {
    notice(checkoutNotice, error.message, true);
  } finally {
    saving = submit.disabled = close.disabled = checkoutPhone.readOnly = false;
  }
});

trackingForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const generation = ++lookupGeneration;
  const submit = trackingForm.querySelector('button');
  submit.disabled = true;
  trackingResult.replaceChildren();
  notice(trackingNotice, 'Looking up your order…');
  try {
    const { order } = await orderRequest('/api/orders/track', 'POST', { orderNumber: trackingNumber.value, phone: trackingPhone.value });
    if (generation !== lookupGeneration) return;
    notice(trackingNotice);
    trackingResult.replaceChildren(orderDetails(order));
  } catch (error) {
    if (generation === lookupGeneration) {
      const message = error.status === 404 ? 'No order matches that order number and phone number.' : error.message;
      notice(trackingNotice, message, true);
    }
  } finally {
    if (generation === lookupGeneration) submit.disabled = false;
  }
});

updateCart();
