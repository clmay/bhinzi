// Home: the next cup, ready to start.
import { PLAIN, wear } from '../colour';
import { createMemo, For, Show } from 'solid-js';
import { cups, find, gear, gearByName, patchSettings, plain, recipes, settings, undoable } from '../db';
import { Icon } from '../icons';
import {
  ageOn, type Bag, changeText, clock, cupsLeft, dayName, degrees, type Gear, grams, fixFor, grindText, heatsItself, isInverted, leftIn, lengthOf, pastCoffees, phaseOf, plural, ratio, scaleSteps, stepName, suggestion, waterOf, isLow, weight,
} from '../model';
import { closeSheet, openSheet } from '../nav';
import { bag, brewer, finishBag, grinder, kettle, logCup, openBags, params, pickBag, problems, recipe, start, startBrew, steps, titleOf, tweak, tweaked, undoableTweak, untweak, recipesByName } from '../next';
import { Beans, now, toast, Wordmark } from '../ui';
import { Cloth, Swatch, Weave } from '../scene';
import { correctLeft, openBag, openNewBag } from './beans';
import { openDialIn, openStartFrom, type Spot } from './dialin';
import { openCup } from './journal';
import { KeepCard } from './keep';
import { GearIcon, openTools, WayIcon } from './gear';
import { openNewRecipe, openRecipe, turnOver } from './recipes';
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

function pickBeans() {
  openSheet({
    title: 'Which beans?',
    view: () => (
      <div class="picks">
        <For each={openBags()}>
          {(b) => (
            <div class={['pick', { on: bag()?.id === b.id }]}>
              <button type="button" class="pick-main" onClick={() => { pickBag(b); closeSheet(); }}>
                <Swatch hue={b.hue} />
                <span class="pick-text">
                  <strong>{b.name}</strong>
                  <BagFacts bag={b} dose={params()?.dose} />
                </span>
                <Show when={bag()?.id === b.id}>
                  <Icon name="check" />
                </Show>
              </button>
              <button type="button" class="text-btn" aria-label={`Edit ${b.name}`} onClick={() => openBag(b.id)}>
                Edit
              </button>
            </div>
          )}
        </For>
        <Show when={openBags().length}>
          <button type="button" class={['pick', { on: !bag() }]} onClick={() => { pickBag(null); closeSheet(); }}>
            <span class="swatch plain" />
            <span class="pick-text">
              <strong>Something else</strong>
              <span class="facts">Brew without picking a bag</span>
            </span>
            <Show when={!bag()}>
              <Icon name="check" />
            </Show>
          </button>
        </Show>
        <button type="button" class="btn" onClick={() => closeSheet(() => openNewBag((b) => pickBag(b)))}>
          <Icon name="plus" /> Add beans
        </button>
      </div>
    ),
  });
}

/** Every recipe, and every brewer that hasn't got one yet: whatever they own can be brewed with. */
function pickRecipe() {
  const bare = () => gearByName('brewer').filter((g) => !recipes().some((r) => r.brewerId === g.id));
  const way = (id: string | null) => find<Gear>('gear', id)?.brewing ?? 'other';
  openSheet({
    title: 'Which method?',
    view: () => (
      <div class="picks">
        <For each={recipesByName()}>
          {(r) => (
            <div class={['pick', { on: recipe()?.id === r.id }]}>
              <button type="button" class="pick-main" onClick={() => { patchSettings({ recipeId: r.id }); closeSheet(); }}>
                <WayIcon brewing={way(r.brewerId)} />
                <span class="pick-text">
                  <strong>{titleOf(r)}</strong>
                  <span class="facts">
                    <span>{grams(r.dose)}</span>
                    <span>{grams(waterOf(r.steps))}</span>
                    <Show when={lengthOf(r.steps)}>
                      <span>{lengthOf(r.steps)}</span>
                    </Show>
                  </span>
                </span>
                <Show when={recipe()?.id === r.id}>
                  <Icon name="check" />
                </Show>
              </button>
              <button type="button" class="text-btn" aria-label={`Edit ${titleOf(r)}`} onClick={() => openRecipe(r.id)}>
                Edit
              </button>
            </div>
          )}
        </For>
        <For each={bare()}>
          {(g) => (
            <button type="button" class="pick" onClick={() => { beginWith(g); closeSheet(); }}>
              <WayIcon brewing={g.brewing} />
              <span class="pick-text">
                <strong>{g.name}</strong>
                <span class="facts">Not brewed with yet</span>
              </span>
            </button>
          )}
        </For>
        <div class="pair">
          <button type="button" class="btn" onClick={() => closeSheet(addBrewer)}>
            <Icon name="plus" size={20} /> Add a brewer
          </button>
          <button type="button" class="btn" onClick={() => closeSheet(() => openNewRecipe((id) => patchSettings({ recipeId: id })))}>
            <Icon name="plus" size={20} /> Add a method
          </button>
        </div>
      </div>
    ),
  });
}

