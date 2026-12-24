import { expect, test } from 'vitest';
import { bag, cup, encore, gear, inverted, noon, recipe } from './fixtures';
import {
  ageOn, type Bag, baseParams, brewSeconds, changeText, clock, coffeeText, cupsLeft, fineOf, fixFor, freshen, fromKettle, grindText, isInverted, isLow, leftIn, type Live, lengthOf, levelsOf, momentAt, needs, nextTweaks, numbersOf, onDial, outdated, paceOf, problemsWith, saysWay,
  parseClock, parseNumber, parseSpoons, phaseOf, poured, repour, resize, roastWord, sameSteps, scaleSteps, spoonsText, startFor, startOn, suggestion, tagged, timedSoFar, timeUp, waterOf,
} from './model';
import type { Cup, Gear, Recipe, Step } from './model';
import { prepFor } from './prep';
import { recipeFor, TECHNIQUES, usualFor } from './presets';
import { upgrade } from './upgrade';

const live = (steps = inverted.steps, x: Partial<Live> = {}): Live => ({ cupId: 'c', bagId: null, recipeId: 'r', params: baseParams(recipe()), steps, tweaks: {}, startAt: 0, took: {}, ...x });

test('every technique is sound, and fits any brewer it is sized to', () => {
  for (const t of TECHNIQUES.filter((x) => x.brewing !== 'espresso'))
    for (const holds of [null, 60, 240, 1000]) {
      const g = gear({ brewing: t.brewing, holds, filters: [] });
      const r = recipeFor(g, t, null);
      const reads = r.steps.flatMap((s) => (s.to === null ? [] : [s.to]));
      expect(reads, t.how).toEqual([...reads].sort((x, y) => x - y));
      if (holds) expect(needs(r.steps), t.how).toBeLessThanOrEqual(holds);
      const ratio = waterOf(r.steps) / r.dose;
      expect(ratio, t.how).toBeGreaterThan(t.brewing === 'moka' ? 8 : 13);
      expect(ratio, t.how).toBeLessThan(19);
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

test('water added after the press is not the brewer’s to hold', () => {
  const [bloom, steep, press, top] = inverted.steps;
  expect(needs(inverted.steps)).toBe(160);
  expect(needs([bloom, { ...top, name: 'Anything' }])).toBe(280);
  // Poured with a press still to come, it's in the brewer.
  expect(needs([bloom, steep, { ...press, name: 'Wait' }, top, press])).toBe(280);
  expect(needs([top])).toBe(280);
});

test('a review becomes one change for next time', () => {
  const r = recipe();
  const sour = cup(null, r, 1, { taste: -1 });
  expect(suggestion(sour)).toEqual({ grind: 11 });
  expect(nextTweaks(sour)).toEqual({ grind: 11 });
  expect(nextTweaks({ ...sour, adjust: false })).toEqual({});
  expect(suggestion(cup(null, r, 1, { taste: 0, body: 0 }))).toBeNull();
  expect(suggestion(cup(null, r, 1, { body: -1 }))).toEqual({ dose: 18 });
  const word = cup(null, r, 1, { taste: 1, params: { ...baseParams(r), grind: null } });
  expect(nextTweaks(word)).toEqual({ nudge: 1 });
  expect(grindText({ grind: null, nudge: 1 }, 'Medium')).toBe('Medium, a touch coarser');
  expect(changeText(sour.params, { grind: 11, dose: 18 })).toBe('Grind finer, 12 → 11 and more coffee, 17 → 18 g');
});

test('the next cup starts from the last one, however fresh the beans were, or else the recipe', () => {
  const r = recipe();
  const old = bag({ roasted: '2026-10-01' });
  const now = bag({ roasted: '2026-12-01' });
  const at = noon('2026-12-12'); // day 11: peak
  const params = (grind: number) => ({ ...baseParams(r), grind });
  const peakThen = cup(old, r, noon('2026-10-12'), { params: params(10) });
  const staleThen = cup(old, r, noon('2026-11-20'), { params: params(8) });
  expect(startFor(now, r, [], at).params.grind).toBe(12);
  expect(startFor(now, r, [staleThen], at).params.grind).toBe(8);
  expect(startFor(now, r, [peakThen, staleThen], at).cup).toBe(staleThen);
  // Not another coffee's, not another brewer's, not a thrown-out one.
  expect(startFor(bag({ name: 'Other' }), r, [peakThen], at).cup).toBeUndefined();
  expect(startFor(now, recipe({ brewerId: 'another' }), [peakThen], at).cup).toBeUndefined();
  expect(startFor(now, r, [{ ...peakThen, tossed: true }], at).cup).toBeUndefined();
  // Brewing without a bag has a memory of its own.
  expect(startFor(null, r, [peakThen, cup(null, r, 5, { params: params(9) })], at).params.grind).toBe(9);
});

test('a step never ends by itself: time runs out, counts on, and waits for the tap', () => {
  const l = live(); // 30 + 60 + 30, then untimed
  expect(momentAt({ ...l, startAt: null }, 9e9)).toMatchObject({ t: 0, index: 0, left: 30, progress: 0 });
  expect(momentAt(l, 29_000)).toMatchObject({ index: 0, left: 1 });
  expect(momentAt(l, 30_000)).toMatchObject({ index: 0, left: 0 });
  expect(momentAt(l, 42_000)).toMatchObject({ index: 0, left: -12, progress: 0.25 });
  expect(momentAt(l, 3_600_000)).toMatchObject({ index: 0, left: -3570, progress: 0.25 });
});

test('a tap moves on one step, early or late, and the next gets its whole time', () => {
  expect(momentAt(live(inverted.steps, { took: { 0: 10 } }), 10_000)).toMatchObject({ index: 1, into: 0, left: 60 });
  expect(momentAt(live(inverted.steps, { took: { 0: 42 } }), 50_000)).toMatchObject({ index: 1, into: 8, left: 52 });
  expect(momentAt(live(inverted.steps, { took: { 0: 42, 1: 70 } }), 200_000)).toMatchObject({ index: 2, left: -58 });
  expect(momentAt(live(inverted.steps, { took: { 0: 30, 1: 60, 2: 30 } }), 500_000)).toMatchObject({ index: 3, left: null, into: 380, progress: 1 });
});

test('the level neither falls nor leaps when a late step is ended', () => {
  const l = live();
  const before = momentAt(l, 50_000).progress;
  expect(momentAt({ ...l, took: { 0: 50 } }, 50_000).progress).toBe(before);
  // Ten minutes late is no further on than ten seconds late.
  expect(momentAt({ ...l, took: { 0: 630 } }, 630_000).progress).toBe(before);
});

test('how long a brew took, late last step and all', () => {
  const l = live(inverted.steps.slice(0, 2), { took: { 0: 30 } });
  expect(momentAt(l, 95_000)).toMatchObject({ index: 1, left: -5, progress: 1 });
  expect(brewSeconds(l, 95_000)).toBe(95);
  expect(brewSeconds(l, 3 * 3_600_000)).toBe(90);
});

test('a step with no time adds nothing to how long a brew took, wherever it comes', () => {
  // Pressed at 2:05, then left on the top-up.
  const topping = live(inverted.steps, { took: { 0: 30, 1: 60, 2: 35 } });
  for (const at of [125, 126, 400, 9000]) {
    expect(timedSoFar(topping, at * 1000)).toBe(125);
    expect(brewSeconds(topping, at * 1000)).toBe(125);
  }
  const [bloom, steep, press] = inverted.steps;
  const stirred = live([bloom, { name: 'Stir', to: null, secs: null, note: '' }, steep, press], { took: { 0: 30, 1: 45, 2: 60 } });
  expect(brewSeconds(stirred, 155_000)).toBe(110);
  // Nothing timed, nothing to tell.
  expect(brewSeconds(live([{ ...bloom, secs: null }]), 50_000)).toBeNull();
});

test('one chime is planned: the end of the present step', () => {
  expect(timeUp(live(), 0)).toEqual({ at: 30_000, last: false });
  expect(timeUp(live(), 31_000)).toBeNull();
  expect(timeUp(live(inverted.steps, { startAt: null }), 0)).toBeNull();
  expect(timeUp(live(inverted.steps.slice(0, 2), { took: { 0: 40 } }), 41_000)).toEqual({ at: 100_000, last: true });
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

test('a new coffee starts from the method, never quietly from another coffee', () => {
  const r = recipe({ grind: null });
  const other = cup(bag({ name: 'Other' }), r, 5, { params: { ...baseParams(r), grind: 21 } });
  expect(startFor(bag(), r, [other], noon('2026-12-12'))).toMatchObject({ params: { grind: null } });
});

test('a coffee follows its method, but for what was changed for it', () => {
  const r = recipe();
  const mine = bag();
  const made = cup(mine, r, noon('2026-12-10'), { steps: repour(r.steps, 1, 140), params: { ...baseParams(r), water: 300, grind: 9 } });
  expect(made.tweaks).toEqual({ grind: 9, pours: { [r.steps[1].id!]: 140 } });
  const edited = { ...r, dose: 30, temp: 80, grind: 20, steps: repour(r.steps, 0, 90) };
  const from = (b: Bag, m: Recipe = edited) => startFor(b, m, [made], noon('2026-12-12'));
  expect(from(mine).params).toEqual({ dose: 30, water: 350, temp: 80, grind: 9, nudge: 0 });
  expect(from(mine).steps.map((s, i) => [s.name, poured(from(mine).steps, i)])).toEqual([['Bloom', 90], ['Steep', 140], ['Press', null], ['Top up', 120]]);
  expect(from(bag({ name: 'Other' })).params).toEqual({ dose: 30, water: 330, temp: 80, grind: 20, nudge: 0 });
  // Its steps may be renamed or moved about, and a pour that's gone takes its change with it.
  const [bloom, steep, press, top] = r.steps;
  expect(from(mine, { ...r, steps: [bloom, press, { ...steep, name: 'Fill' }, top] }).steps.map((s) => s.to)).toEqual([40, null, 180, 300]);
  expect(from(mine, { ...r, steps: [bloom, press, { ...top, to: 160 }] })).toMatchObject({ params: { water: 160 }, tweaks: { grind: 9 } });
});

test('a coffee can keep what an edited method used to say, and is only asked about that', () => {
  const r = recipe();
  const made = cup(bag(), r, 1, { steps: r.steps, params: { ...baseParams(r), grind: 9 } });
  const ask = (x: Partial<typeof r>) => outdated(made, { ...r, ...x }, numbersOf({ ...r, ...x }).params, null);
  expect(ask({})).toBeNull();
  expect(ask({ name: 'Renamed', grind: 20 })).toBeNull();
  expect(ask({ dose: 18 })).toEqual({ dose: 17 });
  expect(ask({ steps: repour(r.steps, 1, 150) })).toEqual({ pours: { [r.steps[1].id!]: 120 } });
});

test('a setting belongs to its grinder', () => {
  const mine = encore();
  const r = recipe({ grind: null });
  const b = bag();
  const made = cup(b, r, noon('2026-12-10'), { grinderId: mine.id, params: { ...baseParams(r), grind: 11 } });
  const at = noon('2026-12-12');
  expect(startFor(b, r, [made], at, mine, 'aeropress').params.grind).toBe(11);
  // Another grinder starts from its own chart, or from the recipe's word if it has none.
  const other = encore({ max: 100, start: { aeropress: 60 } });
  expect(startFor(b, r, [made], at, other, 'aeropress').params.grind).toBe(60);
  expect(startFor(b, r, [made], at, encore({ start: {} }), 'aeropress').params.grind).toBeNull();
  expect(startFor(b, r, [], at, mine, 'aeropress').params.grind).toBe(12);
});

test('finer follows the dial: which way it runs, how small its steps are, where it ends', () => {
  expect(fineOf(null)).toBe(-1);
  expect(fineOf(encore())).toBe(-1);
  expect(fineOf(encore({ finer: 'high' }))).toBe(1);
  expect(fineOf(encore({ min: 0, max: 180 }))).toBe(-4);
  expect(fineOf(encore({ min: 1, max: 11, step: 1 / 3 }))).toBeCloseTo(-0.333, 3);
  expect([0, 7.2, 99].map((n) => onDial(encore(), n))).toEqual([1, 7, 40]);
  expect(onDial(encore({ min: 1, max: 11, step: 0.1 }), 4.249)).toBe(4.2);
  expect([2.98, 3.4, 11].map((n) => onDial(encore({ min: 1, max: 11, step: 1 / 3 }), n))).toEqual([3, 3.333, 11]);
  const high = cup(null, recipe(), 1, { taste: -1, fine: 1 });
  expect(suggestion(high)).toEqual({ grind: 13 });
  expect(changeText(high.params, { grind: 13 }, 1)).toBe('Grind finer, 12 → 13');
});

test('what stands in the way of a cup, and the cup that would work', () => {
  const p = baseParams(recipe());
  const at = (x: Partial<Parameters<typeof problemsWith>[0]>) => problemsWith({ params: p, steps: inverted.steps, brewer: gear(), kettle: null, left: null, ...x });
  expect(at({})).toEqual([]);
  expect(at({ left: 17 })).toEqual([]);
  // Not enough coffee: a smaller cup of the same strength.
  const short = at({ left: 12.3 });
  expect(short).toMatchObject([{ what: 'beans', stop: true, fix: { dose: 12, water: 200 } }]);
  expect(at({ left: 2 })[0].fix).toBeUndefined();
  // Only what goes through the brewer counts: 160 of these 280 g.
  const small = at({ brewer: gear({ holds: 100 }) });
  expect(small).toMatchObject([{ what: 'brewer', stop: true, fix: { water: 175 } }]);
  expect(problemsWith({ params: { ...p, ...small[0].fix }, steps: inverted.steps, brewer: gear({ holds: 100 }), left: null })).toEqual([]);
  // Water runs through a pour-over, and a kettle can be refilled, so those only warn.
  expect(at({ brewer: gear({ brewing: 'pourover', holds: 100 }) })[0].stop).toBe(false);
  expect(at({ kettle: gear({ kind: 'kettle', holds: 100 }) })).toMatchObject([{ what: 'kettle', stop: false }]);
  expect(fixFor(at({ left: 12.3, brewer: gear({ holds: 100 }) }))).toMatchObject({ water: 175 });
  expect(fixFor(at({ left: 0, brewer: gear({ holds: 100 }) }))).toBeUndefined();
});

test('a fix never leaves the problem standing', () => {
  for (const t of TECHNIQUES.filter((x) => x.brewing !== 'espresso'))
    for (const holds of [90, 130, 233, 410]) {
      const g = gear({ brewing: t.brewing, holds, filters: [] });
      const params = { dose: t.dose, water: waterOf(t.steps), temp: 90, grind: null, nudge: 0 };
      for (const left of [null, 7.4, 11.1]) {
        const fix = fixFor(problemsWith({ params, steps: t.steps, brewer: g, left }));
        if (fix) expect(problemsWith({ params: { ...params, ...fix }, steps: t.steps, brewer: g, left }), `${t.how} ${holds} ${left}`).toEqual([]);
      }
    }
});

test('how a bag goes down, and when it runs out', () => {
  const r = recipe();
  const b = bag({ size: 170, createdAt: noon('2026-12-01') });
  const made = [2, 4, 6, 8].map((d) => cup(b, r, noon(`2026-12-0${d}`)));
  expect(levelsOf(b, made).map((l) => l.left)).toEqual([170, 153, 136, 119, 102]);
  const pace = paceOf(b, made, noon('2026-12-08'))!;
  expect(pace.perDay).toBeCloseTo(68 / 6);
  expect(ageOn('2026-12-08', pace.out)).toBe(9);
  expect(paceOf(b, made.slice(0, 2), noon('2026-12-08'))).toBeNull();
});

test('going back to a grinder brings back this coffee’s own setting on it', () => {
  const a = encore();
  const b = encore({ max: 100, start: { aeropress: 60 } });
  const r = recipe({ grind: 50, grinderId: b.id });
  const x = bag();
  const on = (g: Gear, d: string, grind: number) => cup(x, r, noon(d), { grinderId: g.id, params: { ...baseParams(r), grind } });
  const made = [on(b, '2026-12-09', 44), on(a, '2026-12-10', 12)];
  const s = startFor(x, r, made, noon('2026-12-12'), b, 'aeropress');
  expect(s).toMatchObject({ params: { grind: 44 }, moved: true });
  expect(startFor(x, r, made, noon('2026-12-12'), a, 'aeropress')).toMatchObject({ params: { grind: 12 }, moved: false });
});

test('a correction shows in the bag’s history when it was made, not from the start', () => {
  const r = recipe();
  const b = bag({ size: 170, gone: 30, fixes: [{ at: noon('2026-12-05'), by: 30 }], createdAt: noon('2026-12-01') });
  expect(levelsOf(b, [2, 8].map((d) => cup(b, r, noon(`2026-12-0${d}`)))).map((l) => l.left)).toEqual([170, 153, 123, 106]);
});

test('beans that turn up were there all along', () => {
  const r = recipe();
  const lefts = (x: Partial<Bag>, days: number[]) => {
    const b = bag({ size: 170, createdAt: noon('2026-12-01'), ...x });
    return levelsOf(b, days.map((d) => cup(b, r, noon(`2026-12-0${d}`)))).map((l) => l.left);
  };
  const more = (by: number) => ({ at: noon('2026-12-05'), by: -by });
  // Down as empty, then found to have one more cup in it: before that cup, and after.
  expect(lefts({ gone: 153, fixes: [more(17)] }, [6])).toEqual([17, 17, 0]);
  // Cups made before it was put right had to come from somewhere too.
  expect(lefts({ gone: 119, fixes: [more(51)] }, [2, 4])).toEqual([51, 34, 17, 17]);
  // But it never held more than it was sold with.
  expect(lefts({ gone: -10, fixes: [more(10)] }, [2, 4])).toEqual([170, 163, 146, 146]);
});

test('a total time counts only the steps that have one', () => {
  expect(lengthOf(inverted.steps)).toBe('2:00');
  const stock = (how: string) => lengthOf(TECHNIQUES.find((t) => t.how === how)!.steps);
  expect(['Three pours', 'Gentle pulses', 'Big batch', 'Inverted', 'Steep and release'].map(stock)).toEqual(['3:00', '3:00', '4:00', '1:50', '3:30']);
  expect(lengthOf(TECHNIQUES.find((t) => t.brewing === 'moka')!.steps)).toBe('');
});

test('espresso: the basket rules the coffee, and the cup is what comes out', () => {
  const machine = gear({ name: 'Gaggia', brewing: 'espresso', holds: 17, filters: [] });
  const t = TECHNIQUES.find((x) => x.brewing === 'espresso')!;
  const r = { ...recipe(), ...recipeFor(machine, t, null) };
  expect(r).toMatchObject({ dose: 17, steps: [{ to: 34, secs: 28 }] });
  const at = (dose: number, left: number | null = null) => problemsWith({ params: { ...baseParams(r), dose }, steps: r.steps, brewer: machine, kettle: gear({ kind: 'kettle', holds: 20 }), left });
  expect(at(18)).toEqual([]);
  expect(at(20)).toMatchObject([{ what: 'brewer', stop: false, fix: { dose: 17 } }]);
  // Too little coffee for a shot can't be fixed with a smaller one.
  expect(at(17, 12)).toMatchObject([{ what: 'beans', stop: true, fix: undefined }]);
});

test('only the review of a shot asks for a change, not how long it ran', () => {
  const p = { dose: 18, water: 36, temp: 93, grind: 12, nudge: 0 };
  const shot = (x: Partial<Cup>) => cup(null, recipe(), 1, { params: p, espresso: true, secs: 28, ...x });
  expect(suggestion(shot({}))).toBeNull();
  expect(suggestion(shot({ secs: 18 }))).toBeNull();
  expect(suggestion(shot({ secs: 41 }))).toBeNull();
  expect(suggestion(shot({ secs: 41, taste: -1 }))).toEqual({ grind: 11 });
  expect(suggestion(shot({ body: -1 }))).toEqual({ water: 32 });
  expect(changeText(p, { water: 32 })).toBe('Less out, 36 → 32 g');
});

test('which way up an AeroPress recipe goes', () => {
  expect(isInverted({ name: 'AeroPress inverted' })).toBe(true);
  expect(isInverted({ name: 'AeroPress inverted', inverted: false })).toBe(false);
  // Its name says so too, whatever it was called, and only once.
  expect(['AeroPress', 'AeroPress, upright', 'AeroPress inverted'].map((name) => saysWay({ name, inverted: true }))).toEqual(Array(3).fill('AeroPress, inverted'));
  expect(['AeroPress, inverted 2', 'Morning', ''].map((name) => saysWay({ name, inverted: false }))).toEqual(['AeroPress 2, upright', 'Morning, upright', 'Upright']);
  expect(saysWay({ name: 'Inverted, the slow way', inverted: true })).toBe('Inverted, the slow way');
  expect(TECHNIQUES.filter((t) => t.brewing === 'aeropress').map((t) => recipeFor(gear(), t, null).inverted)).toEqual([false, true]);
  // The first recipe is made the way its owner said.
  expect([undefined, false, true].map((inverted) => usualFor(gear({ inverted })).how)).toEqual(['Upright', 'Upright', 'Inverted']);
  // Turning it over changes the steps, not the numbers.
  const [up, over] = TECHNIQUES.filter((t) => t.brewing === 'aeropress');
  const same = (t: typeof up) => [t.dose, waterOf(t.steps), t.temp, t.grindWord, t.filter];
  expect(same(over)).toEqual(same(up));
});

test('tags are lower case, each once', () => {
  expect(tagged([' Peach', 'PEACH', 'Brown  Butter', ''])).toEqual(['peach', 'brown butter']);
});

test('eleven stops of roast, in words', () => {
  expect(Array.from({ length: 11 }, (_, n) => roastWord(n))).toEqual([
    'light', 'light', 'light', 'medium-light', 'medium-light', 'medium', 'medium-dark', 'medium-dark', 'dark', 'dark', 'dark',
  ]);
});

test('a drip machine heats its own water, and overflows past its tank', () => {
  const pot = gear({ name: 'Moccamaster', brewing: 'drip', holds: 1250, filters: ['Paper'] });
  const r = { ...recipe(), ...recipeFor(pot, TECHNIQUES.find((t) => t.brewing === 'drip')!, null) };
  expect(r).toMatchObject({ dose: 45, temp: null, steps: [{ to: 750 }] });
  const at = (water: number) => problemsWith({ params: { ...baseParams(r), water }, steps: r.steps, brewer: pot, kettle: gear({ kind: 'kettle', holds: 500 }), left: null });
  expect(at(1250)).toEqual([]);
  expect(at(1400)).toMatchObject([{ what: 'brewer', stop: true, fix: { water: 1250 } }]);
  expect(startOn(encore({ start: { release: 18, pourover: 15 } }), 'drip')).toEqual({ at: 18, estimated: true });
});

test('everything poured over coffee by hand starts with a bloom', () => {
  for (const t of TECHNIQUES.filter((x) => !['espresso', 'drip', 'moka'].includes(x.brewing))) expect(t.steps[0].name, `${t.brewing} ${t.how}`).toBe('Bloom');
});

test('coffee that steeps gets its water and its wait in one step', () => {
  for (const t of TECHNIQUES.filter((x) => ['aeropress', 'french', 'release', 'other'].includes(x.brewing)))
    expect(t.steps[1], `${t.brewing} ${t.how}`).toMatchObject({ name: 'Steep', to: expect.any(Number), secs: expect.any(Number) });
});

test('running low, by cups, by weight, or never', () => {
  const s = { lowCups: 3, lowWeight: 50 };
  expect([60, 45].map((left) => isLow({ ...s, lowBy: 'cups' }, left, 15))).toEqual([false, true]);
  expect([51, 50].map((left) => isLow({ ...s, lowBy: 'weight' }, left, 15))).toEqual([false, true]);
  expect(isLow({ ...s, lowBy: 'weight', lowWeight: null }, 1, 15)).toBe(false);
  expect(isLow({ ...s, lowBy: 'never' }, 0, 15)).toBe(false);
});

test('a grinder starts at its published number, and only the gaps are worked out', () => {
  const chart = { espresso: 15, moka: 20, aeropress: 22, pourover: 25, release: 28, french: 32 };
  const esp = encore({ min: 1, max: 40, start: chart });
  const at = (how: string, g = esp) => {
    const t = TECHNIQUES.find((x) => x.how === how)!;
    return startOn(g, t.brewing, t.grindWord)?.at;
  };
  expect(['Classic', 'Stovetop', 'Upright', 'Inverted', 'Three pours', 'Steep and release', 'Unhurried'].map((h) => at(h))).toEqual([15, 20, 22, 22, 25, 28, 32]);
  // Whatever word the recipe uses, the published number stands.
  expect(startOn(esp, 'aeropress', 'Like sand')?.at).toBe(22);
  // A pour-over number is a V60's: flat beds, drip machines, and Chemexes are coarser.
  expect(['Gentle pulses', 'A good pot', 'Big batch'].map((h) => at(h))).toEqual([28, 28, 30]);
  // No French press on the chart: a Chemex goes as coarse as the chart does, and French press has no number.
  const sette = encore({ min: 1, max: 31, start: { pourover: 16, release: 19 } });
  expect([at('Big batch', sette), at('Unhurried', sette)]).toEqual([19, undefined]);
  // No AeroPress on the chart: nearer to pour-over than to espresso.
  expect(at('Upright', encore({ min: 0, max: 28, step: 0.5, start: { espresso: 8, pourover: 15 } }))).toBe(12);
  expect(startOn(encore({ start: {} }), 'aeropress', 'Medium-fine')).toBeUndefined();
});

test('filter recipes agree on strength and heat', () => {
  for (const t of TECHNIQUES.filter((x) => !['espresso', 'moka'].includes(x.brewing))) {
    const ratio = waterOf(t.steps) / t.dose;
    expect(ratio, t.how).toBeGreaterThanOrEqual(16);
    expect(ratio, t.how).toBeLessThanOrEqual(17);
    if (t.temp !== null) expect(t.temp, t.how).toBe(t.brewing === 'aeropress' ? 92 : 95);
  }
});

test('pouring less in one step leaves every other pour alone', () => {
  const to = (all: typeof inverted.steps) => all.map((s) => s.to);
  expect(to(inverted.steps)).toEqual([40, 160, null, 280]);
  expect(to(repour(inverted.steps, 1, 90))).toEqual([40, 130, null, 250]);
  expect(to(repour(inverted.steps, 3, 90))).toEqual([40, 160, null, 250]);
  const less = repour(inverted.steps, 0, null);
  expect(to(less)).toEqual([null, 120, null, 240]);
  expect([0, 1, 2, 3].map((i) => poured(less, i))).toEqual([null, 120, null, 120]);
  expect(sameSteps(repour(less, 0, 40), inverted.steps)).toBe(true);
});

test('each method of a brewer has its own numbers for a coffee', () => {
  const r = recipe();
  const made = cup(bag(), r, noon('2026-12-10'), { params: { ...baseParams(r), dose: 18 } });
  expect(startFor(bag(), recipe({ dose: 30, brewerId: r.brewerId }), [made], noon('2026-12-12'))).toMatchObject({ params: { dose: 30 }, cup: undefined });
});

test('water from elsewhere is in the cup, but not asked of the kettle', () => {
  const cold = inverted.steps;
  const [bloom, steep, press, top] = cold;
  const hot = [bloom, steep, press, { ...top, elsewhere: false }];
  expect(fromKettle(hot)).toBe(280);
  expect(fromKettle(cold)).toBe(160);
  // Part-way through too, not only at the end.
  expect(fromKettle([{ ...bloom, elsewhere: true }, steep, press, { ...top, elsewhere: false }])).toBe(240);
  expect(waterOf(cold)).toBe(280);
  expect(needs(cold)).toBe(needs(hot));
  expect(sameSteps(cold, hot)).toBe(false);
  expect(sameSteps(cold.map((s) => ({ ...s, elsewhere: false })), hot)).toBe(true);

  const params = { dose: 17, water: 280, temp: 90, grind: null, nudge: 0 };
  const kettle = { name: 'Small', holds: 200 } as Gear;
  const small = (steps: Step[]) => problemsWith({ params, steps, kettle, left: null });
  expect(small(cold)).toEqual([]);
  const [one] = small(hot);
  expect(one).toMatchObject({ what: 'kettle', stop: false });
  expect(one.fix!.water).toBe(200);

  const prep = (steps: Step[]) => prepFor({ params, steps, brewing: 'aeropress', filter: 'metal', temp: '90 °C', grind: 'Medium' });
  expect(prep(cold)[0].detail).toBe('At least 160 g');
  expect(prep(cold)[1]).toMatchObject({ what: 'Have at least 120 g of other water ready', detail: 'For Top up, not from the kettle' });
  expect(prep(hot)[0].detail).toBe('At least 280 g');
});

test('only a step that the clock ends or paces has a time', () => {
  const timed = new Set(TECHNIQUES.flatMap((t) => t.steps.filter((s) => s.secs !== null).map((s) => `${t.brewing} ${s.name}`)));
  expect([...timed].sort()).toEqual([
    'aeropress Bloom', 'aeropress Flip', 'aeropress Press', 'aeropress Steep', 'espresso Shot', 'french Bloom', 'french Settle', 'french Steep',
    'other Bloom', 'other Steep', 'pourover Bloom', 'pourover Drain', 'pourover First pour', 'pourover Second pour', 'release Bloom', 'release Release', 'release Steep',
  ]);
});

test('nothing ready-made is topped up, and what we wrote is already in today’s words', () => {
  for (const t of TECHNIQUES) {
    for (const s of t.steps) expect(/^top/i.test(s.name) || !!s.elsewhere, `${t.how} ${s.name}`).toBe(false);
    const r = { id: 'r', type: 'recipe', brewerId: null, dose: t.dose, steps: t.steps, seeds: [] };
    expect(upgrade([r]), t.how).toEqual([]);
  }
});

test('a first grind says when it is only an estimate, until there is one that was used', () => {
  const r = recipe({ grind: null, grindWord: 'Medium-fine' });
  const from = (g: Gear, cups: Cup[] = []) => startFor(bag(), r, cups, noon('2026-12-12'), g, 'aeropress');
  expect(from(encore({ start: { aeropress: 12 } }))).toMatchObject({ params: { grind: 12 }, estimated: false });
  const guess = encore({ start: { espresso: 5, pourover: 15 } });
  expect(from(guess)).toMatchObject({ params: { grind: 11 }, estimated: true });
  expect(from(encore({ start: {} }))).toMatchObject({ params: { grind: null }, estimated: false });
  const used = cup(bag(), r, noon('2026-12-11'), { grinderId: guess.id, params: { ...baseParams(r), grind: 11 } });
  expect(from(guess, [used])).toMatchObject({ params: { grind: 11 }, estimated: false });
});

test('what a step is called changes nothing', () => {
  const r = recipe();
  const called = (name: string) => r.steps.map((s) => ({ ...s, name }));
  const all = (steps: typeof r.steps) => JSON.stringify([needs(steps), fromKettle(steps), lengthOf(steps), scaleSteps(steps, 100).map((s) => s.to), problemsWith({ params: baseParams(r), steps, brewer: gear({ holds: 100 }), kettle: null, left: 5 })]);
  for (const name of ['Pour', 'Top up', 'Fill', 'Brew', 'Shot', '']) expect(all(called(name)), name).toBe(all(called('Anything')));
});

test('beans that reach another stage of freshness get a suggestion, from their own cups before a rule of thumb', () => {
  const g = encore();
  const r = recipe();
  const old = bag({ roasted: '2026-10-01' });
  const now = bag();
  const params = { ...baseParams(r), grind: 12 };
  const ask = (x: Partial<Parameters<typeof freshen>[0]> = {}) => freshen({ bag: now, recipe: r, cups: [], params, from: 'Peak', to: 'Fading', grinder: g, ...x });
  const rule = (grind: number) => ({ change: { grind }, why: 'rule' });
  expect(ask()).toEqual(rule(11));
  expect(ask({ to: 'Stale' })).toEqual(rule(10));
  expect(ask({ from: 'Stale', to: 'Peak' })).toEqual(rule(14));
  // Finer is a higher number on some, and some are only ever a word.
  expect(ask({ grinder: encore({ finer: 'high' }) })).toEqual(rule(13));
  expect(ask({ params: { ...params, grind: null } })).toEqual({ change: { nudge: -1 }, why: 'rule' });
  // Nothing to go by, nothing new, or no further the dial can go.
  expect(ask({ from: 'Resting', to: 'Peak' })).toBeNull();
  expect(ask({ to: 'Peak' })).toBeNull();
  expect(ask({ from: null })).toBeNull();
  expect(ask({ to: null })).toBeNull();
  expect(ask({ params: { ...params, grind: 1 } })).toBeNull();

  const at = (day: string, x: object, more: Partial<Cup> = {}) => cup(old, r, noon(day), { grinderId: g.id, params: { ...params, ...x }, ...more });
  const peak = at('2026-10-15', { grind: 14 });
  const fading = at('2026-10-28', { grind: 11, dose: 18 });
  // The change is what carries over, not the old numbers.
  expect(ask({ cups: [peak, fading] })).toEqual({ change: { grind: 9, dose: params.dose + 1 }, why: 'cups' });
  // Having changed nothing is an answer too.
  expect(ask({ cups: [peak, at('2026-10-28', { grind: 14 })] })).toBeNull();
  // Not from a thrown-out cup, another grinder's, another coffee's, or one stage alone.
  for (const x of [{ tossed: true }, { grinderId: 'other' }, { coffee: 'Other' }]) expect(ask({ cups: [peak, { ...fading, ...x }] })).toEqual(rule(11));
  expect(ask({ cups: [peak] })).toEqual(rule(11));
  // A cup of another size says nothing about strength.
  expect(ask({ cups: [peak, at('2026-10-28', { grind: 13, dose: 30, water: 500 })] })).toEqual({ change: { grind: 11 }, why: 'cups' });
});

test('coffee can be measured in tablespoons, to the nearest quarter', () => {
  expect([3, 3.4, 3.5, 0.75, 0.01, 2.9].map(spoonsText)).toEqual(['3', '3½', '3½', '¾', '¼', '3']);
  expect(['3½', '3 1/2', '1/2', '½', '3.5', '3,5', '3', '', 'x', '1/0'].map(parseSpoons)).toEqual([3.5, 3.5, 0.5, 0.5, 3.5, 3.5, 3, null, null, null]);
  for (let q = 1; q < 60; q++) expect(parseSpoons(spoonsText(q / 4))).toBe(q / 4);
  expect([coffeeText(17.5, 5), coffeeText(17.5), coffeeText(17.5, null)]).toEqual(['3½ tbsp', '17.5 g', '17.5 g']);
});

test('a stronger or weaker cup is always a change a tablespoon can make', () => {
  const p = { dose: 15, water: 250, temp: 93, grind: null, nudge: 0 };
  for (const dose of [2, 5, 10, 12, 15, 17, 30, 60])
    for (const body of [-1, 1] as const) {
      const to = suggestion(cup(null, recipe(), 1, { params: { ...p, dose }, body, spoon: 5 }))!;
      const [a, b] = [spoonsText(dose / 5), spoonsText(to.dose! / 5)].map((x) => parseSpoons(x)!);
      expect(Math.sign(b - a), `${dose} ${body}`).toBe(-body);
    }
  expect(changeText(p, { dose: 16.25 }, -1, 'C', 5)).toBe('More coffee, 3 → 3¼ tbsp');
  expect(changeText(p, { dose: 16 })).toBe('More coffee, 15 → 16 g');
});
