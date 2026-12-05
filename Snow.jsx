import React, { useEffect, useRef } from 'react';

// Falling snow over the whole page. Three depth layers (small/slow/faint far
// away, big/fast/bright up close), gentle wind sway, and the pointer pushes
// nearby flakes. Pauses when the tab is hidden; off for reduced motion.
export function Snow() {
  const ref = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const c = ref.current;
    const ctx = c.getContext('2d');
    let w = 0, h = 0, raf = 0, flakes = [], t = 0;
    const mouse = { x: -999, y: -999, vx: 0 };

    const color = () => getComputedStyle(document.documentElement).getPropertyValue('--snow').trim() || '255,255,255';
    let rgb = color();

    const make = (y) => {
      const z = Math.random(); // 0 = far, 1 = near
      return {
        x: Math.random() * w,
        y: y ?? Math.random() * h,
        r: 0.6 + z * 2.6,
        vy: 0.35 + z * 1.15,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.014,
        alpha: 0.35 + z * 0.55,
        push: 0,
      };
    };

    const resize = () => {
      // Flakes are tiny soft dots, so 1.5x resolution is plenty and much cheaper than 2x.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth; h = window.innerHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(120, Math.max(35, (w * h) / 14000)));
      if (flakes.length > count) flakes.length = count;
      while (flakes.length < count) flakes.push(make());
      for (const f of flakes) if (f.x > w + 10) f.x = Math.random() * w;
    };

    const draw = () => {
      t += 1;
      ctx.clearRect(0, 0, w, h);
      const wind = Math.sin(t * 0.002) * 0.4; // slow global gusts
      ctx.fillStyle = `rgb(${rgb})`;
      for (const f of flakes) {
        f.sway += f.swaySpeed;
        const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 110) f.push += (dx / (d || 1)) * 0.25 + mouse.vx * 0.02;
        f.push *= 0.94;
        f.x += Math.sin(f.sway) * 0.45 + wind * f.vy + f.push;
        f.y += f.vy;
        if (f.y - f.r > h) Object.assign(f, make(-10));
        if (f.x < -10) f.x = w + 10; else if (f.x > w + 10) f.x = -10;
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      mouse.vx *= 0.9;
    };

    const loop = () => { draw(); raf = requestAnimationFrame(loop); };
    const onMove = (e) => { mouse.vx = e.clientX - mouse.x; mouse.x = e.clientX; mouse.y = e.clientY; };
    const onLeave = () => { mouse.x = -999; mouse.y = -999; };
    const onTheme = () => { rgb = color(); };
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(loop); };

    resize();
    raf = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('themechange', onTheme);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('themechange', onTheme);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={ref} className="snow" aria-hidden="true" />;
}
