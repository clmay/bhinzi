// The next cup: which bag, which recipe, which numbers. And starting, stopping, and finishing it.
import { PLAIN } from './colour';
import { createMemo, createRoot, createSignal } from 'solid-js';
import { bagOf, adoptGrinds, bags, cups, current, find, fresh, gear, patch, patchSettings, plain, put, recipes, remove, settings, undoable } from './db';
import { ageOn, type Bag, brewSeconds, freshen, type Phase, phaseOf, coffeeKey, type Cup, cupOf, type Dial, fineOf, type Gear, grams, leftIn, type Live, type Params, problemsWith, type Recipe, sameCoffee, sameSteps, scaleSteps, type Settings, startFor, type Step, isInverted, methodOf, saysWay, roastWord } from './model';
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

/** Which coffee, brewed which way. */
const keyOf = (bagId: string | null | undefined, recipeId: string | undefined) => `${bagId ?? ''}|${recipeId ?? ''}`;

/** What's being tried out on the dial-in sheet: numbers, and maybe another recipe. It only becomes the coffee's own once saved. */
type Trial = { dials: Settings['dials']; recipeId?: string };
let trial: Trial | null = null;
const [trying, setTrying] = createSignal<Trial | null>(null);
const setTrial = (to: Trial | null) => {
  trial = to;
  setTrying(to);
};
const dialsNow = () => plain(trial?.dials ?? settings().dials);
const setDials = (dials: Settings['dials']) => (trial ? setTrial({ ...trial, dials }) : patchSettings({ dials }));

export const tryDials = () => setTrial({ dials: plain(settings().dials) });
export const dropDials = () => setTrial(null);
/** Returns a way to take it back. */
export function keepDials(): () => void {
  const kept = trial;
  setTrial(null);
  return undoable(() => kept && patchSettings(kept));
}
/** Brew by this one, or only try it while the dial-in is open. */
export const pickRecipe = (recipeId: string) => (trial ? setTrial({ ...trial, recipeId }) : patchSettings({ recipeId }));
/** Change the numbers, and hand back a way to undo that, whether or not they're only being tried. */
export function undoableTweak(fn: () => void): () => void {
  if (!trial) return undoable(fn);
  const was = trial;
  fn();
  return () => {
    if (trial) setTrial(was);
  };
}

export const { openBags, bag, recipe, brewer, grinder, kettle, start, params, steps, problems, tweaked, stage, aged } = createRoot(() => {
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
    return all.find((r) => r.id === (trying()?.recipeId ?? settings().recipeId)) ?? all.find((r) => r.id === cups()[0]?.recipeId) ?? all[0] ?? null;
  });
  const brewer = createMemo((): Gear | null => find<Gear>('gear', recipe()?.brewerId) ?? null);
  const inUse = (kind: 'grinder' | 'kettle', id: () => string | null) => createMemo((): Gear | null => gear(kind).find((g) => g.id === id()) ?? gear(kind)[0] ?? null);
  const grinder = inUse('grinder', () => settings().grinderId);
  const kettle = inUse('kettle', () => settings().kettleId);
  const start = createMemo(() => {
    const r = recipe();
    return r && startFor(bag(), r, cups(), now(), grinder(), brewer()?.brewing);
  });
  const dial = () => (trying()?.dials ?? settings().dials)[keyOf(bag()?.id, recipe()?.id)] as Dial | undefined;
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
  /** This coffee's own pours if it has any, or the recipe's. */
  const steps = createMemo(() => (recipe() && params() ? scaleSteps(dial()?.steps ?? start()?.steps ?? recipe()!.steps, params()!.water) : []));
  const tweaked = createMemo(() => {
    const s = start();
    if (!s || !recipe()) return false;
    if (!sameSteps(steps(), scaleSteps(s.steps ?? recipe()!.steps, s.params.water))) return true;
    return (Object.entries(tweaks()) as [keyof Params, number][]).some(([k, v]) => s.params[k] !== v);
  });
  const left = createMemo(() => (bag() ? leftIn(bag()!, cups()) : null));
  const problems = createMemo(() => (params() ? problemsWith({ params: params()!, steps: steps(), brewer: brewer(), kettle: kettle(), left: left() }) : []));
  const stage = createMemo(() => phaseOf(bag() ? ageOn(bag()!.roasted, now()) : null));
  /** The beans have moved on since these numbers were settled on, and there's something to suggest. */
  const aged = createMemo(() => {
    const cup = start()?.cup;
    // A grind that's new to this grinder wasn't settled on at any stage.
    const from = dial()?.stage ?? (cup && !start()!.moved ? phaseOf(cup.day) : null);
    const offer = bag() && recipe() && params() && freshen({ bag: bag()!, recipe: recipe()!, cups: cups(), params: params()!, from, to: stage(), grinder: grinder() });
    return offer ? { ...offer, from: from!, to: stage()!, sameBag: !!dial()?.stage || cup?.bagId === bag()!.id } : null;
  });
  return { openBags, bag, recipe, brewer, grinder, kettle, start, params, steps, problems, tweaked, stage, aged };
});

