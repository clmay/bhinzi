// The shelf: every bag, and the one sheet that adds or edits a bag.
import { createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import { wear } from '../colour';
import { type Coffee, coffeeList, searchCoffees } from '../catalog';
import { moneyFor } from '../currency';
import { holdable, Mark, PickBar, picking, RowEnd, SelectButton } from '../picking';
import { bags, cups, current, find, fresh, patch, patchSettings, put, settings, undoable, recipes } from '../db';
import { Icon } from '../icons';
import { lacksCountry, searchPlaces } from '../origin';
import {
  type Bag, type Cup, cupOf, isoDay, leftIn, levelsOf, nextHue, OZ, paceOf, plural, usedFrom, weight, coffeeKey, type Recipe, sameCoffee,
} from '../model';
import { closeSheet, go, leave, leaveAll, openSheet } from '../nav';
import { bag as chosen, brewedWith, deleteWithUndo, finishBag, makeAgain, recipeFor, params, pickBag } from '../next';
import { Choice, coffee, CupNumbers, Field, Beans, NumberInput, now, type Offer, RoastSlider, SearchField, TextField, Title, toast, Words } from '../ui';
import { Cloth, Swatch, Weave } from '../scene';
import { BagFacts } from './brew';
import { draftOf, editing } from '../draft';
import { NOTES, PROCESSES, ROASTERS, suggest } from '../suggest';
import { ColourField } from './colour';

const money = moneyFor(navigator.language);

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
  // Coffees bought before, and ones Bhinzi knows of. For a new bag, one tap fills in the rest.
  const [coffees, setCoffees] = createSignal<Coffee[]>([]);
  onSettled(() => void coffeeList().then(setCoffees, () => {}));
  const named = (typed: string): Offer[] => {
    const past = [...new Map(bags().map((b) => [`${b.name}|${b.roaster}`.toLowerCase(), b])).values()];
    const mine = suggest(typed, [], past.map((b) => b.name)).map((o) => past.find((b) => b.name === o.value)!);
    const known = (typed.trim().length > 1 ? searchCoffees(coffees(), typed) : coffees()).filter((c) => !past.some((b) => sameCoffee(coffeeKey(b), coffeeKey(c))));
    const offer = (c: Pick<Bag, 'name' | 'roaster'>, beside: string, fill: Partial<Bag>): Offer => ({ value: c.name, name: c.name, beside, take: () => props.edit(props.isNew ? fill : { name: c.name }) });
    return [
      ...[...new Set(mine)].map((b) => offer(b, [b.roaster, 'bought before'].filter(Boolean).join(', '), again(b))),
      ...known.map((c) => offer(c, [c.roaster, ...c.notes].join(', '), { ...c, notes: [...c.notes] })),
    ];
  };
  // The same coffee as an earlier bag: offer to fill in the rest.
  const twin = createMemo(() => {
    const name = props.bag.name.trim().toLowerCase();
    if (!props.isNew || !name) return undefined;
    const b = bags().find((x) => x.name.toLowerCase() === name);
    return b && !(props.bag.roaster === b.roaster && props.bag.hue === b.hue) ? b : undefined;
  });
  return (
    <>
      <SearchField label="Name" value={props.bag.name} onChange={(name) => props.edit({ name })} search={named} placeholder="Name on the bag" focus={props.isNew} />
      <Show when={twin()}>
        {(t) => (
          <button type="button" class="btn small" onClick={() => props.edit(again(t()))}>
            <span class="swatch tiny" {...wear(t().hue)} /> Same as last time? Fill it in
          </button>
        )}
      </Show>
      <SearchField label="Roaster" value={props.bag.roaster} onChange={(roaster) => props.edit({ roaster })} search={(typed) => suggest(typed, ROASTERS, known((b) => b.roaster))} placeholder="Who roasted it" />
      <SearchField label="Origin" value={props.bag.origin} onChange={(origin) => props.edit({ origin })} search={(typed) => searchPlaces(typed, known((b) => b.origin))} placeholder="Where it grew" hint={lacksCountry(props.bag.origin) ? 'Add the country' : undefined} />
      <Field label="Roasted on">
        {(id) => (
          <input id={id} type="date" max={isoDay(now())} value={props.bag.roasted} class={{ unset: !props.bag.roasted }} onChange={(e) => {
            // Half-typed dates read as empty; wait for the rest.
            if (e.currentTarget.value || !e.currentTarget.validity.badInput) props.edit({ roasted: e.currentTarget.value });
          }} />
        )}
      </Field>
      <Size size={props.bag.size} edit={props.edit} />
      <details open={!props.isNew && !!(props.bag.notes.length || props.bag.process || props.bag.price != null || props.bag.roast !== null || props.bag.link)}>
        <summary>
          More about it <Icon name="down" size={18} />
        </summary>
        <Words label="Tasting notes" value={props.bag.notes} search={(typed) => suggest(typed, NOTES, known((b) => b.notes))} onChange={(notes) => props.edit({ notes })} placeholder="Flavours on the bag, or in the cup" />
        <RoastSlider value={props.bag.roast} onChange={(roast) => props.edit({ roast })} />
        <SearchField label="Process" value={props.bag.process} onChange={(process) => props.edit({ process })} search={(typed) => suggest(typed, PROCESSES, known((b) => b.process))} placeholder="How the cherries were processed" />
        <Field label="Price">
          {(id) => (
            <NumberInput
              id={id}
              digits={2}
              unit={money?.symbol}
              before={money?.before}
              format={(n) => (Number.isInteger(n) ? String(n) : n.toFixed(2))}
              placeholder="What the bag cost"
              value={props.bag.price ?? null}
              onChange={(n) => props.edit({ price: n === null ? null : Math.round(n * 100) / 100 })}
            />
          )}
        </Field>
        <TextField label="Link" type="url" value={props.bag.link} onChange={(link) => props.edit({ link })} placeholder="Web address" />
        <ColourField name={props.bag.name} roaster={props.bag.roaster} hue={props.bag.hue} onChange={(hue) => props.edit({ hue })} />
      </details>
    </>
  );
}

