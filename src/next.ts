// The next cup: which bag, which recipe, which numbers. And starting, stopping and finishing it.
import { createMemo, createRoot } from 'solid-js';
import { bags, cups, current, find, fresh, patchSettings, put, recipes, remove, settings, undoable } from './db';
import { ageOn, type Bag, brewSeconds, coffeeKey, type Cup, cupOf, grams, type Live, type Params, PLAIN, type Recipe, sameCoffee, scaleSteps, type Settings, startFor } from './model';
import { askToKeep } from './keep';
import { cancelChimes, unlockSound } from './platform';
import { clearToast, now, toast } from './ui';

export const LEAD_IN = 5;

export const { openBags, bag, recipe, start, params, tweaked } = createRoot(() => {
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
  const start = createMemo(() => {
    const r = recipe();
    return r && startFor(bag(), r, cups(), now());
  });
  const key = () => `${bag()?.id}|${recipe()?.id}`;
  const tweaks = () => (settings().tweaks?.key === key() ? settings().tweaks!.params : {});
  const params = createMemo((): Params | null => {
    const s = start();
    return s && { ...s.params, ...tweaks() };
  });
  const tweaked = createMemo(() => {
    const s = start();
    return !!s && (Object.entries(tweaks()) as [keyof Params, number][]).some(([k, v]) => s.params[k] !== v);
  });
  return { openBags, bag, recipe, start, params, tweaked };
});

export function tweak(change: Partial<Params>) {
  const key = `${bag()?.id}|${recipe()?.id}`;
  const old = settings().tweaks;
  patchSettings({ tweaks: { key, params: { ...(old?.key === key ? old.params : {}), ...change } } });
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
    recipe: r?.name ?? 'Recipe',
    at,
    day: b ? ageOn(b.roasted, at) : null,
    params: { ...l.params },
    grindWord: r?.grindWord ?? '',
    secs: null,
    tossed: false,
    rating: 0,
    taste: null,
    body: null,
    adjust: true,
    note: '',
  };
}

export function startBrew() {
  const r = recipe();
  const p = params();
  if (!r || !p || settings().live) return;
  unlockSound();
  clearToast();
  patchSettings({
    live: {
      cupId: fresh().id,
      bagId: bag()?.id ?? null,
      recipeId: r.id,
      params: { ...p },
      steps: scaleSteps(r.steps, p.water),
      startAt: Date.now() + LEAD_IN * 1000,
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
  put({ ...newCup(b, r, l, l.startAt), id: l.cupId, secs: brewSeconds(l, Date.now()) });
  patchSettings({ live: null, tweaks: null, bagId: usual(b), recipeId: l.recipeId });
  return l.cupId;
}

/** Ends the brew without a cup to show for it. `used`: the coffee still came out of the bag. */
export function abandonBrew(l: Live, used: boolean) {
  cancelChimes();
  if (!used) return patchSettings({ live: null });
  const undo = undoable(() => put({ ...newCup(current<Bag>(l.bagId ?? '') ?? null, current<Recipe>(l.recipeId), l, l.startAt), id: l.cupId, tossed: true, adjust: false }));
  patchSettings({ live: null });
  toast(`Thrown out. ${grams(l.params.dose)} came off the bag`, undo);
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

