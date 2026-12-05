import { useEffect, useRef, useState } from 'react';
import { play } from './sound.js';
import { toast } from './ui.jsx';

// Pick-and-place simulation in the hero.
// - Idle: the arm swings on its own (CSS keyframes).
// - Pointer inside the hero: the arm follows it with inverse kinematics.
//   Leaving the hero freezes the arm where it is.
// - Press and hold: the gripper closes and picks up a ball it touches;
//   release to drop (or throw) it. Balls fall with gravity, bounce and roll.
//   Get them all into the basket.
// Touch: drag on the arm area (it doesn't scroll the page there).

// Geometry in SVG units. Pivots: shoulder (200,330), elbow (200,214),
// wrist (200,110); the grip point (where a ball sits) is 62 above the wrist.
const BASE = { x: 200, y: 330 };
const L1 = 116;
const L2 = 104;
const L3 = 62;
const DEG = 180 / Math.PI;
const VIEW = { x: -140, w: 680, h: 420 };
const FLOOR = 386;
const R = 10; // ball radius
const BASKET = { l: 400, r: 490, top: 300, wall: 6 };
const START_X = [-70, -38, -6, 26, 58];
const SOLIDS = [ // things balls bounce off: robot base and basket walls
  { x1: 140, x2: 260, y1: 340, y2: FLOOR },
  { x1: BASKET.l, x2: BASKET.l + BASKET.wall, y1: BASKET.top, y2: FLOOR },
  { x1: BASKET.r - BASKET.wall, x2: BASKET.r, y1: BASKET.top, y2: FLOOR },
];

// Angles in degrees, 0 = straight up, clockwise positive (CSS rotate).
// Returns the three joint rotations that put the grip point on (tx, ty).
export function solveArm(tx, ty) {
  const near = Math.abs(tx - BASE.x) < 80; // don't dig into the robot's own base
  const y = Math.min(ty, near ? BASE.y - 20 : FLOOR - R);
  const dir = Math.atan2(tx - BASE.x, -(y - BASE.y));
  const reach = Math.hypot(tx - BASE.x, y - BASE.y);
  const wd = Math.min(L1 + L2 - 1, Math.max(Math.abs(L1 - L2) + 1, reach - L3));
  const wx = BASE.x + Math.sin(dir) * wd;
  const wy = BASE.y - Math.cos(dir) * wd;
  const cosA = (L1 * L1 + wd * wd - L2 * L2) / (2 * L1 * wd);
  const cosG = (L1 * L1 + L2 * L2 - wd * wd) / (2 * L1 * L2);
  const A = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const G = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosG)));
  // Two ways to bend: pick the one that keeps the elbow higher (like a real arm, never through the floor).
  const elbowY = (sh) => BASE.y - Math.cos(sh) * L1;
  const [shoulder, elbow] = elbowY(dir - A) <= elbowY(dir + A) ? [dir - A, G] : [dir + A, -G];
  const wrist = Math.atan2(tx - wx, -(y - wy)) - (shoulder + elbow);
  const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a)) * DEG;
  return [norm(shoulder), norm(elbow), Math.max(-100, Math.min(100, norm(wrist)))];
}

// Where the grip point is for given joint angles (forward kinematics).
export function gripPoint([a1, a2, a3]) {
  let x = BASE.x, y = BASE.y, a = 0;
  for (const [len, d] of [[L1, a1], [L2, a2], [L3, a3]]) {
    a += d / DEG; x += Math.sin(a) * len; y -= Math.cos(a) * len;
  }
  return { x, y };
}

const newBalls = () => START_X.map((x, i) => ({ x, y: FLOOR - R, vx: 0, vy: 0, held: false, i }));
const inBasket = (b) => !b.held && b.x > BASKET.l + BASKET.wall && b.x < BASKET.r - BASKET.wall && b.y > BASKET.top;

// One physics step for the free balls (gravity, floor, walls, each other).
export function stepBalls(balls, dt) {
  for (const b of balls) {
    if (b.held) continue;
    b.vy += 1500 * dt;
    b.vx *= 0.998;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y > FLOOR - R) { b.y = FLOOR - R; b.vy = Math.abs(b.vy) > 60 ? -b.vy * 0.42 : 0; b.vx *= 0.9; }
    const minX = VIEW.x + R, maxX = VIEW.x + VIEW.w - R;
    if (b.x < minX) { b.x = minX; b.vx = Math.abs(b.vx) * 0.5; }
    if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx) * 0.5; }
    for (const s of SOLIDS) { // push out of boxes along the shortest way
      if (b.x + R <= s.x1 || b.x - R >= s.x2 || b.y + R <= s.y1 || b.y - R >= s.y2) continue;
      const pen = [[b.y + R - s.y1, 0, -1], [b.x + R - s.x1, -1, 0], [s.x2 - (b.x - R), 1, 0]].sort((p, q) => p[0] - q[0])[0];
      b.x += pen[1] * pen[0]; b.y += pen[2] * pen[0];
      if (pen[2]) { b.vy = -Math.abs(b.vy) * 0.35; b.vx *= 0.92; } else b.vx = pen[1] * Math.abs(b.vx) * 0.5;
    }
  }
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], c = balls[j];
      const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (!d || d >= R * 2) continue;
      const nx = dx / d, ny = dy / d, push = (R * 2 - d) / (a.held || c.held ? 1 : 2);
      if (!a.held) { a.x -= nx * push; a.y -= ny * push; }
      if (!c.held) { c.x += nx * push; c.y += ny * push; }
      const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (rel < 0) {
        const k = rel * 0.8;
        if (!a.held) { a.vx += nx * k; a.vy += ny * k; }
        if (!c.held) { c.vx -= nx * k; c.vy -= ny * k; }
      }
    }
  }
}

