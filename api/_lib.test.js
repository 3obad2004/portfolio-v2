import { describe, it, expect } from 'vitest';
import { hashPassword, handleLogin, handleContent } from './_lib.js';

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