/** The grind is worked out, not published or used before, and it hasn't been changed since. */
export const estimated = () => !!start()?.estimated && params()?.grind === start()!.params.grind;

/** Settle on numbers for beans as fresh as they are now: with the change that suggests, or as they were. */
export const settle = (change: Partial<Params> = {}) => tweak(change, undefined, stage());

/**
 * Change the next cup of this coffee, and the ones that follow from it. `pours` go with the water they add up to. `fresh`:
 * how fresh the beans were, or are, for numbers that don't come from the last cup. Choosing a grind settles that too.
 */
export function tweak(change: Partial<Params>, pours?: Step[], fresh?: Phase | null) {
  const key = keyOf(bag()?.id, recipe()?.id);
  const dials = dialsNow();
  const old = dials[key] as Dial | undefined;
  const mill = grinder()?.id ?? null;
  const { grind, nudge, ...rest } = old?.params ?? ({} as Partial<Params>);
  const kept = old?.grinderId === mill ? { ...(grind === undefined ? {} : { grind }), ...(nudge === undefined ? {} : { nudge }) } : {};
  const its = pours ?? old?.steps;
  const at = fresh ?? ('grind' in change ? stage() : null) ?? old?.stage;
  setDials({ ...dials, [key]: { grinderId: mill, params: { ...rest, ...kept, ...change }, ...(its ? { steps: plain(its) } : {}), ...(at ? { stage: at } : {}) } });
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
  tweak(cup.grinderId === (grinder()?.id ?? null) ? { ...rest, grind, nudge } : rest, cup.steps ?? scaleSteps(r.steps, rest.water), phaseOf(cup.day) ?? stage());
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
const dialsWithout = (key: string) => Object.fromEntries(Object.entries(dialsNow()).filter(([k]) => k !== key));

export const untweak = () => setDials(dialsWithout(keyOf(bag()?.id, recipe()?.id)));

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
  patchSettings({ live: null, dials: dialsWithout(keyOf(l.bagId, l.recipeId)), bagId: usual(b), recipeId: l.recipeId });
  return l.cupId;
}

/** Ends the brew without a cup to show for it. `used`: the coffee still came out of the bag. */
export function abandonBrew(l: Live, used: boolean) {
  cancelChimes();
  if (!used) return patchSettings({ live: null });
  const undo = undoable(() => put({ ...newCup(current<Bag>(l.bagId ?? '') ?? null, current<Recipe>(l.recipeId), l, l.startAt ?? Date.now()), id: l.cupId, tossed: true, adjust: false }));
  patchSettings({ live: null });
  toast(`${grams(l.params.dose)} taken off the bag`, undo);
}

/** Log a cup that was brewed without the timer. */
export function logCup(): { id: string; undo: () => void } | undefined {
  const r = recipe();
  const p = params();
  if (!r || !p) return;
  const cup = newCup(bag(), r, { recipeId: r.id, params: p, steps: steps() }, Date.now());
  const undo = undoable(() => {
    put(cup);
    patchSettings({ dials: dialsWithout(keyOf(bag()?.id, r.id)), bagId: usual(bag()), recipeId: r.id });
  });
  return { id: cup.id, undo };
}

export function deleteWithUndo(id: string, what: string) {
  toast(`${what} deleted`, undoable(() => remove(id)));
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
