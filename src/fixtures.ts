// Records for tests.
import { fresh } from './db';
import { ageOn, type Bag, baseParams, type Cup, type Recipe } from './model';
import { PRESETS } from './presets';

export const inverted = PRESETS.find((p) => p.recipe.name === 'AeroPress inverted')!.recipe;
export const recipe = (x: Partial<Recipe> = {}): Recipe => ({ ...inverted, ...fresh(), grind: 12, ...x });
export const bag = (x: Partial<Bag> = {}): Bag => ({
  ...fresh(), type: 'bag', name: 'Aviv', roaster: 'Equiano', roasted: '2026-12-01', size: 340, gone: 0, roast: '', process: '', notes: [], link: '', hue: 'sunrise', finishedAt: null, ...x,
});
export const noon = (d: string) => new Date(`${d}T12:00:00`).getTime();
export const cup = (b: Bag | null, r: Recipe, at: number, x: Partial<Cup> = {}): Cup => ({
  ...fresh(), type: 'cup', bagId: b?.id ?? null, coffee: b?.name ?? '', roaster: b?.roaster ?? '', hue: 'sunrise', recipeId: r.id, recipe: r.name, at,
  day: b ? ageOn(b.roasted, at) : null, params: baseParams(r), grindWord: '', secs: 150, tossed: false, rating: 0, taste: null, body: null, adjust: true, note: '', ...x,
});
