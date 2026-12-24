// Every cup, and the one sheet that rates, notes, and corrects it.
import { PLAIN, wear } from '../colour';
import { createMemo, For, Show } from 'solid-js';
import { bagOf, bags, cups, current, find, settings } from '../db';
import { Icon } from '../icons';
import {
  ageOn, type Axis, type Bag, changeText, clock, type Cup, dayName, type Gear, heatsItself, isoDay, onDial, parseClock, plural, ratio, suggestion, timeOfDay,
} from '../model';
import { closeSheet, go, leaveAll, openSheet } from '../nav';
import { aboutCoffee, brewedWith, corrected, deleteWithUndo, makeAgain, pickBag, recipeFor } from '../next';
import { CupNumbers, Choice, DoseInput, Field, NumberInput, now, Beans, PickField, Rate, TempInput, Title } from '../ui';
import { Cloth, Swatch } from '../scene';
import { editing } from '../draft';
import { holdable, PickBar, RowEnd, SelectButton } from '../picking';
import { Pours } from './amounts';
import { openBag } from './beans';
import { whichBeans } from './brew';
import { whichBrewer } from './gear';

const title = (c: Cup) => c.coffee || 'Coffee';

/** "Equiano Coffee · Sulawesi, Indonesia · wet hulled · medium roast · peach, cinnamon" */
const about = (c: Cup) => aboutCoffee(c).join(' · ');