/** What carries over to the next bag of a coffee. */
const again = (b: Bag): Partial<Bag> => ({
  name: b.name, roaster: b.roaster, origin: b.origin, size: b.size, price: b.price ?? null, roast: b.roast, process: b.process, notes: [...b.notes], link: b.link, hue: b.hue,
});

export function openNewBag(then?: (b: Bag) => void, from?: Partial<Bag>) {
  const draft = draftOf<Draft>({
    type: 'bag', name: '', roaster: '', origin: '', roasted: '', size: null, price: null, gone: 0, roast: null, process: '', notes: [], link: '', hue: nextHue(bags()), finishedAt: null,
    ...from,
  });
  const named = () => !!draft.it().name.trim();
  openSheet({
    title: 'Add beans',
    done: 'Cancel',
    form: {
      fresh: true,
      changed: draft.changed,
      can: named,
      word: () => (named() ? 'Add beans' : 'Name it to add it'),
      save: () => {
        const d = draft.now();
        const bag: Bag = { ...d, name: d.name.trim(), roaster: d.roaster.trim(), ...fresh() };
        const undo = undoable(() => {
          put(bag);
          if (then) then(bag);
          // The first bag is what gets brewed next.
          else if (!chosen()) pickBag(bag);
        });
        return () => toast(`${bag.name} added`, undo);
      },
    },
    view: () => (
      <Fields bag={draft.it()} edit={draft.edit} isNew />
    ),
  });
}

export function openBag(id: string) {
  const draft = editing<Bag>(id, renamedCoffee);
  if (!draft) return;
  const { it: b, edit } = draft;
  const best = createBest(id);
  openSheet({
    title: () => b().name || 'Coffee',
    form: draft.form,
    view: () => (
      <>
        <div class="card banner" {...wear(b().hue)}>
          <BagFacts bag={b()} dose={params()?.dose} />
          <Show when={leftIn(b(), cups()) !== null}>
            <Meter bag={b()} />
          </Show>
          <Show when={!b().finishedAt}>
            <button type="button" class="btn start" onClick={() => leaveAll(() => { pickBag(current<Bag>(id)!); go('brew'); })}>
              Brew this next
            </button>
          </Show>
        </div>
        <Show when={best()}>
          {(c) => (
            <button type="button" class="card best" onClick={() => { const cup = c(); leaveAll(() => { pickBag(current<Bag>(id)!); makeAgain(cup); go('brew'); }); }}>
              <span>
                <small>Brew your best cup again</small>
                <CupNumbers cup={c()} />
              </span>
              <Beans value={c().rating} />
            </button>
          )}
        </Show>
        <Show when={leftIn(b(), cups()) !== null}>
          <LeftField bag={b()} set={(g) => edit(setLeft(draft.now(), g))} hint={() => ''} />
        </Show>
        <Drunk bag={b()} />
        <Fields bag={b()} edit={edit} />
        <div class="actions">
          <button type="button" class="btn" onClick={() => leave(() => openNewBag(pickBag, again(current<Bag>(id)!)))}>
            <Icon name="plus" size={20} /> Add another
          </button>
          <Show
            when={b().finishedAt}
            fallback={
              <button type="button" class="btn" onClick={() => leave(() => finishBag(id))}>
                <Icon name="check" size={20} /> Finish the bag
              </button>
            }
          >
            <button type="button" class="btn" onClick={() => leave(() => toast(`${current<Bag>(id)!.name} put back on the shelf`, undoable(() => patch<Bag>(id, { finishedAt: null }))))}>
              <Icon name="undo" size={20} /> Put back on the shelf
            </button>
          </Show>
          <button type="button" class="btn danger" onClick={() => { const name = b().name; closeSheet(() => deleteWithUndo(id, name)); }}>
            <Icon name="trash" size={20} /> Delete
          </button>
        </div>
      </>
    ),
  });
}

