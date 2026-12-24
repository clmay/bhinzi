import { beforeEach, expect, test } from 'vitest';
import { clean, exportText, fromPrototype1, readBackup, restoreBackup, tally } from './backup';
import { HUES } from './colour';
import { cups, current, eraseAll, patch, put, remove } from './db';
import { bag, cup, noon, recipe } from './fixtures';
import { inTweaks, upgrade } from './upgrade';
import { type Bag, BREWS, type Cup, type Rec, type Recipe, freshen, startFor } from './model';

beforeEach(eraseAll);

test('a backup comes back whole, and never replaces something newer', () => {
  const b = bag();
  const r = recipe();
  put(b);
  put(r);
  put(cup(b, r, 1));
  const { text } = exportText();
  patch<Bag>(b.id, { name: 'Edited since' });
  remove(r.id);
  expect(restoreBackup(text).count).toBe(0);
  eraseAll();
  expect(restoreBackup(text)).toMatchObject({ count: 3, what: '1 bag, 1 method, and 1 cup' });
  expect(current<Bag>(b.id)?.name).toBe('Aviv');
  expect(cups()).toHaveLength(1);
});

test('a backup is named for the second it was made', () => {
  expect(exportText(new Date(2026, 11, 4, 9, 5, 7).getTime()).name).toBe('bhinzi-2026-12-04-090507.json');
});

test('damaged files are refused or repaired, never stored as they are', () => {
  for (const text of ['', '{}', '[]', 'null', '{"bhinzi":0,"records":[]}', '{"bhinzi":"4","records":[]}']) expect(() => readBackup(text)).toThrow("isn’t a Bhinzi backup");
  expect(clean({ id: '__proto__', type: 'bag' })).toBeNull();
  expect(clean({ id: 'x', type: 'recipe', steps: [] })).toBeNull();
  expect(clean({ id: 'x', type: 'cup', params: null, rating: 99, taste: 7 })).toMatchObject({ rating: 5, taste: null, params: { dose: 15 } });
});

/** As a file with these in it is read. */
const inTweaked = (rows: object[]) => {
  const all = rows.map((r) => clean(r)!);
  return [...new Map([...all, ...inTweaks(all)].map((r) => [r.id, r])).values()];
};

