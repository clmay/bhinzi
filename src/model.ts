// What the app knows, and every rule about it. No UI, no storage.
import { type Hue, PRESETS } from './colour';
// Stored units: grams, °C, seconds, 'YYYY-MM-DD', epoch ms.

export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  /** Part of the sample data, so it can be cleared away without touching anything real. */
  sample?: boolean;
}

export type GearKind = 'brewer' | 'grinder' | 'kettle';
export const BREWS = ['pourover', 'drip', 'espresso', 'aeropress', 'french', 'release', 'moka', 'other'] as const;
/** How a brewer works, which decides its recipes and how strictly its size counts. */
export type Brewing = (typeof BREWS)[number];
/** Machines that heat their own water, so no kettle comes into it. */
export const heatsItself = (b: Brewing | undefined) => b === 'espresso' || b === 'drip';

/** A brewer, grinder, or kettle the user owns. Filled in from the catalogue, or by hand. */
export interface Gear extends Base {
  type: 'gear';
  kind: GearKind;
  name: string;
  brewing: Brewing; // brewers
  /** AeroPress: how its owner said they stand it, for its first recipe. */
  inverted?: boolean;
  /** Grams of water it takes; for espresso, grams of coffee its basket takes. Null = not known, so nothing is checked. */
  holds: number | null;
  filters: string[]; // brewers
  min: number | null; // grinders: the range of its dial
  max: number | null;
  step: number;
  /** Which way is finer on its dial. */
  finer: 'low' | 'high';
  /** Where the dial usually sits for each way of brewing. */
  start: Partial<Record<Brewing, number>>;
}

/** One bag of coffee. Only the name is ever required. */
export interface Bag extends Base {
  type: 'bag';
  name: string;
  roaster: string;
  /** Where it grew, in the owner's words. Never worked out from the name. */
  origin: string;
  roasted: string; // 'YYYY-MM-DD' or ''
  size: number | null; // grams, as bought
  /** What the bag cost, in the owner's own currency. Missing on bags from before it was asked. */
  price?: number | null;
  /** Grams gone without a cup logged here; set by correcting what's left. */
  gone: number;
  /** When each correction was made, and what it added to `gone`. */
  fixes?: { at: number; by: number }[];
  /** 0 light, 5 medium, 10 dark, in whole stops; null = not known. */
  roast: number | null;
  process: string;
  notes: string[]; // tasting notes
  link: string;
  hue: Hue;
  finishedAt: number | null;
}

export interface Step {
  /** What a coffee's own pours hold on to, so a method's steps can be renamed or moved about. */
  id?: string;
  name: string;
  /** What the scale should read when this step is done. null = no water in this step. */
  to: number | null;
  /** How long it should take; null = as long as it takes, with no clock to watch. Either way it ends with a tap. */
  secs: number | null;
  note: string;
  /** This step's water comes from somewhere other than the kettle: ice, or cold from the tap. */
  elsewhere?: boolean;
}

/** The numbers of one cup. */
export interface Params {
  dose: number;
  water: number;
  temp: number | null;
  grind: number | null; // the number on the grinder
  /** For grinders without a known number: steps finer (−) or coarser (+) than the recipe's word. */
  nudge: number;
}

/**
 * What's different about a method for one coffee, and nothing else: whatever isn't here follows the method, even when the
 * method is edited later.
 */
export interface Tweaks {
  dose?: number;
  temp?: number;
  /** A setting on the grinder it was brewed with. */
  grind?: number;
  nudge?: number;
  /** Grams poured in a step, by the step's id. */
  pours?: Record<string, number>;
}

/** What was changed for a coffee before any cup was logged here (from prototype 1). */
export interface Seed {
  coffee: string;
  phase: Phase | null;
  at: number;
  tweaks: Tweaks;
}

export interface Recipe extends Base {
  type: 'recipe';
  name: string;
  filter: string;
  brewerId: string | null;
  /** AeroPress: brewed upside down. */
  inverted?: boolean;
  dose: number;
  temp: number | null;
  /** A setting on `grinderId`; another grinder starts from the word. */
  grind: number | null;
  grinderId: string | null;
  grindWord: string;
  steps: Step[];
  seeds: Seed[];
}

