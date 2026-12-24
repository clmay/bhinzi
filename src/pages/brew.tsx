// Home: the next cup, ready to start.
import { PLAIN, wear } from '../colour';
import { createMemo, For, Show } from 'solid-js';
import { cups, gear, patchSettings, plain, recipes, settings, undoable } from '../db';
import { Icon } from '../icons';
import {
  ageOn, type Bag, changeText, clock, cupsLeft, degrees, type Gear, grams, fineOf, fixFor, grindText, heatsItself, leftIn, lengthOf, phaseOf, plural, poured, poursIn, stepName, suggestion, isLow, weight,
} from '../model';
import { closeSheet, openSheet } from '../nav';
import { aged, bag, brewer, dial, edited, estimated, follow, own, finishBag, grinder, kettle, logCup, openBags, params, pickBag, pickRecipe, problems, recipe, settle, start, startBrew, steps, titleOf, tweak } from '../next';
import { Beans, coffee, now, Pick, toast, Wordmark } from '../ui';
import { Cloth, Swatch, Weave } from '../scene';
import { correctLeft, openBag, openNewBag } from './beans';
import { openAmounts, pickMethod, type Spot } from './amounts';
import { openCup } from './journal';
import { KeepCard } from './keep';
import { GearIcon, openTools, WayIcon } from './gear';
import { openNewRecipe, openRecipe } from './recipes';
import { beginWith, Ways, whichWayUp } from './welcome';

/** "Day 9 · Peak · 14 cups left" */
export function BagFacts(props: { bag: Bag; dose?: number }) {
  const day = () => ageOn(props.bag.roasted, now());
  const left = () => leftIn(props.bag, cups());
  const n = () => (left() === null ? null : cupsLeft(left()!, props.dose ?? 17));
  return (
    <span class="facts">
      <Show when={day() !== null}>
        <span>{day() === 0 ? 'Roasted today' : `Day ${day()}`}</span>
        <span>{phaseOf(day())}</span>
      </Show>
      <Show when={n() !== null}>
        <span class={{ low: isLow(settings(), left()!, props.dose ?? 17) }}>
          {!n() ? (left()! < 1 ? 'Empty' : 'Nearly empty') : settings().lowBy === 'weight' ? `${weight(left()!, settings().bagUnit)} left` : `${plural(n()!, 'cup')} left`}
        </span>
      </Show>
    </span>
  );
}

/** Which bag: for the next cup, or to put an earlier one right. */
export function whichBeans(o: { from: () => Bag[]; on: () => string | null; none: string; pick: (b: Bag | null) => void; more?: { edit: (b: Bag) => void; add: () => void } }) {
  const pick = (b: Bag | null) => () => { o.pick(b); closeSheet(); };
  openSheet({
    title: 'Which beans?',
    view: () => (
      <div class="picks">
        <For each={o.from()}>
          {(b) => (
            <Pick mark={<Swatch hue={b.hue} />} name={b.name} on={o.on() === b.id} pick={pick(b)} edit={o.more && (() => o.more!.edit(b))}>
              <BagFacts bag={b} dose={params()?.dose} />
            </Pick>
          )}
        </For>
        <Pick mark={<span class="swatch plain" />} name="Something else" facts={[o.none]} on={o.on() === null} pick={pick(null)} />
        <Show when={o.more}>
          <button type="button" class="btn" onClick={() => closeSheet(o.more!.add)}>
            <Icon name="plus" size={20} /> Add beans
          </button>
        </Show>
      </div>
    ),
  });
}

const pickBeans = () =>
  whichBeans({
    from: openBags,
    on: () => bag()?.id ?? null,
    none: 'Brew without picking a bag',
    pick: pickBag,
    more: { edit: (b) => openBag(b.id), add: () => openNewBag((b) => pickBag(b)) },
  });

