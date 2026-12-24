import { expect, test } from 'vitest';
import { fold } from './catalog';
import { FILTERS, NOTES, PROCESSES, ROASTERS, STEPS, suggest } from './suggest';

const names = (...a: Parameters<typeof suggest>) => suggest(...a).map((o) => o.name);

test('the lists hold each answer once', () => {
  for (const list of [ROASTERS, PROCESSES, NOTES, FILTERS, STEPS]) {
    expect(list.every(Boolean)).toBe(true);
    expect(new Set(list.map(fold)).size).toBe(list.length);
  }
});

test('nothing typed offers it all, the user’s own first and once', () => {
  expect(names('', ['b', 'c', 'a'], ['c', 'C', 'x'])).toEqual(['c', 'x', 'a', 'b']);
});

test('the best fit comes first, slips are forgiven, and accents don’t matter', () => {
  expect(names('honey', PROCESSES)[0]).toBe('Honey');
  expect(names('choc', NOTES)[0]).toBe('chocolate');
  expect(names('onix', ROASTERS)).toContain('Onyx Coffee Lab');
  expect(names('luna', ROASTERS)[0]).toBe('Lüna Coffee');
  expect(names('zzzz', ROASTERS)).toEqual([]);
});
