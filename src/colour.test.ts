import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { coloursOf, HUES, isHue, labOf, mixFrom, mixOf, PRESETS, surprise, write } from './colour';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const light = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** The least contrast between the words and what's under them: each colour, half-way between, and the panes on top. */
const readable = (hue: string) => {
  const { a, m, b, on, deep } = coloursOf(hue);
  const words = light(rgb(on));
  const pane = deep ? 0.09 : 0.34;
  return Math.min(
    ...[a, m, b].map(rgb).flatMap((c) => [c, c.map((v) => v + (255 - v) * pane)]).map((under) => {
      const [hi, lo] = [words, light(under)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    }),
  );
};
const mixes = fc.record({
  vivid: fc.integer({ min: 0, max: 100 }),
  dots: fc.array(fc.record({ h: fc.integer({ min: 0, max: 359 }), t: fc.integer({ min: 0, max: 99 }) }), { minLength: 1, maxLength: 3 }),
});

test('words can be read on every colour we offer', () => {
  for (const hue of [...HUES, ...PRESETS.map((p) => p.hue)]) expect(readable(hue), hue).toBeGreaterThanOrEqual(4.5);
});

test('and on any that could be made', async () => {
  await fc.assert(
    fc.property(mixes, (mix) => {
      expect(isHue(write(mix))).toBe(true);
      expect(mixOf(write(mix))).toEqual(mix);
      expect(readable(write(mix))).toBeGreaterThanOrEqual(4.5);
    }),
    { numRuns: 3000 },
  );
  for (let i = 0; i < 500; i++) expect(isHue(write(surprise()))).toBe(true);
});

test('the ones to start from are far apart', () => {
  const labs = PRESETS.map(({ hue }) => { const c = coloursOf(hue); return [c.a, c.m, c.b].map((x) => labOf(rgb(x))); });
  labs.forEach((x, i) => labs.slice(i + 1).forEach((y, j) => {
    const apart = x.reduce((sum, p, k) => sum + Math.hypot(...p.map((v, n) => v - y[k][n])), 0) / 3;
    expect(apart, `${PRESETS[i].name} and ${PRESETS[i + 1 + j].name}`).toBeGreaterThan(0.1);
  }));
});

test('one of ours turned into dots looks much the same', () => {
  for (const hue of HUES) {
    const [was, is] = [hue, write(mixOf(hue))].map((h) => labOf(rgb(coloursOf(h).m)));
    expect(Math.hypot(...was.map((v, i) => v - is[i])), hue).toBeLessThan(0.07);
  }
});

test('nothing else passes for a hue', () => {
  for (const v of [null, 3, '', 'toString', '__proto__', 'mix:', 'mix:70', 'mix:70;361,5', 'mix:101;5,5', 'mix:5;1,1;1,1;1,1;1,1', 'mix:70;5,5;url(x)']) expect(isHue(v), String(v)).toBe(false);
});

test('a picture gives its strongest colours, and an empty one none', () => {
  const paint = (...parts: [number, number[]][]) => parts.flatMap(([n, c]) => Array.from({ length: n }, () => [...c, 255]).flat());
  // Mostly brown paper, with a blue label and a little gold.
  const mix = mixFrom(paint([600, [190, 160, 130]], [300, [28, 58, 146]], [80, [230, 180, 60]]))!;
  expect(mix.dots[0].h).toBeGreaterThan(250);
  expect(mix.dots[0].h).toBeLessThan(280);
  // The gold is left out: it would turn to mud among the blues.
  expect(mix.dots.every((d) => d.t >= 50)).toBe(true);
  expect(mixFrom([])).toBeNull();
  expect(mixFrom([1, 2, 3, 0])).toBeNull();
});
