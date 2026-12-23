import { expect, test } from 'vitest';
import { catalogue, search } from './catalog';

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
  // The best known of each make, not every model of one.
  expect(search(grinders, '').slice(0, 6).map((x) => x.m.name)).toContain('Baratza Encore');
});

test('never takes a guess for an answer', async () => {
  const all = await catalogue('grinder');
  expect(search(all, 'Baratza Foo')[0]?.sure).not.toBe(true);
  expect(search(all, 'my own thing')).toEqual([]);
  expect(search(all, 'ハリオ')).toEqual([]);
  expect(search(all, 'chemx')[0]?.sure).not.toBe(false);
});