/** One brew and how it was. Holds copies of everything it used, so later edits never change it. */
export interface Cup extends Base {
  type: 'cup';
  bagId: string | null;
  coffee: string;
  roaster: string;
  hue: Hue;
  /** How it was brewed: the brewer, by its name today, and which way up. */
  brewerId: string | null;
  method: string;
  inverted?: boolean;
  /** Never shown: the recipe it was brewed by. '' once that recipe is deleted. */
  recipeId: string;
  /** How it differed from that recipe. The next cup starts from these. */
  tweaks: Tweaks;
  at: number;
  /** Days since roast when brewed. */
  day: number | null;
  params: Params;
  /** The pours and times it was brewed with. A record: the next cup's come from its recipe and its tweaks. */
  steps?: Step[];
  grindWord: string;
  grinderId: string | null;
  /** What one step finer adds to the grind on that grinder (−1 on most). */
  fine: number;
  /** Grams in the tablespoon the coffee was measured with, if it was. */
  spoon?: number;
  /** Seconds the brew took; null if it was logged without the timer. */
  secs: number | null;
  /** Espresso: `water` is what came out. */
  espresso?: boolean;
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
  /** Grams of coffee in a tablespoon, for those who measure it that way; null to weigh it. Amounts are kept in grams either way. */
  spoon: number | null;
  sound: boolean;
  /** Something to read while a step runs. */
  facts: boolean;
  bagId: string | null;
  recipeId: string | null;
  grinderId: string | null;
  kettleId: string | null;
  /** Say when a bag is running low: never, at so many cups, or at so much coffee. */
  lowBy: 'never' | 'cups' | 'weight';
  lowCups: number;
  /** Grams; null until they've said how much. */
  lowWeight: number | null;
  /** What has been changed for a coffee's next cup but not brewed yet, by bag and method. */
  dials: Record<string, Dial>;
  /** Setup is over, even if every recipe is deleted later. */
  welcomed?: boolean;
  /** The sample data has been put in once; it doesn't come back by itself. */
  sampled?: boolean;
  /** What was in use before the sample data came. */
  before?: Pick<Settings, 'bagId' | 'recipeId' | 'grinderId' | 'kettleId'> | null;
  live: Live | null;
}

export interface Dial {
  /** All of them, those of the last cup too. */
  tweaks: Tweaks;
  /** The grinder a changed grind was for. */
  grinderId: string | null;
  /** How fresh the beans were when these numbers were settled on, if that wasn't at the last cup. */
  stage?: Phase;
  /** The method as of when (its `updatedAt`) it was last asked whether this coffee goes along with it. */
  seen?: number;
}

export type Rec = Bag | Recipe | Cup | Gear | Settings;

// ---------- Colour ----------

/** The colour used least on the shelf, so neighbours differ. */
export function nextHue(bags: Bag[]): Hue {
  const open = bags.filter((b) => !b.finishedAt);
  const uses = (h: Hue) => open.filter((b) => b.hue === h).length * 1000 + bags.filter((b) => b.hue === h).length;
  return PRESETS.map((p) => p.hue).sort((a, b) => uses(a) - uses(b))[0];
}

// ---------- Bags ----------

/** Tags are lower case, each once, however they were typed. */
export const tagged = (words: string[]) => [...new Set(words.map((w) => w.trim().replace(/\s+/g, ' ').toLowerCase()).filter(Boolean))];

/** How dark a roast is, in words: the eleven stops of the slider come down to five. */
export const roastWord = (n: number) => (n <= 2 ? 'light' : n <= 4 ? 'medium-light' : n === 5 ? 'medium' : n <= 7 ? 'medium-dark' : 'dark');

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

/** The same, but a roaster left blank on either side doesn't tell them apart. */
export function sameCoffee(a: string, b: string): boolean {
  const [ra, na] = a.split('|');
  const [rb, nb] = b.split('|');
  return !!na && na === nb && (ra === rb || !ra || !rb);
}

/** Was this cup made from this bag, or another bag of the same coffee? No bag matches cups without one. */
export const cupOf = (c: Cup, bag: Bag | null | undefined) =>
  bag ? c.bagId === bag.id || sameCoffee(coffeeKey({ roaster: c.roaster, name: c.coffee }), coffeeKey(bag)) : !c.bagId && !c.coffee;

/** Grams used by the cups brewed from a bag. */
export const usedFrom = (bagId: string, cups: Cup[]) =>
  cups.reduce((n, c) => (c.bagId === bagId ? n + c.params.dose : n), 0);

export const leftIn = (bag: Bag, cups: Cup[]): number | null =>
  bag.size === null ? null : Math.max(0, bag.size - bag.gone - usedFrom(bag.id, cups));

/** Whole cups left; the hair floating point can lose doesn't cost one. */
export const cupsLeft = (left: number, dose: number) => (dose > 0 ? Math.floor(left / dose + 1e-6) : 0);

/** Is this little enough to mention? */
export function isLow(s: Pick<Settings, 'lowBy' | 'lowCups' | 'lowWeight'>, left: number, dose: number): boolean {
  if (s.lowBy === 'cups') return cupsLeft(left, dose) <= s.lowCups;
  // Two bags and one unit conversion apart, a hair shouldn't decide it.
  return s.lowBy === 'weight' && s.lowWeight !== null && left <= s.lowWeight + 0.05;
}

/** How fast a bag is going: grams a day over its last three weeks of use, and the day it runs out at that rate. */
export function paceOf(bag: Bag, cups: Cup[], now: number): { perDay: number; out: number } | null {
  const left = leftIn(bag, cups);
  const mine = cups.filter((c) => c.bagId === bag.id && c.at <= now && now - c.at < 21 * DAY);
  if (left === null || mine.length < 3) return null;
  const days = Math.max(1, (now - Math.min(...mine.map((c) => c.at))) / DAY);
  const perDay = mine.reduce((n, c) => n + c.params.dose, 0) / days;
  return { perDay, out: now + (left / perDay) * DAY };
}

