import { expect, test } from 'vitest';
import { lean } from './tilt';

const deg = (r: number) => Math.round((r * 180) / Math.PI) + 0;

test('level is level: upright, propped up, or flat on the counter', () => {
  for (const beta of [90, 60, 30, 0]) expect(deg(lean(beta, 0, 0))).toBe(0);
});

test('right side down leans right, left side down leans left, up to a limit', () => {
  expect(lean(40, 15, 0)).toBeGreaterThan(0.1);
  expect(lean(40, -15, 0)).toBeCloseTo(-lean(40, 15, 0));
  expect(lean(10, 80, 0)).toBe(0.5);
});

test('held sideways, level is still level', () => {
  // Propped at 50 degrees in landscape, either way round.
  expect(deg(lean(0, -50, 90))).toBe(0);
  expect(deg(lean(0, 50, 270))).toBe(0);
  expect(lean(12, -50, 90)).toBeGreaterThan(0);
});