/** `justMade`: opened to be rated, so the rest stays out of the way. */
export function openCup(id: string, justMade = false, then?: () => void) {
  const draft = editing<Cup>(id);
  if (!draft) return then?.();
  const { it: c, edit } = draft;
  const change = () => {
    const c = draft.it();
    const to = suggestion(c);
    const mill = find<Gear>('gear', c.grinderId);
    const next = to && (to.grind == null ? to : { ...to, grind: onDial(mill, to.grind) });
    // At the end of the dial there is nowhere further to go.
    return next && changeText(c.params, next, c.fine, settings().temp, settings().spoon) ? next : null;
  };
  const hadTemp = c().params.temp !== null;
  const itsBrewer = () => find<Gear>('gear', c().brewerId);
  const setBrewer = (g: Gear | null, inverted: boolean) => {
    // Picking the one it already has changes nothing: its method and steps stay.
    if ((g?.id ?? null) === (draft.now().brewerId ?? null) && inverted === !!draft.now().inverted) return;
    const shot = g?.brewing === 'espresso';
    edit({ brewerId: g?.id ?? null, method: g?.name ?? '', inverted: inverted || undefined, recipeId: '', tweaks: {}, steps: undefined, espresso: shot || undefined });
  };
  const setBeans = (b: Bag | null) =>
    (b?.id ?? null) !== draft.now().bagId &&
    edit(b ? { bagId: b.id, coffee: b.name, roaster: b.roaster, hue: b.hue, day: ageOn(b.roasted, draft.now().at) } : { bagId: null, coffee: '', roaster: '', hue: PLAIN, day: null });
  // Tapping the answer already given takes it back.
  const answer = (key: 'taste' | 'body') => (v: number) => edit({ [key]: draft.now()[key] === v ? null : (v as Axis), adjust: true });

  openSheet({
    title: () => (justMade ? 'How was it?' : title(c())),
    // The cup itself is in the journal already; this is only about its rating.
    done: justMade ? 'Not now' : undefined,
    form: justMade ? { ...draft.form, save: () => void draft.form.save() } : draft.form,
    onClose: () => then?.(),
    view: () => (
      <>
        <div class="card banner" {...wear(c().hue)}>
          <Show when={justMade}>
            <strong class="banner-name">{title(c())}</strong>
          </Show>
          <Show when={about(c())}>
            <span>{about(c())}</span>
          </Show>
          <span class="facts">
            <Show when={brewedWith(c())}>
              <span>{brewedWith(c())}</span>
            </Show>
            <span>{dayName(c().at, now())}, {timeOfDay(c().at)}</span>
            <Show when={c().day !== null}>
              <span>Day {c().day}</span>
            </Show>
          </span>
          <CupNumbers cup={c()} />
        </div>
        <Show when={!c().tossed} fallback={<p class="lead">Stopped part-way</p>}>
          <Rate value={c().rating} onChange={(rating) => edit({ rating })} />
          <Choice label="Flavour" options={[{ value: -1, label: 'Sour' }, { value: 0, label: 'Just right' }, { value: 1, label: 'Bitter' }]} value={c().taste} onChange={answer('taste')} />
          <Choice label="Strength" options={[{ value: -1, label: 'Weak' }, { value: 0, label: 'Just right' }, { value: 1, label: 'Strong' }]} value={c().body} onChange={answer('body')} />
          <Show when={change()}>
            {(to) => (
              <label class="next-time">
                <span>
                  <small>Next time</small>
                  <strong>{changeText(c().params, to(), c().fine, settings().temp, settings().spoon)}</strong>
                </span>
                <input type="checkbox" class="switch" checked={c().adjust} onChange={(e) => edit({ adjust: e.currentTarget.checked })} />
              </label>
            )}
          </Show>
        </Show>
        <Field label="Notes">
          {(fid) => <textarea id={fid} rows={2} value={c().note} placeholder="Anything worth remembering" onInput={(e) => edit({ note: e.currentTarget.value })} />}
        </Field>
        <details>
            <summary>
              Correct the numbers <Icon name="down" size={18} />
            </summary>
            <div class="grid">
              <Field label="Coffee">
                {(fid) => <DoseInput id={fid} value={c().params.dose} onChange={(dose) => edit(corrected(draft.now(), { dose }))} />}
              </Field>
              <Field label="Grind">
                {(fid) => <NumberInput id={fid} digits={2} value={c().params.grind} placeholder={c().grindWord} onChange={(grind) => edit(corrected(draft.now(), { grind }))} />}
              </Field>
              <Show when={hadTemp || c().params.temp !== null || !heatsItself(itsBrewer()?.brewing)}>
                <Field label="Temp">{(fid) => <TempInput id={fid} value={c().params.temp} onChange={(temp) => edit(corrected(draft.now(), { temp }))} />}</Field>
              </Show>
              <Show
                when={c().steps}
                fallback={
                  <Field label={c().espresso ? 'Out' : 'Water'}>
                    {(fid) => <NumberInput id={fid} unit="g" value={c().params.water} onChange={(water) => water && edit(corrected(draft.now(), { water }))} />}
                  </Field>
                }
              >
                {(its) => <Pours steps={its()} espresso={c().espresso} onPour={(step, amount) => edit(corrected(draft.now(), { pour: { step, amount } }))} />}
              </Show>
              <PickField label="Brewer" whole value={brewedWith(c()) || 'Not set'} open={() => whichBrewer({ ways: true, on: () => c().brewerId ?? null, inverted: () => !!c().inverted, pick: setBrewer })} />
              <Field label="Time">
                {(fid) => <NumberInput id={fid} parse={parseClock} format={clock} placeholder="Not timed" value={c().secs} onChange={(secs) => edit({ secs })} />}
              </Field>
              <Field label="Brewed at" whole>
                {(fid) => (
                  <input
                    id={fid}
                    type="datetime-local"
                    value={`${isoDay(c().at)}T${new Date(c().at).toTimeString().slice(0, 5)}`}
                    onChange={(e) => {
                      const at = new Date(e.currentTarget.value).getTime();
                      if (Number.isNaN(at)) return;
                      const b = current<Bag>(draft.now().bagId ?? '');
                      edit({ at: Math.min(at, Date.now()), ...(b ? { day: ageOn(b.roasted, at) } : {}) });
                    }}
                  />
                )}
              </Field>
              <PickField label="Beans" whole value={c().coffee || 'Something else'} open={() => whichBeans({ from: bags, on: () => c().bagId, none: 'Not from any of these', pick: setBeans })} />
            </div>
            <p class="hint">{c().espresso ? 'In to out' : 'Coffee to water'}: {ratio(c().params)}</p>
          </details>
        <Show when={!justMade}>
          <div class="actions">
            <Show when={find<Bag>('bag', c().bagId)}>
              <button type="button" class="btn" onClick={() => openBag(c().bagId!)}>
                <Icon name="bag" size={20} /> See the beans
              </button>
            </Show>
            <Show when={!c().tossed && recipeFor(c())}>
              <button type="button" class="btn" onClick={() => leaveAll(() => {
                const cup = current<Cup>(id)!;
                const b = current<Bag>(cup.bagId ?? '');
                if (!b || (!b.finishedAt && b.deletedAt === null)) pickBag(b ?? null);
                makeAgain(cup);
                go('brew');
              })}>
                <Icon name="cup" size={20} /> Make it again
              </button>
            </Show>
            <button type="button" class="btn danger" onClick={() => closeSheet(() => deleteWithUndo(id, 'Cup'))}>
              <Icon name="trash" size={20} /> Delete
            </button>
          </div>
        </Show>
      </>
    ),
  });
}

