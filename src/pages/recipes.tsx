// Recipes: start from a ready-made one, change anything.
import { For, Show } from 'solid-js';
import { current, find, fresh, patch, put, recipes, settings, undoable } from '../db';
import { Icon, type IconName } from '../icons';
import { clock, grams, parseClock, type Recipe, type Step, timeOf, toC, toF, waterOf } from '../model';
import { closeSheet, openSheet } from '../nav';
import { deleteWithUndo } from '../next';
import { blank, PRESETS } from '../presets';
import { Field, IconButton, NumberInput, TextField, toast } from '../ui';
import { editing } from './beans';

const copyName = (name: string) => {
  const taken = new Set(recipes().map((r) => r.name));
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(`${name} ${n}`)) n++;
  return `${name} ${n}`;
};

export function addRecipe(from: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>): string {
  const base = fresh();
  put({ ...(JSON.parse(JSON.stringify(from)) as Recipe), ...base, name: copyName(from.name) });
  return base.id;
}

type Preset = Parameters<typeof addRecipe>[0];

export const Presets = (props: { icon: IconName; pick: (r: Preset) => void }) => (
  <For each={PRESETS}>
    {(p) => (
      <button type="button" class="pick" onClick={() => props.pick(p.recipe)}>
        <span class="pick-text">
          <strong>{p.recipe.name}</strong>
          <span class="facts">
            <span>{p.blurb}</span>
          </span>
        </span>
        <Icon name={props.icon} />
      </button>
    )}
  </For>
);

export function openNewRecipe(then: (id: string) => void) {
  const pick = (from: Preset, edit = false) => {
    let id = '';
    const undo = undoable(() => {
      id = addRecipe(from);
      then(id);
    });
    closeSheet(() => (edit ? openRecipe(id, undo) : toast(`${find<Recipe>('recipe', id)?.name} is ready`, undo)));
  };
  openSheet({
    title: 'New recipe',
    done: 'Cancel',
    view: () => (
      <div class="picks">
        <p class="lead">Start from one that works. You can change all of it later.</p>
        <Presets icon="plus" pick={(r) => pick(r)} />
        <button type="button" class="btn" onClick={() => pick({ ...blank(), name: 'My recipe' }, true)}>
          Write my own
        </button>
      </div>
    ),
  });
}

