import { expect, test } from 'vitest';
import { bag, cup, inverted, noon, recipe } from './fixtures';
import {
  ageOn, baseParams, brewSeconds, changeText, clock, comingChanges, cupsLeft, grindText, inBrewer, leftIn, type Live, momentAt, nextParams,
  parseClock, parseNumber, phaseOf, resize, scaleSteps, startFor, suggestion, waterOf,
} from './model';
import type { Recipe } from './model';
import { PRESETS } from './presets';

const live = (steps = inverted.steps, x: Partial<Live> = {}): Live => ({ cupId: 'c', bagId: null, recipeId: 'r', params: baseParams(recipe()), steps, startAt: 0, took: {}, ...x });

test('every preset is sound: water rises, fits the brewer, has a time', () => {
  for (const { recipe: r } of PRESETS) {
    const reads = r.steps.flatMap((s) => (s.to === null ? [] : [s.to]));
    expect(reads, r.name).toEqual([...reads].sort((a, b) => a - b));
    expect(inBrewer(r.steps), r.name).toBeLessThanOrEqual(r.holds!);
    const ratio = waterOf(r.steps) / r.dose;
    expect(ratio, r.name).toBeGreaterThan(13);
    expect(ratio, r.name).toBeLessThan(18);
  }
});

test('freshness', () => {
  expect(ageOn('2026-12-01', noon('2026-12-10'))).toBe(9);
  expect(ageOn('2026-12-11', noon('2026-12-10'))).toBeNull();
  expect(ageOn('', 0)).toBeNull();
  expect([0, 4, 5, 21, 22, 35, 36].map(phaseOf)).toEqual(['Resting', 'Resting', 'Peak', 'Peak', 'Fading', 'Fading', 'Stale']);
});

test('stock counts every cup, thrown out ones too', () => {
  const b = bag({ size: 100, gone: 10 });
  const r = recipe();
  expect(leftIn(b, [cup(b, r, 1), cup(b, r, 2, { tossed: true }), cup(null, r, 3)])).toBe(100 - 10 - 34);
  expect(leftIn(bag({ size: null }), [])).toBeNull();
  expect(cupsLeft(0.1 + 0.2, 0.1)).toBe(3);
});

test('scaling keeps targets easy to read and the total exact', () => {
  expect(scaleSteps(inverted.steps, 355).map((s) => s.to)).toEqual([50, 205, null, 355]);
  expect(scaleSteps(inverted.steps, 280)).toEqual(inverted.steps);
  expect(resize({ dose: 17, water: 280, temp: 90, grind: 12, nudge: 0 }, 355).dose).toBe(21.5);
});

test('a review becomes one change for next time', () => {
  const r = recipe();
  const sour = cup(null, r, 1, { taste: -1 });
  expect(suggestion(sour)).toEqual({ grind: 11 });
  expect(nextParams(sour).grind).toBe(11);
  expect(nextParams({ ...sour, adjust: false }).grind).toBe(12);
  expect(suggestion(cup(null, r, 1, { taste: 0, body: 0 }))).toBeNull();
  expect(suggestion(cup(null, r, 1, { body: -1 }))).toEqual({ dose: 18 });
  const word = cup(null, r, 1, { taste: 1, params: { ...baseParams(r), grind: null } });
  expect(nextParams(word).nudge).toBe(1);
  expect(grindText(nextParams(word), 'Medium')).toBe('Medium, a touch coarser');
  expect(changeText(sour.params, { grind: 11, dose: 18 })).toBe('Grind finer, 12 → 11 and more coffee, 17 → 18 g');
});

test('the next cup starts from the last at the same freshness, then the last, then the recipe', () => {
  const r = recipe();
  const old = bag({ roasted: '2026-10-01' });
  const now = bag({ roasted: '2026-12-01' });
  const at = noon('2026-12-12'); // day 11: peak
  const params = (grind: number) => ({ ...baseParams(r), grind });
  const peakThen = cup(old, r, noon('2026-10-12'), { params: params(10) });
  const staleThen = cup(old, r, noon('2026-11-20'), { params: params(8) });
  expect(startFor(now, r, [], at).params.grind).toBe(12);
  expect(startFor(now, r, [staleThen], at).params.grind).toBe(8);
  expect(startFor(now, r, [staleThen, peakThen], at).cup).toBe(peakThen);
  // Not another coffee's, not another recipe's, not a thrown-out one.
  expect(startFor(bag({ name: 'Other' }), r, [peakThen], at).cup).toBeUndefined();
  expect(startFor(now, recipe(), [peakThen], at).cup).toBeUndefined();
  expect(startFor(now, r, [{ ...peakThen, tossed: true }], at).cup).toBeUndefined();
  // Brewing without a bag has a memory of its own.
  expect(startFor(null, r, [peakThen, cup(null, r, 5, { params: params(9) })], at).params.grind).toBe(9);
});

