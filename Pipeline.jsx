import React from 'react';

// Automation flow: packets travel along a line through the stages.
export function Pipeline({ steps }) {
  return (
    <div className="pipe" role="img" aria-label={`Pipeline: ${steps.join(', ')}`} style={{ '--n': steps.length }}>
      <div className="pipe-line"><span className="packet p1" /><span className="packet p2" /><span className="packet p3" /></div>
      <ol>
        {steps.map((s, i) => (
          <li key={`${i}-${s}`} style={{ '--i': i }}>
            <span className="node" />
            <b>{s}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