/** Another brewer, straight into use. From Settings, `after` leaves the next cup as it was. */
export const addBrewer = (after?: () => void) =>
  openSheet({
    title: 'Add a brewer',
    done: 'Cancel',
    view: () => (
      <Ways
        then={(g, undo, again) => {
          const known = recipes().some((r) => r.brewerId === g.id);
          const add = (g: Gear) =>
            closeSheet(() => {
              const start = undoable(() => {
                if (!known) beginWith(g);
                else pickRecipe((recipes().find((r) => r.id === cups().find((c) => c.brewerId === g.id)?.recipeId) ?? recipes().find((r) => r.brewerId === g.id)!).id);
                after?.();
              });
              toast(known ? (after ? `${g.name} is already here` : `${g.name} in use`) : `${g.name} added`, () => { start(); undo(); });
            });
          if (known) add(g);
          else whichWayUp(g, undo, again, add);
        }}
      />
    ),
  });

const p = () => params()!;

const espresso = () => brewer()?.brewing === 'espresso';

/** A number on the card. Tapping it opens the next cup's numbers there. */
function Amount(props: { label: string; value: string; unit?: string; at: Spot }) {
  return (
    <div class="tile">
      <span class="tile-top">{props.label}</span>
      <button type="button" class={['number', { word: !/^[\d.¼½¾]+$/.test(props.value) }]} aria-label={`${props.label}, ${props.value}${props.unit ? ` ${props.unit}` : ''}. Change`} onClick={() => openAmounts(props.at)}>
        {props.value}
        <Show when={props.unit}>
          {' '}
          <span class="unit">{props.unit}</span>
        </Show>
      </button>
    </div>
  );
}

/** The grinder or kettle in use. Tapping it offers the others. */
function Tool(props: { kind: 'grinder' | 'kettle'; gear: Gear | null }) {
  const label = () => (props.kind === 'grinder' ? 'Grinder' : 'Kettle');
  return (
    <button type="button" class="tool" aria-label={props.gear ? `${label()} ${props.gear.name}. Change` : `Add a ${props.kind}`} onClick={() => openTools(props.kind)}>
      <Show when={props.gear} fallback={<Icon name="plus" size={20} />}>
        <GearIcon gear={{ kind: props.kind, brewing: 'other' }} />
      </Show>
      <span>{props.gear?.name ?? `Add a ${props.kind}`}</span>
    </button>
  );
}

/** What else the cup is made with. A machine that heats its own water has no use for a kettle. */
const Tools = () => (
  <div class="tools">
    <Tool kind="grinder" gear={grinder()} />
    <Show when={!heatsItself(brewer()?.brewing)}>
      <Tool kind="kettle" gear={kettle()} />
    </Show>
  </div>
);

function Amounts() {
  return (
    <div class="tiles">
      <Amount label="Coffee" unit={settings().spoon ? 'tbsp' : 'g'} at="dose" value={coffee(p().dose).replace(/ \w+$/, '')} />
      <Amount label={espresso() ? 'Out' : 'Water'} unit="g" at="water" value={grams(p().water).replace(' g', '')} />
      <Amount label={estimated() ? 'Grind, est.' : 'Grind'} at="grind" value={grindText(p(), recipe()!.grindWord)} />
      <Show when={p().temp !== null || !heatsItself(brewer()?.brewing)}>
        <Amount label="Temp" at="temp" unit={p().temp === null ? undefined : `°${settings().temp}`} value={p().temp === null ? '–' : degrees(p().temp, settings().temp).replace(/°.*/, '')} />
      </Show>
    </div>
  );
}

/** The method's name, and which way up, which is always shown however little room there is. */
const title = () => {
  const all = titleOf(recipe()!);
  const way = /, (upright|inverted)$/.exec(all)?.[0] ?? '';
  return [all.slice(0, all.length - way.length), way];
};

/** What the last review changed. */
function Because() {
  const change = createMemo(() => {
    const s = start();
    if (dial() || !s?.cup || s.moved) return '';
    const wanted = s.cup.adjust ? suggestion(s.cup) : null;
    return wanted ? changeText(s.cup.params, { ...wanted, ...(wanted.grind == null || s.params.grind === null ? {} : { grind: s.params.grind }) }, s.cup.fine, settings().temp, settings().spoon) : '';
  });
  return (
    <Show when={change()}>
      <p class="because">{change()}</p>
    </Show>
  );
}

