import { beforeEach, expect, test } from 'vitest';
import { bags, cups, current, eraseAll, eraseSample, find, gear, patch, patchSettings, purge, put, remove, settings, trash, undoable } from './db';
import { bag, cup, gear as gearOf, recipe } from './fixtures';
import { loadSample } from './sample';
import { type Bag, type Cup, type Gear, startFor } from './model';

beforeEach(eraseAll);

test('undo takes back everything a change touched', () => {
  const b = bag();
  put(b);
  const undo = undoable(() => {
    patch<Bag>(b.id, { name: 'New' });
    patch<Bag>(b.id, { name: 'Newer' });
    put(bag({ name: 'Second' }));
  });
  expect(bags()).toHaveLength(2);
  undo();
  expect(bags().map((x) => x.name)).toEqual(['Aviv']);
  undoable(() => remove(b.id))();
  expect(bags()).toHaveLength(1);
});

test('undo leaves settings changed since alone', () => {
  patchSettings({ temp: 'C', bagId: null });
  const undo = undoable(() => patchSettings({ bagId: 'x' }));
  patchSettings({ temp: 'F' });
  undo();
  expect(settings()).toMatchObject({ temp: 'F', bagId: null });
});

test('clearing sample data spares what is real, restores the old choices, and can be undone', () => {
  const mine = bag({ name: 'Mine' });
  put(mine);
  patchSettings({ bagId: mine.id, grinderId: null });
  loadSample();
  const encore = gear('grinder')[0];
  // A recipe of their own that uses the sample grinder keeps it.
  put(recipe({ grinderId: encore.id }));
  const before = bags().length;
  const undo = undoable(eraseSample);
  expect(bags().map((b) => b.name)).toEqual(['Mine']);
  expect(gear().map((g) => g.id)).toEqual([encore.id]);
  expect(settings()).toMatchObject({ bagId: mine.id, before: null });
  undo();
  expect(bags()).toHaveLength(before);
});

test('cups follow their beans and brewer, and keep the names once those are gone for good', () => {
  const b = bag({ name: 'Test', roasted: '2026-12-01' });
  const g = gearOf({ name: 'Old name' });
  const r = recipe({ brewerId: g.id });
  const c = cup(b, r, new Date('2026-12-10T12:00').getTime());
  [b, g, r, c].forEach((x) => put(x));
  patch<Bag>(b.id, { name: 'Blarg', roaster: 'New', roasted: '2026-12-05' });
  patch<Gear>(g.id, { name: 'New name' });
  const expected = { coffee: 'Blarg', roaster: 'New', day: 5, method: 'New name', params: c.params };
  expect(cups()[0]).toMatchObject(expected);
  expect(find<Cup>('cup', c.id)).toMatchObject(expected);
  remove(b.id);
  remove(g.id);
  expect(cups()[0]).toMatchObject(expected);
  purge(trash().map((r) => r.id));
  expect(bags()).toHaveLength(0);
  expect(cups()[0]).toMatchObject(expected);
});

test('no cup points at a deleted recipe, and its numbers still help the next recipe for that brewer', () => {
  const g = gearOf();
  const r = recipe({ brewerId: g.id });
  const c = cup(null, r, 5, { params: { dose: 16, water: 210, temp: 88, grind: null, nudge: 1 } });
  [g, r, c].forEach((x) => put(x));
  const undo = undoable(() => remove(r.id));
  expect(cups()[0].recipeId).toBe('');
  const next = recipe({ brewerId: g.id });
  expect(startFor(null, next, cups(), 10).params).toMatchObject({ dose: 16, water: 210 });
  undo();
  expect(cups()[0].recipeId).toBe(r.id);
  remove(r.id);
  purge(trash().map((r) => r.id));
  expect(current<Cup>(c.id)?.recipeId).toBe('');
});
