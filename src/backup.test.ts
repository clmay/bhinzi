import { beforeEach, expect, test } from 'vitest';
import { clean, exportText, fromPrototype1, readBackup, restoreBackup } from './backup';
import { cups, current, eraseAll, patch, put, remove } from './db';
import { bag, cup, noon, recipe } from './fixtures';
import { type Bag, type Recipe, startFor } from './model';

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
  expect(restoreBackup(text).count).toBe(3);
  expect(current<Bag>(b.id)?.name).toBe('Aviv');
  expect(cups()).toHaveLength(1);
});

test('damaged files are refused or repaired, never stored as they are', () => {
  for (const text of ['', '{}', '[]', 'null', '{"bhinzi":9,"records":[]}']) expect(() => readBackup(text)).toThrow("isn't a Bhinzi backup");
  expect(clean({ id: '__proto__', type: 'bag' })).toBeNull();
  expect(clean({ id: 'x', type: 'recipe', steps: [] })).toBeNull();
  expect(clean({ id: 'x', type: 'cup', params: null, rating: 99, taste: 7 })).toMatchObject({ rating: 5, taste: null, params: { dose: 15 } });
});

test('prototype 1 data becomes bags, recipes and cups', () => {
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
      values: { dose: 17, temp: 90, grind: 12, steps: [{ water: 40 }, { water: 120 }, { water: null }, { water: 280 }] },
      stages: [{ name: 'Fading', fromDay: 22, toDay: 35, overrides: { dose: 18 } }],
    },
  ];
  const [b, r] = fromPrototype1(rows).map(clean) as [Bag, Recipe];
  expect(b).toMatchObject({ name: 'Tanzania Aviv Estate', roaster: 'Equiano Coffee', notes: ['Peach'], roasted: '2026-12-03' });
  expect(r.steps.map((s) => s.to)).toEqual([40, 160, null, 280]);
  expect(r).toMatchObject({ holds: 296, filter: 'Metal' });
  // The dial-in's freshness stage still decides the dose.
  expect(startFor(b, r, [], noon('2026-12-10')).params.dose).toBe(17);
  expect(startFor(b, r, [], noon('2026-12-28')).params.dose).toBe(18);
});
