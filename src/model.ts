// What the app knows, and every rule about it. No UI, no storage.
// Stored units: grams, °C, seconds, 'YYYY-MM-DD', epoch ms.

export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

/** One bag of coffee. Only the name is ever required. */
export interface Bag extends Base {
  type: 'bag';
  name: string;
  roaster: string;
  roasted: string; // 'YYYY-MM-DD' or ''
  size: number | null; // grams, as bought
  /** Grams gone without a cup logged here; set by correcting what's left. */
  gone: number;
  roast: '' | 'light' | 'medium' | 'dark';
  process: string;
  notes: string[]; // tasting notes
  link: string;
  hue: Hue;
  finishedAt: number | null;
}

export interface Step {
  name: string;
  /** What the scale should read when this step is done. null = no water in this step. */
  to: number | null;
  /** null = as long as it takes; waits for a tap. */
  secs: number | null;
  note: string;
  /** Added after brewing (diluting in the cup), so the brewer needn't hold it. */
  cup: boolean;
}

/** The numbers that are dialled in for each coffee. */
export interface Params {
  dose: number;
  water: number;
  temp: number | null;
  grind: number | null; // the number on the grinder; lower is finer
  /** For grinders without a known number: steps finer (−) or coarser (+) than the recipe's word. */
  nudge: number;
}

/** Numbers known to work for a coffee before any cup was logged here (from prototype 1's dial-ins). */
export interface Seed {
  coffee: string;
  phase: Phase | null;
  at: number;
  params: Params;
}

export interface Recipe extends Base {
  type: 'recipe';
  name: string;
  filter: string;
  /** Grams the brewer can hold. */
  holds: number | null;
  dose: number;
  temp: number | null;
  grind: number | null;
  grindWord: string;
  steps: Step[];
  /** When its numbers last changed: cups from before then no longer say where to start. */
  tunedAt: number;
  seeds: Seed[];
}

/** One brew and how it was. Holds copies of everything it used, so later edits never change it. */
export interface Cup extends Base {
  type: 'cup';
  bagId: string | null;
  coffee: string;
  roaster: string;
  hue: Hue;
  recipeId: string;
  recipe: string;
  at: number;
  /** Days since roast when brewed. */
  day: number | null;
  params: Params;
  grindWord: string;
  /** Seconds the brew took; null if it was logged without the timer. */
  secs: number | null;
  /** The coffee was used but the brew was thrown out. */
  tossed: boolean;
  rating: number; // 0 = not rated
  taste: Axis; // −1 sour, 0 just right, 1 bitter
  body: Axis; // −1 weak, 0 just right, 1 strong
  /** Use the suggested change next time. */
  adjust: boolean;
  note: string;
}
export type Axis = -1 | 0 | 1 | null;

export interface Settings extends Base {
  type: 'settings';
  temp: 'C' | 'F';
  bagUnit: 'g' | 'oz';
  sound: boolean;
  bagId: string | null;
  recipeId: string | null;
  /** Numbers changed for the next cup but not brewed yet. */
  tweaks: { key: string; params: Partial<Params> } | null;
  live: Live | null;
}

export type Rec = Bag | Recipe | Cup | Settings;

// ---------- Colour ----------

export const HUES = ['guava', 'mango', 'lagoon', 'jacaranda', 'fern', 'flame', 'msasa', 'citrus'] as const;
export type Hue = (typeof HUES)[number];

/** The colour used least on the shelf, so neighbours differ. */
export function nextHue(bags: Bag[]): Hue {
  const open = bags.filter((b) => !b.finishedAt);
  const uses = (h: Hue) => open.filter((b) => b.hue === h).length * 1000 + bags.filter((b) => b.hue === h).length;
  return [...HUES].sort((a, b) => uses(a) - uses(b))[0];
}

// ---------- Bags ----------

export type Phase = 'Resting' | 'Peak' | 'Fading' | 'Stale';
const DAY = 86_400_000;

export const isoDay = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Whole days since roasting; null if unknown or still to come. */
export function ageOn(roasted: string, at: number): number | null {
  if (!/^\d{4}-\d\d-\d\d$/.test(roasted)) return null;
  const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
  const n = Math.round((utc(isoDay(at)) - utc(roasted)) / DAY);
  return n >= 0 ? n : null;
}

export function phaseOf(day: number | null): Phase | null {
  if (day === null) return null;
  return day <= 4 ? 'Resting' : day <= 21 ? 'Peak' : day <= 35 ? 'Fading' : 'Stale';
}

/** Two bags are the same coffee when roaster and name match. */
export const coffeeKey = (c: { roaster: string; name: string } | null | undefined) =>
  c ? `${c.roaster}|${c.name}`.toLowerCase().replace(/\s+/g, ' ').trim() : '';

/** Grams used by the cups brewed from a bag. */
export const usedFrom = (bagId: string, cups: Cup[]) =>
  cups.reduce((n, c) => (c.bagId === bagId ? n + c.params.dose : n), 0);

