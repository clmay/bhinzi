// The shelf: every bag, and the one sheet that adds or edits a bag.
import { createMemo, createSignal, For, Show } from 'solid-js';
import { bags, cups, current, find, fresh, patch, patchSettings, put, settings, undoable } from '../db';
import { Icon } from '../icons';
import { type Bag, type Cup, cupOf, degrees, grams, grindText, HUES, isoDay, leftIn, nextHue, OZ, usedFrom, weight } from '../model';
import { closeAll, closeSheet, go, openSheet } from '../nav';
import { bag as chosen, deleteWithUndo, params, pickBag, tweak } from '../next';
import { Choice, Field, Beans, NumberInput, now, TextField, Title, toast, Words } from '../ui';
import { Cloth, Swatch, Weave } from '../scene';
import { BagFacts } from './brew';

/** Every answer given before, most recent first, each once. */
function known(pick: (b: Bag) => string | string[]): string[] {
  const seen = new Map<string, string>();
  for (const b of bags()) for (const w of [pick(b)].flat()) if (w && !seen.has(w.toLowerCase())) seen.set(w.toLowerCase(), w);
  return [...seen.values()];
}

type Draft = Omit<Bag, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;
type Edit = (change: Partial<Bag>) => void;

const SIZES = { g: [250, 500, 1000], oz: [10, 12, 16] };

function Size(props: { size: number | null; edit: Edit }) {
  const unit = () => settings().bagUnit;
  const per = () => (unit() === 'oz' ? OZ : 1);
  const same = (n: number) => props.size !== null && Math.abs(props.size - n * per()) < 0.5;
  return (
    <div class="field" role="group" aria-label="Bag size">
      <span class="label">
        Bag size
        <button type="button" class="text-btn small" onClick={() => patchSettings({ bagUnit: unit() === 'oz' ? 'g' : 'oz' })}>
          Use {unit() === 'oz' ? 'grams' : 'ounces'}
        </button>
      </span>
      <div class="choice sizes">
        <For each={SIZES[unit()]}>
          {(n) => (
            <button type="button" aria-pressed={same(n) ? 'true' : 'false'} onClick={() => props.edit({ size: same(n) ? null : n * per() })}>
              {n === 1000 ? '1 kg' : `${n} ${unit()}`}
            </button>
          )}
        </For>
        <NumberInput
          label="Another size"
          placeholder="Other"
          unit={props.size === null || SIZES[unit()].some(same) ? undefined : unit()}
          value={props.size === null || SIZES[unit()].some(same) ? null : props.size / per()}
          onChange={(n) => (n !== null || !SIZES[unit()].some(same)) && props.edit({ size: n === null ? null : n * per() })}
        />
      </div>
    </div>
  );
}

function Fields(props: { bag: Draft; edit: Edit; isNew?: boolean }) {
  // The same coffee as an earlier bag: offer to fill in the rest.
  const twin = createMemo(() => {
    const name = props.bag.name.trim().toLowerCase();
    if (!props.isNew || !name) return undefined;
    const b = bags().find((x) => x.name.toLowerCase() === name);
    return b && !(props.bag.roaster === b.roaster && props.bag.hue === b.hue) ? b : undefined;
  });
  return (
    <>
      <TextField label="Coffee" value={props.bag.name} onChange={(name) => props.edit({ name })} placeholder="Name on the bag" known={props.isNew ? known((b) => b.name) : undefined} focus={props.isNew} />
      <Show when={twin()}>
        {(t) => (
          <button type="button" class="btn small" onClick={() => props.edit(again(t()))}>
            <span class="swatch tiny" data-hue={t().hue} /> Same as last time? Fill it in
          </button>
        )}
      </Show>
      <TextField label="Roaster" value={props.bag.roaster} onChange={(roaster) => props.edit({ roaster })} known={known((b) => b.roaster)} />
      <Field label="Roasted on">
        {(id) => (
          <input id={id} type="date" max={isoDay(now())} value={props.bag.roasted} class={{ unset: !props.bag.roasted }} onChange={(e) => {
            // Half-typed dates read as empty; wait for the rest.
            if (e.currentTarget.value || !e.currentTarget.validity.badInput) props.edit({ roasted: e.currentTarget.value });
          }} />
        )}
      </Field>
      <Size size={props.bag.size} edit={props.edit} />
      <details open={!props.isNew && !!(props.bag.notes.length || props.bag.process || props.bag.roast || props.bag.link)}>
        <summary>
          More about it <Icon name="down" size={18} />
        </summary>
        <Words label="Tasting notes" value={props.bag.notes} known={known((b) => b.notes)} onChange={(notes) => props.edit({ notes })} placeholder="Peach, cinnamon" />
        <Choice
          label="Roast"
          options={[{ value: 'light', label: 'Light' }, { value: 'medium', label: 'Medium' }, { value: 'dark', label: 'Dark' }]}
          value={props.bag.roast || null}
          onChange={(v) => props.edit({ roast: props.bag.roast === v ? '' : (v as Bag['roast']) })}
        />
        <TextField label="Process" value={props.bag.process} onChange={(process) => props.edit({ process })} known={known((b) => b.process)} placeholder="Washed, natural" />
        <TextField label="Link" type="url" value={props.bag.link} onChange={(link) => props.edit({ link })} placeholder="https://" />
        <div class="field" role="group" aria-label="Colour">
          <span class="label">Colour</span>
          <div class="hues">
            <For each={HUES}>
              {(h) => (
                <button type="button" class="swatch" data-hue={h} aria-label={h} aria-pressed={props.bag.hue === h ? 'true' : 'false'} onClick={() => props.edit({ hue: h })}>
                  <Icon name="check" size={18} />
                </button>
              )}
            </For>
          </div>
        </div>
      </details>
    </>
  );
}