test('prototype 1 data becomes bags, recipes, and cups', () => {
  const t = { createdAt: 5, updatedAt: 6, deletedAt: null };
  const rows = [
    { ...t, id: 'ro', table: 'roaster', name: 'Equiano Coffee' },
    { ...t, id: 'tg', table: 'tag', kind: 'tasting', name: 'Peach' },
    { ...t, id: 'co', table: 'coffee', roasterId: 'ro', origin: 'Tanzania', estate: 'Aviv Estate', process: 'Wet hulled', roastLevel: 'medium', tagIds: ['tg'], url: '' },
    { ...t, id: 'be', table: 'beans', coffeeId: 'co', roastDate: '2026-12-03', qty: 340.2, qtyUnit: 'oz' },
    { ...t, id: 'br', table: 'equipment', type: 'brewer', maxCapacity: 296 },
    {
      ...t, id: 'me', table: 'method', name: 'AeroPress inverted', brewerId: 'br',
      steps: [{ name: 'Bloom', kettle: true }, { name: 'Steep', kettle: true }, { name: 'Press' }, { name: 'Dilute', postBrew: true }],
      values: { dose: 17, temp: 90, grind: 12, filter: 'Metal', steps: [{ water: 40, duration: 30 }, { water: 120, duration: 60 }, { water: null, duration: 30 }, { water: 280, duration: null }] },
    },
    {
      ...t, id: 'di', table: 'dialin', methodId: 'me', coffeeId: 'co', version: 2,
      values: { dose: 17, temp: 90, grind: 12, steps: [{ water: 40, duration: 30 }, { water: 120, duration: 60 }, { water: null, duration: 30 }, { water: 280, duration: null }] },
      stages: [{ name: 'Fading', fromDay: 22, toDay: 35, overrides: { dose: 18 } }],
    },
  ];
  const all = inTweaked(fromPrototype1(rows));
  const b = all.find((x) => x?.type === 'bag') as Bag;
  const r = all.find((x) => x?.type === 'recipe') as Recipe;
  expect(b).toMatchObject({ name: 'Tanzania Aviv Estate', roaster: 'Equiano Coffee', notes: ['peach'], roasted: '2026-12-03' });
  expect(r.steps.map((s) => s.to)).toEqual([40, 160, null, 280]);
  expect(r).toMatchObject({ brewerId: 'br', filter: 'Metal' });
  expect(all.find((x) => x?.id === 'br')).toMatchObject({ type: 'gear', kind: 'brewer', holds: 296 });
  // The dial-in's freshness stage decides the dose until there's a cup.
  expect(startFor(b, r, [], noon('2026-12-10')).params.dose).toBe(17);
  expect(startFor(b, r, [], noon('2026-12-28')).params.dose).toBe(18);
  // Once it's being brewed, the next stage is offered instead.
  expect(freshen({ bag: b, recipe: r, cups: [], params: { dose: 17, water: 280, temp: 90, grind: 12, nudge: 0 }, from: 'Peak', to: 'Fading', grinder: null })).toEqual({ change: { dose: 18 }, why: 'before' });
  // A coffee without a bag comes along as a finished one, and different pours become a recipe of their own.
  const more = inTweaked(fromPrototype1([
    ...rows,
    { ...t, id: 'c2', table: 'coffee', roasterId: 'ro', origin: 'Oaxaca', tagIds: [] },
    { ...t, id: 'd2', table: 'dialin', methodId: 'me', coffeeId: 'c2', version: 1, values: { dose: 24, temp: 93, grind: 12, steps: [{ water: 50, duration: 30 }, { water: 170, duration: 90 }, { water: null, duration: 30 }, { water: 355, duration: null }] } },
  ]));
  expect(more.find((x) => x?.id === 'c2')).toMatchObject({ name: 'Oaxaca', finishedAt: 6 });
  const own = more.find((x) => x?.id === 'd2') as Recipe;
  expect(own.name).toBe('AeroPress inverted, Oaxaca');
  expect(own.steps.map((s) => s.to)).toEqual([50, 220, null, 355]);
});

test('a file cannot pass one kind of record off as another', () => {
  expect(clean({ id: 'settings', type: 'bag', name: 'x' })).toBeNull();
  const b = bag();
  put(b);
  restoreBackup(JSON.stringify({ bhinzi: 3, records: [{ ...cup(b, recipe(), 1), id: b.id, updatedAt: 9e15 }] }));
  expect(current<Bag>(b.id)?.type).toBe('bag');
});

test('prototype 2 backups gain gear, and their settings stay usable', () => {
  const t = { createdAt: 5, updatedAt: 6, deletedAt: null };
  const old = {
    bhinzi: 3,
    records: [
      { ...t, id: 'r1', type: 'recipe', name: 'AeroPress inverted', holds: 230, filter: 'Metal', dose: 17, temp: 90, grind: 12, steps: [{ name: 'Pour', to: 200, secs: 30 }] },
      { ...t, id: 'c1', type: 'cup', recipeId: 'r1', params: { dose: 17, water: 200, grind: 11 } },
    ],
  };
  const all = readBackup(JSON.stringify(old));
  const r = all.find((x) => x.id === 'r1') as Recipe;
  expect(all.find((x) => x.id === r.brewerId)).toMatchObject({ type: 'gear', brewing: 'aeropress', holds: 230 });
  expect(all.find((x) => x.id === 'c1')).toMatchObject({ grinderId: null, fine: -1 });
});

