// The next cup: which bag, which recipe, which numbers. And starting, stopping, and finishing it.
import { createMemo, createRoot } from 'solid-js';
import { adoptGrinds, bags, cups, current, find, fresh, gear, patch, patchSettings, put, recipes, remove, settings, undoable } from './db';
import { ageOn, type Bag, brewSeconds, coffeeKey, type Cup, cupOf, fineOf, type Gear, grams, leftIn, type Live, type Params, PLAIN, problemsWith, type Recipe, sameCoffee, scaleSteps, type Settings, startFor, isInverted } from './model';
import { askToKeep } from './keep';
import { cancelChimes, unlockSound } from './platform';
import { clearToast, now, toast } from './ui';

export const { openBags, bag, recipe, brewer, grinder, kettle, start, params, steps, left, problems, tweaked } = createRoot(() => {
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
  const start = createMemo(() => {
    const r = recipe();
    return r && startFor(bag(), r, cups(), now(), grinder(), brewer()?.brewing);
  });
  const key = () => `${bag()?.id}|${recipe()?.id}`;
  const tweaks = (): Partial<Params> => {
    const t = settings().tweaks;
    if (t?.key !== key()) return {};
    if (!('grinderId' in t) || t.grinderId === (grinder()?.id ?? null)) return t.params;
    // Changed on another grinder: its setting means nothing on this one.
    const { grind: _, nudge: __, ...rest } = t.params;
    return rest;
  };
  const params = createMemo((): Params | null => {
    const s = start();
    return s && { ...s.params, ...tweaks() };
  });
  const tweaked = createMemo(() => {
    const s = start();
    return !!s && (Object.entries(tweaks()) as [keyof Params, number][]).some(([k, v]) => s.params[k] !== v);
  });
  const steps = createMemo(() => (recipe() && params() ? scaleSteps(recipe()!.steps, params()!.water) : []));
  const left = createMemo(() => (bag() ? leftIn(bag()!, cups()) : null));
  const problems = createMemo(() => (params() ? problemsWith({ params: params()!, steps: recipe()!.steps, brewer: brewer(), kettle: kettle(), left: left() }) : []));
  return { openBags, bag, recipe, brewer, grinder, kettle, start, params, steps, left, problems, tweaked };
});

export function tweak(change: Partial<Params>) {
  const key = `${bag()?.id}|${recipe()?.id}`;
  const old = settings().tweaks;
  const mill = grinder()?.id ?? null;
  const { grind, nudge, ...rest } = old?.key === key ? old.params : ({} as Partial<Params>);
  const kept = old?.grinderId === mill ? { ...(grind === undefined ? {} : { grind }), ...(nudge === undefined ? {} : { nudge }) } : {};
  patchSettings({ tweaks: { key, grinderId: mill, params: { ...rest, ...kept, ...change } } });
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
  tweak(cup.grinderId === (grinder()?.id ?? null) ? { ...rest, grind, nudge } : rest);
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

export const untweak = () => patchSettings({ tweaks: null });

/** Picking a bag also picks the recipe last used for that coffee. */
export function pickBag(b: Bag | null) {
  const last = cups().find((c) => !c.tossed && cupOf(c, b) && find<Recipe>('recipe', c.recipeId))?.recipeId;
  const seeded = b && recipes().find((r) => r.seeds.some((s) => sameCoffee(s.coffee, coffeeKey(b))))?.id;
  patchSettings({ bagId: b?.id ?? 'none', ...(last || seeded ? { recipeId: last || seeded } : {}) });
}

function newCup(b: Bag | null, r: Recipe | undefined, l: Pick<Live, 'recipeId' | 'params'>, at: number): Cup {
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
    grindWord: r?.grindWord ?? '',
    grinderId: grinder()?.id ?? null,
    fine: fineOf(grinder()),
    secs: null,
    ...(r && find<Gear>('gear', r.brewerId)?.brewing === 'espresso' ? { espresso: true, aim: r.steps.at(-1)?.secs ?? null } : {}),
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
      steps: scaleSteps(r.steps, p.water),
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
  patchSettings({ live: null, tweaks: null, bagId: usual(b), recipeId: l.recipeId });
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
  const cup = newCup(bag(), r, { recipeId: r.id, params: p }, Date.now());
  const undo = undoable(() => {
    put(cup);
    patchSettings({ tweaks: null, bagId: usual(bag()), recipeId: r.id });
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