/** What carries over to the next bag of a coffee. */
const again = (b: Bag): Partial<Bag> => ({
  name: b.name, roaster: b.roaster, size: b.size, roast: b.roast, process: b.process, notes: [...b.notes], link: b.link, hue: b.hue,
});

export function openNewBag(then?: (b: Bag) => void, from?: Partial<Bag>) {
  const [draft, setDraft] = createSignal<Draft>({
    type: 'bag', name: '', roaster: '', roasted: '', size: null, gone: 0, roast: '', process: '', notes: [], link: '', hue: nextHue(bags()), finishedAt: null,
    ...from,
  });
  let added = false;
  const add = () => {
    if (added) return;
    added = true;
    const bag: Bag = { ...draft(), name: draft().name.trim(), roaster: draft().roaster.trim(), ...fresh() };
    const undo = undoable(() => {
      put(bag);
      if (then) then(bag);
      // The first bag is what gets brewed next.
      else if (!chosen()) pickBag(bag);
    });
    closeSheet(() => toast(`${bag.name} is on the shelf`, undo));
  };
  openSheet({
    title: from ? 'Another bag' : 'New beans',
    done: 'Cancel',
    onClose: () => {
      const d = draft();
      if (!added && d.name.trim() && !from) toast(`${d.name.trim()} wasn't added`, () => openNewBag(then, d), 'Carry on');
    },
    view: () => (
      <form onSubmit={(e) => { e.preventDefault(); if (draft().name.trim()) add(); }}>
        <Fields bag={draft()} edit={(change) => setDraft((d) => ({ ...d, ...change }))} isNew />
        <button type="submit" hidden />
      </form>
    ),
    foot: () => (
      <button type="button" class="btn primary" disabled={!draft().name.trim()} onClick={add}>
        {draft().name.trim() ? 'Add to the shelf' : 'Name it to add it'}
      </button>
    ),
  });
}

/** Edit a record in a sheet: changes save as they're made, and one Undo takes back the whole visit. */
export function editing<T extends { id: string; updatedAt: number }>(id: string, load: () => T | undefined) {
  const was = JSON.stringify(load() ?? null);
  return () => {
    const is = load() as (T & { deletedAt?: number | null }) | undefined;
    if (!is || is.deletedAt != null) return;
    const old = JSON.parse(was) as T;
    if (JSON.stringify({ ...is, updatedAt: 0 }) !== JSON.stringify({ ...old, updatedAt: 0 })) toast('Saved', () => put(old as never));
  };
}

