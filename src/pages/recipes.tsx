// Recipes: start from a ready-made one, change anything.
import { For, Show } from 'solid-js';
import { factOf } from '../catalog';
import { cups, current, find, fresh, gear, patch, patchSettings, put, recipes, settings, undoable } from '../db';
import { Icon } from '../icons';
import { type Brewing, clock, type Gear, grams, isInverted, lengthOf, onDial, parseClock, poured, type Recipe, repour, type Step, toC, toF, waterOf } from '../model';
import { closeSheet, openSheet } from '../nav';
import { brewer, deleteWithUndo, grinder, recipe } from '../next';
import { type NewRecipe, recipeFor, type Technique, TECHNIQUES } from '../presets';
import { Field, IconButton, NumberInput, TextField, toast } from '../ui';
import { editing } from './beans';
import { openGearSearch, WayIcon } from './gear';
import { Ways } from './welcome';

const copyName = (name: string) => {
  const taken = new Set(recipes().map((r) => r.name));
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(`${name} ${n}`)) n++;
  return `${name} ${n}`;
};

export function addRecipe(from: NewRecipe): string {
  const base = fresh();
  put({ ...(JSON.parse(JSON.stringify(from)) as Recipe), ...base, sample: undefined, name: copyName(from.name) });
  return base.id;
}

/** Which brewer, then which way of using it. */
export function openNewRecipe(then: (id: string) => void) {
  const another = () =>
    openSheet({ title: 'How does it brew?', done: 'Cancel', view: () => <Ways then={(g) => closeSheet(() => openTechniques(g, then))} /> });
  if (!gear('brewer').length) return another();
  openSheet({
    title: 'New recipe',
    done: 'Cancel',
    view: () => (
      <div class="picks">
        <p class="lead">What is it for?</p>
        <For each={gear('brewer')}>
          {(g) => (
            <button type="button" class="pick" onClick={() => closeSheet(() => openTechniques(g, then))}>
              <WayIcon brewing={g.brewing} />
              <span class="pick-text">
                <strong>{g.name}</strong>
                <Show when={g.holds}>
                  <span class="facts">{g.brewing === 'espresso' ? '' : 'Holds '}{factOf('brewer', g)}</span>
                </Show>
              </span>
              <Icon name="right" />
            </button>
          )}
        </For>
        <button type="button" class="btn" onClick={() => closeSheet(another)}>
          <Icon name="plus" /> Another brewer
        </button>
      </div>
    ),
  });
}

/** The same AeroPress the other way up: its own recipe, with its own steps and its own dialled-in numbers. */
export function turnOver(inverted: boolean) {
  const g = brewer();
  if (!g || !recipe() || isInverted(recipe()!) === inverted) return;
  const lately = (id: string) => cups().find((c) => c.recipeId === id)?.at ?? 0;
  const other = recipes().filter((r) => r.brewerId === g.id && isInverted(r) === inverted).sort((a, b) => lately(b.id) - lately(a.id))[0];
  const t = TECHNIQUES.find((x) => x.brewing === 'aeropress' && !!x.inverted === inverted)!;
  patchSettings({ recipeId: other?.id ?? addRecipe({ ...recipeFor(g, t, grinder()?.id ?? null), name: `${g.name}, ${inverted ? 'inverted' : 'upright'}` }) });
}

