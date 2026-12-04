import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs/promises';
import { handleContent, handleLogin, send } from './api/_lib.js';

// Local stand-in for the Vercel API: same logic, but content is kept in
// content.local.json instead of Redis. Password comes from .env.local.
function localApi(password) {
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
          ? handleLogin({ method: req.method, body }, password)
          : await handleContent({ method: req.method, body, password: req.headers['x-admin-password'] }, store, password);
        send(res, r);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return { plugins: [react(), localApi(env.ADMIN_PASSWORD)] };
});
