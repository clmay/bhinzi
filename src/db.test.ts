import { beforeEach, expect, test } from 'vitest';
import { bags, eraseAll, patch, patchSettings, put, remove, settings, undoable } from './db';
import { bag } from './fixtures';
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