/** How the bag went down, cup by cup, and when it runs out at this rate. */
function Drunk(props: { bag: Bag }) {
  const levels = createMemo(() => levelsOf(props.bag, cups()));
  const pace = () => (props.bag.finishedAt ? null : paceOf(props.bag, cups(), now()));
  const [at, setAt] = createSignal<number | null>(null);
  const W = 300;
  const H = 84;
  const from = () => levels()[0].at;
  const span = () => Math.max(86_400_000, (props.bag.finishedAt ?? now()) - from());
  const x = (t: number) => Math.min(W, ((t - from()) / span()) * W);
  const y = (g: number) => 4 + (1 - g / (levels()[0].left || 1)) * (H - 4);
  const line = () => levels().map((l, i) => (i ? `H${x(l.at).toFixed(1)}V${y(l.left).toFixed(1)}` : `M0 ${y(l.left).toFixed(1)}`)).join('') + `H${W}`;
  const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const amount = (g: number) => weight(g, settings().bagUnit);
  const pick = (e: PointerEvent & { currentTarget: SVGSVGElement }) => {
    const box = e.currentTarget.getBoundingClientRect();
    const t = from() + ((e.clientX - box.left) / box.width) * span();
    setAt(Math.max(0, levels().findLastIndex((l) => l.at <= t)));
  };
  return (
    <Show when={levels().length > 1}>
      <section class="drunk">
        <div class="section-head">
          <h2>Left after each cup</h2>
        </div>
        <p class="lead">
          {at() !== null && levels()[at()!]
            ? `${day(levels()[at()!].at)}: ${amount(levels()[at()!].left)}`
            : pace() && pace()!.out > now()
              ? `At this rate it lasts until about ${day(pace()!.out)}`
              : `From ${amount(levels()[0].left)} to ${amount(levels().at(-1)!.left)}`}
        </p>
        <svg viewBox={`0 0 ${W} ${H + 2}`} preserveAspectRatio="none" role="img" aria-label={`From ${amount(levels()[0].left)} to ${amount(levels().at(-1)!.left)} in ${plural(levels().filter((l) => l.cup).length, 'cup')}`} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)}>
          <path class="under" d={`${line()}V${H}H0Z`} />
          <path class="over" d={line()} />
          <Show when={at() !== null && levels()[at()!]}>
            <path class="cross" d={`M${x(levels()[at()!].at)} 0V${H}`} />
          </Show>
        </svg>
        <div class="axis">
          <span>{day(from())}</span>
          <span>{props.bag.finishedAt ? day(props.bag.finishedAt) : 'Today'}</span>
        </div>
        <details>
          <summary>
            {plural(levels().filter((l) => l.cup).length, 'cup')} from this bag <Icon name="down" size={18} />
          </summary>
          <ul class="ledger">
            <For each={levels().slice(1).reverse()}>
              {(l) => (
                <li>
                  <span>{day(l.at)}</span>
                  <span>{l.cup ? (l.cup.tossed ? 'Stopped' : brewedWith(l.cup)) : 'Corrected'}</span>
                  <span>{l.cup ? `−${coffee(l.cup.params.dose)}` : amount(l.left)}</span>
                </li>
              )}
            </For>
          </ul>
        </details>
      </section>
    </Show>
  );
}

/** Correct what's in the bag, and remember when, so its history stays as it was. */
function setLeft(b: Bag, grams: number): Partial<Bag> {
  if (b.size === null) return {};
  const gone = b.size - usedFrom(b.id, cups()) - Math.min(b.size, grams);
  const by = gone - b.gone;
  if (Math.abs(by) < 0.05) return {};
  const fixes = [...(b.fixes ?? [])];
  const last = fixes.at(-1);
  // Second thoughts within the hour are the same correction.
  if (last && Date.now() - last.at < 3_600_000) fixes[fixes.length - 1] = { at: Date.now(), by: last.by + by };
  else fixes.push({ at: Date.now(), by });
  return { gone, fixes };
}

/** Dial-ins brought in from prototype 1 go by the coffee's name, so they learn the new one. */
function renamedCoffee(was: Bag, is: Bag) {
  const from = coffeeKey(was);
  const to = coffeeKey(is);
  if (from === to) return;
  for (const { id } of recipes()) {
    const r = current<Recipe>(id)!;
    const more = r.seeds.filter((s) => s.coffee === from).map((s) => ({ ...s, coffee: to }));
    if (more.length) patch<Recipe>(id, { seeds: [...r.seeds, ...more] });
  }
}