/**
 * What was in the bag after each cup, oldest first, beginning with what it held before any of them. Worked out backwards from
 * what's left now: beans only ever go down, so if there turned out to be more than we thought, it was there all along.
 */
export function levelsOf(bag: Bag, cups: Cup[]): { at: number; left: number; cup?: Cup }[] {
  if (bag.size === null) return [];
  const events = [
    ...cups.filter((c) => c.bagId === bag.id).map((cup) => ({ at: cup.at, by: cup.params.dose, cup })),
    ...(bag.fixes ?? []).map((x) => ({ at: x.at, by: Math.max(0, x.by), cup: undefined })),
  ].sort((a, b) => a.at - b.at);
  const first = Math.min(bag.createdAt, events[0]?.at ?? bag.createdAt);
  let left = bag.size - bag.gone - usedFrom(bag.id, cups);
  const levels: { at: number; left: number; cup?: Cup }[] = [];
  for (const e of events.reverse()) {
    levels.push({ at: e.at, left: Math.max(0, left), cup: e.cup });
    // Never more than it was sold with.
    left = Math.min(bag.size, left + e.by);
  }
  return [...levels, { at: first, left: Math.max(0, left) }].reverse();
}

// ---------- Gear ----------

const tidy = (n: number) => Math.round(n * 1000) / 1000;

/** What one worthwhile step finer adds to the dial. Dials with hundreds of clicks move several at once. */
export function fineOf(g: Gear | null | undefined): number {
  if (!g) return -1;
  const clicks = g.min !== null && g.max !== null ? (g.max - g.min) / g.step : 40;
  return tidy(g.step * Math.max(1, Math.round(clicks / 45))) * (g.finer === 'low' ? -1 : 1);
}

/**
 * Where to begin on a grinder. The number published for the way of brewing comes first: anyone can look it up, and it's
 * easily changed. Only what a chart leaves out is worked out from the points it has. "Pour-over" on a chart means a V60,
 * so the recipe's word places flat beds and Chemexes on the coarser side of it.
 */
export function startOn(g: Gear | null | undefined, b: Brewing, word = ''): { at: number; estimated: boolean } | undefined {
  if (!g) return undefined;
  const s = g.start;
  const between = (from: number | undefined, to: number | undefined, part: number) => (from === undefined || to === undefined ? undefined : from + (to - from) * part);
  const w = word.trim().toLowerCase();
  const plain = b === 'pourover' && /^medium(-coarse)?$/.test(w) ? undefined : s[b];
  if (plain !== undefined) return { at: plain, estimated: false };
  if (b === 'espresso' || b === 'moka') return undefined;
  const medium = s.release ?? between(s.pourover, s.french, 0.35);
  const at =
    b === 'aeropress' ? between(s.espresso ?? s.moka, s.pourover, 0.6)
    : b === 'french' ? undefined
    : { 'medium-fine': s.pourover, 'medium-coarse': between(medium, s.french, 0.5) ?? medium, coarse: s.french }[w] ?? medium ?? s.pourover;
  return at === undefined ? undefined : { at: onDial(g, at), estimated: true };
}

/** The nearest setting the dial really has. */
export function onDial(g: Gear | null | undefined, n: number): number {
  if (!g) return Math.max(0, n);
  const from = g.min ?? 0;
  const snapped = tidy(from + Math.round((n - from) / g.step) * g.step);
  return Math.min(g.max ?? Infinity, Math.max(from, snapped));
}

/**
 * Water that passes through the brewer. A last pour, after a step without one such as a press, has nothing left to brew it:
 * that's topping up the cup, so the brewer needn't hold it.
 */
export const needs = (steps: Step[]) => waterOf(steps.length > 1 && steps.at(-1)!.to !== null && steps.at(-2)!.to === null ? steps.slice(0, -1) : steps);

/** Water the kettle has to supply. */
export const fromKettle = (steps: Step[]) => tidy(steps.reduce((n, s, i) => (s.elsewhere ? n : n + Math.max(0, poured(steps, i) ?? 0)), 0));

export interface Problem {
  what: 'beans' | 'brewer' | 'kettle';
  text: string;
  /** It can't be done, as opposed to being a bad idea. */
  stop: boolean;
  /** Numbers that would work. */
  fix?: Pick<Params, 'dose' | 'water'>;
}


