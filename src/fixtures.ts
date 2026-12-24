// Records for tests.
import { fresh } from './db';
import { ageOn, type Bag, baseParams, isInverted, type Cup, type Gear, type Recipe } from './model';
import { recipeFor, TECHNIQUES } from './presets';

export const gear = (x: Partial<Gear> = {}): Gear => ({
  ...fresh(), type: 'gear', kind: 'brewer', name: 'AeroPress', brewing: 'aeropress', holds: 240, filters: ['Paper', 'Metal'], min: null, max: null, step: 1, finer: 'low', start: {}, ...x,
});
export const encore = (x: Partial<Gear> = {}) => gear({ kind: 'grinder', name: 'Encore', holds: null, min: 1, max: 40, start: { aeropress: 12, pourover: 15 }, ...x });
export const inverted = recipeFor(gear(), TECHNIQUES.find((t) => t.how === 'Topped up')!, null);
export const recipe = (x: Partial<Recipe> = {}): Recipe => ({ ...inverted, ...fresh(), grind: 12, ...x });
export const bag = (x: Partial<Bag> = {}): Bag => ({
  ...fresh(), type: 'bag', name: 'Aviv', roaster: 'Equiano', origin: '', roasted: '2026-12-01', size: 340, gone: 0, roast: null, process: '', notes: [], link: '', hue: 'sunrise', finishedAt: null, ...x,
});
export const noon = (d: string) => new Date(`${d}T12:00:00`).getTime();
export const cup = (b: Bag | null, r: Recipe, at: number, x: Partial<Cup> = {}): Cup => ({
  ...fresh(), type: 'cup', bagId: b?.id ?? null, coffee: b?.name ?? '', roaster: b?.roaster ?? '', hue: 'sunrise', recipeId: r.id, brewerId: r.brewerId, method: 'AeroPress', inverted: isInverted(r) || undefined, at,
  day: b ? ageOn(b.roasted, at) : null, params: baseParams(r), grindWord: '', grinderId: null, fine: -1, secs: 150, tossed: false, rating: 0, taste: null, body: null, adjust: true, note: '', ...x,
});
