import { afterEach, describe, expect, test, vi } from 'vitest';
import { lean, slosher, surface, tank } from './tilt';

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

/** Tip a phone-sized tank a little, let go, and note where its left wall's water is, a hundred times a second. */
const tipped = (width: number, depth: number, seconds = 6) => {
  const water = tank();
  water.step(0, 0.2, width, depth);
  return Array.from({ length: seconds * 100 }, () => {
    const y = water.height(0);
    water.step(0.01, 0, width, depth);
    return y;
  });
};

test('tipped water starts on the slope it was left with, and keeps its volume', () => {
  const water = tank();
  water.step(0, 0.2, 390, 200);
  // Right side down: the water is still up against the left, by the slope times half the width.
  expect(water.height(0)).toBeGreaterThan(30);
  expect(water.height(0)).toBeLessThan(40);
  expect(water.height(1)).toBeCloseTo(-water.height(0));
  for (let i = 0; i < 40; i++) {
    water.step(0.016, 0, 390, 200);
    let sum = 0;
    for (let k = 0; k < 400; k++) sum += water.height((k + 0.5) / 400);
    expect(Math.abs(sum / 400)).toBeLessThan(1e-9);
  }
});

test('it sloshes to the other side quickly, comes back, and settles', () => {
  const y = tipped(390, 200);
  const crossed = y.findIndex((v) => v < 0);
  expect(crossed).toBeGreaterThan(5);
  expect(crossed).toBeLessThan(20);
  expect(Math.min(...y)).toBeLessThan(-15);
  expect(Math.max(...y.slice(400).map(Math.abs))).toBeLessThan(3);
});

test('shallow water is slower, as it is in life, and nothing blows up on a slow frame', () => {
  const first = (y: number[]) => y.findIndex((v) => v < 0);
  expect(first(tipped(390, 30))).toBeGreaterThan(first(tipped(390, 300)));
  const water = tank();
  for (let i = 0; i < 600; i++) {
    water.step(0.05, i < 60 ? (i % 2 ? 0.45 : -0.4) : 0, 390, 700);
    expect(Math.abs(water.height(0.3))).toBeLessThan(800);
  }
  expect(Math.abs(water.height(0))).toBeLessThan(1);
});

describe('water in the phone', () => {
  /** A brew of `frames` on a phone rocked to and fro, filling from `from` to `to`, where working out a frame takes as long as `cost` says. */
  const brew = (frames: number, from: number, to: number, cost: (i: number) => number) => {
    const heard: Record<string, (e: unknown) => void> = {};
    vi.stubGlobal('window', { orientation: 0, addEventListener: (name: string, fn: (e: unknown) => void) => (heard[name] = fn), removeEventListener: () => {} });
    let clock = 0;
    let frame = 0;
    vi.stubGlobal('performance', { now: () => (clock += cost(frame)) });
    const water = slosher();
    const drawn: boolean[] = [];
    for (; frame < frames; frame++) {
      heard.deviceorientation({ beta: 60, gamma: Math.sin(frame / 12) * 40 });
      drawn.push(!!water.step((frame + 1) * 16.7, 390, 844, from + ((to - from) * frame) / frames, () => 0).shape);
    }
    return drawn;
  };
  afterEach(() => vi.unstubAllGlobals());

  test('it stays water all the way to full', () => {
    expect(brew(300, 0.8, 1, () => 1).slice(20)).not.toContain(false);
  });
  test('a phone that falls behind as it fills gets bigger drops, not waves', () => {
    expect(brew(300, 0.4, 1, (i) => (i > 60 && i < 130 ? 12 : 4)).slice(20)).not.toContain(false);
  });
  test('one that can’t keep up at all gets waves', () => {
    expect(brew(300, 0.4, 0.6, () => 30).at(-1)).toBe(false);
  });
});