/** Everything that would spoil this cup half-way, found while it can still be put right. */
export function problemsWith(a: { params: Params; steps: Step[]; brewer?: Gear | null; kettle?: Gear | null; left: number | null; spoon?: number | null }): Problem[] {
  const out: Problem[] = [];
  const { params: p, brewer, kettle, left } = a;
  const coffee = (g: number) => coffeeText(g, a.spoon);
  const espresso = brewer?.brewing === 'espresso';
  const steps = scaleSteps(a.steps, p.water);
  const water = espresso ? 0 : needs(steps);
  const boiled = fromKettle(steps);
  /** The biggest cup that asks no more than `room` of the brewer, or of the kettle. */
  const fit = (room: number, of: typeof needs) => {
    let total = Math.floor((p.water * room) / of(steps) / 5) * 5;
    while (total > 5 && of(scaleSteps(a.steps, total)) > room) total -= 5;
    const next = resize(p, total);
    return { dose: next.dose, water: next.water };
  };
  if (left !== null && p.dose > left + 0.25) {
    // Rounding down keeps the smaller cup within what's there.
    const dose = Math.floor(left * 2) / 2;
    out.push({
      what: 'beans',
      stop: true,
      text: left < 1 ? 'This bag is empty.' : `This takes ${coffee(p.dose)} of coffee, and the bag has ${a.spoon ? coffee((Math.floor((left / a.spoon) * 4) / 4) * a.spoon) : grams(left)}.`,
      // Half a basket doesn't make half a shot.
      fix: dose >= 6 && !espresso ? { dose, water: Math.round((p.water * dose) / p.dose / 5) * 5 } : undefined,
    });
  }
  // A gram over is common practice.
  if (espresso && brewer.holds && p.dose > brewer.holds + 1)
    out.push({ what: 'brewer', stop: false, text: `This basket is made for ${coffee(brewer.holds)}, and this is ${coffee(p.dose)}.`, fix: { dose: brewer.holds, water: Math.round((p.water * brewer.holds) / p.dose) } });
  if (brewer?.holds && water > brewer.holds) {
    // Water runs out of a dripper as you pour, and a valve can be opened; the rest hold it all at once.
    const drains = ['pourover', 'release', 'other'].includes(brewer.brewing);
    out.push({
      what: 'brewer',
      stop: !drains,
      text: `${brewer.name} ${drains ? 'is made for up to' : 'holds'} ${grams(brewer.holds)}, and this pours ${grams(water)}.`,
      fix: fit(brewer.holds, needs),
    });
  }
  if (kettle?.holds && !heatsItself(brewer?.brewing) && boiled > kettle.holds) {
    out.push({ what: 'kettle', stop: false, text: `${kettle.name} holds ${grams(kettle.holds)}, and this takes ${grams(boiled)}. You’d have to refill it.`, fix: fit(kettle.holds, fromKettle) });
  }
  return out;
}

/** One change that settles all of them: the smallest cup any of them asks for. */
export function fixFor(list: Problem[]): Problem['fix'] {
  if (list.some((x) => x.stop && !x.fix)) return undefined;
  return list.map((x) => x.fix).filter((x) => x !== undefined).sort((a, b) => a.water - b.water)[0];
}

// ---------- Recipes ----------

export const waterOf = (steps: Step[]) => steps.reduce((n, s) => Math.max(n, s.to ?? 0), 0);

export const isInverted = (r: Pick<Recipe, 'name' | 'inverted'>) => r.inverted ?? /invert/i.test(r.name);

/** An AeroPress recipe's name, saying which way up it goes. If the name says otherwise, the recipe is right. */
export function saysWay(r: Pick<Recipe, 'name' | 'inverted'>): string {
  const [way, other] = isInverted(r) ? ['inverted', 'upright'] : ['upright', 'inverted'];
  const name = r.name.replace(new RegExp(`[\\s,]*\\b(${other}|${way}$)`, 'i'), '').trim();
  if (new RegExp(way, 'i').test(name)) return name;
  return name ? `${name}, ${way}` : way[0].toUpperCase() + way.slice(1);
}
export const methodOf = (c: Pick<Cup, 'method' | 'inverted'>) => (c.method ? `${c.method}${c.inverted ? ', inverted' : ''}` : '');


export const stepName = (s: Step, i: number) => s.name.trim() || `Step ${i + 1}`;

/** How long a recipe takes: "2:00". Only steps with a time count. */
export const lengthOf = (steps: Step[]) => (timeOf(steps) ? clock(timeOf(steps)) : '');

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

/** The same pours, times, and words? */
export const sameSteps = (a: Step[], b: Step[]) =>
  a.length === b.length && a.every((s, i) => (['name', 'to', 'secs', 'note'] as const).every((k) => s[k] === b[i][k]) && !s.elsewhere === !b[i].elsewhere);

/** What a step adds to the scale; null = no water. */
export const poured = (steps: Step[], i: number): number | null => (steps[i].to === null ? null : tidy(steps[i].to - waterOf(steps.slice(0, i))));

/** Pour more or less in one step. Every other pour stays as big as it was, so what the scale reads after it moves along. */
export function repour(steps: Step[], i: number, amount: number | null): Step[] {
  const by = (amount ?? 0) - (poured(steps, i) ?? 0);
  return steps.map((s, k) => {
    if (k === i) return { ...s, to: amount ? tidy(waterOf(steps.slice(0, i)) + amount) : null };
    return k > i && s.to !== null ? { ...s, to: Math.max(0, tidy(s.to + by)) } : { ...s };
  });
}