test('ready-made recipes without a bloom gain one, once; rewritten ones are left alone', () => {
  const t = { createdAt: 5, updatedAt: 6, deletedAt: null, type: 'recipe', brewerId: null, dose: 14 };
  const pour = { name: 'Pour', to: 200, secs: 20, note: 'Wet all the coffee, then set the plunger on top to seal.' };
  const steep = { name: 'Steep', to: null, secs: 90, note: '' };
  const old = { ...t, id: 'a', steps: [pour, steep] };
  const [now] = upgrade([old, { ...t, id: 'b', steps: [{ ...pour, note: 'My way' }, steep] }]);
  expect(now.steps.map((s: { name: string; to: number }) => [s.name, s.to])).toEqual([['Bloom', 40], ['Pour', 200], ['Steep', null]]);
  expect(upgrade([now])).toEqual([]);
});

test('cups that named a recipe name its brewer instead', () => {
  const t = { createdAt: 5, updatedAt: 6, deletedAt: null };
  const g = { ...t, id: 'g', type: 'gear', kind: 'brewer', name: 'AeroPress' };
  const r = { ...t, id: 'r', type: 'recipe', name: 'Morning', brewerId: 'g', inverted: true, steps: [] };
  const c = { ...t, id: 'c', type: 'cup', recipeId: 'r', recipe: 'Morning', grinderId: null, fine: -1 };
  const [now] = upgrade([g, r, c]);
  expect(now).toMatchObject({ brewerId: 'g', method: 'AeroPress', inverted: true });
  expect(now).not.toHaveProperty('recipe');
  expect(upgrade([g, r, now])).toEqual([]);
  expect(upgrade([{ ...c, recipeId: 'gone' }])[0]).toMatchObject({ brewerId: null, method: 'Morning' });
});

test('older cups and dial-ins get their own copy of the pours, once', () => {
  const r: Recipe = { ...recipe(), seeds: [{ coffee: '|x', phase: null, at: 1, params: { dose: 17, water: 280, temp: 90, grind: 9, nudge: 0 } }] as unknown as Recipe['seeds'] };
  const c = cup(bag(), r, 1);
  const now = upgrade([r, c]);
  expect(now.find((x) => x.id === c.id)?.steps).toEqual(r.steps);
  expect(now.find((x) => x.id === r.id)?.seeds[0].steps).toEqual(r.steps);
  expect(upgrade(now)).toEqual([]);
  // And they survive a backup.
  expect(clean(now.find((x) => x.id === c.id)!)).toMatchObject({ steps: r.steps });
});

test('a roast in words becomes a stop on the slider, once', () => {
  const words = ['light', 'medium', 'dark', '', undefined];
  const now = upgrade(words.map((roast, i) => ({ ...bag(), id: `b${i}`, roast })));
  expect(now.map((b) => b.roast)).toEqual([0, 5, 10, null, null]);
  expect(upgrade(now)).toEqual([]);
  expect([0, 7, 10, 11, -1, 2.5, '5'].map((roast) => (clean({ ...bag(), roast }) as Bag).roast)).toEqual([0, 7, 10, null, null, null, null]);
});

test('a price survives a backup, and bags without one stay without', () => {
  expect([20, 18.5, 0, null, undefined, -3, '20'].map((price) => (clean({ ...bag(), price }) as Bag).price)).toEqual([20, 18.5, 0, null, null, null, null]);
});

test('a backup remembers which water isn’t from the kettle', () => {
  const steps = [{ name: 'Pour', to: 200, secs: null, note: '' }, { name: 'Top up', to: 280, secs: null, note: '', elsewhere: true }];
  const r = clean({ id: 'r', type: 'recipe', createdAt: 1, updatedAt: 1, deletedAt: null, brewerId: null, name: 'Mine', dose: 14, steps }) as Recipe;
  expect(r.steps).toEqual(steps);
});

test('a bag whose tasting notes are damaged keeps the ones that can be read', () => {
  const text = JSON.stringify({ bhinzi: 3, records: [{ ...bag(), notes: ['Peach', 0, null, 'Honey'] }] });
  expect((readBackup(text)[0] as Bag).notes).toEqual(['peach', 'honey']);
});

test('what a backup brought is counted by kind', () => {
  expect(tally([bag(), bag(), recipe()])).toBe('2 bags and 1 method');
});

