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

// Optimistic locking: every save bumps a revision number. A save must say
// which revision it was based on (body._rev); if someone saved in between
// (another tab or device), it's rejected with 409 instead of overwriting.
//
// store: {
//   get(): Promise<{ content: object|null, rev: number }>,
//   compareAndSet(baseRev, content): Promise<{ ok: boolean, rev: number }>  // atomic
// }
export async function handleContent({ method, authorization, body }, store, storedHash) {
  if (method === 'GET') {
    const { content, rev } = await store.get();
    return { status: 200, json: content ? { ...content, _rev: rev } : null };
  }
  if (method === 'PUT') {
    if (!storedHash) return NOT_SET;
    if (!tokenOk(bearer(authorization), storedHash)) return { status: 401, json: { error: 'Not logged in' } };
    const { _rev: baseRev, ...content } = body || {};
    if (!Number.isInteger(baseRev) || baseRev < 0) return { status: 400, json: { error: 'Missing revision' } };
    if (!validContent(content)) return { status: 400, json: { error: 'Invalid content' } };
    const r = await store.compareAndSet(baseRev, content);
    if (!r.ok) {
      const latest = await store.get();
      return {
        status: 409,
        json: { error: 'Changed elsewhere', latest: latest.content ? { ...latest.content, _rev: latest.rev } : null },
      };
    }
    return { status: 200, json: { ok: true, rev: r.rev } };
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

// Contact form messages. Anyone can POST (with spam limits); only the admin
// can read or delete them.
//
// store: {
//   hit(ip): Promise<number>   // requests from this IP in the current hour
//   add(msg), list(): Promise<msg[]>, remove(id)
// }
const MAX_PER_HOUR = 5;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export async function handleMessage({ method, authorization, body, ip, query }, store, storedHash) {
  if (method === 'POST') {
    const b = body || {};
    if (b.website) return { status: 200, json: { ok: true } }; // honeypot: bots fill hidden fields
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim();
    const message = String(b.message || '').trim();
    if (!name || name.length > 100) return { status: 400, json: { error: 'Please enter your name.' } };
    if (!EMAIL_RE.test(email) || email.length > 254) return { status: 400, json: { error: 'Please enter a valid email.' } };
    if (message.length < 10 || message.length > 3000) return { status: 400, json: { error: 'Message should be 10 to 3000 characters.' } };
    if ((await store.hit(ip || 'unknown')) > MAX_PER_HOUR) return { status: 429, json: { error: 'Too many messages. Please try again later.' } };
    const id = `${Date.now().toString(36)}${randomBytes(4).toString('hex')}`;
    await store.add({ id, name, email, message, at: new Date().toISOString() });
    return { status: 200, json: { ok: true } };
  }
  if (method === 'GET' || method === 'DELETE') {
    if (!storedHash) return NOT_SET;
    if (!tokenOk(bearer(authorization), storedHash)) return { status: 401, json: { error: 'Not logged in' } };
    if (method === 'DELETE') {
      const id = String(query?.id || '');
      if (!/^[a-z0-9]{1,40}$/.test(id)) return { status: 400, json: { error: 'Bad id' } };
      await store.remove(id);
      return { status: 200, json: { ok: true } };
    }
    const list = await store.list();
    return { status: 200, json: list.sort((a, b2) => (a.at < b2.at ? 1 : -1)) };
  }
  return { status: 405, json: { error: 'Method not allowed' } };
}

export function send(res, r) {
  res.statusCode = r.status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(r.json));
}

// Share previews for /projects/<slug>: the page is the normal app, but with
// the project's own title and description in the meta tags, so links shared
// on WhatsApp, LinkedIn, etc. show the project instead of the generic card.
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function withMeta(html, { title, description, url }) {
  const t = escHtml(title);
  const d = escHtml(String(description || '').slice(0, 200));
  const set = (re, val) => { html = html.replace(re, (m, a, b) => `${a}${val}${b}`); };
  set(/(<title>)[^<]*(<\/title>)/, t);
  set(/(<meta property="og:title" content=")[^"]*(")/, t);
  set(/(<meta name="description" content=")[^"]*(")/, d);
  set(/(<meta property="og:description" content=")[^"]*(")/, d);
  if (url) {
    set(/(<meta property="og:url" content=")[^"]*(")/, escHtml(url));
    set(/(<link rel="canonical" href=")[^"]*(")/, escHtml(url));
  }
  return html;
}