/** Every step with an id of its own. One without gets its place, so the same steps always get the same ids. */
export function withIds(steps: Step[]): Step[] {
  if (steps.every((s) => s.id)) return steps;
  const used = new Set(steps.map((s) => s.id));
  return steps.map((s, i) => {
    if (s.id) return s;
    let n = i;
    while (used.has(String(n))) n += steps.length;
    used.add(String(n));
    return { id: String(n), ...s };
  });
}

/** The steps that pour something, by their place. */
export const poursIn = (steps: Step[]) => steps.flatMap((_, i) => ((poured(steps, i) ?? 0) > 0 ? [i] : []));

const half = (n: number) => Math.round(n * 2) / 2;

/** A bigger or smaller cup of the same strength. */
export const resize = (p: Params, water: number): Params => ({
  ...p,
  water,
  dose: p.water > 0 ? Math.max(0.5, half((p.dose * water) / p.water)) : p.dose,
});

export const ratio = (p: Params) => (p.dose > 0 ? `1:${Math.round((p.water / p.dose) * 10) / 10}` : '');

// ---------- One method, many coffees ----------

/** The method's own numbers on this grinder: its setting if it has one there, or else where the grinder's chart says to begin. */
export function numbersOf(recipe: Recipe, grinder: Gear | null = null, brewing: Brewing = 'other'): { params: Params; estimated: boolean } {
  const used = recipe.grinderId === (grinder?.id ?? null) ? recipe.grind : null;
  const first = used === null ? startOn(grinder, brewing, recipe.grindWord) : undefined;
  return { params: { ...baseParams(recipe), grind: used ?? first?.at ?? null }, estimated: !!first?.estimated };
}

/** The method as it's brewed for one coffee. Only the pours that were changed differ; none is ever worked out from a total. */
export function tweaked(recipe: Recipe, own: Params, t: Tweaks, grinder: Gear | null = null): { params: Params; steps: Step[] } {
  let steps = recipe.steps.map((s) => ({ ...s }));
  steps.forEach((s, i) => {
    const amount = s.id !== undefined ? t.pours?.[s.id] : undefined;
    if (amount && s.to !== null) steps = repour(steps, i, amount);
  });
  // "A touch finer" means a step on the dial once the method has a number there.
  const grind = t.grind !== undefined ? onDial(grinder, t.grind) : own.grind !== null && t.nudge ? onDial(grinder, own.grind - t.nudge * fineOf(grinder)) : own.grind;
  return {
    params: { dose: t.dose ?? own.dose, water: waterOf(steps), temp: t.temp ?? own.temp, grind, nudge: grind === null ? (t.nudge ?? 0) : 0 },
    steps,
  };
}

/** Only what really differs from the method. */
export function pruned(t: Tweaks, recipe: Recipe, own: Params): Tweaks {
  const pours = Object.entries(t.pours ?? {}).filter(([id, amount]) => {
    const i = recipe.steps.findIndex((s) => s.id === id);
    return i >= 0 && amount > 0 && recipe.steps[i].to !== null && poured(recipe.steps, i) !== amount;
  });
  return {
    ...(t.dose !== undefined && t.dose !== own.dose ? { dose: t.dose } : {}),
    ...(t.temp !== undefined && t.temp !== own.temp ? { temp: t.temp } : {}),
    ...(t.grind !== undefined ? (t.grind !== own.grind ? { grind: t.grind } : {}) : t.nudge ? { nudge: t.nudge } : {}),
    ...(pours.length ? { pours: Object.fromEntries(pours) } : {}),
  };
}

/** How a cup with these numbers and pours differs from the method. `own`: the method's numbers on the grinder that was used. */
export function tweaksFrom(p: Params, steps: Step[] | undefined, recipe: Recipe, own: Params): Tweaks {
  const its = recipe.steps;
  const pairs = steps && samePours(its, steps);
  const [only, ...more] = poursIn(its);
  // Other steps altogether: the method has been rewritten since, and there's no telling which pour was which.
  const pours: [string | undefined, number | null][] = pairs ? pairs.map(([i, n]) => [its[i].id, poured(steps!, n)]) : only !== undefined && !more.length ? [[its[only].id, p.water]] : [];
  return pruned(
    {
      dose: p.dose,
      ...(p.temp === null ? {} : { temp: p.temp }),
      ...(p.grind === null ? { nudge: p.nudge } : { grind: p.grind }),
      pours: Object.fromEntries(pours.flatMap(([id, n]) => (id !== undefined && n !== null && n > 0 ? [[id, n]] : []))),
    },
    recipe,
    own,
  );
}

/** The change a review asks for, and nothing but the review. One grind step for flavour, about 6% more or less coffee for strength. */
export function suggestion(c: Pick<Cup, 'params' | 'taste' | 'body' | 'fine' | 'espresso' | 'spoon'>): Partial<Params> | null {
  const out: Partial<Params> = {};
  const p = c.params;
  const { taste } = c;
  if (taste) {
    // Sour is under-extracted: finer. Bitter is over-extracted: coarser.
    if (p.grind !== null) out.grind = Math.max(0, tidy(p.grind - taste * c.fine));
    else out.nudge = p.nudge + taste;
  }
  // The basket decides the coffee in a shot, so strength is a matter of how much comes out.
  if (c.body && c.espresso) out.water = p.water + c.body * Math.max(1, Math.round(p.water * 0.1));
  else if (c.body && c.spoon) {
    // A spoon can't be filled more finely than to a quarter.
    const quarter = c.spoon / 4;
    const now = Math.round(p.dose / quarter);
    out.dose = Math.max(1, now - c.body * Math.max(1, Math.round(now * 0.06))) * quarter;
  } else if (c.body) out.dose = Math.max(0.5, p.dose - c.body * Math.max(0.5, half(p.dose * 0.06)));
  return Object.keys(out).length ? out : null;
}

