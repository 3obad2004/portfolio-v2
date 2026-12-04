// Shared API logic, used by the Vercel functions (api/*.js) and by the
// local dev server (vite.config.js). Files starting with "_" are not routes.
import { createHash, timingSafeEqual } from 'node:crypto';

const MAX_BYTES = 200_000;
const LISTS = ['projects', 'experience', 'skills', 'education'];

export function passwordOk(given, expected) {
  if (!expected || typeof given !== 'string' || !given) return false;
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

function validContent(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (!c.links || typeof c.links !== 'object') return false;
  if (!LISTS.every((k) => Array.isArray(c[k]) && c[k].every((x) => x && typeof x === 'object'))) return false;
  return JSON.stringify(c).length <= MAX_BYTES;
}

// store: { get(): Promise<object|null>, set(value): Promise<void> }
export async function handleContent({ method, password, body }, store, expected) {
  if (method === 'GET') return { status: 200, json: (await store.get()) ?? null };
  if (method === 'PUT') {
    if (!expected) return { status: 500, json: { error: 'ADMIN_PASSWORD is not set on the server' } };
    if (!passwordOk(password, expected)) return { status: 401, json: { error: 'Wrong password' } };
    if (!validContent(body)) return { status: 400, json: { error: 'Invalid content' } };
    await store.set(body);
    return { status: 200, json: { ok: true } };
  }
  return { status: 405, json: { error: 'Method not allowed' } };
}

export function handleLogin({ method, body }, expected) {
  if (method !== 'POST') return { status: 405, json: { error: 'Method not allowed' } };
  if (!expected) return { status: 500, json: { error: 'ADMIN_PASSWORD is not set on the server' } };
  return passwordOk(body?.password, expected)
    ? { status: 200, json: { ok: true } }
    : { status: 401, json: { error: 'Wrong password' } };
}

export function send(res, r) {
  res.statusCode = r.status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(r.json));
}
