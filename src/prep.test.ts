import { expect, test } from 'vitest';
import { gear } from './fixtures';
import { baseParams, type Brewing, type Recipe } from './model';
import { prepFor } from './prep';
import { recipeFor, TECHNIQUES } from './presets';

const list = (brewing: Brewing, how?: string) => {
  const t = TECHNIQUES.find((x) => x.brewing === brewing && (!how || x.how === how))!;
  const r = recipeFor(gear({ brewing, holds: null, filters: [] }), t, null) as Recipe;
  return prepFor({ params: baseParams(r), steps: r.steps, brewing, inverted: r.inverted, filter: r.filter, temp: '94°C', grind: 'Medium' });
};

test('every method has a list that names its coffee and grind, each thing once', () => {
  for (const t of TECHNIQUES) {
    const tasks = list(t.brewing, t.how);
    expect(tasks.map((x) => x.what).join()).toContain(`Weigh ${t.dose} g`);
    expect(tasks.map((x) => x.id)).toContain('grind');
    expect(new Set(tasks.map((x) => x.id)).size, t.how).toBe(tasks.length);
    expect(tasks.length, t.how).toBeLessThanOrEqual(7);
  }
});

test('the list fits the method', () => {
  const ids = (b: Brewing, how?: string) => list(b, how).map((x) => x.id);
  expect(list('pourover')[0]).toEqual({ id: 'kettle', what: 'Set the kettle to 94°C', detail: '250 g, and some to rinse the filter' });
  expect(ids('espresso')).not.toContain('kettle');
  expect(list('drip')[0].what).toBe('Fill the tank to 750 g');
  expect(ids('drip').at(-1)).toBe('go');
  expect(list('moka').map((x) => x.what)).toContain('Fill the base with 150 g');
  expect(list('aeropress', 'Inverted').map((x) => x.what)).toContain('Stand the press upside down');
  expect(list('aeropress', 'Upright').map((x) => x.what)).not.toContain('Stand the press upside down');
});
