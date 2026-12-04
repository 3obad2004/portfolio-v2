import React from 'react';

const steps = ['Sense', 'Detect', 'Reason', 'Decide', 'Act'];

// Automation flow: packets travel along a line through five stages.
export function Pipeline() {
  return (
    <div className="pipe" role="img" aria-label="Pipeline: sense, detect, reason, decide, act">
      <div className="pipe-line"><span className="packet p1" /><span className="packet p2" /><span className="packet p3" /></div>
      <ol>
        {steps.map((s, i) => (
          <li key={s} style={{ '--i': i }}>
            <span className="node" />
            <b>{s}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
