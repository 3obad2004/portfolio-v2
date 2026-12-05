import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as defaults from './data.js';

const KINDS = ['projects', 'experience', 'skills', 'education']; // lists of items
export const SINGLE = ['links', 'profile', 'pipeline']; // single objects (edit only)
const TOKEN_KEY = 'adminToken'; // signed session token, never the password
const CACHE_KEY = 'contentCache'; // last content seen, so repeat visits render instantly
const FETCH_TIMEOUT_MS = 3000;

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// Fill in anything missing so the UI never breaks on partial data.
function normalize(d = {}) {
  const out = {
    links: { location: 'Elobour, Egypt', ...defaults.links, ...(d.links || {}) },
    profile: { ...defaults.profile, ...(d.profile || {}) },
    pipeline: { ...defaults.pipeline, ...(d.pipeline || {}) },
  };
  for (const k of KINDS) {
    const list = Array.isArray(d[k]) ? d[k] : defaults[k];
    out[k] = list.map((x, i) => ({ ...x, id: x.id || `${k}-${i}` }));
  }
  return out;
}

const DEFAULT_CONTENT = normalize(defaults);

// Cache holds the content plus its server revision (_rev).
function readCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY));
    return c ? { content: normalize(c), rev: Number(c._rev) || 0 } : null;
  } catch { return null; }
}
function writeCache(content, rev) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...content, _rev: rev })); } catch { /* storage full or blocked */ }
}

export const CONFLICT_MSG = 'This was changed in another tab or device. The page now shows the latest version, so please make your change again.';

export { safeUrl } from './utils.js';

const Ctx = createContext(null);

export function ContentProvider({ children }) {
  // Avoid flashing old data.js content before the saved content arrives:
  // render from cache right away if we have one, otherwise wait for the API
  // (with a timeout, falling back to data.js if the API is slow or down).
  const [cached] = useState(readCache);
  const [content, setContent] = useState(cached?.content || DEFAULT_CONTENT);
  const [ready, setReady] = useState(!!cached);
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  // Server revision the current content is based on (for conflict detection).
  const revRef = useRef(cached?.rev ?? 0);

  // Apply content that came from the server (GET or a 409 "latest").
  const applyServer = useCallback((d) => {
    const next = d ? normalize(d) : DEFAULT_CONTENT;
    const rev = d ? Number(d._rev) || 0 : 0;
    revRef.current = rev;
    setContent(next);
    writeCache(next, rev);
  }, []);

  const refresh = useCallback(async (signal) => {
    const r = await fetch('/api/content', { signal, cache: 'no-store' });
    if (r.ok) applyServer(await r.json());
  }, [applyServer]);

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => { ctrl.abort(); setReady(true); }, FETCH_TIMEOUT_MS);
    refresh(ctrl.signal)
      .catch(() => { /* keep cache or defaults */ })
      .finally(() => { clearTimeout(timer); setReady(true); });
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [refresh]);

  const logout = useCallback(() => { sessionStorage.removeItem(TOKEN_KEY); setToken(null); }, []);

  const login = useCallback(async (pw) => {
    const r = await fetch('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.token) throw new Error(data.error || 'Login failed');
    sessionStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    refresh().catch(() => {}); // start editing from the latest saved version
  }, [refresh]);

  const save = useCallback(async (next) => {
    const r = await fetch('/api/content', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
      body: JSON.stringify({ ...next, _rev: revRef.current }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) { logout(); throw new Error('Session expired. Log in again.'); }
    if (r.status === 409) { applyServer(data.latest); throw new Error(CONFLICT_MSG); }
    if (!r.ok) throw new Error(data.error || `Save failed (${r.status})`);
    revRef.current = data.rev;
    setContent(next);
    writeCache(next, data.rev);
  }, [token, logout, applyServer]);

  const saveItem = useCallback((kind, value) => {
    if (SINGLE.includes(kind)) return save({ ...content, [kind]: value });
    const list = content[kind];
    const next = value.id ? list.map((x) => (x.id === value.id ? value : x)) : [...list, { ...value, id: newId() }];
    return save({ ...content, [kind]: next });
  }, [content, save]);

  const removeItem = useCallback(
    (kind, id) => save({ ...content, [kind]: content[kind].filter((x) => x.id !== id) }),
    [content, save],
  );

  return (
    <Ctx.Provider value={{ content, ready, isAdmin: !!token, token, login, logout, saveItem, removeItem }}>
      {children}
    </Ctx.Provider>
  );
}

export const useContent = () => useContext(Ctx);
