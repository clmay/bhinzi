// Real brewers, grinders, and kettles with their sizes and ranges, bundled with the app so it works offline.
// Loaded only when someone searches. What they pick is copied into a Gear record of their own.
import type { Bag, Brewing, Gear, GearKind } from './model';

export interface Model {
  kind: GearKind;
  name: string;
  make: string;
  model: string;
  gear: Pick<Gear, 'brewing' | 'holds' | 'filters' | 'min' | 'max' | 'step' | 'finer' | 'start'>;
  /** What matters about it, in a few characters. */
  fact: string;
}

const NONE: Model['gear'] = { brewing: 'other', holds: null, filters: [], min: null, max: null, step: 1, finer: 'low', start: {} };
export const blankGear = (kind: GearKind, name: string, brewing: Brewing = 'other') => ({ ...NONE, kind, name, brewing });

export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim();
const litres = (ml: number) => (ml >= 1000 ? `${Math.round(ml / 10) / 100} L` : `${ml} ml`);
const rangeText = (g: Pick<Gear, 'min' | 'max'>) => (g.min === null || g.max === null ? '' : `${g.min}–${g.max}`);

export function factOf(kind: GearKind, g: Pick<Gear, 'holds' | 'min' | 'max' | 'brewing'>): string {
  if (g.brewing === 'espresso') return g.holds ? `${g.holds} g basket` : '';
  return kind === 'grinder' ? rangeText(g) : g.holds ? litres(g.holds) : '';
}

type Row = { make: string; model: string; cat?: Brewing; holds?: number | null; filters?: string[]; min?: number | null; max?: number | null; step?: number | null; finer?: 'low' | 'high'; start?: Gear['start'] };

const files: Record<GearKind, () => Promise<{ default: unknown }>> = {
  brewer: () => import('./data/brewers.json'),
  grinder: () => import('./data/grinders.json'),
  kettle: () => import('./data/kettles.json'),
};
const cache: Partial<Record<GearKind, Promise<Model[]>>> = {};

export const catalogue = (kind: GearKind): Promise<Model[]> =>
  (cache[kind] ??= files[kind]()
    .catch((e) => {
      // Try again next time, rather than remembering the failure.
      delete cache[kind];
      throw e;
    })
    .then((m) =>
    (m.default as Row[]).map((r) => {
      const gear = { ...NONE, brewing: r.cat ?? 'other', holds: r.holds ?? null, filters: r.filters ?? [], min: r.min ?? null, max: r.max ?? null, step: r.step || 1, finer: r.finer ?? 'low', start: r.start ?? {} } as Model['gear'];
      // "AeroPress AeroPress Go" helps nobody.
      const name = fold(r.model).startsWith(fold(r.make)) ? r.model : `${r.make} ${r.model}`;
      return { kind, name, make: r.make, model: r.model, gear, fact: factOf(kind, gear) };
    }),
  ));

/** Fewest letters to change, add, drop, or swap to get from a to b. */
export function slips(a: string, b: string): number {
  let two: number[] = [];
  let one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    two = one;
    one = row;
  }
  return one[b.length];
}

/** How well a typed word fits a word of the name: 3 = begins it, 1 = with a slip or two, 0 = not at all. */
export function fits(typed: string, words: string[]): number {
  let best = 0;
  for (const w of words) {
    if (w.startsWith(typed) || (/^\d+$/.test(typed) && w.replace(/^0+/, '') === typed)) return 3;
    const allowed = typed.length >= 7 ? 2 : typed.length >= 4 ? 1 : 0;
    // Still typing: compare with as much of the word as has been typed.
    if (allowed && (slips(typed, w) <= allowed || slips(typed, w.slice(0, typed.length)) <= allowed)) best = 1;
  }
  return best;
}

export interface Match {
  m: Model;
  /** Everything typed was found in it, so Enter can take it. */
  sure: boolean;
}

export const az = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;

/**
 * By make, then model. What fits as typed comes before what fits with a slip or two, and that before what fits only in part:
 * those are guesses, and nothing is taken for certain. With nothing typed, it's everything there is for that way of brewing.
 */
export function search(all: Model[], query: string, brewing?: Brewing): Match[] {
  const words = fold(query).split(' ').filter(Boolean);
  const joined = words.join('');
  if (query.trim() && !words.length) return [];
  const found: { m: Model; other: number; missed: number; slipped: number }[] = [];
  for (const m of all) {
    const other = !brewing || m.gear.brewing === brewing ? 0 : 1;
    if (!words.length) {
      if (!other) found.push({ m, other, missed: 0, slipped: 0 });
      continue;
    }
    const name = fold(m.name).split(' ');
    if (joined.length > 2 && name.join('').includes(joined)) {
      found.push({ m, other, missed: 0, slipped: 0 });
      continue;
    }
    const hits = words.map((w) => fits(w, name));
    const missed = hits.filter((h) => !h).length;
    // At least half of it, and more than a stray letter or number.
    if (missed === words.length || missed * 2 > words.length || (words.length > 1 && !words.some((w, i) => hits[i] && w.length > 2))) continue;
    found.push({ m, other, missed, slipped: hits.some((h) => h === 1) ? 1 : 0 });
  }
  return found
    .sort((a, b) => a.other - b.other || a.missed - b.missed || a.slipped - b.slipped || az(a.m.make, b.m.make) || az(a.m.model, b.m.model))
    .map(({ m, missed }) => ({ m, sure: !missed }));
}

// ---------- Coffees ----------

/** Coffees some roasters sell, as listed in their own shops on 22 December 2026. */
export type Coffee = Pick<Bag, 'name' | 'roaster' | 'origin' | 'notes' | 'process' | 'roast' | 'link'>;
let coffees: Promise<Coffee[]> | undefined;
export const coffeeList = (): Promise<Coffee[]> =>
  (coffees ??= import('./data/coffees.json').then(
    (m) => m.default as Coffee[],
    (e) => {
      coffees = undefined;
      throw e;
    },
  ));

export function searchCoffees(all: Coffee[], query: string): Coffee[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.join('').length < 2) return [];
  // The best fits, by roaster, then name.
  return all
    .map((c) => ({ c, hits: words.map((w) => fits(w, fold(`${c.name} ${c.roaster} ${c.origin}`).split(' '))) }))
    .filter((x) => x.hits.every(Boolean))
    .sort((a, b) => b.hits.reduce((n, h) => n + h, 0) - a.hits.reduce((n, h) => n + h, 0) || az(a.c.roaster, b.c.roaster) || az(a.c.name, b.c.name))
    .map((x) => x.c);
}
