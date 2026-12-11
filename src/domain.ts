import { all, clone, create, get, update } from './db/store';
import type {
  AnyRec,
  Beans,
  Brew,
  Coffee,
  DialIn,
  Equipment,
  Method,
  Overrides,
  Prefs,
  ScaleMode,
  Stage,
  Tag,
  TagKind,
  Step,
  TempUnit,
  Values,
  VolumeUnit,
  WeightUnit,
} from './db/types';

export { clone };

// ---------- Units ----------

export const G_PER_OZ = 28.349523125;
export const ML_PER_FLOZ = 29.5735295625;

/** The kinds of quantity the app shows. Each has its own unit setting. */
export type UnitKind = 'bag' | 'dose' | 'water' | 'kettle' | 'brewer' | 'temp';
type Unit = WeightUnit | VolumeUnit | TempUnit;

function localeDefaults(): Pick<Prefs, UnitKind | 'lowStockUnit'> {
  let region = '';
  try {
    region = new Intl.Locale(navigator.language).maximize().region ?? '';
  } catch {
    /* keep metric */
  }
  const imperial = ['US', 'LR', 'MM'].includes(region);
  // Coffee is dosed in grams nearly everywhere, even where bags are sold by the ounce.
  return imperial
    ? { bag: 'oz', dose: 'g', water: 'g', kettle: 'floz', brewer: 'floz', temp: 'F', lowStockUnit: 'oz' }
    : { bag: 'g', dose: 'g', water: 'g', kettle: 'l', brewer: 'ml', temp: 'C', lowStockUnit: 'g' };
}

const PREFS_ID = 'prefs';

/** Stored prefs, or locale defaults until the user changes something. */
export function prefs(): Omit<Prefs, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {
  const stored = get('prefs', PREFS_ID) as (Prefs & { weight?: WeightUnit; volume?: Exclude<VolumeUnit, 'l'> }) | undefined;
  // Prefs saved when there was one weight unit and one volume unit: bags and capacities keep
  // the unit that was chosen then. Doses and water take the new default.
  const earlier = {
    ...(stored?.weight && { bag: stored.weight }),
    ...(stored?.volume && { kettle: stored.volume, brewer: stored.volume }),
  };
  // Defaults fill in any unit the stored prefs don't have yet.
  return { table: 'prefs', ...localeDefaults(), lowStock: null, ...earlier, ...stored };
}

export function setPrefs(patch: Partial<Prefs>) {
  const cur = get('prefs', PREFS_ID);
  if (cur) update(cur, patch);
  else create('prefs', { ...localeDefaults(), lowStock: null, ...patch }, PREFS_ID);
}

export const unitLabels: Record<Unit, string> = {
  g: 'g',
  oz: 'oz',
  ml: 'ml',
  l: 'L',
  floz: 'fl oz',
  C: '°C',
  F: '°F',
};

export function unitOf(kind: UnitKind): Unit {
  return prefs()[kind];
}

export function toDisplay(kind: UnitKind, v: number, unit: Unit = unitOf(kind)): number {
  if (unit === 'oz') return v / G_PER_OZ;
  if (unit === 'floz') return v / ML_PER_FLOZ;
  if (unit === 'l') return v / 1000;
  if (unit === 'F') return (v * 9) / 5 + 32;
  return v;
}

export function fromDisplay(kind: UnitKind, v: number, unit: Unit = unitOf(kind)): number {
  if (unit === 'oz') return v * G_PER_OZ;
  if (unit === 'floz') return v * ML_PER_FLOZ;
  if (unit === 'l') return v * 1000;
  if (unit === 'F') return ((v - 32) * 5) / 9;
  return v;
}

const decimals: Record<string, number> = { g: 1, oz: 2, ml: 0, l: 2, floz: 1, C: 1, F: 0 };

export function round(v: number, unit: string): number {
  const f = 10 ** (decimals[unit] ?? 1);
  return Math.round(v * f) / f;
}

export function fmt(kind: UnitKind, v: number | null | undefined, unit: Unit = unitOf(kind)): string {
  if (v === null || v === undefined) return '—';
  return `${round(toDisplay(kind, v, unit), unit)} ${unitLabels[unit]}`;
}

export function fmtDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—';
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- Labels ----------

export const equipmentLabel = (e: Equipment | undefined) =>
  e ? [e.make, e.model].filter(Boolean).join(' ') || `Unnamed ${e.type}` : '(missing)';

