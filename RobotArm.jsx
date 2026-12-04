import React from 'react';

// Three-joint robot arm. Each joint is a nested group rotating around its own pivot (CSS keyframes).
export function RobotArm() {
  return (
    <svg className="arm" viewBox="0 0 400 420" role="img" aria-label="Animated robotic arm picking up a glowing part">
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
      <g className="j1">
        <rect x="186" y="214" width="28" height="126" rx="12" fill="url(#metal)" stroke="#22d3ee" strokeOpacity=".7" />
        <line x1="200" y1="228" x2="200" y2="326" stroke="#22d3ee" strokeOpacity=".35" strokeDasharray="4 6" />
        <circle cx="200" cy="330" r="16" fill="#0b1220" stroke="#22d3ee" strokeWidth="2" filter="url(#glow)" />
        <g className="j2">
          <rect x="188" y="110" width="24" height="108" rx="11" fill="url(#metal)" stroke="#67e8f9" strokeOpacity=".7" />
          <circle cx="200" cy="214" r="14" fill="#0b1220" stroke="#fbbf24" strokeWidth="2" filter="url(#glow)" />
          <g className="j3">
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
