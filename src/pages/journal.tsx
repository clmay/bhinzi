// Every cup, and the one sheet that rates, notes, and corrects it.
import { PLAIN, wear } from '../colour';
import { createMemo, For, Show } from 'solid-js';
import { bagOf, bags, cups, current, find, gearByName, patch, settings } from '../db';
import { Icon } from '../icons';
import {
  ageOn, type Axis, type Bag, changeText, clock, type Cup, dayName, type Gear, isoDay, methodOf, onDial, parseClock, plural, ratio, roastWord, suggestion, timeOfDay, toC, toF,
} from '../model';
import { closeAll, closeSheet, go, openSheet } from '../nav';
import { deleteWithUndo, makeAgain, pickBag, recipeFor } from '../next';
import { CupNumbers, Choice, Field, NumberInput, now, Beans, Rate, Title } from '../ui';
import { Cloth, Swatch } from '../scene';
import { editing, openBag } from './beans';

const title = (c: Cup) => c.coffee || 'Coffee';

/** "Equiano Coffee · peach, cinnamon · wet hulled · medium roast" */
const about = (c: Cup) => {
  const b = bagOf(c);
  return [c.roaster, b?.origin, b?.notes.join(', '), b?.process.toLowerCase(), b && b.roast !== null && `${roastWord(b.roast)} roast`].filter(Boolean).join(' · ');
};

/** Every brewer, and an AeroPress both ways up. */
const methods = () =>
  gearByName('brewer').flatMap((g) => [{ value: g.id, label: g.name }, ...(g.brewing === 'aeropress' ? [{ value: `${g.id}|inverted`, label: `${g.name}, inverted` }] : [])]);

