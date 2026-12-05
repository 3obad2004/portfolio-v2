import { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from './content.jsx';
import { useT } from './i18n.jsx';

// "System diagnostics": a robot-style status panel whose numbers are real
// stats from the portfolio (tech used most, module counts), plus a live
// sensor trace and session uptime.

function useUptime() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const id = setInterval(() => setT(Math.floor((performance.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  return `00:${mm}:${ss}`;
}

// Oscilloscope-style trace, drawn on a canvas; paused when off screen.
function SensorTrace() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c.getContext('2d');
    let raf = 0; let visible = true; let ph = 0;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const draw = () => {
      const w = c.clientWidth, h = c.clientHeight;
      const css = getComputedStyle(document.documentElement);
      const cy = css.getPropertyValue('--cy').trim(); const am = css.getPropertyValue('--am').trim();
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = 0.25; ctx.strokeStyle = cy; ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      ctx.globalAlpha = 1;
      [[cy, 1, 0.9], [am, 0.55, 2.3]].forEach(([col, amp, f]) => {
        ctx.beginPath(); ctx.strokeStyle = col; ctx.lineWidth = 1.6;
        for (let x = 0; x <= w; x += 2) {
          const k = x / w * Math.PI * 4;
          const y = h / 2 + Math.sin(k * f + ph) * h * 0.22 * amp + Math.sin(k * 5.3 - ph * 1.7) * h * 0.06 * amp;
          if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
      ph += 0.045;
      if (visible && !still) raf = requestAnimationFrame(draw);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(draw);
    });
    io.observe(c);
    window.addEventListener('resize', size);
    draw();
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener('resize', size); };
  }, []);
  return <canvas ref={ref} className="trace" aria-hidden="true" />;
}

export function Diagnostics() {
  const { content } = useContent();
  const uptime = useUptime();
  const { t, tf } = useT();

  // How often each technology shows up across projects (stacks) and skills.
  const usage = useMemo(() => {
    const n = new Map();
    const add = (x, w) => { const k = x.trim(); if (k) n.set(k, (n.get(k) || 0) + w); };
    content.projects.forEach((p) => (p.stack || []).forEach((x) => add(x, 2)));
    content.skills.forEach((g) => (g.items || []).forEach((x) => add(x, 1)));
    const top = [...n].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const max = top[0]?.[1] || 1;
    return top.map(([name, v]) => ({ name, pct: Math.round((v / max) * 100) }));
  }, [content]);

  const modules = [
    [t('Projects'), content.projects.length],
    [t('Roles'), content.experience.length],
    [t('Skill groups'), content.skills.length],
    [t('Technologies'), new Set(content.skills.flatMap((g) => g.items || [])).size],
  ];

  return (
    <section id="diagnostics" className="section">
      <p className="label reveal">{t('Diagnostics')}</p>
      <h2 className="reveal">{t('System status')}</h2>
      <div className="diag reveal">
        <div className="diag-card diag-status">
          <p className="diag-title">{t('Status')}</p>
          <ul>
            {content.skills.slice(0, 5).map((g) => (
              <li key={g.id}><span>{tf(g, 'group')}</span><b className="ok">{t('ONLINE')}</b></li>
            ))}
          </ul>
          <p className="diag-foot">{t('Session uptime')} <b dir="ltr">{uptime}</b></p>
        </div>
        <div className="diag-card">
          <p className="diag-title">{t('Most-used tech')}</p>
          <ul className="bars">
            {usage.map((u, i) => (
              <li key={u.name} style={{ '--w': `${u.pct}%`, '--i': i }}>
                <span>{u.name}</span><i /><b>{u.pct}%</b>
              </li>
            ))}
          </ul>
        </div>
        <div className="diag-card diag-wide">
          <p className="diag-title">{t('Sensor feed')} <span className="live">● {t('LIVE')}</span></p>
          <SensorTrace />
          <div className="modules">
            {modules.map(([k, v]) => <div key={k}><b>{v}</b><span>{k}</span></div>)}
          </div>
        </div>
      </div>
    </section>
  );
}