export function openBag(id: string) {
  const bag = () => find<Bag>('bag', id);
  const saved = editing<Bag>(id, () => current<Bag>(id));
  const edit: Edit = (change) => patch<Bag>(id, change);
  const best = createBest(id);
  openSheet({
    title: () => bag()?.name || 'Coffee',
    onClose: () => {
      // A bag can't go without a name.
      if (current<Bag>(id)?.name.trim() === '') edit({ name: 'Coffee' });
      saved();
    },
    view: () => (
      <Show when={bag()}>
        {(b) => (
          <>
            <div class="card banner" data-hue={b().hue}>
              <BagFacts bag={b()} dose={params()?.dose} />
              <Show when={leftIn(b(), cups()) !== null}>
                <Meter bag={b()} />
              </Show>
              <Show when={!b().finishedAt}>
                <button type="button" class="btn start" onClick={() => { pickBag(current<Bag>(id)!); closeAll(() => go('brew')); }}>
                  Brew this next
                </button>
              </Show>
            </div>
            <Show when={best()}>
              {(c) => (
                <button type="button" class="card best" onClick={() => { const cup = c(); pickBag(current<Bag>(id)!); patchSettings({ recipeId: cup.recipeId }); tweak({ ...cup.params }); closeAll(() => go('brew')); }}>
                  <span>
                    <small>Best cup so far. Tap to make it again</small>
                    <span class="facts">
                      <span>{grams(c().params.dose)}</span>
                      <span>{grams(c().params.water)}</span>
                      <span>{grindText(c().params, c().grindWord)}</span>
                      <span>{degrees(c().params.temp, settings().temp)}</span>
                    </span>
                  </span>
                  <Beans value={c().rating} />
                </button>
              )}
            </Show>
            <Show when={leftIn(b(), cups()) !== null}>
              <Field label="Left in the bag" hint="Counts down as you brew. If it's off, type what's really there.">
                {(fid) => (
                  <NumberInput
                    id={fid}
                    unit={settings().bagUnit}
                    value={leftIn(b(), cups())! / (settings().bagUnit === 'oz' ? OZ : 1)}
                    onChange={(n) => {
                      const now = current<Bag>(id);
                      if (n === null || !now || now.size === null) return;
                      edit({ gone: now.size - usedFrom(id, cups()) - n * (settings().bagUnit === 'oz' ? OZ : 1) });
                    }}
                  />
                )}
              </Field>
            </Show>
            <Fields bag={b()} edit={edit} />
            <div class="actions">
              <button type="button" class="btn" onClick={() => { const b = current<Bag>(id)!; closeSheet(() => openNewBag(pickBag, again(b))); }}>
                <Icon name="plus" size={20} /> Bought another
              </button>
              <Show
                when={b().finishedAt}
                fallback={
                  <button type="button" class="btn" onClick={() => closeSheet(() => toast('Bag finished', undoable(() => patch<Bag>(id, { finishedAt: Date.now() }))))}>
                    <Icon name="check" size={20} /> Finished it
                  </button>
                }
              >
                <button type="button" class="btn" onClick={() => edit({ finishedAt: null })}>
                  <Icon name="undo" size={20} /> Back on the shelf
                </button>
              </Show>
              <button type="button" class="btn danger" onClick={() => { const name = b().name; closeSheet(() => deleteWithUndo(id, name)); }}>
                <Icon name="trash" size={20} /> Delete
              </button>
            </div>
          </>
        )}
      </Show>
    ),
  });
}

/** The best-rated cup of this coffee whose recipe is still around; the latest, if several tie. */
const createBest = (id: string) => () => {
  const bag = find<Bag>('bag', id);
  return cups()
    .filter((c) => c.rating >= 4 && !c.tossed && cupOf(c, bag) && find('recipe', c.recipeId))
    .reduce<Cup | undefined>((best, c) => (!best || c.rating > best.rating ? c : best), undefined);
};

const Meter = (props: { bag: Bag }) => {
  const left = () => leftIn(props.bag, cups())!;
  return (
    <span class="meter">
      <span class="meter-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, (left() / (props.bag.size || 1)) * 100)}%` }} />
      </span>
      <span>
        {weight(left(), settings().bagUnit)} of {weight(props.bag.size!, settings().bagUnit)}
      </span>
    </span>
  );
};

export function BeansPage() {
  const open = createMemo(() => bags().filter((b) => !b.finishedAt));
  const done = createMemo(() => bags().filter((b) => b.finishedAt));
  return (
    <main class="page">
      <header class="page-head">
        <Title text="Beans" weave={1} />
        <Show when={bags().length}>
          <button type="button" class="btn primary" onClick={() => openNewBag()}>
            <Icon name="plus" size={20} /> Add
          </button>
        </Show>
      </header>
      <Show
        when={open().length}
        fallback={
          <div class="empty">
            <Cloth class="border" />
            <h2>{done().length ? 'The shelf is empty' : 'What are you drinking?'}</h2>
            <p>Add a bag and Bhinzi keeps count of it, minds how fresh it is, and remembers what tasted good.</p>
            <button type="button" class="btn primary" onClick={() => openNewBag()}>
              <Icon name="plus" size={20} /> Add beans
            </button>
          </div>
        }
      >
        <div class="shelf">
          <For each={open()}>
            {(b) => (
              <button type="button" class="card bag" data-hue={b.hue} onClick={() => openBag(b.id)}>
                <span class="roaster">{b.roaster || ' '}</span>
                <strong>{b.name}</strong>
                <Show when={b.notes.length}>
                  <span class="notes">{b.notes.join(', ')}</span>
                </Show>
                <Weave hue={b.hue} />
                <BagFacts bag={b} dose={params()?.dose} />
                <Show when={b.size !== null}>
                  <Meter bag={b} />
                </Show>
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={done().length}>
        <section>
          <div class="section-head">
            <h2>Finished</h2>
          </div>
          <div class="rows">
            <For each={done()}>
              {(b) => (
                <button type="button" class="row" onClick={() => openBag(b.id)}>
                  <Swatch hue={b.hue} />
                  <span class="row-text">
                    <strong>{b.name}</strong>
                    <small>{b.roaster}</small>
                  </span>
                  <Icon name="right" size={18} />
                </button>
              )}
            </For>
          </div>
        </section>
      </Show>
    </main>
  );
}
