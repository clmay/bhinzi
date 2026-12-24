// The next cup: which bag, which recipe, which numbers. And starting, stopping, and finishing it.
import { PLAIN } from './colour';
import { createMemo, createRoot, createSignal } from 'solid-js';
import { bagOf, adoptGrinds, bags, cups, current, find, fresh, gear, patch, patchSettings, plain, put, recipes, remove, settings, undoable } from './db';
import { ageOn, type Bag, brewSeconds, freshen, type Phase, phaseOf, coffeeKey, type Cup, cupOf, type Dial, fineOf, type Gear, coffeeText, leftIn, type Live, type Params, problemsWith, type Recipe, sameCoffee, scaleSteps, type Settings, startFor, isInverted, methodOf, saysWay, roastWord } from './model';
import { askToKeep } from './keep';
import { cancelChimes, unlockSound } from './platform';
import { clearToast, now, toast } from './ui';

/** What a recipe is called, wherever it's shown. Two for one AeroPress are told apart by which way up it goes. */
export const titleOf = (r: Pick<Recipe, 'name' | 'inverted' | 'brewerId'>) => (find<Gear>('gear', r.brewerId)?.brewing === 'aeropress' ? saysWay(r) : r.name);

/** Every method, in the order lists show them. */
export const recipesByName = () => recipes().sort((a, b) => titleOf(a).localeCompare(titleOf(b), undefined, { numeric: true }));

/** How a cup was brewed, wherever it's shown. */
export const brewedWith = (c: Pick<Cup, 'method' | 'inverted' | 'brewerId'>) =>
  c.method && !c.inverted && find<Gear>('gear', c.brewerId)?.brewing === 'aeropress' ? `${c.method}, upright` : methodOf(c);

/** Who roasted a cup's coffee, and what's known of its beans, in the order it's always given. */
export const aboutCoffee = (c: Cup): string[] => {
  const b = bagOf(c);
  return [c.roaster, b?.origin, b?.process.toLowerCase(), b && b.roast !== null && `${roastWord(b.roast)} roast`, b?.notes.join(', ')].filter((x) => !!x) as string[];
};

/** Which coffee, and which brewer. Its dial-in is the same whichever method it's brewed by. */
const keyOf = (bagId: string | null | undefined, r: Recipe | null | undefined) => `${bagId ?? ''}|${r?.brewerId ?? r?.id ?? ''}`;
/** Where it was kept when each method had one of its own. */
const oldKeyOf = (bagId: string | null | undefined, r: Recipe | null | undefined) => `${bagId ?? ''}|${r?.id ?? ''}`;
const dialIn = (dials: Settings['dials'], b: Bag | null, r: Recipe | null): Dial | undefined => dials[keyOf(b?.id, r)] ?? dials[oldKeyOf(b?.id, r)];

/** What's being tried out on the dial-in sheet. It only becomes the coffee's own once saved. */
type Trial = Settings['dials'];
let trial: Trial | null = null;
const [trying, setTrying] = createSignal<Trial | null>(null);
const setTrial = (to: Trial | null) => {
  trial = to;
  setTrying(to);
};
const dialsNow = () => plain(trial ?? settings().dials);
const setDials = (dials: Settings['dials']) => (trial ? setTrial(dials) : patchSettings({ dials }));

