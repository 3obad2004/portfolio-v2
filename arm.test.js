import { describe, it, expect } from 'vitest';
import { solveArm, gripPoint, stepBalls } from './RobotArm.jsx';

const run = (balls, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) stepBalls(balls, 1 / 60); };

describe('robot arm inverse kinematics', () => {
  it('puts the grip point on reachable targets', () => {
    for (const [tx, ty] of [[260, 150], [120, 200], [320, 260], [200, 90], [-40, 376], [445, 280]]) {
      const p = gripPoint(solveArm(tx, ty));
      expect(Math.hypot(p.x - tx, p.y - ty)).toBeLessThan(2);
    }
  });
  it('reaches every starting ball and the basket', () => {
    for (const [tx, ty] of [[-70, 376], [58, 376], [445, 290]]) {
      const p = gripPoint(solveArm(tx, ty));
      expect(Math.hypot(p.x - tx, p.y - ty)).toBeLessThan(2);
    }
  });
  it('keeps the elbow above the floor on both sides', () => {
    for (const tx of [-70, -6, 58, 330, 445]) {
      const [a1] = solveArm(tx, 376);
      const elbowY = 330 - Math.cos(a1 * Math.PI / 180) * 116;
      expect(elbowY).toBeLessThan(330);
    }
  });
  it('stretches toward out-of-reach targets without breaking', () => {
    const a = solveArm(2000, -500);
    a.forEach((v) => expect(Number.isFinite(v)).toBe(true));
    expect(gripPoint(a).x).toBeGreaterThan(300);
  });
});

describe('ball physics', () => {
  it('a dropped ball falls and comes to rest on the floor', () => {
    const balls = [{ x: 0, y: 100, vx: 0, vy: 0, held: false }];
    run(balls, 3);
    expect(balls[0].y).toBeCloseTo(376, 0);
    expect(Math.abs(balls[0].vy)).toBeLessThan(1);
  });
  it('a ball dropped over the basket stays inside it', () => {
    const balls = [{ x: 445, y: 250, vx: 0, vy: 0, held: false }];
    run(balls, 3);
    expect(balls[0].x).toBeGreaterThan(406);
    expect(balls[0].x).toBeLessThan(484);
    expect(balls[0].y).toBeCloseTo(376, 0);
  });
  it('a ball hitting the basket wall from outside bounces off', () => {
    const balls = [{ x: 370, y: 376, vx: 300, vy: 0, held: false }];
    run(balls, 1);
    expect(balls[0].x).toBeLessThan(400);
  });
  it('balls do not overlap each other', () => {
    const balls = [{ x: 0, y: 376, vx: 0, vy: 0, held: false }, { x: 5, y: 300, vx: 0, vy: 0, held: false }];
    run(balls, 3);
    expect(Math.hypot(balls[0].x - balls[1].x, balls[0].y - balls[1].y)).toBeGreaterThan(19);
  });
});
