import type { Config, Context } from '@netlify/functions';
import { acceptInvite, AuthError, login, logout, recoverPassword, requestPasswordRecovery, verifyRequestOrigin } from '@netlify/identity';
import { failure, json, readJson } from '../../orders/http.mjs';

export default async function adminSession(request: Request, context: Context) {
  if (request.method !== 'POST') return failure('Method not allowed.', 405, { Allow: 'POST' });
  try { verifyRequestOrigin(request); }
  catch { return failure('Cross-origin request refused.', 403); }

  const action = context.params.action;
  const body = await readJson(request);
  if (!body) return failure('Invalid request.', 400);
  const { email, password, token } = body;
  try {
    if (action === 'sign-out') {
      await logout();
    } else if (action === 'sign-in') {
      if (!validEmail(email) || typeof password !== 'string' || !password || password.length > 256) {
        return failure('Enter your email and password.', 400);
      }
      const user = await login(email.trim(), password);
      if (!user.roles?.includes('admin')) {
        await logout();
        return failure('This account does not have shop admin access.', 403);
      }
    } else if (action === 'invite' || action === 'new-password') {
      if (typeof token !== 'string' || !token || token.length > 2048 ||
          typeof password !== 'string' || password.length < 12 || password.length > 256) {
        return failure('Use a valid email link and a password of at least 12 characters.', 400);
      }
      if (action === 'invite') await acceptInvite(token, password);
      else await recoverPassword(token, password);
    } else if (action === 'recover') {
      if (!validEmail(email)) return failure('Enter your email address.', 400);
      try { await requestPasswordRecovery(email.trim()); }
      catch (error) {
        if (!(error instanceof AuthError && error.status && error.status >= 400 && error.status < 500)) throw error;
      }
    } else {
      return failure('Not found.', 404);
    }
    return json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError && error.status === 429) return failure('Too many attempts. Try again shortly.', 429);
    if (error instanceof AuthError && error.status && error.status >= 400 && error.status < 500) {
      return action === 'sign-in'
        ? failure('Sign-in failed. Check your email and password.', 401)
        : failure('This email link could not be used. Check that it is current and try again.', 400);
    }
    return failure('Account services are unavailable right now. Please try again.', 503);
  }
}

function validEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export const config: Config = {
  path: '/api/admin/session/:action',
  rateLimit: { windowSize: 60, windowLimit: 12, aggregateBy: ['ip', 'domain'] },
};
