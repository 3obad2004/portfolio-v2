import { describe, it, expect } from 'vitest';
import { hashPassword, handleLogin, handleContent, handleMessage, withMeta } from './_lib.js';

const PASSWORD = 'correct-horse-battery';
const HASH = hashPassword(PASSWORD);
const CONTENT = { links: { email: 'a@b.c' }, projects: [], experience: [], skills: [], education: [] };

// Same contract as the real stores (Redis / local file), kept in memory.
function memoryStore() {
  let state = { rev: 0, content: null };
  return {
    get: async () => ({ ...state }),
    compareAndSet: async (baseRev, content) => {
      if (state.rev !== baseRev) return { ok: false, rev: state.rev };
      state = { rev: state.rev + 1, content };
      return { ok: true, rev: state.rev };
    },
  };
}

async function login(pw = PASSWORD) {
  return handleLogin({ method: 'POST', body: { password: pw } }, HASH);
}
async function token() {
  return `Bearer ${(await login()).json.token}`;
}
const put = (store, authorization, body) => handleContent({ method: 'PUT', authorization, body }, store, HASH);

describe('password hash', () => {
  it('never contains the password itself', () => {
    expect(HASH).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(HASH).not.toContain(PASSWORD);
  });
  it('uses a fresh salt every time', () => {
    expect(hashPassword(PASSWORD)).not.toBe(hashPassword(PASSWORD));
  });
});

describe('login', () => {
  it('accepts the right password and returns a token', async () => {
    const r = await login();
    expect(r.status).toBe(200);
    expect(r.json.token).toMatch(/^\d+\.[0-9a-f]{64}$/);
  });
  it('rejects a wrong password', async () => {
    expect((await login('nope')).status).toBe(401);
  });
  it('fails safely when the hash is not configured', async () => {
    expect((await handleLogin({ method: 'POST', body: { password: PASSWORD } }, undefined)).status).toBe(500);
  });
  it('only allows POST', async () => {
    expect((await handleLogin({ method: 'GET' }, HASH)).status).toBe(405);
  });
});

describe('saving content', () => {
  it('rejects saves without a valid token', async () => {
    const store = memoryStore();
    expect((await put(store, undefined, { ...CONTENT, _rev: 0 })).status).toBe(401);
    expect((await put(store, `Bearer ${PASSWORD}`, { ...CONTENT, _rev: 0 })).status).toBe(401);
    const t = await token();
    const [exp, mac] = t.slice(7).split('.');
    expect((await put(store, `Bearer ${Number(exp) + 1}.${mac}`, { ...CONTENT, _rev: 0 })).status).toBe(401);
  });

  it('rejects expired tokens', async () => {
    const store = memoryStore();
    const t = await token();
    const [, mac] = t.slice(7).split('.');
    expect((await put(store, `Bearer 1000.${mac}`, { ...CONTENT, _rev: 0 })).status).toBe(401);
  });

  it('validates the content shape and requires a revision', async () => {
    const store = memoryStore();
    const t = await token();
    expect((await put(store, t, CONTENT)).status).toBe(400); // no _rev
    expect((await put(store, t, { _rev: 0, links: {} })).status).toBe(400); // missing lists
    expect((await put(store, t, { ...CONTENT, projects: 'x', _rev: 0 })).status).toBe(400);
  });

  it('saves, then returns the content with its revision', async () => {
    const store = memoryStore();
    const r = await put(store, await token(), { ...CONTENT, _rev: 0 });
    expect(r).toEqual({ status: 200, json: { ok: true, rev: 1 } });
    const g = await handleContent({ method: 'GET' }, store, HASH);
    expect(g.json).toEqual({ ...CONTENT, _rev: 1 });
  });

  it('rejects a stale save (edited elsewhere) and returns the latest', async () => {
    const store = memoryStore();
    const t = await token();
    await put(store, t, { ...CONTENT, _rev: 0 }); // tab A
    const r = await put(store, t, { ...CONTENT, links: { email: 'tab-b@x.y' }, _rev: 0 }); // tab B, stale
    expect(r.status).toBe(409);
    expect(r.json.latest).toEqual({ ...CONTENT, _rev: 1 });
  });
});

describe('contact messages', () => {
  function msgStore() {
    const msgs = new Map(); const hits = new Map();
    return {
      hit: async (ip) => { hits.set(ip, (hits.get(ip) || 0) + 1); return hits.get(ip); },
      add: async (m) => { msgs.set(m.id, m); },
      list: async () => [...msgs.values()],
      remove: async (id) => { msgs.delete(id); },
    };
  }
  const good = { name: 'Recruiter', email: 'hr@company.com', message: 'Hello, we would like to talk.' };
  const post = (store, body, ip = '1.1.1.1') => handleMessage({ method: 'POST', body, ip }, store, HASH);

  it('accepts a valid message and only the admin can read it', async () => {
    const store = msgStore();
    expect((await post(store, good)).status).toBe(200);
    expect((await handleMessage({ method: 'GET' }, store, HASH)).status).toBe(401);
    const r = await handleMessage({ method: 'GET', authorization: await token() }, store, HASH);
    expect(r.json).toHaveLength(1);
    expect(r.json[0]).toMatchObject(good);
  });
  it('validates fields', async () => {
    const store = msgStore();
    expect((await post(store, { ...good, email: 'nope' })).status).toBe(400);
    expect((await post(store, { ...good, message: 'hi' })).status).toBe(400);
    expect((await post(store, { ...good, name: '' })).status).toBe(400);
  });
  it('silently drops bots that fill the honeypot', async () => {
    const store = msgStore();
    expect((await post(store, { ...good, website: 'http://spam' })).status).toBe(200);
    expect(await store.list()).toHaveLength(0);
  });
  it('rate-limits per IP', async () => {
    const store = msgStore();
    for (let i = 0; i < 5; i++) expect((await post(store, good)).status).toBe(200);
    expect((await post(store, good)).status).toBe(429);
    expect((await post(store, good, '2.2.2.2')).status).toBe(200);
  });
  it('lets the admin delete a message', async () => {
    const store = msgStore();
    await post(store, good);
    const t = await token();
    const [m] = (await handleMessage({ method: 'GET', authorization: t }, store, HASH)).json;
    expect((await handleMessage({ method: 'DELETE', authorization: t, query: { id: m.id } }, store, HASH)).status).toBe(200);
    expect(await store.list()).toHaveLength(0);
  });
});

describe('project share previews', () => {
  const html = '<title>Site</title><meta name="description" content="x" /><meta property="og:title" content="Site" /><meta property="og:description" content="x" /><meta property="og:url" content="https://a/" /><link rel="canonical" href="https://a/" />';
  it('puts the project into the meta tags', () => {
    const out = withMeta(html, { title: 'Bot | Me', description: 'A robot', url: 'https://a/projects/bot' });
    expect(out).toContain('<title>Bot | Me</title>');
    expect(out).toContain('og:title" content="Bot | Me"');
    expect(out).toContain('og:description" content="A robot"');
    expect(out).toContain('canonical" href="https://a/projects/bot"');
  });
  it('escapes HTML so content cannot inject tags', () => {
    const out = withMeta(html, { title: '"><script>alert(1)</script>', description: 'x' });
    expect(out).not.toContain('<script>');
    expect(out).toContain('&quot;&gt;&lt;script&gt;');
  });
});
