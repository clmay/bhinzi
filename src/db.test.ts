import { beforeEach, expect, test } from 'vitest';
import { bags, eraseAll, eraseSample, gear, patch, patchSettings, put, remove, settings, undoable } from './db';
import { bag, recipe } from './fixtures';
import { loadSample } from './sample';
import type { Bag } from './model';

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