function openTechniques(g: Gear, then: (id: string) => void) {
  const ways = TECHNIQUES.filter((t) => t.brewing === g.brewing);
  const add = (t: Technique, edit = false) => {
    let id = '';
    const undo = undoable(() => {
      const made = recipeFor(g, t, grinder()?.id ?? null);
      // Two recipes for one brewer need telling apart.
      const second = recipes().some((r) => r.brewerId === g.id);
      id = addRecipe(edit ? { ...made, name: 'My recipe' } : second ? { ...made, name: `${g.name}, ${t.how.toLowerCase()}` } : made);
      then(id);
    });
    return () => (edit ? openRecipe(id, undo) : toast(`${find<Recipe>('recipe', id)?.name} is ready`, undo));
  };
  let picked = false;
  const pick = (t: Technique, edit = false) => {
    if (picked) return;
    picked = true;
    closeSheet(add(t, edit));
  };
  openSheet({
    title: g.name,
    done: 'Cancel',
    view: () => (
      <div class="picks">
        <p class="lead">Start from one that works. You can change all of it later.</p>
        <For each={ways}>
          {(t) => {
            const r = recipeFor(g, t, null);
            return (
              <button type="button" class="pick" onClick={() => pick(t)}>
                <span class="pick-text">
                  <strong>{t.how}</strong>
                  <span class="facts">
                    <span>{t.blurb}</span>
                    <span>{grams(waterOf(r.steps))}</span>
                    <Show when={lengthOf(r.steps)}>
                      <span>{lengthOf(r.steps)}</span>
                    </Show>
                  </span>
                </span>
                <Icon name="plus" />
              </button>
            );
          }}
        </For>
        <button type="button" class="btn" onClick={() => pick(ways[0], true)}>
          Write my own
        </button>
      </div>
    ),
  });
}

/** Every step with its pour, what the scale reads after it, and its time. Used for a recipe and for a coffee's dial-in. */
export function StepList(props: { steps: Step[]; brewing?: Brewing; change: (fn: (all: Step[]) => Step[]) => void }) {
  const set = (i: number, change: Partial<Step>) => props.change((all) => all.map((s, k) => (k === i ? { ...s, ...change } : s)));
  /** Machines and pots take their water in one go. */
  const pours = () => !['espresso', 'drip', 'moka'].includes(props.brewing ?? 'other');
  /** A scale only counts up. */
  const falls = (i: number) => (poured(props.steps, i) ?? 0) < 0;
  return (
    <>
      <ol class="steps">
        <For each={props.steps} keyed={false}>
          {(s, i) => (
            <li class="card">
              <div class="step-head">
                <input type="text" aria-label={`Step ${i + 1} name`} value={s().name} placeholder={`Step ${i + 1}`} autocomplete="off" onInput={(e) => set(i, { name: e.currentTarget.value })} />
                <IconButton icon="up" label="Move up" disabled={i === 0} onClick={() => props.change((all) => all.map((x, k) => (k === i - 1 ? all[i] : k === i ? all[i - 1] : x)))} />
                <IconButton icon="trash" label="Remove step" disabled={props.steps.length === 1} onClick={() => props.change((all) => all.filter((_, k) => k !== i))} />
              </div>
              <div class={['grid', { three: pours() }]}>
                <Show when={pours()}>
                  <Field label="Pour">{(f) => <NumberInput id={f} unit="g" placeholder="None" value={falls(i) ? null : poured(props.steps, i)} onChange={(n) => props.change((all) => repour(all, i, n))} />}</Field>
                </Show>
                <Field label={props.brewing === 'espresso' ? 'Out' : 'Scale reads'}>{(f) => <NumberInput id={f} unit="g" placeholder={pours() ? '–' : 'No water'} value={s().to} onChange={(to) => set(i, { to: to || null })} />}</Field>
                <Field label="Time">
                  {(f) => <NumberInput id={f} placeholder={pours() ? 'Open' : 'Until I tap'} parse={parseClock} format={clock} value={s().secs} onChange={(secs) => set(i, { secs: secs || null })} />}
                </Field>
              </div>
              <Show when={falls(i)}>
                <p class="warn">An earlier step already reads more than this.</p>
              </Show>
              <input type="text" class="step-note" aria-label={`Step ${i + 1} instructions`} value={s().note} placeholder="What to do" autocomplete="off" onInput={(e) => set(i, { note: e.currentTarget.value })} />
              <Show when={s().cup || (i > 0 && s().to !== null && props.steps.slice(i + 1).every((x) => x.to === null))}>
                <label class="check">
                  <input type="checkbox" class="switch" checked={s().cup} onChange={(e) => set(i, { cup: e.currentTarget.checked })} />
                  Straight into the cup, after brewing
                </label>
              </Show>
            </li>
          )}
        </For>
      </ol>
      <button type="button" class="btn" onClick={() => props.change((all) => [...all, { name: '', to: null, secs: 30, note: '', cup: false }])}>
        <Icon name="plus" size={20} /> Add a step
      </button>
    </>
  );
}