/** The method was edited since this coffee's last cup. It goes along with that, unless it's told to keep what it had. */
const Edited = () => (
  <Show when={edited()}>
    {(was) => {
      const lines = () => {
        const { pours, ...numbers } = was();
        const now = own()!;
        const to = Object.fromEntries(Object.keys(numbers).map((k) => [k, now[k as keyof typeof numbers]]));
        return [
          changeText({ ...now, ...numbers }, to, fineOf(grinder()), settings().temp, settings().spoon),
          ...recipe()!.steps.flatMap((s, i) => (s.id && pours?.[s.id] ? [`${stepName(s, i)}, ${grams(pours[s.id]).replace(' g', '')} → ${grams(poured(recipe()!.steps, i) ?? 0)}`] : [])),
        ].filter(Boolean);
      };
      return (
        <div class="aged" role="group" aria-label="Method changed">
          <p>Method changed</p>
          <p>
            <For each={lines()}>{(x) => <strong>{x}</strong>}</For>
          </p>
          <div>
            <button type="button" class="pill" onClick={() => toast('Numbers changed', undoable(() => follow()))}>
              Use it
            </button>
            <button type="button" class="pill" onClick={() => { const mine = plain(was()); toast('Numbers kept', undoable(() => follow(mine))); }}>
              Keep mine
            </button>
          </div>
        </div>
      );
    }}
  </Show>
);

/** The beans have reached another stage of freshness: what that asks for, to be taken or left. */
const Aged = () => (
  <Show when={aged()}>
    {(a) => (
      <div class="aged" role="group" aria-label="Freshness">
        <p>
          {a().from} → {a().to}
        </p>
        <p>
          <strong>{changeText(p(), a().change, fineOf(grinder()), settings().temp, settings().spoon)}</strong>
          <small>{{ cups: 'From your past cups', before: 'From before', rule: 'Rule of thumb' }[a().why]}</small>
        </p>
        <div>
          <button type="button" class="pill" onClick={() => { const { change } = a(); toast('Numbers changed', undoable(() => settle(change))); }}>
            Use it
          </button>
          <button type="button" class="pill" onClick={() => toast('Numbers kept', undoable(() => settle()))}>
            Keep mine
          </button>
        </div>
      </div>
    )}
  </Show>
);

