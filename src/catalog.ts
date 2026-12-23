// Real brewers, grinders and kettles with their sizes and ranges, bundled with the app so it works offline.
// Loaded only when someone searches. What they pick is copied into a Gear record of their own.
import type { Brewing, Gear, GearKind } from './model';

export interface Model {
  kind: GearKind;
  name: string;
  make: string;
  model: string;
  pop: number;
  gear: Pick<Gear, 'brewing' | 'holds' | 'filters' | 'min' | 'max' | 'step' | 'finer' | 'start'>;
  /** What matters about it, in a few characters. */
  fact: string;
  text: string;
}

const NONE: Model['gear'] = { brewing: 'other', holds: null, filters: [], min: null, max: null, step: 1, finer: 'low', start: {} };
export const blankGear = (kind: GearKind, name: string, brewing: Brewing = 'other') => ({ ...NONE, kind, name, brewing });

export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim();
const litres = (ml: number) => (ml >= 1000 ? `${Math.round(ml / 10) / 100} L` : `${ml} ml`);
export const rangeText = (g: Pick<Gear, 'min' | 'max'>) => (g.min === null || g.max === null ? '' : `${g.min}–${g.max}`);

export function factOf(kind: GearKind, g: Pick<Gear, 'holds' | 'min' | 'max'>): string {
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
  (cache[kind] ??= files[kind]().then((m) =>
    (m.default as Row[]).map((r) => {
      const gear = { ...NONE, brewing: r.cat ?? 'other', holds: r.holds ?? null, filters: r.filters ?? [], min: r.min ?? null, max: r.max ?? null, step: r.step || 1, finer: r.finer ?? 'low', start: r.start ?? {} } as Model['gear'];
      // "AeroPress AeroPress Go" helps nobody.
      const name = fold(r.model).startsWith(fold(r.make)) ? r.model : `${r.make} ${r.model}`;
      return { kind, name, make: r.make, model: r.model, pop: r.pop ?? 1, gear, fact: factOf(kind, gear), text: ` ${fold(name)} ${fold(name).replace(/ /g, '')}` };
    }),
  ));

/** Every word typed must begin a word of the name (or sit in it run together, as in "v6002"). Best and best-known first. */
export function search(all: Model[], query: string, brewing?: Brewing): Model[] {
  const q = fold(query);
  const words = q.split(' ').filter(Boolean);
  const joined = q.replace(/ /g, '');
  return all
    .map((m) => {
      if (!words.length) return { m, score: !brewing || m.gear.brewing === brewing ? m.pop : -1 };
      const hit = words.every((w) => m.text.includes(` ${w}`)) || (joined.length > 2 && m.text.includes(joined));
      if (!hit) return { m, score: -1 };
      const starts = fold(m.model).startsWith(q) || fold(m.name).startsWith(q);
      return { m, score: m.pop + (starts ? 3 : 0) + (brewing && m.gear.brewing === brewing ? 10 : 0) };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score || a.m.name.localeCompare(b.m.name, undefined, { numeric: true }))
    .map((x) => x.m);
}