/** Another brewer, straight into use. */
export const addBrewer = () =>
  openSheet({
    title: 'Add a brewer',
    done: 'Cancel',
    view: () => (
      <Ways
        then={(g, undo, again) => {
          const known = recipes().some((r) => r.brewerId === g.id);
          const add = (g: Gear) =>
            closeSheet(() => {
              const start = undoable(() => { if (!known) beginWith(g); });
              toast(`${g.name} added`, () => { start(); undo(); });
            });
          if (known) add(g);
          else whichWayUp(g, undo, again, add);
        }}
      />
    ),
  });

const p = () => params()!;

const espresso = () => brewer()?.brewing === 'espresso';

/** A number on the card. Tapping it opens the dial-in there. */
function Amount(props: { label: string; value: string; unit?: string; at: Spot }) {
  return (
    <div class="tile">
      <span class="tile-top">{props.label}</span>
      <button type="button" class={['number', { word: !/^[\d.]+$/.test(props.value) }]} aria-label={`${props.label}, ${props.value}${props.unit ? ` ${props.unit}` : ''}. Change`} onClick={() => openDialIn(props.at)}>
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
      <span class="tool-top">
        <GearIcon gear={{ kind: props.kind, brewing: 'other' }} />
        <Show when={props.gear} fallback={<strong>Add a {props.kind}</strong>}>
          <span>{label()}</span>
        </Show>
        <Icon name={props.gear ? 'swap' : 'plus'} size={16} />
      </span>{' '}
      <Show when={props.gear}>{(g) => <strong>{g().name}</strong>}</Show>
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
      <Amount label="Coffee" unit="g" at="dose" value={grams(p().dose).replace(' g', '')} />
      <Amount label={espresso() ? 'Out' : 'Water'} unit="g" at="steps" value={grams(p().water).replace(' g', '')} />
      <Amount label="Grind" at="grind" value={grindText(p(), recipe()!.grindWord)} />
      <Show when={p().temp !== null || !heatsItself(brewer()?.brewing)}>
        <Amount label="Temp" at="temp" unit={p().temp === null ? undefined : `°${settings().temp}`} value={p().temp === null ? '–' : degrees(p().temp, settings().temp).replace(/°.*/, '')} />
      </Show>
    </div>
  );
}