export const leftIn = (bag: Bag, cups: Cup[]): number | null =>
  bag.size === null ? null : Math.max(0, bag.size - bag.gone - usedFrom(bag.id, cups));

/** Whole cups left; the hair floating point can lose doesn't cost one. */
export const cupsLeft = (left: number, dose: number) => (dose > 0 ? Math.floor(left / dose + 1e-6) : 0);

// ---------- Recipes ----------

export const waterOf = (steps: Step[]) => steps.reduce((n, s) => s.to ?? n, 0);

/** The most the brewer has to hold. */
export const inBrewer = (steps: Step[]) => steps.reduce((n, s) => (s.to !== null && !s.cup ? s.to : n), 0);

export const timeOf = (steps: Step[]) => steps.reduce((n, s) => n + (s.secs ?? 0), 0);

export const baseParams = (r: Recipe): Params => ({
  dose: r.dose,
  water: waterOf(r.steps),
  temp: r.temp,
  grind: r.grind,
  nudge: 0,
});

/** The recipe's steps for a cup of another size. In-between targets land on easy numbers; the last is exact. */
export function scaleSteps(steps: Step[], water: number): Step[] {
  const from = waterOf(steps);
  if (!from || from === water) return steps.map((s) => ({ ...s }));
  return steps.map((s) => {
    if (s.to === null) return { ...s };
    if (s.to === from) return { ...s, to: water };
    const exact = (s.to * water) / from;
    const grain = water >= 120 ? 5 : 1;
    return { ...s, to: Math.min(water, Math.max(1, Math.round(exact / grain) * grain)) };
  });
}

export const half = (n: number) => Math.round(n * 2) / 2;

/** A bigger or smaller cup of the same strength. */
export const resize = (p: Params, water: number): Params => ({
  ...p,
  water,
  dose: p.water > 0 ? Math.max(0.5, half((p.dose * water) / p.water)) : p.dose,
});

export const ratio = (p: Params) => (p.dose > 0 ? `1:${Math.round((p.water / p.dose) * 10) / 10}` : '');

// ---------- Dialling in ----------

/** The change a review asks for. One grind step for flavour, about 6% more or less coffee for strength. */
export function suggestion(c: Pick<Cup, 'params' | 'taste' | 'body'>): Partial<Params> | null {
  const out: Partial<Params> = {};
  const p = c.params;
  if (c.taste) {
    // Sour is under-extracted: finer. Bitter is over-extracted: coarser.
    if (p.grind !== null) out.grind = Math.max(0, p.grind + c.taste);
    else out.nudge = p.nudge + c.taste;
  }
  if (c.body) out.dose = Math.max(0.5, p.dose - c.body * Math.max(0.5, half(p.dose * 0.06)));
  return Object.keys(out).length ? out : null;
}

export const nextParams = (c: Cup): Params => ({ ...c.params, ...(c.adjust ? suggestion(c) : null) });

export interface Start {
  params: Params;
  /** Which cup the numbers come from; undefined = the recipe, or numbers brought in with it. */
  cup?: Cup;
  seeded: boolean;
}

/** The numbers to begin the next cup from. */
export function startFor(bag: Bag | null | undefined, recipe: Recipe, cups: Cup[], now: number): Start {
  const key = coffeeKey(bag);
  const phase = phaseOf(bag ? ageOn(bag.roasted, now) : null);
  const known: (Seed & { cup?: Cup })[] = [
    ...cups
      .filter((c) => !c.tossed && c.recipeId === recipe.id && c.at >= recipe.tunedAt)
      .map((cup) => ({
        coffee: cup.coffee ? coffeeKey({ roaster: cup.roaster, name: cup.coffee }) : '',
        phase: phaseOf(cup.day),
        at: cup.at,
        params: nextParams(cup),
        cup,
      })),
    ...recipe.seeds.filter((s) => s.at >= recipe.tunedAt),
  ]
    .filter((s) => s.coffee === key)
    .sort((a, b) => b.at - a.at);
  const best = known.find((s) => s.phase === phase) ?? known[0];
  return best
    ? { params: { ...best.params }, cup: best.cup, seeded: !best.cup }
    : { params: baseParams(recipe), seeded: false };
}

// ---------- The brew clock ----------

export interface Live {
  cupId: string;
  bagId: string | null;
  recipeId: string;
  params: Params;
  steps: Step[];
  /** When the first step begins (a few seconds after Start is tapped). */
  startAt: number;
  /** Actual lengths of steps that were cut short, extended, or ended by hand. */
  took: Record<number, number>;
}

export interface Moment {
  /** Seconds since the first step began; negative during the lead-in. */
  t: number;
  index: number;
  /** Seconds into this step. */
  into: number;
  /** Seconds to go; null = waits for a tap. Below zero = the last step has run over. */
  left: number | null;
  /** 0–1 of the timed brew. */
  progress: number;
}

