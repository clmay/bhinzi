import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { clean, readBackup } from './backup';
import { clock, fromKettle, parseClock, poured, repour, resize, sameSteps, scaleSteps, type Step, waterOf } from './model';
import { lacksCountry, sceneFor, searchPlaces } from './origin';
import { upgrade } from './upgrade';

// Rules that hold whatever goes in, tried on hundreds of made-up cases each.

const grams = fc.integer({ min: 1, max: 600 });
/** Steps as a recipe has them: each pour adds to the last. */
const steps: fc.Arbitrary<Step[]> = fc
  .array(fc.record({ name: fc.string(), add: fc.option(grams), secs: fc.option(fc.integer({ min: 1, max: 900 })), note: fc.string(), elsewhere: fc.boolean() }), { minLength: 1, maxLength: 8 })
  .map((all) => {
    let sum = 0;
    return all.map(({ add, ...s }) => ({ ...s, to: add === null ? null : (sum += add) }));
  });
const junk = fc.oneof(fc.jsonValue(), fc.dictionary(fc.constantFrom('id', 'type', 'steps', 'params', 'notes', 'roast', 'price', 'dials', 'live', 'updatedAt', 'createdAt', 'deletedAt', 'kind', 'seeds'), fc.jsonValue()));
const typed = fc.tuple(fc.constantFrom('bag', 'cup', 'recipe', 'gear', 'settings'), junk).map(([type, r]) => ({ id: 'x', createdAt: 1, updatedAt: 1, deletedAt: null, ...(r as object), type }));

test('scaling ends on the water asked for, and never pours backwards', async () => {
  await fc.assert(
    fc.property(steps, fc.integer({ min: 5, max: 1500 }), (s, water) => {
      const out = scaleSteps(s, water);
      if (waterOf(s)) expect(waterOf(out)).toBe(water);
      const to = out.flatMap((x) => (x.to === null ? [] : [x.to]));
      expect(to).toEqual([...to].sort((a, b) => a - b));
      expect(out.map((x) => x.to === null)).toEqual(s.map((x) => x.to === null));
    }),
  );
});

test('changing one pour changes that pour, and no other', async () => {
  await fc.assert(
    fc.property(steps, fc.nat(), grams, (s, n, amount) => {
      const i = n % s.length;
      const out = repour(s, i, amount);
      expect(poured(out, i)).toBe(amount);
      s.forEach((_, k) => {
        if (k !== i) expect(poured(out, k)).toBe(poured(s, k));
      });
    }),
  );
});

test('water is from the kettle or it isn’t', async () => {
  await fc.assert(
    fc.property(steps, (s) => {
      expect(fromKettle(s) + fromKettle(s.map((x) => ({ ...x, elsewhere: !x.elsewhere })))).toBe(waterOf(s));
      expect(sameSteps(s, structuredClone(s))).toBe(true);
    }),
  );
});

test('a cup of any size keeps its strength', async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 8, max: 60 }), fc.integer({ min: 100, max: 1000 }), fc.integer({ min: 100, max: 1000 }), (dose, water, to) => {
      const out = resize({ dose, water, temp: 90, grind: null, nudge: 0 }, to);
      expect(out.water).toBe(to);
      expect(Math.abs(out.dose - (dose * to) / water)).toBeLessThanOrEqual(0.5);
    }),
  );
});

test('a time reads back as it was written', async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 0, max: 59_999 }), (n) => {
      expect(parseClock(clock(n))).toBe(n);
    }),
  );
});

test('no file can break the reader, and what it lets in stays as it is', async () => {
  await fc.assert(
    fc.property(typed, (r) => {
      const once = clean(r);
      if (once) expect(clean(JSON.parse(JSON.stringify(once)))).toEqual(JSON.parse(JSON.stringify(once)));
    }),
    { numRuns: 1000 },
  );
  await fc.assert(
    fc.property(fc.array(typed), (records) => {
      // Either whole records, or an explanation. Never a crash in our own words' place.
      try {
        for (const r of readBackup(JSON.stringify({ bhinzi: 3, records }))) expect(r.id).toBeTruthy();
      } catch (e) {
        expect(e, String(e)).not.toBeInstanceOf(TypeError);
      }
    }),
    { numRuns: 500 },
  );
});

test('upgrading twice changes nothing the second time', async () => {
  await fc.assert(
    fc.property(typed, (r) => {
      const c = clean(r);
      if (!c) return;
      const rows = new Map([[c.id, c as { id: string }]]);
      for (const x of upgrade([...rows.values()])) rows.set(x.id, x as { id: string });
      expect(upgrade([...rows.values()])).toEqual([]);
    }),
    { numRuns: 500 },
  );
});

test('any origin can be typed', async () => {
  await fc.assert(
    fc.property(fc.string({ unit: 'grapheme' }), (s) => {
      expect(sceneFor(s)).toBeTruthy();
      expect(typeof lacksCountry(s)).toBe('boolean');
      for (const p of searchPlaces(s)) expect(p.value).toBeTruthy();
    }),
  );
});