/** `justMade`: opened to be rated, so the rest stays out of the way. */
export function openCup(id: string, justMade = false, then?: () => void) {
  const cup = () => find<Cup>('cup', id);
  const edit = (change: Partial<Cup>) => patch<Cup>(id, change);
  const saved = justMade ? undefined : editing<Cup>(() => current<Cup>(id));
  const change = () => {
    const c = cup();
    if (!c) return null;
    const to = suggestion(c);
    const mill = find<Gear>('gear', c.grinderId);
    const next = to && (to.grind == null ? to : { ...to, grind: onDial(mill, to.grind) });
    // At the end of the dial there is nowhere further to go.
    return next && changeText(c.params, next, c.fine) ? next : null;
  };
  // Tapping the answer already given takes it back.
  const answer = (key: 'taste' | 'body') => (v: number) => edit({ [key]: current<Cup>(id)?.[key] === v ? null : (v as Axis), adjust: true });

  openSheet({
    title: () => (justMade ? 'How was it?' : cup() ? title(cup()!) : 'Cup'),
    watch: cup,
    // Rating a new cup has its one button at the foot, under the thumb.
    done: justMade ? '' : undefined,
    onClose: () => {
      saved?.();
      then?.();
    },
    foot: justMade
      ? (changed) => (
          <button type="button" class="btn primary" onClick={() => closeSheet()}>
            {changed() ? 'Save' : 'Not now'}
          </button>
        )
      : undefined,
    view: () => (
      <Show when={cup()}>
        {(c) => (
          <>
            <div class="card banner" {...wear(c().hue)}>
              <Show when={justMade}>
                <strong class="banner-name">{title(c())}</strong>
              </Show>
              <Show when={about(c())}>
                <span>{about(c())}</span>
              </Show>
              <span class="facts">
                <Show when={methodOf(c())}>
                  <span>{methodOf(c())}</span>
                </Show>
                <span>{dayName(c().at, now())}, {timeOfDay(c().at)}</span>
                <Show when={c().day !== null}>
                  <span>Day {c().day}</span>
                </Show>
              </span>
              <CupNumbers cup={c()} />
            </div>
            <Show when={!c().tossed} fallback={<p class="lead">This one was stopped part-way. Its coffee came off the bag.</p>}>
              <Rate value={c().rating} onChange={(rating) => edit({ rating })} />
              <Choice label="Flavour" options={[{ value: -1, label: 'Sour' }, { value: 0, label: 'Just right' }, { value: 1, label: 'Bitter' }]} value={c().taste} onChange={answer('taste')} />
              <Choice label="Strength" options={[{ value: -1, label: 'Weak' }, { value: 0, label: 'Just right' }, { value: 1, label: 'Strong' }]} value={c().body} onChange={answer('body')} />
              <Show when={change()}>
                {(to) => (
                  <label class="next-time">
                    <span>
                      <small>Next time</small>
                      <strong>{changeText(c().params, to(), c().fine)}</strong>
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
                    {(fid) => <NumberInput id={fid} unit="g" value={c().params.dose} onChange={(n) => n && edit({ params: { ...current<Cup>(id)!.params, dose: n } })} />}
                  </Field>
                  <Field label={c().espresso ? 'Out' : 'Water'}>
                    {(fid) => <NumberInput id={fid} unit="g" value={c().params.water} onChange={(n) => n && edit({ params: { ...current<Cup>(id)!.params, water: n } })} />}
                  </Field>
                  <Field label="Grind">
                    {(fid) => <NumberInput id={fid} digits={2} value={c().params.grind} placeholder={c().grindWord} onChange={(grind) => edit({ params: { ...current<Cup>(id)!.params, grind } })} />}
                  </Field>
                  <Field label="Water temp">
                    {(fid) => (
                      <NumberInput
                        id={fid}
                        unit={`°${settings().temp}`}
                        digits={0}
                        value={c().params.temp === null ? null : settings().temp === 'F' ? toF(c().params.temp!) : c().params.temp}
                        onChange={(n) => edit({ params: { ...current<Cup>(id)!.params, temp: n === null ? null : Math.min(100, settings().temp === 'F' ? toC(n) : n) } })}
                      />
                    )}
                  </Field>
                  <Field label="Method">
                    {(fid) => (
                      <select
                        id={fid}
                        value={`${c().brewerId ?? ''}${c().inverted ? '|inverted' : ''}`}
                        onChange={(e) => {
                          const [brewerId, way] = e.currentTarget.value.split('|');
                          const g = current<Gear>(brewerId);
                          const shot = g?.brewing === 'espresso';
                          edit({ brewerId: g?.id ?? null, method: g?.name ?? '', inverted: way ? true : undefined, recipeId: '', steps: undefined, espresso: shot || undefined, aim: shot ? 28 : undefined });
                        }}
                      >
                        <option value="">Not set</option>
                        <Show when={c().brewerId && !find<Gear>('gear', c().brewerId)}>
                          <option value={`${c().brewerId}${c().inverted ? '|inverted' : ''}`}>{methodOf(c())}</option>
                        </Show>
                        <For each={methods()}>{(x) => <option value={x.value}>{x.label}</option>}</For>
                      </select>
                    )}
                  </Field>
                  <Field label="Brew time">
                    {(fid) => <NumberInput id={fid} parse={parseClock} format={clock} placeholder="Not timed" value={c().secs} onChange={(secs) => edit({ secs })} />}
                  </Field>
                  <Field label="Brewed at">
                    {(fid) => (
                      <input
                        id={fid}
                        type="datetime-local"
                        value={`${isoDay(c().at)}T${new Date(c().at).toTimeString().slice(0, 5)}`}
                        onChange={(e) => {
                          const at = new Date(e.currentTarget.value).getTime();
                          if (Number.isNaN(at)) return;
                          const b = current<Bag>(current<Cup>(id)?.bagId ?? '');
                          edit({ at: Math.min(at, Date.now()), ...(b ? { day: ageOn(b.roasted, at) } : {}) });
                        }}
                      />
                    )}
                  </Field>
                  <Field label="Beans">
                    {(fid) => (
                      <select
                        id={fid}
                        value={c().bagId ?? ''}
                        onChange={(e) => {
                          const b = current<Bag>(e.currentTarget.value);
                          edit(b ? { bagId: b.id, coffee: b.name, roaster: b.roaster, hue: b.hue, day: ageOn(b.roasted, c().at) } : { bagId: null, coffee: '', roaster: '', hue: PLAIN, day: null });
                        }}
                      >
                        <option value="">None</option>
                        <Show when={c().bagId && !find<Bag>('bag', c().bagId)}>
                          <option value={c().bagId!}>{title(c())}</option>
                        </Show>
                        <For each={bags()}>{(b) => <option value={b.id}>{b.name}</option>}</For>
                      </select>
                    )}
                  </Field>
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
                  <button type="button" class="btn" onClick={() => {
                    const cup = current<Cup>(id)!;
                    const b = current<Bag>(cup.bagId ?? '');
                    if (!b || (!b.finishedAt && b.deletedAt === null)) pickBag(b ?? null);
                    makeAgain(cup);
                    closeAll(() => go('brew'));
                  }}>
                    <Icon name="cup" size={20} /> Make it again
                  </button>
                </Show>
                <button type="button" class="btn danger" onClick={() => closeSheet(() => deleteWithUndo(id, 'Cup'))}>
                  <Icon name="trash" size={20} /> Delete
                </button>
              </div>
            </Show>
          </>
        )}
      </Show>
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
        <Title text="Journal" weave={2} />
      </header>
      <Show
        when={cups().length}
        fallback={
          <div class="empty">
            <Cloth class="border" />
            <h2>No cups yet</h2>
            <p>Each brew lands here by itself, with everything needed to make it again.</p>
            <button type="button" class="btn primary" onClick={() => go('brew')}>
              Make the first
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
                    <button type="button" class="row" onClick={() => openCup(c.id)}>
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
                        <small>{[timeOfDay(c.at), methodOf(c), c.day === null ? '' : `day ${c.day}`].filter(Boolean).join(' · ')}</small>
                      </span>
                    </button>
                  )}
                </For>
              </div>
            </section>
          )}
        </For>
      </Show>
    </main>
  );
}
