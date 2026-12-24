// The next cup: which bag, which recipe, which numbers. And starting, stopping, and finishing it.
import { PLAIN } from './colour';
import { createMemo, createRoot, createSignal } from 'solid-js';
import { bagOf, adoptGrinds, bags, cups, current, find, fresh, gear, patch, patchSettings, plain, put, recipes, remove, settings, undoable } from './db';
import { outdated, repour, waterOf, ageOn, type Bag, brewSeconds, numbersOf, pruned, tweaked, type Tweaks, tweaksFrom, freshen, type Phase, phaseOf, coffeeKey, type Cup, cupOf, type Dial, fineOf, type Gear, coffeeText, leftIn, type Live, type Params, problemsWith, type Recipe, sameCoffee, type Settings, type Start, startFor, isInverted, methodOf, saysWay, roastWord } from './model';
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

/** Which coffee, by which method. */
const keyOf = (bagId: string | null | undefined, r: Recipe | null | undefined) => `${bagId ?? ''}|${r?.id ?? ''}`;

/** What's being tried out on the next cup's sheet. It only becomes the coffee's own once saved. */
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
/** Changed on another grinder, a setting means nothing on this one: it's the one this coffee was left at here. */
function tweaksOf(d: Dial | undefined, s: Start | null, mill: Gear | null): Tweaks {
  if (!d) return s?.tweaks ?? {};
  if (d.grinderId === (mill?.id ?? null)) return d.tweaks;
  const { grind: _, nudge: __, ...rest } = d.tweaks;
  const { grind, nudge } = s?.tweaks ?? {};
  return { ...rest, ...(grind === undefined ? {} : { grind }), ...(nudge ? { nudge } : {}) };
}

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
  /** The method's own numbers, on the grinder in use. */
  const own = createMemo(() => (recipe() ? numbersOf(recipe()!, grinder(), brewer()?.brewing).params : null));
  /** Where this coffee was left with this method, or the method as it is if that's new. */
  const start = createMemo(() => {
    const r = recipe();
    return r && startFor(bag(), r, cups(), now(), grinder(), brewer()?.brewing);
  });
  /** What has been changed since the last cup. */
  const dial = createMemo((): Dial | undefined => (trying() ?? settings().dials)[keyOf(bag()?.id, recipe())]);
  const tweaks = createMemo((): Tweaks => tweaksOf(dial(), start(), grinder()));
  const cup = createMemo(() => (recipe() && own() ? tweaked(recipe()!, own()!, pruned(tweaks(), recipe()!, own()!), grinder()) : null));
  const params = createMemo((): Params | null => cup()?.params ?? null);
  const steps = createMemo(() => cup()?.steps ?? []);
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
  /** The method has been edited since this coffee's last cup, in something it took from it: what that was. */
  const edited = createMemo(() => {
    const [r, c] = [recipe(), start()?.cup];
    return r && c && (dial()?.seen ?? 0) < r.updatedAt ? outdated(c, r, own()!, grinder()) : null;
  });
  return { edited, own, dial, openBags, bag, recipe, brewer, grinder, kettle, start, params, steps, problems, stage, aged };
});
export const { edited, own, dial, openBags, bag, recipe, brewer, grinder, kettle, start, params, steps, problems, aged } = next;
const { stage } = next;

/** The grind is worked out, not published or used before, and it hasn't been changed since. */
export const estimated = () => !!start()?.estimated && params()?.grind === start()!.params.grind;

/** Settle on numbers for beans as fresh as they are now: with the change that suggests, or as they were. */
export const settle = (change: Tweaks = {}) => tweak(change, stage());