export function JournalPage() {
  const days = createMemo(() => {
    const out: { day: string; cups: Cup[] }[] = [];
    for (const c of cups()) {
      const day = dayName(c.at, now());
      if (out[out.length - 1]?.day === day) out[out.length - 1].cups.push(c);
      else out.push({ day, cups: [c] });
    }
    return out;
  });
  const recent = createMemo(() => cups().filter((c) => !c.tossed && now() - c.at < 30 * 86_400_000));
  const rated = createMemo(() => recent().filter((c) => c.rating));
  return (
    <main class="page">
      <header class="page-head">
        <Title text="Journal" weave={2} out={[0.05, 0.024]} />
        <SelectButton list="cup" count={cups().length} />
      </header>
      <Show
        when={cups().length}
        fallback={
          <div class="empty">
            <Cloth class="border" />
            <h2>No cups yet</h2>
            <button type="button" class="btn primary" onClick={() => go('brew')}>
              Brew your first cup
            </button>
          </div>
        }
      >
        <p class="lead">
          {plural(recent().length, 'cup')} in 30 days
          <Show when={rated().length > 2}>, averaging {(rated().reduce((n, c) => n + c.rating, 0) / rated().length).toFixed(1)} out of 5</Show>
        </p>
        <For each={days()}>
          {(d) => (
            <section>
              <div class="section-head">
                <h2>{d.day}</h2>
              </div>
              <div class="rows">
                <For each={d.cups}>
                  {(c) => (
                    <button type="button" class="row" {...holdable('cup', c.id, () => openCup(c.id))}>
                      <Swatch hue={c.hue} />
                      <span class="row-text">
                        <span class="cup-head">
                          <strong>{title(c)}</strong>
                          <Show when={!c.tossed} fallback={<small>Stopped</small>}>
                            <Show when={c.rating} fallback={<small class="rate-me">Rate</small>}>
                              <Beans value={c.rating} />
                            </Show>
                          </Show>
                        </span>
                        <Show when={c.roaster || bagOf(c)?.origin || bagOf(c)?.notes.length}>
                          <small>{[c.roaster, bagOf(c)?.origin, bagOf(c)?.notes.join(', ')].filter(Boolean).join(' · ')}</small>
                        </Show>
                        <small>{[timeOfDay(c.at), brewedWith(c), c.day === null ? '' : `Day ${c.day}`].filter(Boolean).join(' · ')}</small>
                      </span>
                      <RowEnd list="cup" />
                    </button>
                  )}
                </For>
              </div>
            </section>
          )}
        </For>
      </Show>
      <PickBar list="cup" ids={cups().map((c) => c.id)} actions={[{ label: 'Delete', danger: true, run: (ids) => deleteWithUndo(ids, plural(ids.length, 'cup')) }]} />
    </main>
  );
}
