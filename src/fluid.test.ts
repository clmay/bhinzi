import { expect, test } from 'vitest';
import { CELLS, fluid } from './fluid';

const [W, H, G] = [390, 844, 24000];
/** Water filling the bottom of a phone, after some frames of being pulled this way and that. */
const after = (level: number, frames: number, pull: (i: number) => [number, number]) => {
  const water = fluid(W, H);
  water.pour((_, y) => y - H * (1 - level));
  const speeds: number[] = [];
  let loose = 0;
  for (let i = 0; i < frames; i++) {
    const [x, y] = pull(i);
    water.step(1 / 60, x * G, y * G);
    speeds.push(water.speed());
    if (i % 5 === 0) loose = Math.max(loose, water.outline(() => 0, 1).loose);
  }
  water.outline(() => 0, 1);
  return { water, speeds, loose };
};
/** How much of the screen is water, as drawn. */
const share = (water: ReturnType<typeof fluid>) => {
  let wet = 0;
  let all = 0;
  for (let x = 4; x < W; x += 8) for (let y = 4; y < H; y += 8, all++) if (water.at(x, y) > 0.5) wet++;
  return wet / all;
};

test('left alone it stays put, level, and as much as it was', () => {
  for (const level of [0.1, 0.4, 0.8]) {
    const { water, speeds, loose } = after(level, 90, () => [0, 1]);
    expect(speeds.at(-1), `${level}`).toBeLessThan(45);
    expect(loose).toBe(0);
    expect(Math.abs(share(water) - level), `${level}`).toBeLessThan(0.03);
  }
});

test('on its side it runs there, slaps the wall, and settles', () => {
  const { water, speeds } = after(0.4, 420, () => [1, 0]);
  expect(Math.max(...speeds)).toBeGreaterThan(800);
  expect(speeds.at(-1)).toBeLessThan(45);
  expect(water.at(W - 10, H / 2)).toBeGreaterThan(0.5);
  expect(water.at(W - 10, 20)).toBeGreaterThan(0.5);
  expect(water.at(20, H - 20)).toBeLessThan(0.5);
  expect(Math.abs(share(water) - 0.4)).toBeLessThan(0.04);
});

test('shaken hard it splashes, then falls back with nothing lost', () => {
  const { water, loose, speeds } = after(0.4, 400, (i) => (i < 40 ? [Math.sin(i / 3) * 2.4, 1] : [0, 1]));
  expect(loose).toBeGreaterThan(15);
  expect(speeds.at(-1)).toBeLessThan(45);
  expect(Math.abs(share(water) - 0.4)).toBeLessThan(0.04);
});

test('it can be topped up as it goes', () => {
  const water = fluid(W, H);
  water.pour((_, y) => y - H * 0.8);
  const before = water.count;
  for (let i = 0; i < 300; i++) {
    water.keep(0.3, 0, G);
    water.step(1 / 60, 0, G);
  }
  expect(water.count).toBeGreaterThan(before * 1.4);
  water.outline(() => 0, 1);
  expect(Math.abs(share(water) - 0.3)).toBeLessThan(0.04);
});

test('it can go on in bigger drops without losing any, or its way', () => {
  const { water } = after(0.6, 25, (i) => [Math.sin(i / 8), 1]);
  const had = share(water);
  const speed = water.speed();
  for (const cells of CELLS.slice(1)) {
    const next = fluid(W, H, cells);
    next.pour((x, y) => water.at(x, y) - 0.5, (x, y) => water.going(x, y));
    expect(next.count).toBeLessThan(water.count);
    next.step(1 / 60, 0, G);
    next.outline(() => 0, 1);
    expect(Math.abs(share(next) - had), `${cells}`).toBeLessThan(0.05);
    expect(next.speed()).toBeGreaterThan(speed * 0.6);
  }
});
