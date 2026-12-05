import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { m, AnimatePresence } from 'motion/react';

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Theme ---------- */
export const getTheme = () => document.documentElement.dataset.theme || 'dark';

// Switch theme with a circular reveal that starts from the click point.
export function toggleTheme(e) {
  const next = getTheme() === 'dark' ? 'light' : 'dark';
  const root = document.documentElement;
  const apply = () => {
    root.dataset.theme = next;
    // Browser UI color on mobile (address bar) follows the chosen theme.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'light' ? '#f4f7fb' : '#070b14');
    localStorage.setItem('theme', next);
    window.dispatchEvent(new Event('themechange'));
  };
  if (!document.startViewTransition || reducedMotion()) return apply();
  const x = e?.clientX ?? window.innerWidth / 2;
  const y = e?.clientY ?? 0;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.dataset.vt = 'theme';
  const t = document.startViewTransition(apply);
  t.ready.then(() => root.animate(
    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
    { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
  ));
  t.finished.finally(() => { delete root.dataset.vt; });
}

export function useTheme() {
  const [theme, setTheme] = useState(getTheme);
  useEffect(() => {
    const on = () => setTheme(getTheme());
    window.addEventListener('themechange', on);
    return () => window.removeEventListener('themechange', on);
  }, []);
  return theme;
}

export function ThemeToggle() {
  const theme = useTheme();
  return (
    <button className="icon-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title="Toggle theme">
      <svg className="theme-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <mask id="moon-cut">
          <rect width="24" height="24" fill="#fff" />
          <circle className="moon-mask" cx="17" cy="7" r="6" fill="#000" />
        </mask>
        <circle className="core" cx="12" cy="12" r="5" fill="currentColor" stroke="none" mask="url(#moon-cut)" />
        <g className="sun-rays">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="12" y1="2.5" x2="12" y2="4.5" transform={`rotate(${a} 12 12)`} />
          ))}
        </g>
      </svg>
    </button>
  );
}

/* ---------- Snow on/off (remembered) ---------- */
// Default: on for desktops, off for phones / weak devices / data-saver.
// An explicit choice from the visitor always wins.
const lowPower = () => window.matchMedia('(pointer: coarse)').matches
  || (navigator.hardwareConcurrency || 8) <= 4
  || navigator.connection?.saveData === true;
const snowOn = () => {
  const saved = localStorage.getItem('snow');
  return saved ? saved === 'on' : !lowPower();
};
export function toggleSnow() {
  localStorage.setItem('snow', snowOn() ? 'off' : 'on');
  window.dispatchEvent(new Event('snowchange'));
}
export function useSnowEnabled() {
  const [on, setOn] = useState(snowOn);
  useEffect(() => {
    const f = () => setOn(snowOn());
    window.addEventListener('snowchange', f);
    return () => window.removeEventListener('snowchange', f);
  }, []);
  return on;
}
export function SnowToggle() {
  const on = useSnowEnabled();
  return (
    <button className={`icon-btn snow-btn${on ? ' on' : ''}`} onClick={toggleSnow} aria-pressed={on} aria-label={on ? 'Turn snow off' : 'Turn snow on'} title={on ? 'Snow: on' : 'Snow: off'}>
      <Icons.snow />
    </button>
  );
}

