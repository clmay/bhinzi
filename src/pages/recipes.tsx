// Recipes: start from a ready-made one, change anything.
import { For, Show } from 'solid-js';
import { factOf } from '../catalog';
import { cups, current, find, fresh, gear, gearByName, patchSettings, put, recipes, settings, undoable } from '../db';
import { Icon } from '../icons';
import { type Brewing, clock, type Gear, grams, isInverted, isTopUp, lengthOf, onDial, parseClock, poured, type Recipe, repour, settleTopUp, type Step, toC, toF, waterOf } from '../model';
import { closeSheet, type Form, leave, openSheet } from '../nav';
import { brewer, deleteWithUndo, grinder, recipe } from '../next';
import { type NewRecipe, recipeFor, type Technique, TECHNIQUES } from '../presets';
import { FILTERS, STEPS, suggest } from '../suggest';
import { Combo, Field, IconButton, NumberInput, SearchField, TextField, toast } from '../ui';
import { draftOf, editing } from '../draft';
import { openGearSearch, WayIcon } from './gear';
import { Ways } from './welcome';

const copyName = (name: string) => {
  const taken = new Set(recipes().map((r) => r.name));
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(`${name} ${n}`)) n++;
  return `${name} ${n}`;
};

const newRecipe = (from: NewRecipe): Recipe => ({ ...(JSON.parse(JSON.stringify(from)) as Recipe), ...fresh(), sample: undefined, name: copyName(from.name) });

export function addRecipe(from: NewRecipe): string {
  const r = newRecipe(from);
  put(r);
  return r.id;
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
        <For each={gearByName('brewer')}>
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
  const add = (t: Technique) => {
    let id = '';
    const undo = undoable(() => {
      const made = recipeFor(g, t, grinder()?.id ?? null);
      // Two recipes for one brewer need telling apart.
      const second = recipes().some((r) => r.brewerId === g.id);
      id = addRecipe(second ? { ...made, name: `${g.name}, ${t.how.toLowerCase()}` } : made);
      then(id);
    });
    return () => toast(`${find<Recipe>('recipe', id)?.name} is ready`, undo);
  };
  let picked = false;
  const pick = (t: Technique, edit = false) => {
    if (picked) return;
    picked = true;
    closeSheet(edit ? () => editRecipe(newRecipe({ ...recipeFor(g, t, grinder()?.id ?? null), name: 'My recipe' }), then) : add(t));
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
  const set = (i: number, change: Partial<Step>) => props.change((all) => all.map((s, k) => (k === i ? settleTopUp({ ...s, ...change }) : s)));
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
                <Combo label={`Step ${i + 1} name`} value={s().name} placeholder={`Step ${i + 1}`} onType={(name) => set(i, { name })} onTake={(name) => set(i, { name })} search={(typed) => suggest(typed, STEPS, recipes().flatMap((x) => x.steps.map((y) => y.name)).filter(Boolean))} />
                <IconButton icon="up" label="Move up" disabled={i === 0} onClick={() => props.change((all) => all.map((x, k) => (k === i - 1 ? all[i] : k === i ? all[i - 1] : x)))} />
                <IconButton icon="trash" label="Remove step" disabled={props.steps.length === 1} onClick={() => props.change((all) => all.filter((_, k) => k !== i))} />
              </div>
              <div class={['grid', { three: pours() && !isTopUp(s()) }]}>
                <Show when={pours()}>
                  <Field label="Pour">{(f) => <NumberInput id={f} unit="g" placeholder="None" value={falls(i) ? null : poured(props.steps, i)} onChange={(n) => props.change((all) => repour(all, i, n))} />}</Field>
                </Show>
                <Field label={props.brewing === 'espresso' ? 'Out' : 'Scale reads'}>{(f) => <NumberInput id={f} unit="g" placeholder={pours() ? '–' : 'No water'} value={s().to} onChange={(to) => set(i, { to: to || null })} />}</Field>
                <Show when={!isTopUp(s())}>
                  <Field label="Time">
                    {(f) => <NumberInput id={f} placeholder="Until I tap" parse={parseClock} format={clock} value={s().secs} onChange={(secs) => set(i, { secs: secs || null })} />}
                  </Field>
                </Show>
              </div>
              <Show when={falls(i)}>
                <p class="warn">An earlier step already reads more than this.</p>
              </Show>
              <input type="text" class="step-note" aria-label={`Step ${i + 1} instructions`} value={s().note} placeholder="What to do" autocomplete="off" onInput={(e) => set(i, { note: e.currentTarget.value })} />
              <Show when={pours() && (poured(props.steps, i) ?? 0) > 0}>
                <label class="check">
                  <input type="checkbox" class="switch" checked={!!s().elsewhere} onChange={(e) => set(i, { elsewhere: e.currentTarget.checked })} />
                  This water isn’t from the kettle
                </label>
              </Show>
            </li>
          )}
        </For>
      </ol>
      <button type="button" class="btn" onClick={() => props.change((all) => [...all, { name: '', to: null, secs: null, note: '' }])}>
        <Icon name="plus" size={20} /> Add a step
      </button>
    </>
  );
}

