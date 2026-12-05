import { Redis } from '@upstash/redis';
import { withMeta } from './_lib.js';
import { withSlugs } from '../utils.js';
import * as defaults from '../data.js';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

// /projects/<slug> is rewritten here (vercel.json). Serves the app's
// index.html with that project's title and description in the meta tags.
export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = `https://${host}`;
  let html;
  try {
    html = await (await fetch(`${origin}/index.html`)).text();
  } catch {
    res.statusCode = 302; res.setHeader('Location', '/'); res.end(); return;
  }
  try {
    const slug = String(req.query.slug || '');
    const saved = redis ? await redis.get('portfolio:content') : null;
    const projects = withSlugs((saved?.projects || defaults.projects).map((p, i) => ({ ...p, id: p.id || `projects-${i}` })));
    const p = projects.find((x) => x.slug === slug || x.id === slug);
    if (p) {
      html = withMeta(html, {
        title: `${p.name} | ${defaults.profile.name}`,
        description: [p.tag, p.detail].filter(Boolean).join(': '),
        url: process.env.SITE_URL ? `${process.env.SITE_URL.replace(/\/$/, '')}/projects/${p.slug}` : `${origin}/projects/${p.slug}`,
      });
    }
  } catch { /* fall back to the generic page */ }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  res.end(html);
}