export function BrewPage() {
  const unrated = createMemo(() => {
    const last = cups()[0];
    return last && !last.tossed && !last.rating && last.taste === null && now() - last.at < 86_400_000 ? last : undefined;
  });
  return (
    <main class="page brew-page">
      <Cloth class="border" />
      <header class="page-head">
        <h1>
          <Wordmark />
        </h1>
      </header>

      <Show when={recipe() && params()} fallback={
          <div class="picks">
            <Show
              when={gear('brewer').length}
              fallback={
                <>
                  <h2>How do you brew?</h2>
                  <Ways then={(g, undo, again) => whichWayUp(g, undo, again, beginWith)} />
                </>
              }
            >
              <h2>No methods yet</h2>
              <button type="button" class="btn primary" onClick={() => openNewRecipe((id) => patchSettings({ recipeId: id }))}>
                <Icon name="plus" size={20} /> Add a method
              </button>
            </Show>
          </div>
        }>
        <section class="card hero" {...wear(bag()?.hue ?? PLAIN)} aria-label="Your next cup">
          <Show
            when={openBags().length}
            fallback={
              <div class="no-beans">
                <button type="button" class="btn" onClick={() => openNewBag((b) => pickBag(b))}>
                  <Icon name="plus" size={20} /> Add beans
                </button>
                <p>or just brew without them</p>
              </div>
            }
          >
            <div class="hero-top">
              <p class="roaster">{bag()?.roaster || 'Your next cup'}</p>
              <button type="button" class="pill" onClick={pickBeans}>
                <Icon name="swap" size={17} />
                Beans
              </button>
            </div>
            <div>
              <h2 class={{ long: (bag()?.name.length ?? 0) > 24 }}>
                <Show when={bag()} fallback="No beans picked">
                  {(b) => (
                    <button type="button" class="bag-name" onClick={() => openBag(b().id)}>
                      <span>{b().name}</span>
                      <Icon name="right" size={20} />
                    </button>
                  )}
                </Show>
              </h2>
              <Show when={bag()}>{(b) => <BagFacts bag={b()} dose={p().dose} />}</Show>
            </div>
          </Show>
          <Weave hue={bag()?.hue ?? PLAIN} />
          <div class="setup">
            <Tools />
            <button type="button" class="tool method" aria-label={`Method ${titleOf(recipe()!)}${recipe()!.filter ? ` ${recipe()!.filter} filter` : ''}. Change`} onClick={() => pickMethod()}>
              <WayIcon brewing={brewer()?.brewing ?? 'other'} />
              <span class="method-name">
                <strong>
                  <span>{title()[0]}</span>
                  <span>{title()[1]}</span>
                </strong>{' '}
                <Show when={recipe()!.filter}>
                  <small>{recipe()!.filter} filter</small>
                </Show>
              </span>
            </button>
          </div>
          <Because />
          <Amounts />
          <Show when={problems().length} fallback={<Show when={edited()} fallback={<Aged />}><Edited /></Show>}>
            <div class="trouble" role="status">
              <For each={problems()}>{(x) => <p>{x.text}</p>}</For>
              <div>
                <Show when={fixFor(problems())}>
                  {(fix) => (
                    // With one pour there's no question of where the change goes. With more, that's for them to say.
                    <Show when={poursIn(steps()).length === 1} fallback={<button type="button" class="pill" onClick={() => openAmounts('water')}>Change the pours</button>}>
                      <button type="button" class="pill" onClick={() => { const { dose, water } = fix(); tweak({ dose, pours: { [steps()[poursIn(steps())[0]].id!]: water } }); }}>
                        {coffee(fix().dose)} coffee, {grams(fix().water)} {espresso() ? 'out' : 'water'}
                      </button>
                    </Show>
                  )}
                </Show>
                <Show when={problems().some((x) => x.what === 'beans')}>
                  <button type="button" class="pill" onClick={() => correctLeft(bag()!.id)}>
                    There’s more
                  </button>
                  <button type="button" class="pill" onClick={() => finishBag(bag()!.id)}>
                    Finish the bag
                  </button>
                </Show>
              </div>
            </div>
          </Show>
          <button type="button" class="btn start" disabled={problems().some((x) => x.stop)} onClick={startBrew}>
            {problems().length && !problems().some((x) => x.stop) ? 'Brew anyway' : 'Start brewing'}
          </button>
          <button type="button" class="text-btn small center" onClick={() => { const cup = logCup(); if (cup) openCup(cup.id, true, () => toast('Cup logged', cup.undo)); }}>
            Already brewed it? Log the cup
          </button>
        </section>

        <aside class="beside">
          <KeepCard />
          <Show when={unrated()}>
            {(c) => (
              <button type="button" class="card nudge" onClick={() => openCup(c().id, true)}>
                <span>
                  <strong>How was the last one?</strong>
                </span>
                <Beans value={0} size={16} />
              </button>
            )}
          </Show>
          <Show when={brewer()?.brewing !== 'drip'}>
          <section>
            <div class="section-head">
              <h2>Steps</h2>
              <button type="button" class="text-btn" aria-label="Edit steps" onClick={() => openRecipe(recipe()!.id)}>Edit</button>
            </div>
            <ol class="plan">
              <For each={steps()} keyed={false}>
                {(s, i) => (
                  <li>
                    <strong>{stepName(s(), i)}</strong>
                    <span>{s().to === null ? s().note : `to ${grams(s().to!)}`}</span>
                    <time>{s().secs === null ? '' : clock(s().secs!)}</time>
                  </li>
                )}
              </For>
              <Show when={lengthOf(steps())}>
                <li class="total">
                  <strong>Total</strong>
                  <span>{grams(p().water)}</span>
                  <time>{lengthOf(steps())}</time>
                </li>
              </Show>
            </ol>
          </section>
          </Show>
        </aside>
      </Show>
    </main>
  );
}

