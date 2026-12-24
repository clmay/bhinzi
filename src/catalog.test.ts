import { expect, test } from 'vitest';
import { catalogue, type Model, search } from './catalog';
import type { Brewing } from './model';

const az = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;

test('finding gear the way people type it', async () => {
  const brewers = await catalogue('brewer');
  const top = (q: string, all = brewers) => search(all, q)[0]?.m.name;
  expect(top('v6002')).toBe('Hario V60 02');
  expect(top('v60 2')).toBe('Hario V60 02');
  expect(top('hario v60 size 2')).toBe('Hario V60 02');
  expect(top('chemx')).toMatch(/Chemex/);
  expect(top('kalitta')).toMatch(/Kalita/);
  expect(top('melita')).toMatch(/Melitta/);
  const grinders = await catalogue('grinder');
  expect(top('encore', grinders)).toBe('Baratza Encore');
  expect(top('barratza', grinders)).toMatch(/Baratza/);
  expect(top('commandante', grinders)).toMatch(/Comandante/);
});

test('gear is listed by make, then model', async () => {
  const order = (q: string, all: Model[], b?: Brewing) => search(all, q, b).map((x) => x.m);
  const sorted = (all: Model[]) => all.every((m, i) => !i || az(all[i - 1].make, m.make) < 0 || (all[i - 1].make === m.make && az(all[i - 1].model, m.model) <= 0));
  for (const kind of ['brewer', 'grinder', 'kettle'] as const) {
    const all = await catalogue(kind);
    expect(order('', all)).toHaveLength(all.length);
    expect(sorted(order('', all)), kind).toBe(true);
  }
  const brewers = await catalogue('brewer');
  const presses = order('', brewers, 'french');
  expect(presses.length).toBeGreaterThan(5);
  expect(presses.every((m) => m.gear.brewing === 'french') && sorted(presses)).toBe(true);
  expect(sorted(order('hario', brewers))).toBe(true);
  // As typed, before near misses.
  const near = search(brewers, 'melita').findIndex((x) => x.m.make !== 'Melitta');
  expect(near === -1 || near > 0).toBe(true);
});

test('never takes a guess for an answer', async () => {
  const all = await catalogue('grinder');
  expect(search(all, 'Baratza Foo')[0]?.sure).not.toBe(true);
  expect(search(all, 'my own thing')).toEqual([]);
  expect(search(all, 'ハリオ')).toEqual([]);
  expect(search(all, 'chemx')[0]?.sure).not.toBe(false);
});

const all = await catalogue('brewer');
// One at a time: together they're too much for a slow machine.
test.each([...new Set(all.map((m) => m.gear.brewing))])('a list for %s holds nothing else, whatever is typed', (way) => {
  const typed = ['', ...new Set(all.flatMap((m) => [m.make, m.name, m.make.slice(0, 3)])), 'espresso', 'press', 'coffee', '12'];
  for (const q of typed) expect(search(all, q, way).filter((x) => x.m.gear.brewing !== way).map((x) => x.m.name), `${way}: ${q}`).toEqual([]);
});

test('a make that has both is in both lists', () => {
  expect(search(all, 'breville', 'espresso').length).toBeGreaterThan(5);
  expect(search(all, 'breville', 'drip').length).toBeGreaterThan(1);
});
