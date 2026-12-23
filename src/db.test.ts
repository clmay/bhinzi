import { beforeEach, expect, test } from 'vitest';
import { bags, cups, emptyTrash, eraseAll, eraseSample, find, gear, patch, patchSettings, put, remove, settings, undoable } from './db';
import { bag, cup, recipe } from './fixtures';
import { loadSample } from './sample';
import type { Bag, Cup, Recipe } from './model';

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

test('cups follow their beans and recipe, and keep the names once those are gone for good', () => {
  const b = bag({ name: 'Test', roasted: '2026-12-01' });
  const r = recipe();
  const c = cup(b, r, new Date('2026-12-10T12:00').getTime());
  [b, r, c].forEach((x) => put(x));
  patch<Bag>(b.id, { name: 'Blarg', roaster: 'New', roasted: '2026-12-05' });
  patch<Recipe>(r.id, { name: 'Renamed' });
  const expected = { coffee: 'Blarg', roaster: 'New', day: 5, recipe: 'Renamed', params: c.params };
  expect(cups()[0]).toMatchObject(expected);
  expect(find<Cup>('cup', c.id)).toMatchObject(expected);
  remove(b.id);
  expect(cups()[0]).toMatchObject(expected);
  emptyTrash();
  expect(bags()).toHaveLength(0);
  expect(cups()[0]).toMatchObject(expected);
});