test('the clock moves through the steps by itself and waits where a step has no time', () => {
  const l = live(); // 30 + 60 + 30, then untimed
  expect(momentAt(l, -3000)).toMatchObject({ t: -3, index: 0, progress: 0 });
  expect(momentAt(l, 0)).toMatchObject({ index: 0, left: 30 });
  expect(momentAt(l, 30_000)).toMatchObject({ index: 1, left: 60, into: 0 });
  expect(momentAt(l, 119_000)).toMatchObject({ index: 2, left: 1 });
  expect(momentAt(l, 500_000)).toMatchObject({ index: 3, left: null, into: 380, progress: 1 });
});

test('cutting short and extending a step', () => {
  const l = live(inverted.steps, { took: { 0: 10, 1: 70 } });
  expect(momentAt(l, 10_000).index).toBe(1);
  expect(momentAt(l, 79_000)).toMatchObject({ index: 1, left: 1 });
  expect(momentAt(l, 80_000).index).toBe(2);
});

test('a timed last step runs over instead of ending the brew', () => {
  const l = live(inverted.steps.slice(0, 2));
  expect(momentAt(l, 95_000)).toMatchObject({ index: 1, left: -5, progress: 1 });
  expect(brewSeconds(l, 95_000)).toBe(95);
  expect(brewSeconds(l, 3 * 3_600_000)).toBe(90);
});

test('chimes are planned up to the first step that waits', () => {
  expect(comingChanges(live(), -1000).map((c) => c.at)).toEqual([0, 30_000, 90_000, 120_000]);
  expect(comingChanges(live(inverted.steps.slice(0, 2)), 31_000)).toEqual([{ at: 90_000, last: true }]);
});

test('reading what people type', () => {
  expect(['17.5', '17,5', '1,000', '', '-3', '1e3', '.5', 'abc'].map(parseNumber)).toEqual([17.5, 17.5, 1000, null, null, null, 0.5, null]);
  expect(['1:30', '90', '2m', '1:', 'x'].map(parseClock)).toEqual([90, 90, 120, null, null]);
  expect(clock(89.6)).toBe('1:30');
});

test('a coffee keeps its numbers when its roaster is filled in or left out', () => {
  const r = recipe();
  const b = bag({ roaster: '' });
  const made = cup(b, r, noon('2026-12-10'), { params: { ...baseParams(r), grind: 9 } });
  const at = noon('2026-12-12');
  expect(startFor({ ...b, roaster: 'Equiano', name: 'Aviv Estate' }, r, [made], at).cup).toBe(made);
  expect(startFor(bag({ roaster: 'Equiano' }), r, [made], at).cup).toBe(made);
  expect(startFor(bag({ roaster: 'X' }), r, [{ ...made, roaster: 'Y' }], at).cup).toBeUndefined();
});

test('a new coffee starts from the grinder number last used with the recipe', () => {
  const r = recipe({ grind: null });
  const other = cup(bag({ name: 'Other' }), r, 5, { params: { ...baseParams(r), grind: 21 } });
  expect(startFor(bag(), r, [other], noon('2026-12-12'))).toMatchObject({ params: { grind: 21 } });
});

test('changing one number of a recipe leaves the others dialled in', () => {
  const r = recipe();
  const b = bag();
  const made = cup(b, r, noon('2026-12-10'), { params: { dose: 18, water: 280, temp: 95, grind: 9, nudge: 0 } });
  const later = noon('2026-12-11');
  const from = (x: Partial<Recipe>) => startFor(b, { ...r, ...x }, [made], noon('2026-12-12'));
  expect(from({ temp: 88, tuned: { temp: later } })).toMatchObject({ params: { dose: 18, temp: 88, grind: 9 }, retuned: true });
  expect(from({ steps: scaleSteps(r.steps, 560), tuned: { water: later } }).params).toMatchObject({ dose: 36, water: 560 });
  expect(from({ tuned: { temp: 1 } }).retuned).toBe(false);
});

test('says when the numbers come from an older cup', () => {
  const r = recipe();
  const b = bag();
  const young = cup(b, r, noon('2026-12-03'));
  const newer = cup(b, r, noon('2026-12-10'));
  expect(startFor(b, r, [young, newer], noon('2026-12-12'))).toMatchObject({ cup: newer, older: false });
  expect(startFor(bag({ roasted: '2026-12-11' }), r, [young, newer], noon('2026-12-12'))).toMatchObject({ cup: young, older: true });
});