/* ---------- Focus trap (dialogs) ---------- */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Keeps Tab / Shift+Tab inside the dialog while it's open, and gives focus
// back to whatever had it before once the dialog closes.
export function useFocusTrap(ref, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const prev = document.activeElement;
    const el = ref.current; // the dialog node; it stays mounted until after cleanup
    const onKey = (e) => {
      if (e.key !== 'Tab' || !el) return;
      const items = [...el.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      if (!el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      // Only restore if focus is still in this dialog (or lost), so we don't
      // steal it from something that opened next (e.g. palette -> edit form).
      const here = document.activeElement;
      if ((here === document.body || here === null || (el && el.contains(here))) && prev?.isConnected) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [active, ref]);
}

/* ---------- Toast ---------- */
export const toast = (msg) => window.dispatchEvent(new CustomEvent('toast', { detail: msg }));

export function Toaster() {
  const [t, setT] = useState(null);
  useEffect(() => {
    let timer;
    const on = (e) => { setT({ msg: e.detail, k: Date.now() }); clearTimeout(timer); timer = setTimeout(() => setT(null), 2200); };
    window.addEventListener('toast', on);
    return () => { window.removeEventListener('toast', on); clearTimeout(timer); };
  }, []);
  return t ? <div key={t.k} className="toast" role="status">{t.msg}</div> : null;
}

export async function copyText(text, label = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(`${label} ✓`); } catch { toast('Copy failed'); }
}

// Native share sheet on phones (WhatsApp, LinkedIn, ...); copies the link elsewhere.
export async function shareLink({ title, text, url = window.location.href }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  copyText(url, 'Link copied');
}

/* ---------- Back to top ---------- */
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > window.innerHeight * 1.2);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <AnimatePresence>
      {show && (
        <m.button
          className="to-top" aria-label="Back to top" title="Back to top"
          initial={{ opacity: 0, scale: 0.6, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.6, y: 12 }}
          whileTap={{ scale: 0.88 }}
          onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' })}
        >
          <Icons.up />
        </m.button>
      )}
    </AnimatePresence>
  );
}

/* ---------- Motion helpers ---------- */

// Word-by-word heading reveal (animates when an ancestor gets .in).
export function SplitText({ text, now }) {
  const words = String(text).split(' ');
  return (
    <span className={`split${now ? ' now' : ''}`} aria-label={text}>
      {words.map((w, i) => (
        <React.Fragment key={i}>
          {i > 0 && ' '}
          <span className="w" aria-hidden="true"><span style={{ '--i': i }}>{w}</span></span>
        </React.Fragment>
      ))}
    </span>
  );
}

// Number that counts up the first time it scrolls into view.
export function CountUp({ value, from = 0, duration = 1300 }) {
  const ref = useRef(null);
  const [n, setN] = useState(() => (reducedMotion() ? value : from));
  useEffect(() => {
    if (reducedMotion()) { setN(value); return undefined; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / duration);
        setN(Math.round(from + (value - from) * (1 - (1 - p) ** 3)));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, from, duration]);
  return <b ref={ref}>{n}</b>;
}

// One global listener: feeds cursor position to .spot elements (glow) and .tilt cards (3D tilt).
export function useSpotlight() {
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const on = (e) => {
      const el = e.target.closest?.('.spot');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      el.style.setProperty('--mx', `${x}px`);
      el.style.setProperty('--my', `${y}px`);
      if (el.classList.contains('tilt')) {
        el.style.setProperty('--ry', `${((x / r.width) - 0.5) * 7}deg`);
        el.style.setProperty('--rx', `${(0.5 - (y / r.height)) * 7}deg`);
      }
    };
    window.addEventListener('pointermove', on, { passive: true });
    return () => window.removeEventListener('pointermove', on);
  }, []);
}

// 0..1 scroll progress of the whole page.
export function useScrollProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setP(max > 0 ? window.scrollY / max : 0);
      });
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, []);
  return p;
}

export function ScrollProgress() {
  const p = useScrollProgress();
  return <div className="progress" style={{ transform: `scaleX(${p})` }} aria-hidden="true" />;
}

