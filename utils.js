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
