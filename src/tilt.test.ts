import { expect, test } from 'vitest';
import { lean, surface } from './tilt';

const deg = (r: number) => Math.round((r * 180) / Math.PI) + 0;

test('level is level: upright, propped up, or flat on the counter', () => {
  for (const beta of [90, 60, 30, 0]) expect(deg(lean(beta, 0, 0))).toBe(0);
});

test('right side down leans right, left side down leans left, all the way round', () => {
  expect(lean(40, 15, 0)).toBeGreaterThan(0.1);
  expect(lean(40, -15, 0)).toBeCloseTo(-lean(40, 15, 0));
  // On its right side, on its left, and on its head.
  expect(deg(lean(0, 90, 0))).toBe(90);
  expect(deg(lean(0, -90, 0))).toBe(-90);
  expect(Math.abs(deg(lean(-90, 0, 0)))).toBe(180);
  // Lying on the counter, near enough to flat.
  expect(Math.abs(deg(lean(1, 2, 0)))).toBeLessThan(6);
  expect(Math.abs(deg(lean(-2, 1, 0)))).toBeLessThan(6);
});

test('held sideways, level is still level', () => {
  // Propped at 50 degrees in landscape, either way round.
  expect(deg(lean(0, -50, 90))).toBe(0);
  expect(deg(lean(0, 50, 270))).toBe(0);
  expect(lean(12, -50, 90)).toBeGreaterThan(0);
});

test('there is as much water at every angle, and it lies where down is', () => {
  const [w, h] = [390, 844];
  for (const level of [0.03, 0.3, 0.5, 0.8, 0.98])
    for (let d = -180; d <= 180; d += 15) {
      const s = surface(w, h, level, (d * Math.PI) / 180);
      let wet = 0;
      let all = 0;
      for (let x = 1; x < w; x += 3)
        for (let y = 1; y < h; y += 3) {
          all++;
          if ((x - s.x) * s.down.x + (y - s.y) * s.down.y >= 0) wet++;
        }
      expect(wet / all, `${level} at ${d}`).toBeCloseTo(level, 1.9);
      expect(s.middle.x >= -1 && s.middle.x <= w + 1 && s.middle.y >= -1 && s.middle.y <= h + 1, `${level} at ${d}`).toBe(true);
    }
  expect(surface(w, h, 0.25, 0).y).toBeCloseTo(h * 0.75);
  // Right side down: a quarter full is the right-hand quarter.
  expect(surface(w, h, 0.25, Math.PI / 2).x).toBeCloseTo(w * 0.75);
  expect(surface(w, h, 0.25, Math.PI).y).toBeCloseTo(h * 0.25);
  // Empty is empty.
  expect(surface(w, h, 0, 0).y).toBe(h);
});
