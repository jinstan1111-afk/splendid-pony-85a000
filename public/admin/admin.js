import { element, notice, orderDetails, orderRequest } from '../order-ui.js';

const byId = (id) => document.getElementById(id);
const accountPanel = byId('account-panel');
const accountForm = byId('account-form');
const email = byId('account-email');
const password = byId('account-password');
const accountSubmit = byId('account-submit');
const accountSwitch = byId('account-switch');
const adminNotice = byId('admin-notice');
const ordersNotice = byId('orders-notice');
const ordersPanel = byId('orders-panel');
const ordersList = byId('orders-list');
const refreshButton = byId('refresh-orders');
const newerButton = byId('newer-orders');
const olderButton = byId('older-orders');
const signOutButton = byId('sign-out');
const statuses = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'];
const pages = [null];
const callback = new URLSearchParams(window.location.hash.slice(1));
let token = callback.get('invite_token') || callback.get('recovery_token');
let mode = 'sign-in';
let nextPage;
let loading = false;

function showAccount(action, message = '', isError = false) {
  mode = action;
  const reset = mode === 'new-password';
  const invite = mode === 'invite';
  const recovery = mode === 'recover';
  accountForm.reset();
  ordersList.replaceChildren();
  ordersPanel.hidden = true;
  accountPanel.hidden = false;
  email.hidden = email.labels[0].hidden = invite || reset;
  email.required = !email.hidden;
  password.hidden = password.labels[0].hidden = recovery;
  password.required = !password.hidden;
  password.minLength = invite || reset ? 12 : 0;
  password.autocomplete = invite || reset ? 'new-password' : 'current-password';
  byId('account-title').textContent = invite ? 'Accept your invitation' : reset ? 'Choose a new password' : recovery ? 'Reset your password' : 'Shop owner sign-in';
  accountSubmit.textContent = invite || reset ? 'Save password' : recovery ? 'Send reset link' : 'Sign in';
  accountSwitch.hidden = invite || reset;
  accountSwitch.textContent = recovery ? 'Back to sign-in' : 'Forgot password?';
  notice(adminNotice, message, isError);
}

accountSwitch.addEventListener('click', () => showAccount(mode === 'recover' ? 'sign-in' : 'recover'));
accountForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const action = mode;
  accountSubmit.disabled = accountSwitch.disabled = true;
  notice(adminNotice, 'Please wait…');
  try {
    const body = action === 'recover' ? { email: email.value } : action === 'sign-in'
      ? { email: email.value, password: password.value } : { token, password: password.value };
    await orderRequest(`/api/admin/session/${action}`, 'POST', body);
    password.value = '';
    if (action === 'sign-in') {
      window.location.replace('/admin/');
      return;
    }
    token = null;
    showAccount('sign-in', action === 'recover'
      ? 'If there is an account for that email, it will receive a password reset link.'
      : 'Password saved. Sign in with your shop owner email.');
  } catch (error) {
    notice(adminNotice, error.message, true);
  } finally {
    accountSubmit.disabled = accountSwitch.disabled = false;
  }
});

function adminCard(order) {
  const card = orderDetails(order);
  const contact = element('p', `Phone: +${order.phone}`, 'order-help order-admin-phone');
  const form = element('form', undefined, 'order-status-form');
  const label = element('label', 'Order status');
  const select = element('select');
  select.id = `status-${order.orderNumber}`;
  label.htmlFor = select.id;
  select.replaceChildren(...statuses.map((status) => {
    const option = element('option', status);
    option.value = status;
    option.selected = status === order.status;
    return option;
  }));
  const save = element('button', 'Save', 'order-action');
  save.type = 'submit';
  save.disabled = true;
  select.addEventListener('change', () => { save.disabled = select.value === order.status; });
  const feedback = element('p', undefined, 'order-notice');
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  form.append(label, select, save);
  card.append(contact, form, feedback);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = select.value;
    select.disabled = save.disabled = true;
    notice(feedback, 'Saving status…');
    try {
      const { order: updated } = await orderRequest('/api/admin/orders', 'PATCH', { orderNumber: order.orderNumber, status, previousStatus: order.status });
      const replacement = adminCard(updated);
      card.replaceWith(replacement);
      notice(replacement.querySelector('.order-notice'), 'Status updated.');
      replacement.querySelector('select').focus();
    } catch (error) {
      if (error.status === 401 || error.status === 403) showAccount('sign-in', error.message, true);
      else notice(feedback, error.message, true);
    } finally {
      select.disabled = false;
      save.disabled = select.value === order.status;
    }
  });
  return card;
}

async function loadOrders(cursor = null, direction = 'initial') {
  if (loading) return;
  loading = refreshButton.disabled = newerButton.disabled = olderButton.disabled = signOutButton.disabled = true;
  if (!ordersPanel.hidden) notice(ordersNotice, 'Loading orders…');
  try {
    const { orders, next } = await orderRequest(`/api/admin/orders${cursor ? `?after=${encodeURIComponent(cursor)}` : ''}`);
    if (direction === 'older') pages.push(cursor);
    if (direction === 'newer') pages.pop();
    nextPage = next;
    ordersList.replaceChildren(...orders.map(adminCard));
    notice(ordersNotice, orders.length ? '' : 'No orders yet. Saved orders appear here.');
    byId('orders-pages').hidden = !nextPage && pages.length === 1;
    notice(adminNotice);
    accountPanel.hidden = true;
    ordersPanel.hidden = false;
  } catch (error) {
    if (ordersPanel.hidden || error.status === 401 || error.status === 403) {
      showAccount('sign-in', error.status === 401 ? '' : error.message, error.status !== 401);
    } else notice(ordersNotice, error.message, true);
  } finally {
    loading = refreshButton.disabled = signOutButton.disabled = false;
    newerButton.disabled = pages.length < 2;
    olderButton.disabled = !nextPage;
  }
}

olderButton.addEventListener('click', () => { if (nextPage) loadOrders(nextPage, 'older'); });
newerButton.addEventListener('click', () => { if (pages.length > 1) loadOrders(pages.at(-2), 'newer'); });
refreshButton.addEventListener('click', () => loadOrders(pages.at(-1)));
signOutButton.addEventListener('click', async () => {
  signOutButton.disabled = refreshButton.disabled = newerButton.disabled = olderButton.disabled = true;
  try {
    await orderRequest('/api/admin/session/sign-out', 'POST', {});
    window.location.replace('/admin/');
  } catch (error) {
    notice(ordersNotice, error.message, true);
    signOutButton.disabled = refreshButton.disabled = false;
    newerButton.disabled = pages.length < 2;
    olderButton.disabled = !nextPage;
  }
});

if (token) {
  history.replaceState(null, '', '/admin/');
  showAccount(callback.has('invite_token') ? 'invite' : 'new-password', 'Choose a password with at least 12 characters.');
} else {
  loadOrders();
}