export const tryDials = () => setTrial(plain(settings().dials));
export const dropDials = () => setTrial(null);
/** Returns a way to take it back. */
export function keepDials(): () => void {
  const kept = trial;
  setTrial(null);
  return undoable(() => kept && patchSettings({ dials: kept }));
}
export const pickRecipe = (recipeId: string) => patchSettings({ recipeId });
const next = createRoot(() => {
  const openBags = createMemo(() => bags().filter((b) => !b.finishedAt));
  const bag = createMemo((): Bag | null => {
    const picked = settings().bagId;
    if (picked === 'none') return null;
    const open = openBags();
    const lastUsed = cups().find((c) => open.some((b) => b.id === c.bagId))?.bagId;
    return open.find((b) => b.id === picked) ?? open.find((b) => b.id === lastUsed) ?? open[0] ?? null;
  });
  const recipe = createMemo((): Recipe | null => {
    const all = recipes();
    return all.find((r) => r.id === settings().recipeId) ?? all.find((r) => r.id === cups()[0]?.recipeId) ?? all[0] ?? null;
  });
  const brewer = createMemo((): Gear | null => find<Gear>('gear', recipe()?.brewerId) ?? null);
  const inUse = (kind: 'grinder' | 'kettle', id: () => string | null) => createMemo((): Gear | null => gear(kind).find((g) => g.id === id()) ?? gear(kind)[0] ?? null);
  const grinder = inUse('grinder', () => settings().grinderId);
  const kettle = inUse('kettle', () => settings().kettleId);
  /** Where this coffee was left, or the defaults if it's new. */
  const last = createMemo(() => {
    const r = recipe();
    return r && startFor(bag(), r, cups(), now(), grinder(), brewer()?.brewing);
  });
  /** What the method would have for a coffee nobody has brewed yet. */
  const defaults = createMemo(() => {
    const r = recipe();
    return r && startFor(null, { ...r, seeds: [] }, [], now(), grinder(), brewer()?.brewing);
  });
  const dial = () => dialIn(trying() ?? settings().dials, bag(), recipe());
  const start = () => (dial()?.defaults ? defaults() : last());
  const tweaks = (): Partial<Params> => {
    const t = dial();
    if (!t) return {};
    if (t.grinderId === (grinder()?.id ?? null)) return t.params;
    // Changed on another grinder: its setting means nothing on this one.
    const { grind: _, nudge: __, ...rest } = t.params;
    return rest;
  };
  const params = createMemo((): Params | null => {
    const s = start();
    return s && { ...s.params, ...tweaks() };
  });
  /** Always the recipe's, for as much water as the dial-in says. */
  const steps = createMemo(() => (recipe() && params() ? scaleSteps(recipe()!.steps, params()!.water) : []));
  const tweaked = createMemo(() => {
    const s = start();
    return !!s && (Object.entries(tweaks()) as [keyof Params, number][]).some(([k, v]) => s.params[k] !== v);
  });
  const left = createMemo(() => (bag() ? leftIn(bag()!, cups()) : null));
  const problems = createMemo(() => (params() ? problemsWith({ params: params()!, steps: steps(), brewer: brewer(), kettle: kettle(), left: left(), spoon: settings().spoon }) : []));
  const stage = createMemo(() => phaseOf(bag() ? ageOn(bag()!.roasted, now()) : null));
  /** The beans have moved on since these numbers were settled on, and there's something to suggest. */
  const aged = createMemo(() => {
    const cup = start()?.cup;
    // A grind that's new to this grinder wasn't settled on at any stage.
    const from = dial()?.stage ?? (cup && !start()!.moved ? phaseOf(cup.day) : null);
    const offer = bag() && recipe() && params() && freshen({ bag: bag()!, recipe: recipe()!, cups: cups(), params: params()!, from, to: stage(), grinder: grinder() });
    return offer ? { ...offer, from: from!, to: stage()! } : null;
  });
  /** Which numbers these are. */
  const source = createMemo((): 'defaults' | 'last' | 'kept' | 'custom' | { coffee: string } => {
    if (dial()?.from) return { coffee: dial()!.from! };
    if (tweaked()) return 'custom';
    return start()?.cup ? 'last' : start()?.seeded ? 'kept' : 'defaults';
  });
  return { source, last, defaults, openBags, bag, recipe, brewer, grinder, kettle, start, params, steps, problems, stage, aged };
});
export const { source, last, defaults, openBags, bag, recipe, brewer, grinder, kettle, start, params, steps, problems, aged } = next;
const { stage } = next;

/** The grind is worked out, not published or used before, and it hasn't been changed since. */
export const estimated = () => !!start()?.estimated && params()?.grind === start()!.params.grind;

/** Settle on numbers for beans as fresh as they are now: with the change that suggests, or as they were. */
export const settle = (change: Partial<Params> = {}) => tweak(change, stage());

/**
 * Change the next cup of this coffee, and the ones that follow from it. `fresh`: how fresh the beans were, or are, for
 * numbers that don't come from the last cup. Choosing a grind settles that too.
 */