test('what was thrown away is left out of backups, and out of what older ones bring', () => {
  const [b, kept] = [bag(), bag()];
  for (const r of [b, kept, cup(b, recipe(), 1)]) put(r);
  patch<Bag>(b.id, { name: 'Renamed' });
  remove(b.id);
  const { text } = exportText();
  const file = JSON.parse(text);
  expect(file.records.some((r: Bag) => r.id === b.id)).toBe(false);
  // The cup still knows what it was made with.
  expect(file.records.find((r: Cup) => r.type === 'cup').coffee).toBe('Renamed');
  eraseAll();
  const old = JSON.stringify({ ...file, bhinzi: 3, records: [...file.records, { ...b, deletedAt: 5 }] });
  expect(restoreBackup(old).what).toBe('1 bag and 1 cup');
  expect(current(b.id)).toBeUndefined();
});

test('a backup from a newer app is refused, and an older one is not', () => {
  const file = JSON.parse(exportText().text);
  expect(() => readBackup(JSON.stringify({ ...file, bhinzi: file.bhinzi + 1 }))).toThrow('newer Bhinzi');
  for (let n = 1; n <= file.bhinzi; n++) expect(() => readBackup(JSON.stringify({ ...file, bhinzi: n }))).not.toThrow();
});

// If this fails, backups have changed. Would an older app lose or alter something? Then raise FORMAT in backup.ts,
// and either way make sure older backups are still read. Then update this with: npx vitest run -u
test('what is in a backup, at this format', () => {
  const steps = [{ id: 'a', name: 'Pour', to: 50, secs: 10, note: '', elsewhere: true }];
  const params = { dose: 15 };
  const base = { id: 'x', createdAt: 1, updatedAt: 1, deletedAt: null, sample: true, inverted: true };
  const fields = (r: object) => Object.keys(clean({ ...base, ...r })!).sort().join(' ');
  expect({
    format: JSON.parse(exportText().text).bhinzi,
    bag: fields({ type: 'bag', fixes: [] }),
    recipe: fields({ type: 'recipe', steps }),
    cup: fields({ type: 'cup', steps, espresso: true, tweaks: {} }),
    gear: fields({ type: 'gear', kind: 'brewer' }),
    settings: fields({ type: 'settings', id: 'settings' }),
    step: Object.keys((clean({ ...base, type: 'recipe', steps }) as Recipe).steps[0]).sort().join(' '),
    seed: Object.keys((clean({ ...base, type: 'recipe', steps, seeds: [{ tweaks: { dose: 15 } }] }) as Recipe).seeds[0]).sort().join(' '),
    tweaks: Object.keys((clean({ ...base, type: 'cup', tweaks: { dose: 1, temp: 1, grind: 1, nudge: 1, pours: { a: 1 } } }) as Cup).tweaks).sort().join(' '),
    params: Object.keys((clean({ ...base, type: 'cup', params }) as Cup).params).sort().join(' '),
    colours: HUES.join(' '),
    brewing: BREWS.join(' '),
  }).toMatchInlineSnapshot(`
    {
      "bag": "createdAt deletedAt finishedAt fixes gone hue id link name notes origin price process roast roasted roaster sample size type updatedAt",
      "brewing": "pourover drip espresso aeropress french release moka other",
      "colours": "sunrise lake clay savanna indigo caramel dusk latte cobalt mist paper charcoal cherry rose plum leaf",
      "cup": "adjust at bagId body brewerId coffee createdAt day deletedAt espresso fine grindWord grinderId hue id inverted method note params rating recipeId roaster sample secs steps taste tossed tweaks type updatedAt",
      "format": 6,
      "gear": "brewing createdAt deletedAt filters finer holds id inverted kind max min name sample start step type updatedAt",
      "params": "dose grind nudge temp water",
      "recipe": "brewerId createdAt deletedAt dose filter grind grindWord grinderId id inverted name sample seeds steps temp type updatedAt",
      "seed": "at coffee phase tweaks",
      "settings": "bagId bagUnit createdAt deletedAt dials facts grinderId id kettleId live lowBy lowCups lowWeight recipeId sample sampled sound spoon temp type updatedAt welcomed",
      "step": "elsewhere id name note secs to",
      "tweaks": "dose grind nudge pours temp",
    }
  `);
});

