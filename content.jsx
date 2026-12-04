import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as defaults from './data.js';

const KINDS = ['projects', 'experience', 'skills', 'education'];
const PW_KEY = 'adminPw';

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// Fill in anything missing so the UI never breaks on partial data.
function normalize(d = {}) {
  const out = { links: { location: 'Elobour, Egypt', ...defaults.links, ...(d.links || {}) } };
  for (const k of KINDS) {
    const list = Array.isArray(d[k]) ? d[k] : defaults[k];
    out[k] = list.map((x, i) => ({ ...x, id: x.id || `${k}-${i}` }));
  }
  return out;
}

const DEFAULT_CONTENT = normalize(defaults);

// Only allow safe link schemes in hrefs.
export function safeUrl(u) {
  return /^(https?:|mailto:)/i.test(u || '') ? u : undefined;
}

const Ctx = createContext(null);

export function ContentProvider({ children }) {
  const [content, setContent] = useState(DEFAULT_CONTENT);
  const [password, setPassword] = useState(() => sessionStorage.getItem(PW_KEY));

  useEffect(() => {
    fetch('/api/content')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setContent(normalize(d)); })
      .catch(() => { /* keep defaults */ });
  }, []);

  const logout = useCallback(() => { sessionStorage.removeItem(PW_KEY); setPassword(null); }, []);

  const login = useCallback(async (pw) => {
    const r = await fetch('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }),
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Login failed');
    sessionStorage.setItem(PW_KEY, pw);
    setPassword(pw);
  }, []);

  const save = useCallback(async (next) => {
    const r = await fetch('/api/content', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Password': password || '' },
      body: JSON.stringify(next),
    });
    if (r.status === 401) { logout(); throw new Error('Session expired. Log in again.'); }
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Save failed (${r.status})`);
    setContent(next);
  }, [password, logout]);

  const saveItem = useCallback((kind, value) => {
    if (kind === 'links') return save({ ...content, links: value });
    const list = content[kind];
    const next = value.id ? list.map((x) => (x.id === value.id ? value : x)) : [...list, { ...value, id: newId() }];
    return save({ ...content, [kind]: next });
  }, [content, save]);

  const removeItem = useCallback(
    (kind, id) => save({ ...content, [kind]: content[kind].filter((x) => x.id !== id) }),
    [content, save],
  );

  return (
    <Ctx.Provider value={{ content, isAdmin: !!password, login, logout, saveItem, removeItem }}>
      {children}
    </Ctx.Provider>
  );
}

export const useContent = () => useContext(Ctx);
