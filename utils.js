// Small pure helpers (no React), shared by the UI and covered by tests.

// Only allow safe link schemes in hrefs (blocks javascript: and friends).
export function safeUrl(u) {
  return /^(https?:|mailto:)/i.test(u || '') ? u : undefined;
}

// "React, react , Flask," -> ["React", "Flask"]: trims, drops empties and
// case-insensitive duplicates (first spelling wins).
export function uniqueList(text) {
  const seen = new Set();
  return String(text).split(',').map((x) => x.trim()).filter((x) => {
    const k = x.toLowerCase();
    if (!x || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// "Computer Vision Pipeline" -> "computer-vision-pipeline" (for shareable URLs).
export function slugify(text) {
  return String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-+|-+$/g, '');
}

// Gives every project a unique, readable slug; a repeated name gets "-2", "-3"...
export function withSlugs(list) {
  const used = new Set();
  return list.map((p) => {
    const base = slugify(p.name) || String(p.id);
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    used.add(slug);
    return { ...p, slug };
  });
}

// "+20 103 286 4266" / "01032864266" -> "https://wa.me/201032864266"
// (Egyptian local numbers starting with 0 get the +20 country code).
export function whatsappUrl(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = `20${d.slice(1)}`;
  return d.length >= 10 ? `https://wa.me/${d}` : undefined;
}

// Project images/videos: https links or files in /public/media only.
export function safeMedia(u) {
  const s = String(u || '').trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(s) || /^\/media\/(?!.*\.\.)[\w\-./]+$/.test(s) ? s : undefined;
}
export const isVideo = (u) => /\.(mp4|webm|mov)(\?|#|$)/i.test(u || '');