export function coffeeLabel(c: Coffee | undefined): string {
  if (!c) return '(missing coffee)';
  const roaster = get('roaster', c.roasterId)?.name;
  return [roaster, c.origin, c.estate, c.process].filter(Boolean).join(' · ') || 'Unnamed coffee';
}

export function beansLabel(b: Beans | undefined): string {
  if (!b) return '(missing beans)';
  return `${coffeeLabel(get('coffee', b.coffeeId))}${b.roastDate ? ` — roasted ${b.roastDate}` : ''}`;
}

export function recordLabel(r: AnyRec): string {
  switch (r.table) {
    case 'roaster':
      return r.name || 'Unnamed roaster';
    case 'coffee':
      return coffeeLabel(r);
    case 'beans':
      return beansLabel(r);
    case 'tag':
      return r.name;
    case 'equipment':
      return equipmentLabel(r);
    case 'method':
      return r.name || 'Unnamed method';
    case 'dialin':
      return `${get('method', r.methodId)?.name ?? '(missing method)'} × ${coffeeLabel(get('coffee', r.coffeeId))} v${r.version}`;
    case 'brew':
      return `${new Date(r.startedAt).toLocaleString()} — ${beansLabel(get('beans', r.beansId))}`;
    case 'review':
      return `Review of ${beansLabel(get('beans', get('brew', r.brewId)?.beansId))}`;
    case 'prefs':
      return 'Preferences';
  }
}

export const tableNames: Record<AnyRec['table'], string> = {
  roaster: 'Roaster',
  coffee: 'Coffee',
  beans: 'Beans',
  tag: 'Tag',
  equipment: 'Equipment',
  method: 'Method',
  dialin: 'Dial-in',
  brew: 'Brew',
  review: 'Review',
  prefs: 'Preferences',
};

// ---------- Tags ----------

export const tagKinds: Record<TagKind, { title: string; one: string; where: string }> = {
  tasting: { title: 'Tasting notes', one: 'tasting note', where: 'Describe a coffee' },
  review: { title: 'Review tags', one: 'review tag', where: 'Describe a brew in its review' },
};

export const tagsOf = (kind: TagKind): Tag[] =>
  all('tag')
    .filter((t) => t.kind === kind)
    .sort((a, b) => a.name.localeCompare(b.name));

/** How many coffees or reviews use a tag. */
export function tagUsage(t: Tag): number {
  return t.kind === 'tasting'
    ? all('coffee').filter((c) => c.tagIds.includes(t.id)).length
    : all('review').filter((r) => r.tagIds.includes(t.id)).length;
}

/** Names of the tags that still exist (deleted tags drop out of view). */
export const tagNames = (ids: string[]): string[] =>
  ids.map((id) => get('tag', id)).filter((t) => t && t.deletedAt === null).map((t) => t!.name);

// ---------- Beans ----------

/** Grams taken out of a bag by the brews logged against it. */
export function brewed(beansId: string): number {
  return all('brew')
    .filter((x) => x.beansId === beansId && !(x.status === 'discarded' && x.doseOutcome === 'retained'))
    .reduce((sum, x) => sum + x.actualDose, 0);
}

/** Grams left: bag weight, minus every logged brew, minus whatever went unlogged. */
export function remaining(b: Beans): number {
  return b.qty - brewed(b.id) - (b.usedElsewhere ?? 0);
}

/**
 * The dose the next brew from this bag would most likely use: the dial-in of the method this
 * coffee was last brewed with, at the bag's freshness stage. Before the first brew, the
 * coffee's most recent dial-in. Null when there is nothing to go on.
 */
export function nextDose(b: Beans): number | null {
  const last = all('brew').find((x) => x.status !== 'discarded' && get('beans', x.beansId)?.coffeeId === b.coffeeId);
  const d = last ? currentDialIn(last.methodId, b.coffeeId) : all('dialin').find((x) => x.coffeeId === b.coffeeId);
  const dose = d ? stageValues(d, pickStage(d.stages, daysSinceRoast(b))).dose : last?.planned.dose;
  return dose && dose > 0 ? dose : null;
}

/** Whole doses left in the bag, if a dose is known. */
export function dosesLeft(b: Beans): number | null {
  const dose = nextDose(b);
  return dose === null ? null : Math.max(0, Math.floor(remaining(b) / dose));
}

export function isLow(b: Beans): boolean {
  const p = prefs();
  if (p.lowStockBy === 'doses') {
    const left = dosesLeft(b);
    return p.lowStockDoses != null && left !== null && left < p.lowStockDoses;
  }
  return p.lowStock !== null && remaining(b) < p.lowStock;
}

