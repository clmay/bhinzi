// Home: the next cup, ready to start.
import { createMemo, For, Show } from 'solid-js';
import { cups, find, gear, patchSettings, plain, recipes, settings } from '../db';
import { Icon } from '../icons';
import {
  ageOn, type Bag, changeText, clock, cupsLeft, dayName, degrees, type Gear, grams, fixFor, grindText, isInverted, leftIn, lengthOf, onDial, phaseOf, PLAIN, type Problem, plural,
  ratio, resize, scaleSteps, stepName, suggestion, toC, toF, waterOf,
} from '../model';
import { closeSheet, openSheet } from '../nav';
import { bag, brewer, finishBag, grinder, logCup, openBags, params, pickBag, problems, recipe, start, startBrew, tweak, tweaked, untweak } from '../next';
import { NumberInput, Beans, now, toast, Wordmark } from '../ui';
import { Cloth, Swatch, Weave } from '../scene';
import { correctLeft, openNewBag } from './beans';
import { openCup } from './journal';
import { KeepCard } from './keep';
import { openGrinders, WayIcon } from './gear';
import { openNewRecipe, openRecipe, turnOver } from './recipes';
import { beginWith, Ways } from './welcome';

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
        <span class={{ low: n()! <= settings().lowCups }}>{n() ? `${plural(n()!, 'cup')} left` : left()! < 1 ? 'Empty' : 'Nearly empty'}</span>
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
            <button type="button" class={['pick', { on: bag()?.id === b.id }]} onClick={() => { pickBag(b); closeSheet(); }}>
              <Swatch hue={b.hue} />
              <span class="pick-text">
                <strong>{b.name}</strong>
                <BagFacts bag={b} dose={params()?.dose} />
              </span>
              <Show when={bag()?.id === b.id}>
                <Icon name="check" />
              </Show>
            </button>
          )}
        </For>
        <Show when={openBags().length}>
          <button type="button" class={['pick', { on: !bag() }]} onClick={() => { pickBag(null); closeSheet(); }}>
            <span class="swatch plain" />
            <span class="pick-text">
              <strong>Something else</strong>
              <span class="facts">Brew without picking a bag</span>
            </span>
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
export function pickRecipe() {
  const bare = () => gear('brewer').filter((g) => !recipes().some((r) => r.brewerId === g.id));
  const way = (id: string | null) => find<Gear>('gear', id)?.brewing ?? 'other';
  openSheet({
    title: 'How are you brewing?',
    view: () => (
      <div class="picks">
        <For each={recipes()}>
          {(r) => (
            <div class={['pick', { on: recipe()?.id === r.id }]}>
              <button type="button" class="pick-main" onClick={() => { patchSettings({ recipeId: r.id }); closeSheet(); }}>
                <WayIcon brewing={way(r.brewerId)} />
                <span class="pick-text">
                  <strong>{r.name}</strong>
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
              <button type="button" class="text-btn" aria-label={`Edit ${r.name}`} onClick={() => openRecipe(r.id)}>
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
            <Icon name="plus" size={20} /> Brewer
          </button>
          <button type="button" class="btn" onClick={() => closeSheet(() => openNewRecipe((id) => patchSettings({ recipeId: id })))}>
            <Icon name="plus" size={20} /> Recipe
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
        then={(g) =>
          closeSheet(() => {
            if (!recipes().some((r) => r.brewerId === g.id)) beginWith(g);
            toast(`${g.name} is ready to brew with`);
          })
        }
      />
    ),
  });

function Stepper(props: { label: string; value: number | null; unit?: string; by: number; min?: number; max: number; from?: number; onChange: (n: number) => void; digits?: number }) {
  const min = () => props.min ?? 0;
  const set = (n: number) => props.onChange(Math.min(props.max, Math.max(min(), n)));
  const move = (d: number) => {
    const next = props.value === null ? (props.from ?? min()) : Math.round((props.value + d * props.by) * 100) / 100;
    set(next);
  };
  return (
    <div class="stepper">
      <button type="button" aria-label={`Less: ${props.label}`} disabled={props.value !== null && props.value <= min()} onClick={() => move(-1)}>
        <Icon name="minus" size={28} />
      </button>
      <NumberInput label={props.label} value={props.value} unit={props.unit} digits={props.digits} onChange={(n) => n !== null && set(n)} />
      <button type="button" aria-label={`More: ${props.label}`} onClick={() => move(1)}>
        <Icon name="plus" size={28} />
      </button>
    </div>
  );
}

const p = () => params()!;

/** What the current numbers run into, said where they are changed. */
const Trouble = (props: { what: Problem['what'][] }) => (
  <For each={problems().filter((x) => props.what.includes(x.what))}>{(x) => <p class="warn">{x.text}</p>}</For>
);

const espresso = () => brewer()?.brewing === 'espresso';

function editDose() {
  openSheet({
    title: 'Coffee',
    watch: params,
    view: () => (
      <>
        <Stepper label="Coffee" unit="g" by={0.5} min={0.5} max={200} value={p().dose} onChange={(dose) => tweak({ dose })} />
        <p class="explain">
          {espresso() ? `As much as your basket takes. With ${grams(p().water)} out, that makes ${ratio(p())}.` : `More is stronger, less is weaker. The water stays at ${grams(p().water)}, which makes this ${ratio(p())}.`}
        </p>
        <Trouble what={espresso() ? ['beans', 'brewer'] : ['beans']} />
      </>
    ),
  });
}

function editOut() {
  openSheet({
    title: 'Out',
    watch: params,
    view: () => (
      <>
        <Stepper label="Out" unit="g" by={1} min={5} max={200} digits={0} value={p().water} onChange={(water) => tweak({ water })} />
        <p class="explain">What lands in the cup. Less is stronger and thicker, more is lighter. This makes {ratio(p())}.</p>
      </>
    ),
  });
}

function editWater() {
  // Always worked out from here, so typing or tapping towards a number never compounds the rounding.
  const base = { ...p() };
  openSheet({
    title: 'Water',
    watch: params,
    view: () => (
      <>
        <Stepper label="Water" unit="g" by={10} min={20} digits={0} value={p().water} max={3000} onChange={(water) => tweak({ water, dose: resize(base, water).dose })} />
        <p class="explain">A bigger or smaller cup, just as strong. The coffee follows: {grams(p().dose)}.</p>
        <Trouble what={['brewer', 'kettle', 'beans']} />
      </>
    ),
  });
}

function editGrind() {
  const dialled = () => grinder()?.min != null && grinder()?.max != null;
  openSheet({
    title: 'Grind',
    watch: params,
    view: () => (
      <>
        <Show
          when={p().grind !== null}
          fallback={
            <>
              <p class="big-word">{grindText(p(), recipe()!.grindWord)}</p>
              <div class="pair">
                <button type="button" class="btn" onClick={() => tweak({ nudge: p().nudge - 1 })}>Finer</button>
                <button type="button" class="btn" onClick={() => tweak({ nudge: p().nudge + 1 })}>Coarser</button>
              </div>
              <Show when={grinder()}>
                <button type="button" class="btn" onClick={() => tweak({ grind: onDial(grinder(), dialled() ? (grinder()!.min! + grinder()!.max!) / 2 : 10), nudge: 0 })}>
                  Set a number
                </button>
              </Show>
            </>
          }
        >
          <Stepper
            label="Grind"
            by={grinder()?.step ?? 1}
            min={grinder()?.min ?? 0}
            max={grinder()?.max ?? 9999}
            digits={2}
            value={p().grind}
            onChange={(n) => tweak({ grind: onDial(grinder(), n), nudge: 0 })}
          />
          <Show when={dialled()}>
            <div class="dial">
              <input
                type="range"
                aria-label="Grind"
                min={grinder()!.min!}
                max={grinder()!.max!}
                step={grinder()!.step}
                value={p().grind!}
                onInput={(e) => tweak({ grind: onDial(grinder(), e.currentTarget.valueAsNumber), nudge: 0 })}
              />
              <span>{grinder()!.finer === 'low' ? 'Finer' : 'Coarser'} {grinder()!.min}</span>
              <span>{grinder()!.max} {grinder()!.finer === 'low' ? 'coarser' : 'finer'}</span>
            </div>
          </Show>
          <p class="explain">Finer if it tastes sour, coarser if it’s bitter.</p>
        </Show>
        <button type="button" class="text-btn center" onClick={openGrinders}>
          {grinder() ? `On the ${grinder()!.name}. Change` : 'Add your grinder'}
        </button>
      </>
    ),
  });
}

function editTemp() {
  const f = () => settings().temp === 'F';
  openSheet({
    title: 'Water temperature',
    watch: params,
    view: () => (
      <>
        <Stepper
          label="Water temperature"
          unit={`°${settings().temp}`}
          by={1}
          min={f() ? 32 : 0}
          max={f() ? 212 : 100}
          from={f() ? 200 : 93}
          digits={0}
          value={p().temp === null ? null : Math.round(f() ? toF(p().temp!) : p().temp!)}
          onChange={(n) => tweak({ temp: f() ? toC(n) : n })}
        />
        <p class="explain">Hotter pulls more flavour out, which suits light roasts. Cooler is gentler on dark ones.</p>
      </>
    ),
  });
}

/** Where these numbers came from, in a sentence. */
function Because() {
  const text = createMemo(() => {
    const s = start();
    const r = recipe();
    if (!s || !r) return '';
    if (tweaked()) return 'Changed for this cup';
    if (s.seeded) return 'From your dial-in for these beans';
    if (!s.cup) return bag() ? 'First cup with these beans, so from the recipe' : 'From the recipe';
    if (s.moved) return grinder() ? `Like your last cup, with a starting grind for the ${grinder()!.name}` : 'Like your last cup, with the recipe’s grind';
    if (s.retuned) return 'Your last cup, with the new numbers from the recipe';
    const wanted = s.cup.adjust ? suggestion(s.cup) : null;
    const change = wanted && changeText(s.cup.params, { ...wanted, ...(wanted.grind == null || s.params.grind === null ? {} : { grind: s.params.grind }) }, s.cup.fine);
    if (s.older) return `Like your cup on ${new Date(s.cup.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, when the beans were this fresh`;
    return change ? `${change}, after your last cup` : `Same as ${dayName(s.cup.at, now()).toLowerCase() === 'today' ? "today's" : 'your last'} cup`;
  });
  return (
    <p class="because">
      <span>{text()}</span>
      <Show when={tweaked()}>
        <button type="button" onClick={untweak}>Reset</button>
      </Show>
    </p>
  );
}

const Tile = (props: { label: string; value: string; wordy?: boolean; onClick: () => void }) => (
  <button type="button" class="tile" onClick={() => props.onClick()} aria-label={`${props.label} ${props.value}, change`}>
    <span>{props.label}</span>
    <strong class={{ wordy: !!props.wordy }}>{props.value}</strong>
  </button>
);

export function BrewPage() {
  const steps = createMemo(() => (recipe() && params() ? scaleSteps(recipe()!.steps, params()!.water) : []));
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
                  <Ways then={(g) => beginWith(g)} />
                </>
              }
            >
              <h2>No recipes yet</h2>
              <button type="button" class="btn primary" onClick={() => openNewRecipe((id) => patchSettings({ recipeId: id }))}>
                <Icon name="plus" /> New recipe
              </button>
            </Show>
          </div>
        }>
        <section class="card hero" data-hue={bag()?.hue ?? PLAIN} aria-label="Your next cup">
          <Show
            when={openBags().length}
            fallback={
              <div class="no-beans">
                <button type="button" class="btn" onClick={() => openNewBag((b) => pickBag(b))}>
                  <Icon name="plus" /> Add your beans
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
              {/* The switch below already says which way up. */}
              <strong>{brewer()?.brewing === 'aeropress' ? recipe()!.name.replace(/, (inverted|upright)$/, '') : recipe()!.name}</strong>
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
          <div class="tiles">
            <Tile label="Coffee" value={grams(p().dose)} onClick={editDose} />
            <Tile label={espresso() ? 'Out' : 'Water'} value={grams(p().water)} onClick={() => (espresso() ? editOut() : editWater())} />
            <Tile label="Grind" value={grindText(p(), recipe()!.grindWord)} wordy={p().grind === null} onClick={editGrind} />
            <Tile label="Temp" value={degrees(p().temp, settings().temp)} onClick={editTemp} />
          </div>
          <Show when={problems().length} fallback={<Because />}>
            <div class="trouble" role="status">
              <For each={problems()}>{(x) => <p>{x.text}</p>}</For>
              <div>
                <Show when={fixFor(problems())}>
                  {(fix) => (
                    <button type="button" class="pill" onClick={() => tweak(plain(fix()))}>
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
          <section>
            <div class="section-head">
              <h2>How it goes</h2>
              <span>{lengthOf(steps())}</span>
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
            </ol>
          </section>
          <button type="button" class="text-btn center" onClick={() => { const cup = logCup(); if (cup) openCup(cup.id, true, () => toast('Cup logged', cup.undo)); }}>
            Already brewed it? Log the cup
          </button>
        </aside>
      </Show>
    </main>
  );
}