export function RobotArm() {
  const svg = useRef(null);
  const j1 = useRef(null); const j2 = useRef(null); const j3 = useRef(null);
  const ballEls = useRef([]);
  const balls = useRef(newBalls());
  const [score, setScore] = useState(0);

  useEffect(() => {
    const el = svg.current;
    const hero = el.closest('.hero') || el.parentElement;
    const joints = [j1.current, j2.current, j3.current]; // captured once: still valid during cleanup
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0; let last = 0; let visible = true; let dancing = 0;
    let active = false; let target = null; let pressing = false; let held = null;
    const cur = [0, 0, 0];
    let grip = gripPoint(cur); let prevGrip = grip; let done = false; let lastScore = 0;

    const toSvg = (cx, cy) => {
      const m = el.getScreenCTM();
      if (!m) return null;
      const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
      return { x: p.x, y: p.y };
    };
    const startFrom = () => joints.forEach((j, i) => { // continue from the idle pose
      const t = getComputedStyle(j).transform;
      if (t && t !== 'none') { const [a, b] = t.slice(7).split(',').map(Number); cur[i] = Math.atan2(b, a) * DEG; }
    });
    const release = () => {
      if (!held) return;
      held.held = false;
      held.vx = Math.max(-900, Math.min(900, (grip.x - prevGrip.x) * 60));
      held.vy = Math.max(-900, Math.min(900, (grip.y - prevGrip.y) * 60));
      held = null;
    };

    const frame = (now) => {
      raf = 0;
      const dt = Math.min(1 / 30, (now - (last || now)) / 1000) || 1 / 60;
      last = now;
      if (active && target && !dancing) {
        const goal = solveArm(target.x, target.y);
        const k = still ? 1 : 1 - (1 - 0.16) ** (dt * 60);
        for (let i = 0; i < 3; i++) {
          const d = ((goal[i] - cur[i] + 540) % 360) - 180; // shortest way round
          cur[i] += d * k;
          joints[i].style.transform = `rotate(${cur[i].toFixed(2)}deg)`;
        }
        prevGrip = grip; grip = gripPoint(cur);
        // Gripper closed and touching a ball: pick it up.
        if (pressing && !held) {
          held = balls.current.find((b) => Math.hypot(b.x - grip.x, b.y - grip.y) < R + 9) || null;
          if (held) { held.held = true; play('servo'); }
        }
      }
      if (held) { held.x = grip.x; held.y = grip.y; held.vx = 0; held.vy = 0; }
      stepBalls(balls.current, dt);
      balls.current.forEach((b, i) => {
        const c = ballEls.current[i];
        if (c) { c.setAttribute('cx', b.x.toFixed(1)); c.setAttribute('cy', b.y.toFixed(1)); c.classList.toggle('in', inBasket(b)); }
      });
      const n = balls.current.filter(inBasket).length;
      if (n !== lastScore) {
        if (n > lastScore && lastScore >= 0) play('tick');
        lastScore = n; setScore(n);
        if (n === balls.current.length && !done) {
          done = true; play('success'); toast('Task complete: all parts placed 🤖');
          window.dispatchEvent(new Event('robot-dance'));
        }
        if (n < balls.current.length) done = false;
      }
      if (visible) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };

    const inside = (e) => hero.contains(e.target) && !e.target.closest?.('a, button, input, textarea, .dock');
    const onMove = (e) => {
      if (!inside(e)) return; // outside the hero: the arm stays where it is
      const p = toSvg(e.clientX, e.clientY);
      if (!p) return;
      if (!active) { startFrom(); active = true; el.classList.add('ik'); }
      target = p; kick();
    };
    const onDown = (e) => {
      if (e.button > 0 || !inside(e)) return;
      onMove(e);
      pressing = true; el.classList.add('grab');
    };
    const onUp = () => {
      if (!pressing) return;
      pressing = false; el.classList.remove('grab');
      release();
    };
    const onDance = () => {
      release(); pressing = false;
      el.classList.remove('grab', 'ik'); joints.forEach((j) => { j.style.transform = ''; });
      el.classList.add('dance'); active = false;
      clearTimeout(dancing);
      dancing = setTimeout(() => { el.classList.remove('dance'); dancing = 0; }, 5200);
    };
    const onReset = () => { release(); balls.current = newBalls(); lastScore = -1; done = false; kick(); };

    const io = new IntersectionObserver(([e]) => { // pause when scrolled away
      visible = e.isIntersecting;
      if (visible) { last = 0; kick(); } else { cancelAnimationFrame(raf); raf = 0; }
    });
    io.observe(el);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    window.addEventListener('robot-dance', onDance);
    window.addEventListener('arm-reset', onReset);
    kick();
    return () => {
      // Only stop timers and listeners here: the SVG may already be gone.
      cancelAnimationFrame(raf); clearTimeout(dancing); io.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('robot-dance', onDance);
      window.removeEventListener('arm-reset', onReset);
    };
  }, []);

  return (
    <div className="sim">
      <svg ref={svg} className="arm" viewBox={`${VIEW.x} 0 ${VIEW.w} ${VIEW.h}`}
        role="img" aria-label="Robot arm simulation: move the pointer to control the arm, hold to grab a ball and drop it into the basket">
        <defs>
          <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1e293b" /><stop offset="1" stopColor="#0f172a" />
          </linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <ellipse cx="200" cy="394" rx="300" ry="14" fill="rgba(34,211,238,.07)" />
        <g className="arm-track">
          <rect x={VIEW.x + 10} y={FLOOR - 2} width={VIEW.w - 20} height="4" rx="2" fill="#164e63" />
          {Array.from({ length: 16 }, (_, i) => <rect key={i} className="tick" x={VIEW.x + 22 + i * 40} y={FLOOR + 2} width="14" height="3" fill="#22d3ee" />)}
        </g>

        {/* basket */}
        <g className="basket">
          <rect x={BASKET.l} y={BASKET.top} width={BASKET.r - BASKET.l} height={FLOOR - BASKET.top} rx="4" fill="rgba(34,211,238,.06)" />
          {[1, 2, 3, 4, 5, 6].map((i) => <line key={i} x1={BASKET.l + i * 13} y1={BASKET.top + 4} x2={BASKET.l + i * 13} y2={FLOOR} />)}
          {[1, 2, 3].map((i) => <line key={`h${i}`} x1={BASKET.l} y1={BASKET.top + i * 21} x2={BASKET.r} y2={BASKET.top + i * 21} />)}
          <rect x={BASKET.l} y={BASKET.top} width={BASKET.wall} height={FLOOR - BASKET.top} rx="2" className="wall" />
          <rect x={BASKET.r - BASKET.wall} y={BASKET.top} width={BASKET.wall} height={FLOOR - BASKET.top} rx="2" className="wall" />
          <text x={(BASKET.l + BASKET.r) / 2} y={BASKET.top - 12} textAnchor="middle" className="basket-label">DROP ZONE</text>
        </g>

        <rect x="140" y="340" width="120" height="46" rx="10" fill="url(#metal)" stroke="#22d3ee" strokeOpacity=".5" />
        <circle cx="165" cy="363" r="4" fill="#fbbf24" className="blink" />
        <rect x="182" y="358" width="50" height="4" rx="2" fill="#22d3ee" opacity=".6" />
        <g className="j1" ref={j1}>
          <rect x="186" y="214" width="28" height="126" rx="12" fill="url(#metal)" stroke="#22d3ee" strokeOpacity=".7" />
          <line x1="200" y1="228" x2="200" y2="326" stroke="#22d3ee" strokeOpacity=".35" strokeDasharray="4 6" />
          <circle cx="200" cy="330" r="16" fill="#0b1220" stroke="#22d3ee" strokeWidth="2" filter="url(#glow)" />
          <g className="j2" ref={j2}>
            <rect x="188" y="110" width="24" height="108" rx="11" fill="url(#metal)" stroke="#67e8f9" strokeOpacity=".7" />
            <circle cx="200" cy="214" r="14" fill="#0b1220" stroke="#fbbf24" strokeWidth="2" filter="url(#glow)" />
            <g className="j3" ref={j3}>
              <rect x="192" y="70" width="16" height="44" rx="7" fill="url(#metal)" stroke="#67e8f9" strokeOpacity=".7" />
              <circle cx="200" cy="110" r="10" fill="#0b1220" stroke="#22d3ee" strokeWidth="2" />
              <g className="grip">
                <path className="claw l" d="M200 72 L184 50 L190 44 L204 66 Z" fill="#22d3ee" />
                <path className="claw r" d="M200 72 L216 50 L210 44 L196 66 Z" fill="#22d3ee" />
              </g>
            </g>
          </g>
        </g>

        {/* balls (drawn last so a held ball sits in front of the claws) */}
        {START_X.map((x, i) => (
          <circle key={i} ref={(n) => { ballEls.current[i] = n; }} cx={x} cy={FLOOR - R} r={R}
            className={`ball b${i % 3}`} filter="url(#glow)" />
        ))}
        <g className="scan"><rect x={VIEW.x + 10} y="30" width={VIEW.w - 20} height="2" fill="#22d3ee" opacity=".22" /></g>
      </svg>
      <div className="sim-hud">
        <span><b>{score}</b>/{START_X.length} in basket</span>
        <span className="sim-hint">Hold to grab · release to drop</span>
        <button className="sim-reset" onClick={() => window.dispatchEvent(new Event('arm-reset'))} aria-label="Reset the simulation">↺ Reset</button>
      </div>
    </div>
  );
}
