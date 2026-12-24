// Brewers, grinders, and kettles: find yours by typing, or describe it by hand.
import { createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import { blankGear, catalogue, factOf, type Match, type Model, search } from '../catalog';
import { find, current, gear, gearByName, patch, patchSettings, recipes, undoable } from '../db';
import { Icon } from '../icons';
import { type Brewing, type Gear, type GearKind, type Recipe } from '../model';
import { closeSheet, leave, openSheet } from '../nav';
import { addGear, deleteWithUndo, grinder, kettle, recipe } from '../next';
import { holdable, PickBar, picking, RowEnd, SelectButton, waiting } from '../picking';
import { Field, NumberInput, Pick, TextField, toast } from '../ui';
import { draftOf, editing } from '../draft';
import { addBrewer } from './brew';

/** Most used first, by our best guess; then the drip machine and the catch-all, side by side at the foot. */
export const WAYS: { brewing: Brewing; label: string; like: string }[] = [
  { brewing: 'pourover', label: 'Pour-over', like: 'V60, Chemex, Kalita' },
  { brewing: 'espresso', label: 'Espresso', like: 'Bambino, Gaggia, Flair' },
  { brewing: 'french', label: 'French press', like: 'Chambord, Espro' },
  { brewing: 'aeropress', label: 'AeroPress', like: 'Original, Go, XL' },
  { brewing: 'moka', label: 'Moka pot', like: 'Bialetti and friends' },
  { brewing: 'release', label: 'Steep and release', like: 'Clever, Hario Switch' },
  { brewing: 'drip', label: 'Drip machine', like: 'Moccamaster, Mr. Coffee' },
  { brewing: 'other', label: 'Something else', like: 'Tell Bhinzi about it' },
];

const DRAWN: Record<Brewing, string> = {
  pourover: 'M6 7h20l-7.500 11h-5zM12 18h8M9 21.500h14M10.500 21.500l1.500 6h8l1.500-6M11 10.500l3.500 5M21 10.500l-3.500 5',
  aeropress: 'M11.500 4.500h9M13 4.500V13M19 4.500V13M10.500 10h11v13h-11zM8.500 23h15M10.500 26h11M13 13h6M10.500 18.500h2.500M10.500 15.500h2.500',
  drip: 'M6 4.500h20v5.500H6zM6 10v17.500M4.500 27.500h22M11.500 10v2.500h9V10M16 12.500v2.500M11 16h10l1 8.500a1 1 0 0 1-1 1H11a1 1 0 0 1-1-1zM21.500 18h3.500v5h-3M10.500 20.500h11',
  espresso: 'M5 5h15v5H5zM7 10v2.500h11V10M20 7h7.500M9.500 12.500v3.500M15.500 12.500v3.500M7 19.500h11v3.500a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4zM18 21h1.500a2 2 0 0 1 0 4H17.500',
  french: 'M9 9h13v18.500H9zM22 12h3.500v9.500H22M15.500 9V4M13.500 4h4M9 17.500h13M8 9h15M11 20.500h9',
  release: 'M7 6h18l-4 13.500H11zM13 19.500v3h6v-3M10 25.500h12M8.200 10.500h15.600M16 22.500v3',
  moka: 'M11 14.500L9.500 5.500h11l2-1.500M20.500 5.500l1.500 9M11 14.500h11M11 14.500L9 27.500h15l-2-13M20.800 7.500h4.700v7M14.500 3.500h3M9.700 22h13.600',
  other: 'M8 10h13v7a7 7 0 0 1-7 7h0a6 6 0 0 1-6-6zM21 12h2.500a3 3 0 0 1 0 6.500H21M7 27.500h15M12 4.500v2.500M16.500 4.500v2.500',
};
const Drawing = (props: { path: string }) => (
  <svg class="way" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={props.path} />
  </svg>
);
export const WayIcon = (props: { brewing: Brewing }) => <Drawing path={DRAWN[props.brewing]} />;

const TOOLS = {
  grinder: 'M11 8.500h10M12 8.500v3.500a4 4 0 0 0 8 0V8.500M10.500 16h11v11.500h-11zM13.500 21h5M16 8.500V5M16 5h7M23 5v2M9 27.500h14',
  kettle: 'M10.500 11h11l2.500 15.500H8zM12.500 11a3.500 3 0 0 1 7 0M16 8V6M9 21L4.500 13.500H3M22.500 14h3a2 2 0 0 1 2 2.300l-1 6',
};
/** What a piece of gear looks like, wherever it's listed. */
export const GearIcon = (props: { gear: Pick<Gear, 'kind' | 'brewing'> }) => (
  <Show when={props.gear.kind !== 'brewer'} fallback={<WayIcon brewing={props.gear.brewing} />}>
    <Drawing path={TOOLS[props.gear.kind as 'grinder' | 'kettle']} />
  </Show>
);

const WORDS: Record<GearKind, { ask: string; hint: string }> = {
  brewer: { ask: 'Which brewer?', hint: 'Make or model' },
  grinder: { ask: 'Which grinder?', hint: 'Make or model, like Encore' },
  kettle: { ask: 'Which kettle?', hint: 'Make or model, like Stagg' },
};

const factLine = (g: Gear) =>
  g.kind === 'grinder' ? (g.min === null ? 'Range not set' : `Settings ${factOf('grinder', g)}`) : g.holds ? (g.brewing === 'espresso' ? factOf('brewer', g) : `Holds ${factOf(g.kind, g)}`) : 'Size not set';

/** Search the catalogue. Whatever is typed can always be used as it is. */
export function openGearSearch(
  kind: GearKind,
  /** `undo` takes the gear away again, if it was new. */
  then: (g: Gear, undo: () => void) => void,
  options: { brewing?: Brewing; title?: string; skip?: () => void; back?: () => void; text?: string } = {},
) {
  if (kind === 'brewer' && options.brewing === 'other') return openNewGear(kind, '', 'other', then);
  const [all, setAll] = createSignal<Model[]>([]);
  const [text, setText] = createSignal(options.text ?? '');
  /** The row Enter takes. Until the arrows are used: the first match if it's sure, else adding what was typed. */
  const [moved, setAt] = createSignal<number | null>(null);
  const at = () => moved() ?? (found()[0]?.sure ? 0 : found().length);
  let done = false;
  const take = (m: Model) => {
    if (done) return;
    done = true;
    // The same model twice is one piece of gear.
    const mine = gear(kind).find((g) => g.name === m.name);
    let g = mine;
    const undo = undoable(() => {
      if (mine) mine.kind !== 'brewer' && use(mine);
      else g = addGear({ kind, name: m.name, ...m.gear });
    });
    closeSheet(() => then(g!, undo));
  };
  const byHand = () => {
    if (done) return;
    done = true;
    const name = text().trim();
    closeSheet(() => openNewGear(kind, name, options.brewing ?? 'other', then, () => openGearSearch(kind, then, { ...options, text: name })));
  };
  // Asked for several times per letter; worked out once.
  let last: { all: Model[]; text: string; out: Match[] } | undefined;
  const found = () => {
    const now = { all: all(), text: text() };
    if (last?.all !== now.all || last.text !== now.text) last = { ...now, out: search(now.all, now.text, options.brewing) };
    return last.out;
  };
  openSheet({
    title: options.title ?? WORDS[kind].ask,
    done: options.skip ? 'Skip' : 'Cancel',
    tall: true,
    onClose: (back) => !done && (back && options.back ? options.back() : options.skip?.()),
    view: () => {
      onSettled(() => void catalogue(kind).then(setAll, () => {}));
      const move = (by: number) => {
        setAt(Math.max(0, Math.min(found().length, at() + by)));
        queueMicrotask(() => document.querySelector('.results [aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
      };
      return (
        <div class="finder">
          <div class="search">
            <Icon name="search" size={20} />
            <input
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls="found"
              aria-activedescendant={`found-${at()}`}
              aria-label={WORDS[kind].hint}
              placeholder={WORDS[kind].hint}
              value={text()}
              autofocus
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              enterkeyhint="done"
              onInput={(e) => {
                setText(e.currentTarget.value);
                setAt(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') move(1);
                else if (e.key === 'ArrowUp') move(-1);
                else if (e.key === 'Enter') at() < found().length ? take(found()[at()].m) : byHand();
                else return;
                e.preventDefault();
              }}
            />
          </div>
          <div class="results" id="found" role="listbox" aria-label="Matches">
            <For each={found().map((x) => x.m)}>
              {(m, i) => (
                <button type="button" role="option" tabindex="-1" id={`found-${i()}`} aria-selected={at() === i() ? 'true' : 'false'} class="result" onClick={() => take(m)}>
                  <span>
                    <small>{m.make}</small>
                    <strong>{m.model}</strong>
                  </span>
                  <span class="fact">{m.fact}</span>
                </button>
              )}
            </For>
            <button type="button" role="option" tabindex="-1" id={`found-${found().length}`} aria-selected={at() === found().length ? 'true' : 'false'} class="result own" onClick={byHand}>
              <span>
                <strong>{text().trim() ? `Add “${text().trim()}”` : 'Mine isn’t here'}</strong>
                <small>Enter {kind === 'grinder' ? 'its range' : 'its size'} yourself</small>
              </span>
              <Icon name="plus" size={20} />
            </button>
          </div>
        </div>
      );
    },
  });
}


type Edit = (change: Partial<Gear>) => void;

function Numbers(props: { gear: Gear | ReturnType<typeof blankGear>; edit: Edit }) {
  return (
    <Show
      when={props.gear.kind === 'grinder'}
      fallback={
        <Field label={props.gear.brewing === 'espresso' ? 'Basket' : 'Holds'}>
          {(id) => <NumberInput id={id} unit={props.gear.brewing === 'espresso' ? 'g' : 'ml'} digits={0} placeholder="Not set" value={props.gear.holds} onChange={(holds) => props.edit({ holds: holds || null })} />}
        </Field>
      }
    >
      <div class="grid three">
        <Field label="Finest">{(id) => <NumberInput id={id} digits={2} placeholder="Not set" value={props.gear.finer === 'low' ? props.gear.min : props.gear.max} onChange={(n) => props.edit(ends(props.gear, n, 'fine'))} />}</Field>
        <Field label="Coarsest">{(id) => <NumberInput id={id} digits={2} placeholder="Not set" value={props.gear.finer === 'low' ? props.gear.max : props.gear.min} onChange={(n) => props.edit(ends(props.gear, n, 'coarse'))} />}</Field>
        <Field label="One step">{(id) => <NumberInput id={id} digits={3} value={props.gear.step} onChange={(n) => n && props.edit({ step: n })} />}</Field>
      </div>
    </Show>
  );
}

/** Finest and coarsest, whichever way the dial runs. */
function ends(g: Pick<Gear, 'min' | 'max' | 'finer'>, n: number | null, end: 'fine' | 'coarse'): Partial<Gear> {
  const low = g.finer === 'low';
  let fine = low ? g.min : g.max;
  let coarse = low ? g.max : g.min;
  if (end === 'fine') fine = n;
  else coarse = n;
  if (fine !== null && coarse !== null && fine > coarse) return { min: coarse, max: fine, finer: 'high' };
  return { min: fine, max: coarse, finer: 'low' };
}

function openNewGear(kind: GearKind, name: string, brewing: Brewing, then: (g: Gear, undo: () => void) => void, back?: () => void) {
  const draft = draftOf(blankGear(kind, name, brewing));
  const { it, edit } = draft;
  const named = () => !!it().name.trim();
  let done = false;
  openSheet({
    title: { brewer: 'Add a brewer', grinder: 'Add a grinder', kettle: 'Add a kettle' }[kind],
    done: back ? 'Back' : 'Cancel',
    onClose: () => !done && back?.(),
    form: {
      fresh: true,
      changed: draft.changed,
      can: named,
      word: () => (named() ? `Add ${kind}` : 'Name it to add it'),
      save: () => {
        done = true;
        let g!: Gear;
        const undo = undoable(() => (g = addGear({ ...draft.now(), name: draft.now().name.trim() })));
        return () => then(g, undo);
      },
    },
    view: () => (
      <>
        <TextField label="Name" value={it().name} onChange={(n) => edit({ name: n })} focus={!name} />
        <Show when={kind === 'brewer'}>
          <Way value={it().brewing} onChange={(b) => edit({ brewing: b })} />
        </Show>
        <Numbers gear={it()} edit={edit} />
      </>
    ),
  });
}

const Way = (props: { value: Brewing; onChange: (b: Brewing) => void }) => (
  <Field label="How it brews">
    {(id) => (
      <select id={id} value={props.value} onChange={(e) => props.onChange(e.currentTarget.value as Brewing)}>
        <For each={WAYS}>{(w) => <option value={w.brewing}>{w.label}</option>}</For>
      </select>
    )}
  </Field>
);

function openGear(id: string) {
  const draft = editing<Gear>(id, (was, is) => {
    // Recipes named after their brewer go on being named after it.
    for (const r of recipes()) if (r.brewerId === id && r.name.startsWith(was.name)) patch<Recipe>(r.id, { name: is.name + r.name.slice(was.name.length) });
  });
  if (!draft) return;
  const { it, edit } = draft;
  openSheet({
    title: () => it().name || 'Gear',
    form: draft.form,
    view: () => (
      <>
        <TextField label="Name" value={it().name} onChange={(name) => edit({ name })} />
        <Show when={it().kind === 'brewer'}>
          <Way value={it().brewing} onChange={(brewing) => edit({ brewing })} />
        </Show>
        <Numbers gear={it()} edit={edit} />
        <div class="actions">
          <Show when={it().kind !== 'brewer' && inUse(it()) === false}>
            <button type="button" class="btn" onClick={() => leave(() => { const g = current<Gear>(id)!; toast(`${g.name} in use`, undoable(() => use(g))); })}>
              <Icon name="check" size={20} /> Use this one
            </button>
          </Show>
          <button type="button" class="btn danger" onClick={() => { const name = it().name; closeSheet(() => deleteWithUndo(id, name)); }}>
            <Icon name="trash" size={20} /> Delete
          </button>
        </div>
      </>
    ),
  });
}

const inUse = (g: Gear) => (g.kind === 'grinder' ? grinder()?.id === g.id : g.kind === 'kettle' ? kettle()?.id === g.id : null);
const use = (g: Gear) => patchSettings(g.kind === 'grinder' ? { grinderId: g.id } : { kettleId: g.id });

/** Said the same way whatever was added, and as easily taken back. */
const added = (g: Gear, undo: () => void) => toast(`${g.name} added`, undo);

/** Which brewer an earlier cup or a method is for. `ways`: an AeroPress is offered both ways up. */
export function whichBrewer(o: { on: () => string | null; inverted?: () => boolean; ways?: boolean; pick: (g: Gear | null, inverted: boolean) => void; add?: () => void }) {
  const all = () => gearByName('brewer').flatMap((g) => (o.ways && g.brewing === 'aeropress' ? [{ g, name: `${g.name}, upright`, inverted: false }, { g, name: `${g.name}, inverted`, inverted: true }] : [{ g, name: g.name, inverted: false }]));
  openSheet({
    title: WORDS.brewer.ask,
    view: () => (
      <div class="picks">
        <For each={all()}>
          {(x) => <Pick mark={<GearIcon gear={x.g} />} name={x.name} facts={[factLine(x.g)]} on={o.on() === x.g.id && (!o.ways || !!o.inverted?.() === x.inverted)} pick={() => { o.pick(x.g, x.inverted); closeSheet(); }} />}
        </For>
        <Pick mark={<WayIcon brewing="other" />} name="Not set" on={o.on() === null} pick={() => { o.pick(null, false); closeSheet(); }} />
        <Show when={o.add}>
          <button type="button" class="btn" onClick={() => closeSheet(o.add)}>
            <Icon name="plus" size={20} /> Add a brewer
          </button>
        </Show>
      </div>
    ),
  });
}

/** Choose between grinders, or between kettles, or add one. */
export function openTools(kind: 'grinder' | 'kettle') {
  if (!gear(kind).length) return openGearSearch(kind, added);
  openSheet({
    title: WORDS[kind].ask,
    view: () => (
      <div class="picks">
        <For each={gearByName(kind)}>
          {(g) => (
            <Pick mark={<GearIcon gear={g} />} name={g.name} facts={[factLine(g)]} on={!!inUse(g)} pick={() => { use(g); closeSheet(); }} edit={() => openGear(g.id)} />
          )}
        </For>
        <button type="button" class="btn" onClick={() => closeSheet(() => openGearSearch(kind, added))}>
          <Icon name="plus" size={20} /> Add a {kind}
        </button>
      </div>
    ),
  });
}

/** Adding to the shelf from Settings isn't choosing it for the next cup, unless there was nothing to choose from. */
const asItWas = () => {
  const was = { ...(recipe() && { recipeId: recipe()!.id }), ...(grinder() && { grinderId: grinder()!.id }), ...(kettle() && { kettleId: kettle()!.id }) };
  return () => patchSettings(was);
};

export function GearList() {
  const add = () =>
    openSheet({
      title: 'Add gear',
      done: 'Cancel',
      view: () => (
        <div class="picks">
          <For each={['brewer', 'grinder', 'kettle'] as GearKind[]}>
            {(k) => (
              <Pick mark={<GearIcon gear={{ kind: k, brewing: 'pourover' }} />} name={{ brewer: 'Brewer', grinder: 'Grinder', kettle: 'Kettle' }[k]} end="right" pick={() => closeSheet(() => {
                const back = asItWas();
                if (k === 'brewer') addBrewer(back);
                else openGearSearch(k, (g, undo) => { back(); added(g, undo); });
              })} />
            )}
          </For>
        </div>
      ),
    });
  const rows = createMemo(() => [...gearByName('brewer'), ...gearByName('grinder'), ...gearByName('kettle')]);
  return (
    <section inert={waiting('gear')}>
      <div class="section-head">
        <h2>Your gear</h2>
        <div class="head-btns">
          <SelectButton list="gear" count={rows().length} />
          <button type="button" class={['text-btn', { away: picking('gear') }]} onClick={add}>
            <Icon name="plus" size={18} /> Add
          </button>
        </div>
      </div>
      <Show when={rows().length} fallback={<p class="lead">No gear yet</p>}>
        <div class="rows">
          <For each={rows()}>
            {(g) => (
              <button type="button" class="row" {...holdable('gear', g.id, () => openGear(g.id))}>
                <GearIcon gear={g} />
                <span class="row-text">
                  <strong>{g.name}</strong>
                  <small>{factLine(g)}</small>
                </span>
                <Show when={inUse(g) && gear(g.kind).length > 1}>
                  <small>In use</small>
                </Show>
                <RowEnd list="gear" />
              </button>
            )}
          </For>
        </div>
      </Show>
      <PickBar list="gear" ids={rows().map((g) => g.id)} actions={[{ label: 'Delete', danger: true, run: (ids) => deleteWithUndo(ids, ids.length === 1 ? find<Gear>('gear', ids[0])!.name : `${ids.length} pieces of gear`) }]} />
    </section>
  );
}

/** After the brewer: the two things that decide what a cup can be. Each can be skipped. */
export function askForTheRest(back: () => void, noKettle: boolean, done: () => void) {
  const kettle = () => (noKettle ? done() : openGearSearch('kettle', done, { skip: done, back: () => askForTheRest(back, noKettle, done) }));
  openGearSearch('grinder', kettle, { skip: kettle, back });
}