test('steps in our old words get the new ones, and lose times they had no use for; the owner’s own stay, top-ups included', () => {
  const t = { createdAt: 5, updatedAt: 6, deletedAt: null };
  const stir = { name: 'Stir', to: null, secs: 15, note: 'Three gentle stirs.' };
  const mine = { ...stir, note: 'My way' };
  const top = { name: 'Top off', to: 272, secs: 30, note: 'Bring it to full and enjoy! ' };
  const steps = [stir, mine, top];
  const now = [{ ...stir, secs: null, note: 'Stir gently three times.' }, mine, top];
  const rows = [
    { ...t, id: 'r', type: 'recipe', brewerId: null, dose: 14, steps, seeds: [{ coffee: 'x', params: { water: 272 }, steps }] },
    { ...t, id: 'c', type: 'cup', recipeId: 'r', brewerId: null, grinderId: null, params: { water: 272 }, steps },
  ];
  const after = upgrade(rows);
  expect(after).toMatchObject([{ id: 'r', steps: now, seeds: [{ steps: now }] }, { id: 'c', steps: now }]);
  expect(upgrade(after)).toEqual([]);
  // Timed again, on purpose.
  expect(upgrade([{ ...after[0], steps: [{ ...now[0], secs: 15 }] }])).toEqual([]);
});

test('a flip gets back the time to settle that we took from it, once, and the owner’s own words with it', () => {
  const t = { createdAt: 5, updatedAt: 6, deletedAt: null };
  const flip = (secs: number | null, note: string) => ({ name: 'Flip', to: null, secs, note });
  const of = (...steps: object[]) => ({ ...t, id: 'r', type: 'recipe', brewerId: null, dose: 14, steps, seeds: [{ coffee: 'x', params: { water: 272 }, steps }] });
  const ours = 'Take the press off the scale, hold the cup against the cap, and turn both over. Let it settle.';
  const after = upgrade([of(flip(null, 'Let it settle.'), flip(null, 'Hold the cup against the cap and turn both over.'), flip(10, 'Turn it over onto the cup, then let it settle.'))]);
  const now = [flip(10, 'Then let it settle.'), flip(10, ours), flip(10, ours)];
  expect(after).toMatchObject([{ steps: now, seeds: [{ steps: now }] }]);
  expect(upgrade(after)).toEqual([]);
  // Never touched, a time of their own, and a time taken off on purpose.
  expect(upgrade([of(flip(10, 'Then let it settle.'), flip(25, 'Let it settle.'), flip(null, ours))])).toEqual([]);
  // Our words from before the scale was mentioned, with whatever time they have.
  expect(upgrade([of(flip(25, 'Hold the cup against the cap and turn both over, then let it settle.'))])).toMatchObject([{ steps: [flip(25, ours)] }]);
});

test('a drain gets a time again, whichever of our words it had, but not one the owner has seen to', () => {
  const t = { createdAt: 5, updatedAt: 6, deletedAt: null };
  const of = (...steps: [string, number | null, string][]) => ({ ...t, id: 'r', type: 'recipe', brewerId: null, dose: 14, steps: steps.map(([name, secs, note]) => ({ name, to: null, secs, note })), seeds: [] });
  const drained = 'Let the water drain through.';
  const released = 'Open the valve over the cup and let the coffee drain.';
  const after = upgrade([of(
    ['Drain', null, 'Let the water drain through, about 50 seconds.'],
    ['Drain', null, 'Let the water drain through, about 75 seconds.'],
    ['Drain', 60, 'Let it run through.'],
    ['Release', null, 'Open the valve over the cup and let it drain, about a minute.'],
  )]);
  expect(after).toMatchObject([of(['Drain', 50, drained], ['Drain', 75, drained], ['Drain', 60, drained], ['Release', 60, released])]);
  expect(upgrade(after)).toEqual([]);
  expect(upgrade([of(['Drain', null, drained], ['Drain', 40, 'Let the water drain through, about 50 seconds.'], ['Drain', null, 'My way'])])).toEqual([]);
});