/** `drop`: this recipe is new; leaving it as it came takes it away again. */
export function openRecipe(id: string, drop?: () => void) {
  const recipe = () => find<Recipe>('recipe', id);
  const saved = editing<Recipe>(id, () => current<Recipe>(id));
  const asItCame = JSON.stringify(current<Recipe>(id));
  /** Change a number and note when, so it reaches coffees that already have numbers of their own. */
  const tune = (change: Partial<Recipe>) => {
    const was = current<Recipe>(id)!;
    const tuned = { ...was.tuned };
    for (const k of ['dose', 'temp', 'grind'] as const) if (k in change && change[k] !== was[k]) tuned[k] = Date.now();
    if (change.steps && waterOf(change.steps) !== waterOf(was.steps)) tuned.water = Date.now();
    patch<Recipe>(id, { ...change, tuned });
  };
  const steps = (fn: (s: Step[]) => void) => {
    const s = current<Recipe>(id)!.steps;
    fn(s);
    return s;
  };
  const setStep = (i: number, change: Partial<Step>) => {
    tune({ steps: steps((s) => void Object.assign(s[i], change)) });
  };
  /** A scale only counts up. */
  const falls = (all: Step[], i: number) => all[i].to !== null && all.slice(0, i).some((s) => s.to !== null && s.to > all[i].to!);
  openSheet({
    title: () => recipe()?.name || 'Recipe',
    onClose: () => {
      const is = current<Recipe>(id);
      if (!is || is.deletedAt !== null) return;
      if (drop && JSON.stringify(is) === asItCame) return drop();
      if (!is.name.trim()) patch<Recipe>(id, { name: 'My recipe' });
      if (drop) toast(`${is.name.trim() || 'My recipe'} is ready`, drop);
      else saved();
    },
    view: () => (
      <Show when={recipe()}>
        {(r) => (
          <>
            <TextField label="Name" value={r().name} onChange={(name) => patch<Recipe>(id, { name })} />
            <div class="grid">
              <Field label="Coffee">{(f) => <NumberInput id={f} unit="g" value={r().dose} onChange={(n) => n && tune({ dose: Math.min(200, n) })} />}</Field>
              <Field label="Water temp">
                {(f) => (
                  <NumberInput
                    id={f}
                    unit={`°${settings().temp}`}
                    digits={0}
                    value={r().temp === null ? null : settings().temp === 'F' ? toF(r().temp!) : r().temp}
                    onChange={(n) => tune({ temp: n === null ? null : Math.min(100, settings().temp === 'F' ? toC(n) : n) })}
                  />
                )}
              </Field>
              <Field label="Grind">{(f) => <NumberInput id={f} digits={2} value={r().grind} placeholder={r().grindWord || 'Number'} onChange={(grind) => tune({ grind })} />}</Field>
              <TextField label="Filter" value={r().filter} onChange={(filter) => patch<Recipe>(id, { filter })} known={['Paper', 'Metal', 'Cloth']} />
            </div>

            <div class="section-head">
              <h2>Steps</h2>
              <span>
                {grams(waterOf(r().steps))}, {clock(timeOf(r().steps))}
              </span>
            </div>
            <ol class="steps">
              <For each={r().steps} keyed={false}>
                {(s, i) => (
                  <li class="card">
                    <div class="step-head">
                      <input type="text" aria-label={`Step ${i + 1} name`} value={s().name} placeholder={`Step ${i + 1}`} autocomplete="off" onInput={(e) => setStep(i, { name: e.currentTarget.value })} />
                      <IconButton icon="up" label="Move up" disabled={i === 0} onClick={() => tune({ steps: steps((all) => void all.splice(i - 1, 0, ...all.splice(i, 1))) })} />
                      <IconButton icon="trash" label="Remove step" disabled={r().steps.length === 1} onClick={() => tune({ steps: steps((all) => void all.splice(i, 1)) })} />
                    </div>
                    <div class="grid">
                      <Field label="Scale reads">{(f) => <NumberInput id={f} unit="g" placeholder="No water" value={s().to} onChange={(to) => setStep(i, { to: to || null })} />}</Field>
                      <Field label="Time">
                        {(f) => <NumberInput id={f} placeholder="Until I tap" parse={parseClock} format={clock} value={s().secs} onChange={(secs) => setStep(i, { secs: secs || null })} />}
                      </Field>
                    </div>
                    <Show when={falls(r().steps, i)}>
                      <p class="warn">An earlier step already reads more than this.</p>
                    </Show>
                    <input type="text" class="step-note" aria-label={`Step ${i + 1} instructions`} value={s().note} placeholder="What to do" autocomplete="off" onInput={(e) => setStep(i, { note: e.currentTarget.value })} />
                    <Show when={s().cup || (i > 0 && s().to !== null && r().steps.slice(i + 1).every((x) => x.to === null))}>
                      <label class="check">
                        <input type="checkbox" class="switch" checked={s().cup} onChange={(e) => setStep(i, { cup: e.currentTarget.checked })} />
                        Straight into the cup, after brewing
                      </label>
                    </Show>
                  </li>
                )}
              </For>
            </ol>
            <button type="button" class="btn" onClick={() => patch<Recipe>(id, { steps: steps((all) => void all.push({ name: '', to: null, secs: 30, note: '', cup: false })) })}>
              <Icon name="plus" size={20} /> Add a step
            </button>
            <Field label="Brewer holds" hint="Bhinzi says so when a bigger cup won't fit.">
              {(f) => <NumberInput id={f} unit="g" placeholder="Not set" value={r().holds} onChange={(holds) => patch<Recipe>(id, { holds: holds || null })} />}
            </Field>
            <div class="actions">
              <button type="button" class="btn" onClick={() => { const from = current<Recipe>(id)!; closeSheet(() => openRecipe(addRecipe({ ...from, seeds: [] }))); }}>
                <Icon name="plus" size={20} /> Duplicate
              </button>
              <button type="button" class="btn danger" onClick={() => { const name = r().name; closeSheet(() => deleteWithUndo(id, name)); }}>
                <Icon name="trash" size={20} /> Delete
              </button>
            </div>
          </>
        )}
      </Show>
    ),
  });
}