/** This cup's tweaks, with what its review asked for. */
export function nextTweaks(c: Cup): Tweaks {
  const asked = c.adjust ? suggestion(c) : null;
  if (!asked) return c.tweaks;
  const { water, grind, nudge, dose } = asked;
  const { grind: _, nudge: __, ...rest } = c.tweaks;
  const shot = c.steps && poursIn(c.steps).at(-1);
  const id = shot === undefined ? undefined : c.steps![shot].id;
  return {
    ...(grind == null && nudge === undefined ? c.tweaks : rest),
    ...(grind == null ? {} : { grind }),
    ...(nudge === undefined ? {} : { nudge }),
    ...(dose === undefined ? {} : { dose }),
    // Only a shot is made longer or shorter, and all of it comes out in one step.
    ...(water !== undefined && id !== undefined ? { pours: { ...c.tweaks.pours, [id]: tidy(poured(c.steps!, shot!)! + water - c.params.water) } } : {}),
  };
}

export interface Start {
  tweaks: Tweaks;
  params: Params;
  steps: Step[];
  /** Which cup the tweaks come from; undefined = none yet, or ones brought in with the recipe. */
  cup?: Cup;
  /** The cup was ground on another grinder, so its setting doesn't count here. */
  moved: boolean;
  /** The grind is worked out from other settings on this grinder's chart, not one published for this or used before. */
  estimated: boolean;
}

/** The next cup: the method, with what was different about this coffee's last cup by it, and the change its review asked for. */
export function startFor(bag: Bag | null | undefined, recipe: Recipe, cups: Cup[], now: number, grinder: Gear | null = null, brewing: Brewing = 'other'): Start {
  const mill = grinder?.id ?? null;
  const own = numbersOf(recipe, grinder, brewing);
  const mine = cups.filter((c) => !c.tossed && c.recipeId === recipe.id && cupOf(c, bag)).sort((a, b) => b.at - a.at);
  // Those from prototype 1 could be given for a stage of freshness. They count until there's a cup.
  const phase = phaseOf(bag ? ageOn(bag.roasted, now) : null);
  const [seed] = recipe.seeds.filter((s) => bag && sameCoffee(s.coffee, coffeeKey(bag))).sort((a, b) => +(b.phase === phase) - +(a.phase === phase) || b.at - a.at);
  const cup = mine.at(0);
  const { grind, nudge, ...rest } = cup ? nextTweaks(cup) : (seed?.tweaks ?? {});
  // A setting only means something on the grinder it was made with: this coffee's last one there, even from before a spell on another.
  const there = mine.find((c) => c.grinderId === mill && c.params.grind !== null);
  const ground: Tweaks = there ? nextTweaks(there) : { nudge, ...((cup ? cup.grinderId : recipe.grinderId) === mill ? { grind } : {}) };
  const tweaks = pruned({ ...rest, ...(ground.grind === undefined ? {} : { grind: ground.grind }), ...(ground.nudge ? { nudge: ground.nudge } : {}) }, recipe, own.params);
  return {
    tweaks,
    ...tweaked(recipe, own.params, tweaks, grinder),
    cup,
    moved: !!cup && cup.params.grind !== null && cup.grinderId !== mill,
    estimated: own.estimated && !there && tweaks.grind === undefined && !tweaks.nudge,
  };
}

/** Which pour of one is which of the other, by place. Steps without water may differ. null = they're poured another way altogether. */
export function samePours(a: Step[], b: Step[]): [number, number][] | null {
  const watered = (steps: Step[]) => steps.flatMap((s, i) => (s.to === null ? [] : [i]));
  const [x, y] = [watered(a), watered(b)];
  return x.length === y.length && x.every((i, n) => a[i].name === b[y[n]].name) ? x.map((i, n) => [i, y[n]]) : null;
}

/**
 * What this cup took from the method as it was then, where the method says something else now. As tweaks, so that a coffee
 * can keep them. null = nothing has changed that isn't this coffee's own already.
 */
export function outdated(c: Cup, recipe: Recipe, own: Params, grinder: Gear | null): Tweaks | null {
  const { params: p, tweaks: t } = c;
  const pairs = (c.steps && samePours(recipe.steps, c.steps)) ?? [];
  const was = pruned(
    {
      ...(t.dose === undefined ? { dose: p.dose } : {}),
      ...(t.temp === undefined && p.temp !== null && own.temp !== null ? { temp: p.temp } : {}),
      ...(t.grind === undefined && !t.nudge && p.grind !== null && own.grind !== null && c.grinderId === (grinder?.id ?? null) ? { grind: p.grind } : {}),
      pours: Object.fromEntries(pairs.flatMap(([i, n]) => { const { id } = recipe.steps[i]; return id !== undefined && t.pours?.[id] === undefined ? [[id, poured(c.steps!, n) ?? 0]] : []; })),
    },
    recipe,
    own,
  );
  return Object.keys(was).length ? was : null;
}