const DAY = 86_400_000;

export function daysSinceRoast(b: Beans, now = Date.now()): number | null {
  if (!b.roastDate) return null;
  const [y, m, d] = b.roastDate.split('-').map(Number);
  const today = new Date(now);
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((t - Date.UTC(y, m - 1, d)) / DAY);
}

// ---------- Values, stages, scaling ----------

export const emptyValues = (steps = 0): Values => ({
  dose: 15,
  temp: 93,
  grind: null,
  filter: '',
  steps: Array.from({ length: steps }, () => ({ water: null, duration: null })),
});

export function applyOverrides(base: Values, o: Overrides): Values {
  return {
    dose: o.dose ?? base.dose,
    temp: o.temp ?? base.temp,
    grind: o.grind !== undefined ? o.grind : base.grind,
    filter: o.filter ?? base.filter,
    steps: base.steps.map((s, i) => ({ ...s, ...(o.steps?.[i] ?? {}) })),
  };
}

/** Only the values that differ from `base`. */
export function diffValues(base: Values, v: Values): Overrides {
  const o: Overrides = {};
  if (v.dose !== base.dose) o.dose = v.dose;
  if (v.temp !== base.temp) o.temp = v.temp;
  if (v.grind !== base.grind) o.grind = v.grind;
  if (v.filter !== base.filter) o.filter = v.filter;
  v.steps.forEach((s, i) => {
    const b = base.steps[i];
    const d: Partial<Values['steps'][number]> = {};
    if (s.water !== b?.water) d.water = s.water;
    if (s.duration !== b?.duration) d.duration = s.duration;
    if (Object.keys(d).length) (o.steps ??= {})[i] = d;
  });
  return o;
}

/** The stage whose day range contains `days`, if any. */
export function pickStage(stages: Stage[], days: number | null): number | null {
  if (days === null) return null;
  const i = stages.findIndex((s) => days >= s.fromDay && (s.toDay === null || days <= s.toDay));
  return i < 0 ? null : i;
}

export function stageValues(d: Pick<DialIn, 'values' | 'stages'>, stageIndex: number | null): Values {
  const st = stageIndex === null ? undefined : d.stages[stageIndex];
  return st ? applyOverrides(d.values, st.overrides) : clone(d.values);
}

/**
 * Scale to a new dose. 'batch' = bigger batch, same strength (coffee and all
 * water scale). 'strength' = same batch, stronger (only coffee changes).
 * Durations and everything else are left to the user.
 */
export function scaleValues(v: Values, dose: number, mode: ScaleMode): Values {
  const f = v.dose > 0 ? dose / v.dose : 1;
  return {
    ...v,
    dose,
    steps: v.steps.map((s) => ({
      ...s,
      water: s.water === null || mode === 'strength' ? s.water : Math.round(s.water * f * 10) / 10,
    })),
  };
}

/** Water that goes through the brewer (everything before it is emptied). */
export function brewWater(steps: Step[], v: Values): number {
  return v.steps.reduce((sum, s, i) => sum + (steps[i]?.postBrew ? 0 : (s.water ?? 0)), 0);
}

/** Grams of water the grounds hold on to, per gram of coffee. */
export const RETAINED_PER_G = 2;

/** Roughly what comes out of the brewer: the water that went in, less what the grounds keep. */
export function estYield(steps: Step[], v: Values): number {
  return Math.max(0, brewWater(steps, v) - v.dose * RETAINED_PER_G);
}

/**
 * For a post-brew step: how much water takes the cup up to that step's total. Null if the
 * step has no total. Starts from the estimated yield, or from the previous top-up's total.
 */
export function topUp(steps: Step[], v: Values, i: number): number | null {
  const target = v.steps[i]?.water;
  if (!steps[i]?.postBrew || target == null) return null;
  let cup = estYield(steps, v);
  for (let j = 0; j < i; j++) if (steps[j]?.postBrew && v.steps[j]?.water != null) cup = Math.max(cup, v.steps[j].water!);
  return Math.max(0, target - cup);
}

/** All the water in the cup per gram of coffee: brew water plus every top-up. */
export function finalRatio(steps: Step[], v: Values): number | null {
  if (v.dose <= 0) return null;
  const added = steps.reduce((sum, _s, i) => sum + (topUp(steps, v, i) ?? 0), 0);
  return (brewWater(steps, v) + added) / v.dose;
}

export const fmtRatio = (r: number | null): string => (r === null || !Number.isFinite(r) ? '—' : `1:${Math.round(r * 10) / 10}`);