/** What the next cup is about to be brewed with, as it is right now. */
const tweaksNow = () => tweaksOf(dialsNow()[keyOf(bag()?.id, recipe())], start(), grinder());
function setTweaks(t: Tweaks, at?: Phase | null, seen?: number) 
{
  const key = keyOf(bag()?.id, recipe());
  const asked = seen ?? dialsNow()[key]?.seen;
  setDials({ ...dialsWithout(bag()?.id, recipe()), [key]: { tweaks: pruned(t, recipe()!, own()!), grinderId: grinder()?.id ?? null, ...(at ? { stage: at } : {}), ...(asked ? { seen: asked } : {}) } });
}
/** Go along with an edited method, or keep what this coffee had from it before. */
export const follow = (keep?: Tweaks) => {
  const was = tweaksNow();
  // What has been chosen since stays chosen.
  setTweaks({ ...keep, ...was, pours: { ...keep?.pours, ...was.pours } }, dialsNow()[keyOf(bag()?.id, recipe())]?.stage, recipe()!.updatedAt);
};

/**
 * Change this method for this coffee: its next cup, and the ones that follow from it. The method's own number takes a change
 * back. `fresh`: how fresh the beans were, or are, for numbers that don't come from the last cup. Choosing a grind settles that too.
 */
export function tweak(change: Tweaks, fresh?: Phase | null) {
  const was = tweaksNow();
  const at = fresh ?? ('grind' in change ? stage() : null) ?? dialsNow()[keyOf(bag()?.id, recipe())]?.stage;
  setTweaks({ ...was, ...('grind' in change ? { nudge: undefined } : {}), ...change, ...(change.pours ? { pours: { ...was.pours, ...change.pours } } : {}) }, at);
}

/** A cup in the journal with a number put right, and with it how it differed from its method. */
export function corrected(c: Cup, change: Omit<Tweaks, 'pours' | 'grind' | 'temp'> & { grind?: number | null; temp?: number | null; water?: number; pour?: { step: number; amount: number } }): Partial<Cup> {
  const { pour, ...numbers } = change;
  const r = find<Recipe>('recipe', c.recipeId);
  const its = r && numbersOf(r, find<Gear>('gear', c.grinderId) ?? null, find<Gear>('gear', r.brewerId)?.brewing).params;
  const steps = pour && c.steps ? repour(c.steps, pour.step, pour.amount) : c.steps;
  const id = pour && steps?.[pour.step].id;
  const { water: _, grind, temp, ...rest } = numbers;
  const t: Tweaks = {
    ...c.tweaks,
    ...rest,
    ...('grind' in change ? { grind: grind ?? undefined } : {}),
    ...('temp' in change ? { temp: temp ?? undefined } : {}),
    ...(id ? { pours: { ...c.tweaks.pours, [id]: pour.amount } } : {}),
  };
  return { params: { ...c.params, ...numbers, ...(pour && steps ? { water: waterOf(steps) } : {}) }, steps, tweaks: r && its ? pruned(t, r, its) : {} };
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
  const { grind, nudge, ...rest } = tweaksFrom(cup.params, cup.steps, r, own()!);
  const same = cup.grinderId === (grinder()?.id ?? null);
  setTweaks({ ...rest, ...(same ? { grind, nudge } : {}) }, phaseOf(cup.day) ?? stage());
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
  Object.fromEntries(Object.entries(dialsNow()).filter(([k]) => k !== keyOf(bagId, r)));

/** Picking a bag also picks the recipe last used for that coffee. */
export function pickBag(b: Bag | null) {
  const last = cups().find((c) => !c.tossed && cupOf(c, b) && find<Recipe>('recipe', c.recipeId))?.recipeId;
  const seeded = b && recipes().find((r) => r.seeds.some((s) => sameCoffee(s.coffee, coffeeKey(b))))?.id;
  patchSettings({ bagId: b?.id ?? 'none', ...(last || seeded ? { recipeId: last || seeded } : {}) });
}

function newCup(b: Bag | null, r: Recipe | undefined, l: Pick<Live, 'recipeId' | 'params' | 'steps' | 'tweaks'>, at: number): Cup {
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
    tweaks: plain(l.tweaks),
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
      tweaks: pruned(tweaksNow(), r, own()!),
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
  const cup = newCup(bag(), r, { recipeId: r.id, params: p, steps: steps(), tweaks: pruned(tweaksNow(), r, own()!) }, Date.now());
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