export function openRecipe(id: string) {
  const r = current<Recipe>(id);
  if (r) editRecipe(r);
}

/** `added`: this recipe is new, and there's none until it's saved. */
function editRecipe(from: Recipe, added?: (id: string) => void) {
  const id = from.id;
  const old = added ? undefined : editing<Recipe>(id);
  if (!added && !old) return;
  const draft = old ?? draftOf(from);
  const { it: r, edit } = draft;
  const itsBrewer = () => find<Gear>('gear', r().brewerId);
  const named = () => !!r().name.trim();
  const adding = (): Form => ({
    fresh: true,
    changed: draft.changed,
    can: named,
    word: () => (named() ? 'Add recipe' : 'Name it to add it'),
    save: () => {
      const made = { ...draft.now(), name: draft.now().name.trim() };
      const undo = undoable(() => {
        put(made);
        added!(id);
      });
      return () => toast(`${made.name} is ready`, undo);
    },
  });
  openSheet({
    title: () => r().name || 'Recipe',
    done: added ? 'Cancel' : undefined,
    form: old?.form ?? adding(),
    view: () => (
      <>
        <Show when={cups().some((c) => c.recipeId === id)}>
          <p class="lead">Coffees you’ve already brewed this way keep their own numbers. Changes here are for new ones.</p>
        </Show>
        <TextField label="Name" value={r().name} onChange={(name) => edit({ name })} />
        <Field label="Brewer" hint={itsBrewer()?.holds ? `${itsBrewer()!.brewing === 'espresso' ? 'With an' : 'Holds'} ${factOf('brewer', itsBrewer()!)}` : undefined}>
          {(f) => (
            <select
              id={f}
              value={itsBrewer() ? r().brewerId! : ''}
              onChange={(e) => {
                if (e.currentTarget.value !== '+') return edit({ brewerId: e.currentTarget.value || null });
                e.currentTarget.value = itsBrewer() ? r().brewerId! : '';
                openGearSearch('brewer', (g) => edit({ brewerId: g.id }), { title: 'Which brewer?' });
              }}
            >
              <option value="">Not set</option>
              <For each={gearByName('brewer')}>{(g) => <option value={g.id}>{g.name}</option>}</For>
              <option value="+">Another brewer…</option>
            </select>
          )}
        </Field>
        <Show when={itsBrewer()?.brewing === 'aeropress'}>
          <label class="check wide">
            Inverted
            <input type="checkbox" class="switch" checked={isInverted(r())} onChange={(e) => edit({ inverted: e.currentTarget.checked })} />
          </label>
        </Show>
        <div class="grid">
          <Field label="Coffee">{(f) => <NumberInput id={f} unit="g" value={r().dose} onChange={(n) => n && edit({ dose: Math.min(200, n) })} />}</Field>
          <Field label="Water temp">
            {(f) => (
              <NumberInput
                id={f}
                unit={`°${settings().temp}`}
                digits={0}
                value={r().temp === null ? null : settings().temp === 'F' ? toF(r().temp!) : r().temp}
                onChange={(n) => edit({ temp: n === null ? null : Math.min(100, settings().temp === 'F' ? toC(n) : n) })}
              />
            )}
          </Field>
          <Field label="Grind">{(f) => <NumberInput id={f} digits={2} value={r().grinderId === (grinder()?.id ?? null) ? r().grind : null} placeholder={r().grindWord || 'Number'} onChange={(n) => edit({ grind: n === null ? null : onDial(grinder(), n), grinderId: grinder()?.id ?? null })} />}</Field>
          <SearchField label="Filter" value={r().filter} onChange={(filter) => edit({ filter })} search={(typed) => suggest(typed, itsBrewer()?.filters.length ? itsBrewer()!.filters : FILTERS, recipes().map((x) => x.filter).filter(Boolean))} />
        </div>

        <div class="section-head">
          <h2>Steps</h2>
          <span>
            {[grams(waterOf(r().steps)), lengthOf(r().steps)].filter(Boolean).join(', ')}
          </span>
        </div>
        <StepList steps={r().steps} brewing={itsBrewer()?.brewing} change={(fn) => edit({ steps: fn(draft.now().steps) })} />
        <Show when={!added}>
          <div class="actions">
            <button type="button" class="btn" onClick={() => leave(() => editRecipe(newRecipe({ ...current<Recipe>(id)!, seeds: [] }), () => {}))}>
              <Icon name="plus" size={20} /> Duplicate
            </button>
            <button type="button" class="btn danger" onClick={() => { const name = current<Recipe>(id)!.name; closeSheet(() => deleteWithUndo(id, name)); }}>
              <Icon name="trash" size={20} /> Delete
            </button>
          </div>
        </Show>
      </>
    ),
  });
}
