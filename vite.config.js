import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs/promises';
import { handleContent, handleLogin, send } from './api/_lib.js';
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
  const file = new URL('./content.local.json', import.meta.url);
  const store = {
    get: async () => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return null; } },
    set: (value) => fs.writeFile(file, JSON.stringify(value, null, 2)),
  };
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0];
        if (path !== '/api/content' && path !== '/api/login') return next();
        let raw = '';
        for await (const chunk of req) raw += chunk;
        let body = null;
        try { body = raw ? JSON.parse(raw) : null; } catch { /* leave null */ }
        const r = path === '/api/login'
          ? await handleLogin({ method: req.method, body }, passwordHash)
          : await handleContent({ method: req.method, body, authorization: req.headers.authorization }, store, passwordHash);
        send(res, r);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return { plugins: [react(), seo(env), localApi(env.ADMIN_PASSWORD_HASH)] };
});