/** What came from prototype 1, when some of it was for one stage of freshness and not another. */
function stagedSeeds(recipe: Recipe, bag: Bag | null | undefined): Seed[] {
  const all = recipe.seeds.filter((s) => bag && sameCoffee(s.coffee, coffeeKey(bag)));
  const print = (s: Seed) => (['dose', 'temp', 'grind', 'nudge'] as const).map((k) => s.tweaks[k]).join();
  return new Set(all.map(print)).size > 1 ? all : [];
}

/** Older beans give up less, and a finer grind makes up for it: this many steps finer than at their peak. */
const FINER: Record<Phase, number> = { Resting: 0, Peak: 0, Fading: 1, Stale: 2 };

export interface Freshen {
  change: Tweaks;
  /** What it goes by: what was done with this coffee before, or only a rule of thumb. */
  why: 'cups' | 'before' | 'rule';
}

/**
 * What to change in these numbers now that the beans have gone from one stage of freshness to another. Only ever offered.
 * What was done with this coffee before comes first, even if that was nothing; failing that, a rule of thumb for the grind.
 */
export function freshen(a: { bag: Bag; recipe: Recipe; cups: Cup[]; params: Params; from: Phase | null; to: Phase | null; grinder: Gear | null }): Freshen | null {
  const { recipe, params: p, from, to, grinder } = a;
  if (!from || !to || from === to) return null;
  const mill = grinder?.id ?? null;
  const byNumber = p.grind !== null;
  /** From one set of numbers to another. A cup of another size says nothing about strength. */
  const between = (x: Params, y: Params, grind = true): Partial<Params> => ({
    ...(x.water === y.water ? { dose: y.dose - x.dose } : {}),
    ...(x.temp !== null && y.temp !== null ? { temp: y.temp - x.temp } : {}),
    ...(grind && x.grind !== null && y.grind !== null ? { grind: y.grind - x.grind } : {}),
    ...(grind && !byNumber ? { nudge: y.nudge - x.nudge } : {}),
  });
  const known = (): { by: Partial<Params>; why: Freshen['why'] } => {
    const mine = a.cups
      .filter((c) => c.bagId && !c.tossed && c.recipeId === recipe.id && cupOf(c, a.bag) && c.grinderId === mill && (c.params.grind !== null) === byNumber)
      .sort((x, y) => y.at - x.at);
    // The last cup at each stage is where it was left. Both from one bag, so nothing else had changed.
    for (const id of new Set(mine.map((c) => c.bagId))) {
      const last = (stage: Phase) => mine.find((c) => c.bagId === id && phaseOf(c.day) === stage);
      const [x, y] = [last(from), last(to)];
      if (x && y) return { by: between(x.params, y.params), why: 'cups' };
    }
    const seeds = stagedSeeds(recipe, a.bag);
    const [x, y] = [from, to].map((stage) => seeds.find((s) => s.phase === stage));
    const own = numbersOf(recipe, grinder).params;
    if (x && y) return { by: between(tweaked(recipe, own, x.tweaks, grinder).params, tweaked(recipe, own, y.tweaks, grinder).params, recipe.grinderId === mill), why: 'before' };
    const finer = FINER[to] - FINER[from];
    return { by: byNumber ? { grind: finer * fineOf(grinder) } : { nudge: -finer }, why: 'rule' };
  };
  const { by, why } = known();
  const change: Tweaks = {
    ...(by.dose ? { dose: Math.max(0.5, tidy(p.dose + by.dose)) } : {}),
    ...(by.temp && p.temp !== null ? { temp: Math.min(100, Math.max(0, p.temp + by.temp)) } : {}),
    ...(by.grind && p.grind !== null ? { grind: onDial(grinder, p.grind + by.grind) } : {}),
    ...(by.nudge ? { nudge: p.nudge + by.nudge } : {}),
  };
  for (const k of ['dose', 'temp', 'grind', 'nudge'] as const) if (change[k] === p[k]) delete change[k];
  return Object.keys(change).length ? { change, why } : null;
}

// ---------- The brew clock ----------

export interface Live {
  cupId: string;
  bagId: string | null;
  recipeId: string;
  params: Params;
  steps: Step[];
  tweaks: Tweaks;
  /** Everything is laid out; until then the prep list shows. */
  ready?: boolean;
  /** What has been ticked off that list. */
  got?: string[];
  /** When the clock was started; null while getting ready. */
  startAt: number | null;
  /** How long each finished step really took. A step without an entry isn't finished. */
  took: Record<number, number>;
}