test('nonsense where words should be doesn’t stop the rest of a file', () => {
  const odd = { toString: 0 };
  const t = { createdAt: 1, updatedAt: 1, deletedAt: null };
  const records = [
    { ...t, id: 'a', type: 'bag', name: odd, roast: odd, notes: odd },
    { ...t, id: 'b', type: 'bag', name: 'Fine', roast: 'medium', notes: [odd] },
    { ...t, id: 'c', type: 'recipe', name: odd, holds: 200, steps: [{ name: 'Flip', to: null, secs: null, note: odd }] },
    { ...t, id: odd, type: 'recipe', name: 'x', holds: 200 },
  ];
  const kept = readBackup(JSON.stringify({ bhinzi: 3, records }));
  expect(kept.map((r) => r.id)).toEqual(expect.arrayContaining(['a', 'b', 'c']));
  expect(kept.find((r) => r.id === 'b')).toMatchObject({ name: 'Fine', roast: 5 });
});

test('numbers kept whole become what differs from the method, once, and what was brewed stays', () => {
  const t = { createdAt: 5, updatedAt: 6, deletedAt: null };
  const step = (name: string, to: number | null) => ({ name, to, secs: null, note: '' });
  const r = { ...t, id: 'r', type: 'recipe', name: 'Mine', brewerId: 'g', dose: 17, temp: 93, grind: null, steps: [step('Bloom', 40), step('Pour', 200), step('Swap', null), step('Top off', 280)], seeds: [] };
  const params = { dose: 15, water: 240, temp: 93, grind: null, nudge: 0 };
  // From before there was a step without water in between.
  const c = { ...t, id: 'c', type: 'cup', recipeId: 'r', brewerId: 'g', method: 'Mine', at: 7, bagId: 'b', coffee: 'Aviv', params, steps: [step('Bloom', 40), step('Pour', 180), step('Top off', 240)] };
  // Its method is gone, so it counts for the one that took its place.
  const lost = { ...c, id: 'd', recipeId: '', steps: [step('All of it', 240)] };
  const g = { ...t, id: 'g', type: 'gear', kind: 'brewer', name: 'AeroPress', brewing: 'aeropress' };
  const all = readBackup(JSON.stringify({ bhinzi: 5, records: [g, r, c, lost] }));
  const get = <T,>(id: string) => all.find((x) => x.id === id) as T;
  expect(get<Cup>('c')).toMatchObject({ params, tweaks: { dose: 15, pours: { 1: 140, 3: 60 } }, steps: [{ id: '0', to: 40 }, { id: '1', to: 180 }, { id: '3', to: 240 }] });
  expect(get<Cup>('d')).toMatchObject({ recipeId: 'r', tweaks: { dose: 15 }, steps: [{ to: 240 }] });
  expect(startFor(null, get<Recipe>('r'), [{ ...get<Cup>('c'), bagId: null, coffee: '' }], 9).params).toMatchObject({ dose: 15, water: 240 });
  expect(inTweaks(all)).toEqual([]);

  // Changes that weren't brewed yet come along too, from the brewer they were kept by.
  const dials = { '|g': { params: { water: 300 }, grinderId: null } };
  const settings = { ...t, id: 'settings', type: 'settings', recipeId: 'r', grinderId: null, dials, live: null };
  const kept = inTweaks([...all.filter((x) => x.type !== 'cup'), settings as unknown as Rec]);
  expect(kept).toMatchObject([{ dials: { '|r': { grinderId: null, tweaks: { pours: expect.any(Object) } } } }]);
  expect(inTweaks([...all, ...kept])).toEqual([]);
});
