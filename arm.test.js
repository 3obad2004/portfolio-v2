import { describe, it, expect } from 'vitest';
import { solveArm } from './RobotArm.jsx';

// Forward kinematics with the same geometry, to check the solver.
const rad = Math.PI / 180;
function tip([a1, a2, a3]) {
  let x = 200, y = 330, a = 0;
  for (const [len, d] of [[116, a1], [104, a2], [40, a3]]) {
    a += d * rad; x += Math.sin(a) * len; y -= Math.cos(a) * len;
  }
  return { x, y };
}

describe('robot arm inverse kinematics', () => {
  it('puts the gripper on reachable targets', () => {
    for (const [tx, ty] of [[260, 150], [120, 200], [320, 260], [200, 90]]) {
      const p = tip(solveArm(tx, ty));
      expect(Math.hypot(p.x - tx, p.y - ty)).toBeLessThan(2);
    }
  });
  it('stretches toward targets that are out of reach without breaking', () => {
    const a = solveArm(2000, -500);
    a.forEach((v) => expect(Number.isFinite(v)).toBe(true));
    const p = tip(a);
    expect(p.x).toBeGreaterThan(300); // leaning the right way
  });
});