/** `drop`: this recipe is new, and this takes it away again. */
export function openRecipe(id: string, drop?: () => void) {
  const recipe = () => find<Recipe>('recipe', id);
  const itsBrewer = () => find<Gear>('gear', recipe()?.brewerId);
  const saved = editing<Recipe>(id, () => current<Recipe>(id));
  /** Change a number and note when, so it reaches coffees that already have numbers of their own. */
  const tune = (change: Partial<Recipe>) => {
    const was = current<Recipe>(id)!;
    const tuned = { ...was.tuned };
    for (const k of ['dose', 'temp', 'grind'] as const) if (k in change && change[k] !== was[k]) tuned[k] = Date.now();
    if (change.steps && waterOf(change.steps) !== waterOf(was.steps)) tuned.water = Date.now();
    patch<Recipe>(id, { ...change, tuned });
  };
  openSheet({
    title: () => recipe()?.name || 'Recipe',
    watch: recipe,
    onClose: () => {
      const is = current<Recipe>(id);
      if (!is || is.deletedAt !== null) return;
      if (!is.name.trim()) patch<Recipe>(id, { name: 'My recipe' });
      if (drop) toast(`${is.name.trim() || 'My recipe'} is ready`, drop);
      else saved();
    },
    view: () => (
      <Show when={recipe()}>
        {(r) => (
          <>
            <TextField label="Name" value={r().name} onChange={(name) => patch<Recipe>(id, { name })} />
            <Field label="Brewer" hint={itsBrewer()?.holds ? `${itsBrewer()!.brewing === 'espresso' ? 'With an' : 'Holds'} ${factOf('brewer', itsBrewer()!)}` : undefined}>
              {(f) => (
                <select
                  id={f}
                  value={itsBrewer() ? r().brewerId! : ''}
                  onChange={(e) => {
                    if (e.currentTarget.value !== '+') return patch<Recipe>(id, { brewerId: e.currentTarget.value || null });
                    e.currentTarget.value = itsBrewer() ? r().brewerId! : '';
                    openGearSearch('brewer', (g) => patch<Recipe>(id, { brewerId: g.id }), { title: 'Which brewer?' });
                  }}
                >
                  <option value="">Not set</option>
                  <For each={gear('brewer')}>{(g) => <option value={g.id}>{g.name}</option>}</For>
                  <option value="+">Another brewer…</option>
                </select>
              )}
            </Field>
            <Show when={itsBrewer()?.brewing === 'aeropress'}>
              <label class="check wide">
                Inverted
                <input type="checkbox" class="switch" checked={isInverted(r())} onChange={(e) => patch<Recipe>(id, { inverted: e.currentTarget.checked })} />
              </label>
            </Show>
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
              <Field label="Grind">{(f) => <NumberInput id={f} digits={2} value={r().grinderId === (grinder()?.id ?? null) ? r().grind : null} placeholder={r().grindWord || 'Number'} onChange={(n) => tune({ grind: n === null ? null : onDial(grinder(), n), grinderId: grinder()?.id ?? null })} />}</Field>
              <TextField label="Filter" value={r().filter} onChange={(filter) => patch<Recipe>(id, { filter })} known={itsBrewer()?.filters.length ? itsBrewer()!.filters : ['Paper', 'Metal', 'Cloth']} />
            </div>

            <div class="section-head">
              <h2>Steps</h2>
              <span>
                {[grams(waterOf(r().steps)), lengthOf(r().steps)].filter(Boolean).join(', ')}
              </span>
            </div>
            <StepList steps={r().steps} brewing={itsBrewer()?.brewing} change={(fn) => tune({ steps: fn(current<Recipe>(id)!.steps) })} />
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