/* ---------- Icons ---------- */
const I = (d) => (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>{d}</svg>
);
export const Icons = {
  home: I(<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></>),
  projects: I(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>),
  experience: I(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>),
  skills: I(<><path d="m8 6-6 6 6 6" /><path d="m16 6 6 6-6 6" /></>),
  contact: I(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),
  search: I(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>),
  theme: I(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>),
  copy: I(<><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></>),
  link: I(<><path d="M7 17 17 7" /><path d="M8 7h9v9" /></>),
  snow: I(<><path d="M12 2v20M4.9 7l14.2 10M4.9 17 19.1 7" /><path d="m9.5 3.5 2.5 2 2.5-2M9.5 20.5l2.5-2 2.5 2M3.6 10.2l3.4.8-1.2 3M20.4 13.8l-3.4-.8 1.2-3M3.6 13.8l3.4-.8-1.2-3M20.4 10.2l-3.4.8 1.2 3" /></>),
  share: I(<><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></>),
  cursor: I(<><circle cx="12" cy="12" r="2" /><path d="M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4" /></>),
  download: I(<><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></>),
  print: I(<><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></>),
  scan: I(<><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" /><path d="M7 12h10" /></>),
  terminal: I(<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m6 9 3 3-3 3M12 15h6" /></>),
  inbox: I(<><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1Z" /></>),
  send: I(<><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>),
  cv: I(<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>),
  globe: I(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>),
  sound: I(<><path d="M11 5 6 9H2v6h4l5 4Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></>),
  whatsapp: I(<><path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.4Z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1a4 4 0 0 1-2-2l1-1-1-2Z" /></>),
  facebook: I(<path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H6.5v3.5H9V21h3.5v-8.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15Z" />),
  bot: I(<><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4M9 13h.01M15 13h.01M9 17h6" /><circle cx="12" cy="3" r="1" /></>),
  up: I(<><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></>),
  left: I(<path d="m15 18-6-6 6-6" />),
  right: I(<path d="m9 18 6-6-6-6" />),
  close: I(<path d="M18 6 6 18M6 6l12 12" />),
  exit: I(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>),
};

/* ---------- Command palette (Ctrl/Cmd + K) ---------- */
export const openPalette = () => window.dispatchEvent(new Event('open-palette'));

export function CommandPalette({ commands }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const boxRef = useRef(null);
  useFocusTrap(boxRef, open);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('open-palette', onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('open-palette', onOpen); };
  }, []);

  useEffect(() => { if (open) { setQ(''); setSel(0); } }, [open]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? commands.filter((c) => `${c.label} ${c.group}`.toLowerCase().includes(s)) : commands;
  }, [q, commands]);

  const run = (c, e) => { flushSync(() => setOpen(false)); c.run(e); };
  const onKey = (e) => {
    if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((i) => Math.min(list.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' && list[sel]) { e.preventDefault(); run(list[sel]); }
  };

  let lastGroup = null;
  return (
    <AnimatePresence>
      {open && (
    <m.div
      key="pal" className="pal-bg"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
    >
      <m.div
        ref={boxRef}
        className="pal" role="dialog" aria-modal="true" aria-label="Command palette"
        initial={{ opacity: 0, y: -14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      >
        <input
          autoFocus placeholder="Type a command or search..." value={q}
          onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={onKey}
          role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list"
          aria-activedescendant={list[sel] ? `pal-opt-${sel}` : undefined} aria-label="Search commands"
        />
        <ul role="listbox" id="pal-list" aria-label="Commands">
          {list.length === 0 && <li className="group" role="presentation">No results</li>}
          {list.map((c, i) => {
            const head = c.group !== lastGroup ? (lastGroup = c.group) : null;
            const Ic = Icons[c.icon] || Icons.link;
            return (
              <React.Fragment key={c.label}>
                {head && <li className="group" role="presentation">{head}</li>}
                <li id={`pal-opt-${i}`} role="option" aria-selected={i === sel} className={i === sel ? 'on' : ''} onMouseEnter={() => setSel(i)} onClick={(e) => run(c, e)}>
                  {i === sel && <m.span layoutId="pal-sel" className="pal-sel" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  <Ic />{c.label}{c.hint && <kbd>{c.hint}</kbd>}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
        <div className="pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Enter</kbd> run</span><span><kbd>Esc</kbd> close</span></div>
      </m.div>
    </m.div>
      )}
    </AnimatePresence>
  );
}
