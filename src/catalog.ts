// Real brewers, grinders, and kettles with their sizes and ranges, bundled with the app so it works offline.
// Loaded only when someone searches. What they pick is copied into a Gear record of their own.
import type { Bag, Brewing, Gear, GearKind } from './model';

export interface Model {
  kind: GearKind;
  name: string;
  make: string;
  model: string;
  pop: number;
  gear: Pick<Gear, 'brewing' | 'holds' | 'filters' | 'min' | 'max' | 'step' | 'finer' | 'start'>;
  /** What matters about it, in a few characters. */
  fact: string;
}

const NONE: Model['gear'] = { brewing: 'other', holds: null, filters: [], min: null, max: null, step: 1, finer: 'low', start: {} };
export const blankGear = (kind: GearKind, name: string, brewing: Brewing = 'other') => ({ ...NONE, kind, name, brewing });

export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim();
const litres = (ml: number) => (ml >= 1000 ? `${Math.round(ml / 10) / 100} L` : `${ml} ml`);
export const rangeText = (g: Pick<Gear, 'min' | 'max'>) => (g.min === null || g.max === null ? '' : `${g.min}–${g.max}`);

export function factOf(kind: GearKind, g: Pick<Gear, 'holds' | 'min' | 'max' | 'brewing'>): string {
  if (g.brewing === 'espresso') return g.holds ? `${g.holds} g basket` : '';
  return kind === 'grinder' ? rangeText(g) : g.holds ? litres(g.holds) : '';
}

type Row = { make: string; model: string; pop: number; cat?: Brewing; holds?: number | null; filters?: string[]; min?: number | null; max?: number | null; step?: number | null; finer?: 'low' | 'high'; start?: Gear['start'] };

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
      return { kind, name, make: r.make, model: r.model, pop: r.pop ?? 1, gear, fact: factOf(kind, gear) };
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

/** The likeliest first. Slips and stray words are forgiven, but then nothing is taken for certain. */
export function search(all: Model[], query: string, brewing?: Brewing): Match[] {
  const words = fold(query).split(' ').filter(Boolean);
  const joined = words.join('');
  if (query.trim() && !words.length) return [];
  const nth = new Map<string, number>();
  const size = (m: Model) => m.gear.holds ?? 0;
  return all
    .map((m) => {
      const same = !!brewing && m.gear.brewing === brewing;
      if (!words.length) {
        // Nothing typed: the best known, and for grinders and kettles one of each make before the next of any.
        const turn = nth.get(m.make) ?? 0;
        if (m.pop === 3) nth.set(m.make, turn + 1);
        return { m, sure: true, score: brewing && !same ? -1 : m.pop * 100 - (m.kind === 'brewer' ? 0 : turn) };
      }
      const name = fold(m.name).split(' ');
      const hits = words.map((w) => fits(w, name));
      const run = joined.length > 2 && name.join('').includes(joined);
      const found = hits.filter(Boolean).length;
      if (!run && (found * 2 < words.length || !words.some((w, i) => hits[i] && w.length > 2) && words.length > 1 || !found)) return { m, sure: false, score: -1 };
      const missed = run ? 0 : words.length - found;
      const quality = run ? 6 : hits.reduce((n, h) => n + h, 0) / words.length * 2;
      const starts = fold(m.model).startsWith(words.join(' ')) || fold(m.name).startsWith(words.join(' '));
      return { m, sure: !missed, score: 20 + quality * 3 - missed * 6 + m.pop + (starts ? 3 : 0) + (same ? 8 : 0) };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score || a.m.make.localeCompare(b.m.make) || (a.m.kind === 'brewer' ? size(a.m) - size(b.m) : 0) || a.m.name.localeCompare(b.m.name, undefined, { numeric: true }))
    .map(({ m, sure }) => ({ m, sure }));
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
  return all
    .map((c) => ({ c, hits: words.map((w) => fits(w, fold(`${c.name} ${c.roaster} ${c.origin}`).split(' '))) }))
    .filter((x) => x.hits.every(Boolean))
    .sort((a, b) => b.hits.reduce((n, h) => n + h, 0) - a.hits.reduce((n, h) => n + h, 0))
    .map((x) => x.c);
}