/** Where these numbers came from, in a sentence. */
function Because() {
  const text = createMemo(() => {
    const s = start();
    const r = recipe();
    if (!s || !r) return '';
    if (tweaked()) return `${bag() ? 'Changed for these beans' : 'Changed for this cup'}, ${ratio(p())}`;
    if (s.seeded) return 'From your dial-in for these beans';
    if (!s.cup) return bag() ? 'First cup with these beans, so from the method' : 'From the method';
    if (s.moved) return grinder() ? `Like your last cup, with a starting grind for the ${grinder()!.name}` : 'Like your last cup, with the method’s grind';
    const wanted = s.cup.adjust ? suggestion(s.cup) : null;
    const change = wanted && changeText(s.cup.params, { ...wanted, ...(wanted.grind == null || s.params.grind === null ? {} : { grind: s.params.grind }) }, s.cup.fine);
    if (s.older) return `Like your cup on ${new Date(s.cup.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, when the beans were this fresh`;
    return change ? `${change}, after your last cup` : `Same as ${dayName(s.cup.at, now()).toLowerCase() === 'today' ? 'today’s' : 'your last'} cup`;
  });
  return (
    <p class="because">
      <span>{text()}</span>
      <Show when={tweaked()}>
        <button type="button" onClick={() => toast('Reset to suggested', undoableTweak(untweak))}>Reset</button>
      </Show>
      <Show when={!tweaked() && bag() && !start()?.cup && !start()?.seeded && pastCoffees(cups(), recipe()!, bag()).length}>
        <button type="button" onClick={openStartFrom}>Start from another</button>
      </Show>
    </p>
  );
}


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
                <Icon name="plus" /> Add a method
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
                  <Icon name="plus" /> Add beans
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
              <h2 class={{ long: (bag()?.name.length ?? 0) > 24 }}>{bag()?.name ?? 'No beans picked'}</h2>
              <Show when={bag()}>{(b) => <BagFacts bag={b()} dose={p().dose} />}</Show>
            </div>
          </Show>
          <Weave hue={bag()?.hue ?? PLAIN} />
          <div class="method">
            <WayIcon brewing={brewer()?.brewing ?? 'other'} />
            <span class="method-name">
              <strong>{titleOf(recipe()!)}</strong>
              <Show when={recipe()!.filter}>
                <small>{recipe()!.filter} filter</small>
              </Show>
            </span>
            <button type="button" class="pill" onClick={pickRecipe}>
              <Icon name="swap" size={17} />
              Method
            </button>
          </div>
          <Show when={brewer()?.brewing === 'aeropress'}>
            <div class="flip" role="group" aria-label="Which way up">
              <button type="button" aria-pressed={isInverted(recipe()!) ? 'false' : 'true'} onClick={() => turnOver(false)}>Upright</button>
              <button type="button" aria-pressed={isInverted(recipe()!) ? 'true' : 'false'} onClick={() => turnOver(true)}>Inverted</button>
            </div>
          </Show>
          <Tools />
          <Amounts />
          <Show when={problems().length} fallback={<Because />}>
            <div class="trouble" role="status">
              <For each={problems()}>{(x) => <p>{x.text}</p>}</For>
              <div>
                <Show when={fixFor(problems())}>
                  {(fix) => (
                    <button type="button" class="pill" onClick={() => {
                      const to = plain(fix());
                      const its = scaleSteps(steps(), to.water);
                      tweak(to, its);
                      // Which pours should shrink is theirs to say.
                      if (its.filter((x) => x.to !== null).length > 1) openDialIn('steps');
                    }}>
                      {grams(fix().dose)} coffee, {grams(fix().water)} {espresso() ? 'out' : 'water'}
                    </button>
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
        </section>

        <aside class="beside">
          <KeepCard />
          <Show when={unrated()}>
            {(c) => (
              <button type="button" class="card nudge" onClick={() => openCup(c().id, true)}>
                <span>
                  <strong>How was the last one?</strong>
                  <small>A few taps, and the next is better.</small>
                </span>
                <Beans value={0} size={16} />
              </button>
            )}
          </Show>
          <Show when={brewer()?.brewing !== 'drip'}>
          <section>
            <div class="section-head">
              <h2>How it goes</h2>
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
          <button type="button" class="text-btn center" onClick={() => { const cup = logCup(); if (cup) openCup(cup.id, true, () => toast('Cup logged', cup.undo)); }}>
            Already brewed it? Log the cup
          </button>
        </aside>
      </Show>
    </main>
  );
}