export interface Moment {
  /** Seconds since the clock was started. */
  t: number;
  index: number;
  /** Seconds into this step. */
  into: number;
  /** Seconds to go; below zero = over time. null = this step has no time. */
  left: number | null;
  /** 0–1 of the timed brew. */
  progress: number;
}

/**
 * Where the brew is. A step ends only when the user says so, which is what `took` records; time running out never
 * moves it on. Worked out from the start time alone, so a reload or a locked phone loses nothing.
 */
export function momentAt(l: Live, now: number): Moment {
  const t = Math.max(0, (now - (l.startAt ?? now)) / 1000);
  const last = l.steps.length - 1;
  let start = 0;
  let index = 0;
  for (; index < last && l.took[index] !== undefined; index++) start += l.took[index];
  const len = l.steps[index].secs;
  const into = Math.max(0, t - start);
  // The level goes by the recipe, not the clock: being early or late never makes it leap, and over time it holds still.
  const total = timeOf(l.steps);
  const done = timeOf(l.steps.slice(0, index)) + (len === null ? 0 : Math.min(into, len));
  return { t, index, into, left: len === null ? null : len - into, progress: total ? Math.min(1, Math.max(0, done / total)) : 0 };
}

/** When the present step's time is up (epoch ms), if that's still to come. */
export function timeUp(l: Live, now: number): { at: number; last: boolean } | null {
  if (l.startAt === null) return null;
  const { left, index } = momentAt(l, now);
  return left === null || left <= 0 ? null : { at: now + left * 1000, last: index === l.steps.length - 1 };
}

/** Seconds spent so far on the steps that have a time; it holds still during the others. null = none of them has one. */
export function timedSoFar(l: Live, now: number): number | null {
  if (!timeOf(l.steps)) return null;
  const { index, into } = momentAt(l, now);
  return l.steps.slice(0, index + 1).reduce((n, s, i) => (s.secs === null ? n : n + (i === index ? into : l.took[i])), 0);
}

/** How long the brew took, going by the steps that have a time, and ignoring a finish tapped long after the fact. */
export function brewSeconds(l: Live, now: number): number | null {
  const t = timedSoFar(l, now);
  if (t === null) return null;
  const late = Math.max(0, -(momentAt(l, now).left ?? 0));
  return Math.round(late > 600 ? t - late : t);
}

// ---------- Words and numbers ----------

const num = (n: number, digits = 1) => String(Math.round(n * 10 ** digits) / 10 ** digits);
export const grams = (n: number) => `${num(n)} g`;

const QUARTERS = ['', '¼', '½', '¾'];
/** Tablespoons, to the nearest quarter: "3½". There's always some. */
export const spoonsText = (n: number) => {
  const q = Math.max(1, Math.round(n * 4));
  return `${Math.floor(q / 4) || ''}${QUARTERS[q % 4]}`;
};
/** "3½", "3 1/2", or "3.5" */
export function parseSpoons(text: string): number | null {
  const sign = /^(\d*)\s*([¼½¾])$/.exec(text.trim());
  if (sign) return Number(sign[1]) + QUARTERS.indexOf(sign[2]) / 4;
  const slash = /^(?:(\d+)\s+)?(\d+)\/([1-9]\d*)$/.exec(text.trim());
  return slash ? Number(slash[1] ?? 0) + Number(slash[2]) / Number(slash[3]) : parseNumber(text);
}
/** An amount of coffee, weighed or in tablespoons. */
export const coffeeText = (g: number, spoon?: number | null) => (spoon ? `${spoonsText(g / spoon)} tbsp` : grams(g));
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
  return Math.abs(p.nudge) === 1 ? `${base}, a touch ${how}` : `${base}, ${Math.abs(p.nudge)} steps ${how}`;
}

/** What changes from one set of numbers to the next, in words. */
export function changeText(from: Params, to: Partial<Params>, fine = -1, unit: 'C' | 'F' = 'C', spoon?: number | null): string {
  const out: string[] = [];
  if (to.grind != null && from.grind !== null && to.grind !== from.grind)
    out.push(`grind ${to.grind < from.grind === fine < 0 ? 'finer' : 'coarser'}, ${num(from.grind, 2)} → ${num(to.grind, 2)}`);
  if (to.nudge !== undefined && to.nudge !== from.nudge) out.push(`grind a touch ${to.nudge < from.nudge ? 'finer' : 'coarser'}`);
  if (to.dose !== undefined && to.dose !== from.dose)
    out.push(`${to.dose > from.dose ? 'more' : 'less'} coffee, ${coffeeText(from.dose, spoon).replace(/ \w+$/, '')} → ${coffeeText(to.dose, spoon)}`);
  if (to.water !== undefined && to.water !== from.water) out.push(`${to.water > from.water ? 'more' : 'less'} out, ${num(from.water)} → ${grams(to.water)}`);
  if (to.temp != null && from.temp !== null && to.temp !== from.temp) out.push(`${to.temp > from.temp ? 'hotter' : 'cooler'}, ${degrees(from.temp, unit).replace(/°.*/, '')} → ${degrees(to.temp, unit)}`);
  // With commas inside them already, "and" between each reads better than a list.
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
