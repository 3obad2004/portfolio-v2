import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from './ui.jsx';
import { play } from './sound.js';

// Robot "targeting" cursor: a dot at the pointer, a reticle that follows with
// a little lag and a live coordinate readout. Over links, buttons and cards the
// reticle snaps around the element and shows LOCK. Mouse/trackpad only; phones
// and touch screens keep their normal behaviour. Can be turned off (remembered).

const TARGETS = 'a, button, [role="button"], [role="option"], summary, .card, .skill, .edu > div';
const TEXT = 'input, textarea, select, [contenteditable="true"]';
const IDLE = 34; // reticle size when not locked
const PAD = 8; // gap around a locked element

const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const cursorOn = () => localStorage.getItem('cursor') !== 'off';

export function toggleCursor() {
  localStorage.setItem('cursor', cursorOn() ? 'off' : 'on');
  window.dispatchEvent(new Event('cursorchange'));
}

// What to call the locked element in the readout.
function labelOf(el) {
  const t = el.getAttribute('aria-label') || el.querySelector('h3, h4')?.textContent || el.textContent || '';
  const s = t.replace(/\s+/g, ' ').trim();
  return s.length > 22 ? `${s.slice(0, 21)}…` : s;
}

export function Cursor() {
  const [enabled, setEnabled] = useState(() => finePointer() && cursorOn());
  const dot = useRef(null);
  const ring = useRef(null);
  const hud = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const f = () => setEnabled(mq.matches && cursorOn());
    mq.addEventListener('change', f);
    window.addEventListener('cursorchange', f);
    return () => { mq.removeEventListener('change', f); window.removeEventListener('cursorchange', f); };
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const root = document.documentElement;
    root.classList.add('has-cursor');
    const still = reducedMotion();

    const m = { x: innerWidth / 2, y: innerHeight / 2 }; // pointer
    const r = { x: m.x, y: m.y, w: IDLE, h: IDLE }; // reticle (smoothed)
    let target = null; let label = ''; let seen = false; let down = false;
    let raf = 0; let last = performance.now();

    const show = (v) => [dot, ring, hud].forEach((x) => x.current?.classList.toggle('off', !v));
    show(false);

    const onMove = (e) => {
      m.x = e.clientX; m.y = e.clientY;
      if (!seen) { seen = true; r.x = m.x; r.y = m.y; show(true); }
      const el = e.target instanceof Element ? e.target : null;
      const overText = !!el?.closest(TEXT);
      ring.current.classList.toggle('text', overText);
      let t = overText ? null : el?.closest(TARGETS) || null;
      if (t?.classList.contains('stretch')) t = t.closest('.card'); // card title link covers the card
      if (t !== target) {
        target = t;
        label = t ? labelOf(t) : '';
        if (t) play('tick');
        ring.current.classList.toggle('lock', !!t);
        hud.current.classList.toggle('lock', !!t);
      }
    };
    const onDown = (e) => {
      down = true; ring.current.classList.add('press');
      if (still) return;
      const p = document.createElement('span');
      p.className = 'cur-ripple';
      p.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      p.addEventListener('animationend', () => p.remove());
      document.body.appendChild(p);
    };
    const onUp = () => { down = false; ring.current?.classList.remove('press'); };
    const onLeave = () => { seen = false; show(false); };

    const frame = (now) => {
      const dt = Math.min(64, now - last); last = now;
      // A locked element may move (scroll, animations), so measure it every frame.
      if (target && !target.isConnected) { target = null; ring.current.classList.remove('lock'); hud.current.classList.remove('lock'); }
      let tx = m.x, ty = m.y, tw = IDLE, th = IDLE;
      if (target) {
        const b = target.getBoundingClientRect();
        tx = b.left + b.width / 2; ty = b.top + b.height / 2; tw = b.width + PAD * 2; th = b.height + PAD * 2;
      }
      if (down) { tw *= 0.86; th *= 0.86; }
      const k = still ? 1 : 1 - (1 - 0.24) ** (dt / 16.7); // same feel at any frame rate
      r.x += (tx - r.x) * k; r.y += (ty - r.y) * k; r.w += (tw - r.w) * k; r.h += (th - r.h) * k;

      dot.current.style.transform = `translate(${m.x}px, ${m.y}px)`;
      const s = ring.current.style;
      s.width = `${r.w}px`; s.height = `${r.h}px`;
      s.transform = `translate(${r.x - r.w / 2}px, ${r.y - r.h / 2}px)`;
      hud.current.style.transform = `translate(${m.x + 16}px, ${m.y + 18}px)`;
      hud.current.textContent = target
        ? `◎ LOCK · ${label}`
        : `X ${String(Math.round(m.x)).padStart(4, '0')}  Y ${String(Math.round(m.y)).padStart(4, '0')}`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove('has-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div className="cursor" aria-hidden="true">
      <div ref={ring} className="cur-ring off">
        <div className="cur-frame">
          <i className="c tl" /><i className="c tr" /><i className="c bl" /><i className="c br" />
          <i className="tick t" /><i className="tick b" /><i className="tick l" /><i className="tick r" />
        </div>
      </div>
      <div ref={dot} className="cur-dot off" />
      <div ref={hud} className="cur-hud off" />
    </div>
  );
}
