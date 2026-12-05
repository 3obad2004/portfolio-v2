import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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

function readCache() {
  try { const c = JSON.parse(localStorage.getItem(CACHE_KEY)); return c ? normalize(c) : null; } catch { return null; }
}
function writeCache(c) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* storage full or blocked */ }
}

// Only allow safe link schemes in hrefs.
export function safeUrl(u) {
  return /^(https?:|mailto:)/i.test(u || '') ? u : undefined;
}

const Ctx = createContext(null);

export function ContentProvider({ children }) {
  // Avoid flashing old data.js content before the saved content arrives:
  // render from cache right away if we have one, otherwise wait for the API
  // (with a timeout, falling back to data.js if the API is slow or down).
  const [cached] = useState(readCache);
  const [content, setContent] = useState(cached || DEFAULT_CONTENT);
  const [ready, setReady] = useState(!!cached);
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => { ctrl.abort(); setReady(true); }, FETCH_TIMEOUT_MS);
    fetch('/api/content', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const next = d ? normalize(d) : DEFAULT_CONTENT;
        setContent(next);
        writeCache(next);
      })
      .catch(() => { /* keep cache or defaults */ })
      .finally(() => { clearTimeout(timer); setReady(true); });
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, []);

  const logout = useCallback(() => { sessionStorage.removeItem(TOKEN_KEY); setToken(null); }, []);

  const login = useCallback(async (pw) => {
    const r = await fetch('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.token) throw new Error(data.error || 'Login failed');
    sessionStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
  }, []);

  const save = useCallback(async (next) => {
    const r = await fetch('/api/content', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
      body: JSON.stringify(next),
    });
    if (r.status === 401) { logout(); throw new Error('Session expired. Log in again.'); }
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Save failed (${r.status})`);
    setContent(next);
    writeCache(next);
  }, [token, logout]);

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
    <Ctx.Provider value={{ content, ready, isAdmin: !!token, login, logout, saveItem, removeItem }}>
      {children}
    </Ctx.Provider>
  );
}

export const useContent = () => useContext(Ctx);
