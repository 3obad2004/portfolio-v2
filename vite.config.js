import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs/promises';
import { handleContent, handleLogin, handleMessage, send } from './api/_lib.js';
import { links, profile, education } from './data.js';

// Fills the site URL into index.html at build time (SEO / share previews).
// On Vercel it comes from the production domain automatically; set SITE_URL
// to override (e.g. a custom domain). Without one, links stay relative and
// canonical / og:url are left out.
function seo(env) {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const site = (env.SITE_URL || (vercel ? `https://${vercel}` : '')).replace(/\/$/, '');
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.name,
    jobTitle: 'Robotics, Automation and AI Engineer',
    description: profile.bio,
    ...(site && { url: `${site}/`, image: `${site}/og.png` }),
    sameAs: [links.github, links.linkedin].filter(Boolean),
    alumniOf: education[0] && { '@type': 'CollegeOrUniversity', name: education[0].name },
    knowsAbout: ['Robotics', 'Artificial Intelligence', 'Computer Vision', 'Generative AI', 'Embedded Systems'],
  };
  return {
    name: 'seo',
    transformIndexHtml(html) {
      let out = html.replace('<!--JSON_LD-->', `<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`);
      if (!site) out = out.replace(/\s*<link rel="canonical"[^>]*>/, '').replace(/\s*<meta property="og:url"[^>]*>/, '');
      return out.replaceAll('__SITE_URL__', site);
    },
  };
}

// Local stand-in for the Vercel API: same logic, but content is kept in
// content.local.json instead of Redis. ADMIN_PASSWORD_HASH comes from .env.local.
function localApi(passwordHash) {
  // File format: { rev, content }. The in-memory `cache` is the source of truth;
  // compareAndSet checks and updates it with no await in between, so it's atomic.
  const file = new URL('./content.local.json', import.meta.url);
  let cache = null;
  const load = async () => {
    if (cache) return cache;
    let c;
    try { c = JSON.parse(await fs.readFile(file, 'utf8')); } catch { c = { rev: 0, content: null }; }
    if (!c || !('rev' in c)) c = { rev: 0, content: c }; // older format
    if (!cache) cache = c; // another request may have loaded (and saved) meanwhile
    return cache;
  };
  const store = {
    get: async () => { const c = await load(); return { content: c.content, rev: c.rev }; },
    compareAndSet: async (baseRev, content) => {
      await load();
      // Check and update `cache` with no await in between.
      if (cache.rev !== baseRev) return { ok: false, rev: cache.rev };
      cache = { rev: cache.rev + 1, content };
      await fs.writeFile(file, JSON.stringify(cache, null, 2));
      return { ok: true, rev: cache.rev };
    },
  };
  // Contact messages: kept in memory while the dev server runs.
  const msgs = new Map(); const hits = new Map();
  const msgStore = {
    hit: async (ip) => { hits.set(ip, (hits.get(ip) || 0) + 1); return hits.get(ip); },
    add: async (m) => { msgs.set(m.id, m); },
    list: async () => [...msgs.values()],
    remove: async (id) => { msgs.delete(id); },
  };
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0];
        if (!['/api/content', '/api/login', '/api/message'].includes(path)) return next();
        let raw = '';
        for await (const chunk of req) raw += chunk;
        let body = null;
        try { body = raw ? JSON.parse(raw) : null; } catch { /* leave null */ }
        try {
          const authorization = req.headers.authorization;
          const query = Object.fromEntries(new URLSearchParams(req.url.split('?')[1] || ''));
          const r = path === '/api/login'
            ? await handleLogin({ method: req.method, body }, passwordHash)
            : path === '/api/message'
              ? await handleMessage({ method: req.method, body, authorization, query, ip: req.socket.remoteAddress }, msgStore, passwordHash)
              : await handleContent({ method: req.method, body, authorization }, store, passwordHash);
          send(res, r);
        } catch (e) {
          // Never let an API error take down the dev server.
          send(res, { status: 500, json: { error: e.message } });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return { plugins: [react(), seo(env), localApi(env.ADMIN_PASSWORD_HASH)] };
});