export function tweak(change: Partial<Params>, fresh?: Phase | null) {
  const old = dialIn(dialsNow(), bag(), recipe());
  const mill = grinder()?.id ?? null;
  const { grind, nudge, ...rest } = old?.params ?? ({} as Partial<Params>);
  const kept = old?.grinderId === mill ? { ...(grind === undefined ? {} : { grind }), ...(nudge === undefined ? {} : { nudge }) } : {};
  const at = fresh ?? ('grind' in change ? stage() : null) ?? old?.stage;
  const from = Object.keys(change).length ? undefined : old?.from;
  setDials({
    ...dialsWithout(bag()?.id, recipe()),
    [keyOf(bag()?.id, recipe())]: { grinderId: mill, params: { ...rest, ...kept, ...change }, ...(old?.defaults ? { defaults: true } : {}), ...(from ? { from } : {}), ...(at ? { stage: at } : {}) },
  });
}

/** A recipe to make this cup again with: the one it came from, or another for the same method. */
export function recipeFor(c: Cup): Recipe | undefined {
  const same = recipes().filter((r) => !!c.brewerId && r.brewerId === c.brewerId);
  return find<Recipe>('recipe', c.recipeId) ?? same.find((r) => isInverted(r) === !!c.inverted) ?? same[0];
}

/** Set up the numbers of an earlier cup. A setting from another grinder is left behind. */
export function makeAgain(cup: Cup) {
  const r = recipeFor(cup);
  if (!r) return;
  patchSettings({ recipeId: r.id });
  const { grind, nudge, ...rest } = cup.params;
  tweak(cup.grinderId === (grinder()?.id ?? null) ? { ...rest, grind, nudge } : rest, phaseOf(cup.day) ?? stage());
}

/** Off the shelf, and on to the next one. */
export function finishBag(id: string) {
  const name = current<Bag>(id)?.name ?? 'Bag';
  const undo = undoable(() => {
    const chosen = bag()?.id === id;
    patch<Bag>(id, { finishedAt: Date.now() });
    if (!chosen) return;
    const open = openBags().filter((b) => b.id !== id);
    const lately = cups().find((c) => open.some((b) => b.id === c.bagId))?.bagId;
    const next = open.find((b) => b.id === lately) ?? open[0];
    if (next) pickBag(next);
  });
  toast(`${name} finished`, undo);
}

/** What's still to be brewed for other coffees stays. */
const dialsWithout = (bagId: string | null | undefined, r: Recipe | null | undefined) =>
  Object.fromEntries(Object.entries(dialsNow()).filter(([k]) => k !== keyOf(bagId, r) && k !== oldKeyOf(bagId, r)));

/** Back to where this coffee was left. */
export const useLast = () => setDials(dialsWithout(bag()?.id, recipe()));
export const useDefaults = () => setDial({ defaults: true, params: {} });
/** The numbers another coffee stands at. */
export const useCoffee = (from: string, params: Params) => setDial({ from, params: plain(params) });
const setDial = (d: Omit<Dial, 'grinderId' | 'stage'>) =>
  setDials({ ...dialsWithout(bag()?.id, recipe()), [keyOf(bag()?.id, recipe())]: { ...d, grinderId: grinder()?.id ?? null, ...(stage() ? { stage: stage()! } : {}) } });

/** Picking a bag also picks the recipe last used for that coffee. */
export function pickBag(b: Bag | null) {
  const last = cups().find((c) => !c.tossed && cupOf(c, b) && find<Recipe>('recipe', c.recipeId))?.recipeId;
  const seeded = b && recipes().find((r) => r.seeds.some((s) => sameCoffee(s.coffee, coffeeKey(b))))?.id;
  patchSettings({ bagId: b?.id ?? 'none', ...(last || seeded ? { recipeId: last || seeded } : {}) });
}

