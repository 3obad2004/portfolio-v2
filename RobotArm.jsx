import { useEffect, useRef } from 'react';
import { play } from './sound.js';

// Three-joint robot arm. Idle: each joint swings on its own (CSS keyframes).
// When the pointer moves, the arm follows it with inverse kinematics (the
// gripper reaches for the cursor); clicking closes the gripper. After a few
// seconds without movement it goes back to the idle loop.
// "robot-dance" (terminal / easter egg) makes it dance for a few seconds.

// Pivots in SVG units (see the drawing below): shoulder, elbow, wrist, gripper.
const BASE = { x: 200, y: 330 };
const L1 = 116; // shoulder -> elbow (330 -> 214)
const L2 = 104; // elbow -> wrist   (214 -> 110)
const L3 = 40; //  wrist -> gripper (110 -> 70)
const IDLE_MS = 2500;
const DEG = 180 / Math.PI;

// Angles are in degrees, 0 = pointing straight up, clockwise positive
// (same convention as CSS rotate). Returns the three joint rotations.
export function solveArm(tx, ty) {
  // Keep the target above the floor and inside the reachable ring.
  const y = Math.min(ty, BASE.y - 20);
  const dir = Math.atan2(tx - BASE.x, -(y - BASE.y)); // direction base -> target
  const reach = Math.hypot(tx - BASE.x, y - BASE.y);
  // Put the wrist one gripper-length short of the target, along that line.
  const wd = Math.min(L1 + L2 - 1, Math.max(Math.abs(L1 - L2) + 1, reach - L3));
  const wx = BASE.x + Math.sin(dir) * wd;
  const wy = BASE.y - Math.cos(dir) * wd;
  const cosA = (L1 * L1 + wd * wd - L2 * L2) / (2 * L1 * wd);
  const cosG = (L1 * L1 + L2 * L2 - wd * wd) / (2 * L1 * L2);
  const shoulder = dir - Math.acos(Math.max(-1, Math.min(1, cosA)));
  const elbow = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosG)));
  const toTarget = Math.atan2(tx - wx, -(y - wy)); // gripper looks at the target
  const wrist = toTarget - (shoulder + elbow);
  const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a)) * DEG;
  return [norm(shoulder), norm(elbow), Math.max(-80, Math.min(80, norm(wrist)))];
}

export function RobotArm() {
  const svg = useRef(null);
  const joints = [useRef(null), useRef(null), useRef(null)];

  useEffect(() => {
    const el = svg.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0; let idleTimer = 0; let danceTimer = 0;
    let target = null; // SVG point to reach
    const cur = [0, 0, 0]; let active = false;

    const toSvg = (cx, cy) => {
      const m = el.getScreenCTM();
      if (!m) return null;
      const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
      return { x: p.x, y: p.y };
    };
    const startFrom = () => joints.forEach((j, i) => {
      // Start the IK from wherever the idle animation currently has the joint.
      const t = getComputedStyle(j.current).transform;
      if (t && t !== 'none') { const [a, b] = t.slice(7).split(',').map(Number); cur[i] = Math.atan2(b, a) * DEG; }
    });
    const stop = () => {
      active = false; target = null; cancelAnimationFrame(raf); raf = 0;
      el.classList.remove('ik');
      joints.forEach((j) => { j.current.style.transform = ''; });
    };
    const frame = () => {
      if (!target) { raf = 0; return; }
      const goal = solveArm(target.x, target.y);
      for (let i = 0; i < 3; i++) {
        let d = goal[i] - cur[i];
        d = ((d + 540) % 360) - 180; // shortest way round
        cur[i] += d * 0.14;
        joints[i].current.style.transform = `rotate(${cur[i].toFixed(2)}deg)`;
      }
      raf = requestAnimationFrame(frame);
    };
    const onMove = (e) => {
      if (el.classList.contains('dance')) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return; // arm not on screen
      const p = toSvg(e.clientX, e.clientY);
      if (!p) return;
      if (!active) { startFrom(); active = true; el.classList.add('ik'); }
      target = p;
      if (!raf) raf = requestAnimationFrame(frame);
      clearTimeout(idleTimer);
      idleTimer = setTimeout(stop, IDLE_MS);
    };
    const onDown = (e) => {
      if (!active || e.button > 0) return;
      el.classList.add('grab'); play('servo');
    };
    const onUp = () => el.classList.remove('grab');
    const onDance = () => {
      stop(); clearTimeout(danceTimer);
      el.classList.add('dance');
      danceTimer = setTimeout(() => el.classList.remove('dance'), 5200);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('robot-dance', onDance);
    return () => {
      stop(); clearTimeout(idleTimer); clearTimeout(danceTimer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('robot-dance', onDance);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- refs are stable

  return (
    <svg ref={svg} className="arm" viewBox="0 0 400 420" role="img" aria-label="Robotic arm that follows your cursor and picks up a glowing part">
      <defs>
        <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e293b" /><stop offset="1" stopColor="#0f172a" />
        </linearGradient>
        <filter id="glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <ellipse cx="200" cy="392" rx="150" ry="14" fill="rgba(34,211,238,.08)" />
      <g className="arm-track">
        <rect x="40" y="384" width="320" height="4" rx="2" fill="#164e63" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} className="tick" x={52 + i * 40} y="388" width="14" height="3" fill="#22d3ee" />)}
      </g>
      <rect x="140" y="340" width="120" height="46" rx="10" fill="url(#metal)" stroke="#22d3ee" strokeOpacity=".5" />
      <circle cx="165" cy="363" r="4" fill="#fbbf24" className="blink" />
      <rect x="182" y="358" width="50" height="4" rx="2" fill="#22d3ee" opacity=".6" />
      <g className="j1" ref={joints[0]}>
        <rect x="186" y="214" width="28" height="126" rx="12" fill="url(#metal)" stroke="#22d3ee" strokeOpacity=".7" />
        <line x1="200" y1="228" x2="200" y2="326" stroke="#22d3ee" strokeOpacity=".35" strokeDasharray="4 6" />
        <circle cx="200" cy="330" r="16" fill="#0b1220" stroke="#22d3ee" strokeWidth="2" filter="url(#glow)" />
        <g className="j2" ref={joints[1]}>
          <rect x="188" y="110" width="24" height="108" rx="11" fill="url(#metal)" stroke="#67e8f9" strokeOpacity=".7" />
          <circle cx="200" cy="214" r="14" fill="#0b1220" stroke="#fbbf24" strokeWidth="2" filter="url(#glow)" />
          <g className="j3" ref={joints[2]}>
            <rect x="192" y="70" width="16" height="44" rx="7" fill="url(#metal)" stroke="#67e8f9" strokeOpacity=".7" />
            <circle cx="200" cy="110" r="10" fill="#0b1220" stroke="#22d3ee" strokeWidth="2" />
            <g className="grip">
              <path className="claw l" d="M200 72 L188 52 L194 46 L204 66 Z" fill="#22d3ee" />
              <path className="claw r" d="M200 72 L212 52 L206 46 L196 66 Z" fill="#22d3ee" />
            </g>
            <circle cx="200" cy="48" r="5" fill="#fbbf24" filter="url(#glow)" className="part" />
          </g>
        </g>
      </g>
      <g className="scan"><rect x="40" y="30" width="320" height="2" fill="#22d3ee" opacity=".25" /></g>
    </svg>
  );
}
