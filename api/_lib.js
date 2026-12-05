// Shared API logic, used by the Vercel functions (api/*.js) and by the
// local dev server (vite.config.js). Files starting with "_" are not routes.
//
// Security model:
// - The admin password is never stored anywhere. The server only knows
//   ADMIN_PASSWORD_HASH (scrypt, format "scrypt:<salt hex>:<hash hex>"),
//   kept in an environment variable, never in the repo.
// - Logging in returns a signed session token (HMAC, expires after 12h),
//   so the browser never keeps the password.
import { createHmac, scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

const MAX_BYTES = 200_000;
const LISTS = ['projects', 'experience', 'skills', 'education'];
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`;
}

function passwordOk(given, storedHash) {
  if (!storedHash || typeof given !== 'string' || !given || given.length > 256) return false;
  const [scheme, saltHex, hashHex] = storedHash.split(':');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(given, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

// Token = "<expiry ms>.<hmac>". The HMAC key is derived from the stored hash,
// so changing the password automatically invalidates every old session.
function sign(exp, storedHash) {
  return createHmac('sha256', `session:${storedHash}`).update(String(exp)).digest('hex');
}
function makeToken(storedHash) {
  const exp = Date.now() + TOKEN_TTL_MS;
  return `${exp}.${sign(exp, storedHash)}`;
}
function tokenOk(token, storedHash) {
  if (!storedHash || typeof token !== 'string') return false;
  const [exp, mac] = token.split('.');
  if (!exp || !mac || !(Number(exp) > Date.now())) return false;
  const a = Buffer.from(mac, 'hex');
  const b = Buffer.from(sign(exp, storedHash), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

function bearer(header) {
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
}

function validContent(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (!c.links || typeof c.links !== 'object') return false;
  if (!LISTS.every((k) => Array.isArray(c[k]) && c[k].every((x) => x && typeof x === 'object'))) return false;
  return JSON.stringify(c).length <= MAX_BYTES;
}

const NOT_SET = { status: 500, json: { error: 'ADMIN_PASSWORD_HASH is not set on the server' } };

// store: { get(): Promise<object|null>, set(value): Promise<void> }
export async function handleContent({ method, authorization, body }, store, storedHash) {
  if (method === 'GET') return { status: 200, json: (await store.get()) ?? null };
  if (method === 'PUT') {
    if (!storedHash) return NOT_SET;
    if (!tokenOk(bearer(authorization), storedHash)) return { status: 401, json: { error: 'Not logged in' } };
    if (!validContent(body)) return { status: 400, json: { error: 'Invalid content' } };
    await store.set(body);
    return { status: 200, json: { ok: true } };
  }
  return { status: 405, json: { error: 'Method not allowed' } };
}

export async function handleLogin({ method, body }, storedHash) {
  if (method !== 'POST') return { status: 405, json: { error: 'Method not allowed' } };
  if (!storedHash) return NOT_SET;
  if (!passwordOk(body?.password, storedHash)) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { status: 401, json: { error: 'Wrong password' } };
  }
  return { status: 200, json: { ok: true, token: makeToken(storedHash) } };
}

export function send(res, r) {
  res.statusCode = r.status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(r.json));
}