function newCup(b: Bag | null, r: Recipe | undefined, l: Pick<Live, 'recipeId' | 'params' | 'steps'>, at: number): Cup {
  return {
    ...fresh(),
    type: 'cup',
    bagId: b?.id ?? null,
    coffee: b?.name ?? '',
    roaster: b?.roaster ?? '',
    hue: b?.hue ?? PLAIN,
    recipeId: l.recipeId,
    brewerId: r?.brewerId ?? null,
    method: find<Gear>('gear', r?.brewerId)?.name ?? '',
    ...(r && find<Gear>('gear', r.brewerId)?.brewing === 'aeropress' && isInverted(r) ? { inverted: true } : {}),
    at,
    day: b ? ageOn(b.roasted, at) : null,
    params: { ...l.params },
    steps: plain(l.steps),
    grindWord: r?.grindWord ?? '',
    grinderId: grinder()?.id ?? null,
    fine: fineOf(grinder()),
    ...(settings().spoon ? { spoon: settings().spoon! } : {}),
    secs: null,
    ...(r && find<Gear>('gear', r.brewerId)?.brewing === 'espresso' ? { espresso: true } : {}),
    tossed: false,
    rating: 0,
    taste: null,
    body: null,
    adjust: true,
    note: '',
  };
}

/** Opens the brew screen. The clock waits for a tap there. */
export function startBrew() {
  const r = recipe();
  const p = params();
  if (!r || !p || settings().live || problems().some((x) => x.stop)) return;
  unlockSound();
  clearToast();
  patchSettings({
    live: {
      cupId: fresh().id,
      bagId: bag()?.id ?? null,
      recipeId: r.id,
      params: { ...p },
      steps: plain(steps()),
      startAt: null,
      took: {},
    },
  });
}

export function changeLive(change: (l: Live) => void) {
  const l = current<Settings>('settings')?.live;
  if (!l) return;
  change(l);
  patchSettings({ live: l });
}

/** "No bag" is only a choice when there was a bag to choose; otherwise the first one added should be used. */
const usual = (b: Bag | null) => b?.id ?? (openBags().length ? 'none' : null);

/** Ends the brew and logs it. Returns the cup's id. */
export function finishBrew(l: Live): string {
  const b = current<Bag>(l.bagId ?? '') ?? null;
  const r = current<Recipe>(l.recipeId);
  cancelChimes();
  askToKeep();
  put({ ...newCup(b, r, l, l.startAt ?? Date.now()), id: l.cupId, secs: l.startAt === null ? null : brewSeconds(l, Date.now()) });
  patchSettings({ live: null, dials: dialsWithout(l.bagId, r), bagId: usual(b), recipeId: l.recipeId });
  return l.cupId;
}

/** Ends the brew without a cup to show for it. `used`: the coffee still came out of the bag. */
export function abandonBrew(l: Live, used: boolean) {
  cancelChimes();
  if (!used) return patchSettings({ live: null });
  const undo = undoable(() => put({ ...newCup(current<Bag>(l.bagId ?? '') ?? null, current<Recipe>(l.recipeId), l, l.startAt ?? Date.now()), id: l.cupId, tossed: true, adjust: false }));
  patchSettings({ live: null });
  toast(`${coffeeText(l.params.dose, settings().spoon)} taken off the bag`, undo);
}

/** Log a cup that was brewed without the timer. */
export function logCup(): { id: string; undo: () => void } | undefined {
  const r = recipe();
  const p = params();
  if (!r || !p) return;
  const cup = newCup(bag(), r, { recipeId: r.id, params: p, steps: steps() }, Date.now());
  const undo = undoable(() => {
    put(cup);
    patchSettings({ dials: dialsWithout(bag()?.id, r), bagId: usual(bag()), recipeId: r.id });
  });
  return { id: cup.id, undo };
}

export function deleteWithUndo(id: string | string[], what: string) {
  toast(`${what} deleted`, undoable(() => [id].flat().forEach(remove)));
}


/** Add gear. A first grinder takes over the settings noted before there was one. */
export function addGear(g: Omit<Gear, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'type'>): Gear {
  const made: Gear = { ...g, type: 'gear', ...fresh() };
  put(made);
  if (g.kind === 'grinder') patchSettings({ grinderId: made.id });
  if (g.kind === 'kettle') patchSettings({ kettleId: made.id });
  if (g.kind === 'grinder') adoptGrinds();
  return made;
}