export const stepLength = (l: Live, i: number): number | null => l.took[i] ?? l.steps[i].secs;

/** Where the brew is. Worked out from the start time alone, so a reload or a locked phone loses nothing. */
export function momentAt(l: Live, now: number): Moment {
  const t = (now - l.startAt) / 1000;
  let start = 0;
  let index = 0;
  for (; index < l.steps.length - 1; index++) {
    const len = stepLength(l, index);
    if (len === null || t < start + len) break;
    start += len;
  }
  const len = stepLength(l, index);
  const into = Math.max(0, t - start);
  const total = l.steps.reduce((n, _, i) => n + (stepLength(l, i) ?? 0), 0);
  // While a step waits for a tap, the clock runs on but the brew doesn't.
  const done = start + (len === null ? 0 : Math.min(into, len));
  return { t, index, into, left: len === null ? null : start + len - t, progress: total ? Math.min(1, Math.max(0, done / total)) : 0 };
}

/** Times (epoch ms) of the coming step changes that need no tap. */
export function comingChanges(l: Live, now: number): { at: number; last: boolean }[] {
  const out: { at: number; last: boolean }[] = [];
  let end = l.startAt;
  if (end > now) out.push({ at: end, last: false });
  for (let i = 0; i < l.steps.length; i++) {
    const len = stepLength(l, i);
    if (len === null) break;
    end += len * 1000;
    if (end > now) out.push({ at: end, last: i === l.steps.length - 1 });
  }
  return out;
}

/** How long the brew took, ignoring a finish tapped long after the fact. */
export function brewSeconds(l: Live, now: number): number {
  const m = momentAt(l, now);
  const waited = m.left === null ? m.into : Math.max(0, -m.left);
  return Math.max(0, Math.round(waited > 600 ? m.t - waited : m.t));
}

// ---------- Words and numbers ----------

const num = (n: number, digits = 1) => String(Math.round(n * 10 ** digits) / 10 ** digits);
export const grams = (n: number) => `${num(n)} g`;
export const OZ = 28.349523125;

export const weight = (g: number, unit: 'g' | 'oz') => (unit === 'oz' ? `${num(g / OZ)} oz` : `${num(g, 0)} g`);

export const toF = (c: number) => (c * 9) / 5 + 32;
export const toC = (f: number) => ((f - 32) * 5) / 9;
export const degrees = (c: number | null, unit: 'C' | 'F') =>
  c === null ? '–' : `${Math.round(unit === 'F' ? toF(c) : c)}°${unit}`;

export function clock(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "1:30", "90", "2m" → seconds. */
export function parseClock(text: string): number | null {
  const t = text.trim();
  const m = /^(\d{1,3}):([0-5]?\d)$/.exec(t);
  if (m) return +m[1] * 60 + +m[2];
  const min = /^(\d{1,3})\s*m$/.exec(t);
  if (min) return +min[1] * 60;
  return /^\d{1,5}$/.test(t) ? +t : null;
}

/** A plain number as people type it: "17.5", "17,5", "1,000". */
export function parseNumber(text: string): number | null {
  let t = text.trim();
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  t = t.replace(',', '.');
  if (!/^(\d{1,7}\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
}

export function grindText(p: Pick<Params, 'grind' | 'nudge'>, word: string): string {
  if (p.grind !== null) return num(p.grind, 2);
  const base = word || 'Medium';
  if (!p.nudge) return base;
  const how = p.nudge < 0 ? 'finer' : 'coarser';
  return Math.abs(p.nudge) === 1 ? `${base}, a touch ${how}` : `${base}, ${how}`;
}

/** What changes from one set of numbers to the next, in words. */
export function changeText(from: Params, to: Partial<Params>): string {
  const out: string[] = [];
  if (to.grind != null && from.grind !== null && to.grind !== from.grind)
    out.push(`grind ${to.grind < from.grind ? 'finer' : 'coarser'}, ${num(from.grind, 2)} → ${num(to.grind, 2)}`);
  if (to.nudge !== undefined && to.nudge !== from.nudge) out.push(`grind a touch ${to.nudge < from.nudge ? 'finer' : 'coarser'}`);
  if (to.dose !== undefined && to.dose !== from.dose)
    out.push(`${to.dose > from.dose ? 'more' : 'less'} coffee, ${num(from.dose)} → ${grams(to.dose)}`);
  const text = out.join(' and ');
  return text && text[0].toUpperCase() + text.slice(1);
}

export function dayName(t: number, now: number): string {
  const gap = Math.round((Date.parse(isoDay(now)) - Date.parse(isoDay(t))) / DAY);
  if (gap === 0) return 'Today';
  if (gap === 1) return 'Yesterday';
  const d = new Date(t);
  return d.toLocaleDateString(undefined, {
    weekday: gap > 0 && gap < 7 ? 'long' : undefined,
    ...(gap > 0 && gap < 7 ? {} : { day: 'numeric', month: 'long' }),
    ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }),
  });
}

export const timeOfDay = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