export function kettleWater(steps: Step[], v: Values): number {
  return v.steps.reduce(
    (sum, s, i) => sum + (steps[i]?.postBrew || !steps[i]?.kettle ? 0 : (s.water ?? 0)),
    0,
  );
}

export function totalTime(steps: Step[], v: Values): number {
  return v.steps.reduce((sum, s, i) => sum + (steps[i]?.postBrew ? 0 : (s.duration ?? 0)), 0);
}

export interface Gear {
  brewer?: Equipment;
  kettle?: Equipment;
  grinder?: Equipment;
}

export const gearOf = (m: Pick<Method, 'brewerId' | 'kettleId' | 'grinderId'> | undefined): Gear => ({
  brewer: get('equipment', m?.brewerId),
  kettle: get('equipment', m?.kettleId),
  grinder: get('equipment', m?.grinderId),
});

/** Problems that can't be fixed mid-brew, surfaced before it starts. */
export function warnings(steps: Step[], v: Values, gear: Gear): string[] {
  const out: string[] = [];
  const bw = brewWater(steps, v);
  const kw = kettleWater(steps, v);
  const bc = gear.brewer?.maxCapacity;
  const kc = gear.kettle?.maxCapacity;
  if (bc != null && bw > bc)
    out.push(`${fmt('water', bw)} of water is more than the brewer holds (${fmt('brewer', bc)}).`);
  if (kc != null && kw > kc)
    out.push(`${fmt('water', kw)} of kettle water is more than the kettle holds (${fmt('kettle', kc)}).`);
  const g = gear.grinder;
  if (v.grind !== null && g && ((g.grindMin !== null && v.grind < g.grindMin) || (g.grindMax !== null && v.grind > g.grindMax)))
    out.push(`Grind setting ${v.grind} is outside the grinder's range (${g.grindMin ?? '…'}–${g.grindMax ?? '…'}).`);
  return out;
}

// ---------- Dial-ins ----------

export function dialInVersions(methodId: string, coffeeId: string): DialIn[] {
  return all('dialin')
    .filter((d) => d.methodId === methodId && d.coffeeId === coffeeId)
    .sort((a, b) => b.version - a.version);
}

export const currentDialIn = (methodId: string, coffeeId: string): DialIn | undefined =>
  dialInVersions(methodId, coffeeId)[0];

/** Latest version of every Method × Coffee pair. */
export function currentDialIns(): DialIn[] {
  const seen = new Map<string, DialIn>();
  for (const d of all('dialin')) {
    const k = `${d.methodId}|${d.coffeeId}`;
    const cur = seen.get(k);
    if (!cur || d.version > cur.version) seen.set(k, d);
  }
  return [...seen.values()];
}

/** A post-review adjustment: new version; `values` are for the stage the brew used. */
export function adjustDialIn(d: DialIn, stageIndex: number | null, values: Values): DialIn {
  const next = clone({ values: d.values, stages: d.stages });
  if (stageIndex !== null && next.stages[stageIndex]) {
    next.stages[stageIndex].overrides = diffValues(next.values, values);
  } else {
    next.values = values;
  }
  const latest = currentDialIn(d.methodId, d.coffeeId) ?? d;
  return create('dialin', {
    methodId: d.methodId,
    coffeeId: d.coffeeId,
    version: latest.version + 1,
    ...next,
  });
}

// ---------- Brews ----------

export const activeBrew = (): Brew | undefined => all('brew').find((b) => b.status === 'in_progress');

/** Index of the step in progress (or next to start); -1 when all are done. */
export const currentStep = (b: Brew): number => b.actual.findIndex((s) => s.endedAt === null);

export const actualDuration = (b: Brew, i: number): number | null => {
  const s = b.actual[i];
  return s?.startedAt != null && s.endedAt != null ? (s.endedAt - s.startedAt) / 1000 : null;
};

// ---------- Display helpers ----------

/** "Ethiopia Gedeb" — the coffee itself, without its roaster. */
export const coffeeTitle = (c: Coffee | undefined): string =>
  c ? [c.origin, c.estate].filter(Boolean).join(' ') || 'Unnamed coffee' : '(missing coffee)';

/** "Onyx · Washed · Light" */
export const coffeeSub = (c: Coffee | undefined): string =>
  c
    ? [get('roaster', c.roasterId)?.name, c.process, c.roastLevel && `${c.roastLevel} roast`].filter(Boolean).join(' · ')
    : '';

export const fmtDate = (ms: number): string =>
  new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export const fmtDateTime = (ms: number): string =>
  new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