type Unit = 'g' | 'oz';
const KEY = 'bhinzi:weigh';
const readUnit = (): Unit | null => {
  try {
    const was = localStorage.getItem(KEY);
    return was === 'g' || was === 'oz' ? was : null;
  } catch {
    return null;
  }
};
/** What this device's owner weighs beans in, which needn't be what bags are sold in. Null = the same. */
const [weighedIn, setWeighedIn] = createSignal(readUnit());

/** What's left, by the scale. It says what that is in the bag's own unit, if it's another. */
function LeftField(props: { bag: Bag; set: (grams: number) => void; hint: (unit: Unit) => string }) {
  const unit = () => weighedIn() ?? settings().bagUnit;
  const per = (u: Unit) => (u === 'oz' ? OZ : 1);
  const left = () => leftIn(props.bag, cups())!;
  /** Typed since the unit was last chosen. A unit chosen after it is the one that was meant. */
  let typed: number | null = null;
  const choose = (u: Unit) => {
    // iPhones leave the field open when a button is tapped.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    if (typed !== null) props.set(typed * per(u));
    typed = null;
    setWeighedIn(u);
    try {
      localStorage.setItem(KEY, u);
    } catch {
      /* lasts until the app closes */
    }
  };
  return (
    <Field label="Left in the bag" hint={`${unit() === settings().bagUnit ? '' : `That’s ${weight(left(), settings().bagUnit)}. `}${props.hint(unit())}`.trim() || undefined}>
      {(id) => (
        <div class="remaining">
          <NumberInput
            id={id}
            unit={unit()}
            value={left() / per(unit())}
            onChange={(n) => {
              if (n === null) return;
              typed = n;
              props.set(n * per(unit()));
            }}
          />
          <Choice label="Weighed in" hideLabel options={[{ value: 'g', label: 'g' }, { value: 'oz', label: 'oz' }]} value={unit()} onChange={choose} />
        </div>
      )}
    </Field>
  );
}

/** Straight to the one number that's wrong. */
export function correctLeft(id: string) {
  const draft = editing<Bag>(id);
  if (!draft) return;
  const { it: b } = draft;
  openSheet({
    title: 'What’s in the bag?',
    form: draft.form,
    view: () => (
      <>
        <LeftField bag={b()} set={(g) => draft.edit(setLeft(draft.now(), g))} hint={(unit) => `Full: ${weight(b().size!, unit)}`} />
      </>
    ),
  });
}

/** The best-rated cup of this coffee whose recipe is still around; the latest, if several tie. */
const createBest = (id: string) => () => {
  const bag = find<Bag>('bag', id);
  return cups()
    .filter((c) => c.rating >= 4 && !c.tossed && cupOf(c, bag) && recipeFor(c))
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
        <Title text="Beans" weave={1} out={[0, 0.06]} />
        <Show when={bags().length}>
          <div class="head-btns">
            <SelectButton list="bag" count={bags().length} />
            <button type="button" class="btn primary" disabled={picking('bag')} onClick={() => openNewBag()}>
              <Icon name="plus" size={20} /> Add
            </button>
          </div>
        </Show>
      </header>
      <Show
        when={open().length}
        fallback={
          <div class="empty">
            <Cloth class="border" />
            <h2>{done().length ? 'No open bags' : 'No beans yet'}</h2>
            <button type="button" class="btn primary" onClick={() => openNewBag()}>
              <Icon name="plus" size={20} /> Add beans
            </button>
          </div>
        }
      >
        <div class="shelf">
          <For each={open()}>
            {(b) => (
              <button type="button" class="card bag" {...wear(b.hue)} {...holdable('bag', b.id, () => openBag(b.id))}>
                <Show when={picking('bag')}>
                  <Mark />
                </Show>
                <span class="roaster">{[b.roaster, b.origin].filter(Boolean).join(' · ') || ' '}</span>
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
                <button type="button" class="row" {...holdable('bag', b.id, () => openBag(b.id))}>
                  <Swatch hue={b.hue} />
                  <span class="row-text">
                    <strong>{b.name}</strong>
                    <small>{b.roaster}</small>
                  </span>
                  <RowEnd list="bag" />
                </button>
              )}
            </For>
          </div>
        </section>
      </Show>
      <PickBar list="bag" ids={[...open(), ...done()].map((b) => b.id)} actions={[{ label: 'Delete', danger: true, run: (ids) => deleteWithUndo(ids, ids.length === 1 ? find<Bag>('bag', ids[0])!.name : plural(ids.length, 'bag')) }]} />
    </main>
  );
}
