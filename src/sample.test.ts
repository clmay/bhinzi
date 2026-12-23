import { expect, test } from 'vitest';
import coffees from './data/coffees.json';
import { bags, cups } from './db';
import { loadSample } from './sample';

const EUGENE = ['Wandering Goat', 'Farmers Union', 'Equiano Coffee'];

test('sample coffees are real ones, all from roasters in Eugene', () => {
  for (const c of coffees) {
    expect(EUGENE, c.name).toContain(c.roaster);
    expect(c.link, c.name).toMatch(/^https:/);
  }
  loadSample();
  expect(bags().length).toBeGreaterThan(5);
  for (const b of bags()) expect(coffees.some((c) => c.name === b.name && c.roaster === b.roaster), b.name).toBe(true);
  for (const c of cups()) expect(EUGENE, c.coffee).toContain(c.roaster);
});
