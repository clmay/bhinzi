// The dial-in: everything about the next cup of one coffee, pours and times included. The recipe stays as it is.
import { createMemo, createSignal, type Element, For, Show } from 'solid-js';
import { bagOf, cups, find, gearByName, plain, recipes, settings } from '../db';
import { Icon } from '../icons';
import { type Gear, grams, grindText, heatsItself, lengthOf, mentions, onDial, type Params, pastCoffees, ratio, type Recipe, roastWord, scaleSteps, standing, startFor, type Step, toC, toF, waterOf } from '../model';
import { closeSheet, openSheet } from '../nav';
import { print } from '../draft';
import { bag, brewer, dropDials, grinder, keepDials, params, pickRecipe, recipe, recipesByName, steps, titleOf, tryDials, tweak, tweaked, undoableTweak, untweak } from '../next';
import { Field, NumberInput, toast } from '../ui';
import { Swatch } from '../scene';
import { addBrewer } from './brew';
import { WayIcon } from './gear';
import { openNewRecipe, openRecipe, StepList } from './recipes';
import { beginWith } from './welcome';

export type Spot = 'dose' | 'grind' | 'temp' | 'steps';

const within = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** One way to brew the next cup. Methods, and coffees to copy from, look and work the same. */
function Way(props: { mark: Element; name: string; facts: (string | null | undefined | false)[]; about?: string; on?: boolean; pick: () => void; edit?: () => void }) {
  return (
    <div class={['pick', { on: !!props.on }]}>
      <button type="button" class="pick-main" onClick={() => props.pick()}>
        {props.mark}
        <span class="pick-text">
          <strong>{props.name}</strong>
          <Show when={props.about}>
            <span class="about">{props.about}</span>
          </Show>
          <span class="facts">
            <For each={props.facts.filter(Boolean)}>{(x) => <span>{x}</span>}</For>
          </span>
        </span>
        <Show when={props.on}>
          <Icon name="check" />
        </Show>
      </button>
      <Show when={props.edit}>
        <button type="button" class="text-btn" aria-label={`Edit ${props.name}`} onClick={() => props.edit!()}>
          Edit
        </button>
      </Show>
    </div>
  );
}

/** The numbers and pours of another coffee brewed by this method, to take over for this one. */
function PastCoffees() {
  const [text, setText] = createSignal('');
  const past = createMemo(() =>
    !recipe() ? [] : pastCoffees(cups(), recipe()!, bag()).map((c) => {
      const b = bagOf(c);
      const s = standing(c, recipe()!, grinder(), brewer()?.brewing);
      return { c, s, about: [c.roaster, b?.origin, b?.process.toLowerCase(), b && b.roast !== null && `${roastWord(b.roast)} roast`, b?.notes.join(', ')].filter(Boolean) as string[] };
    }),
  );
  const found = () => past().filter((x) => mentions([x.c.coffee, ...x.about], text()));
  return (
    <Show when={past().length}>
      <h2 class="or">Or like another coffee</h2>
      <Show when={past().length > 5}>
        <div class="search">
          <Icon name="search" size={20} />
          <input type="text" aria-label="Search your past beans" placeholder="Name, roaster, origin, process…" value={text()} autocomplete="off" autocapitalize="off" spellcheck={false} onInput={(e) => setText(e.currentTarget.value)} />
        </div>
      </Show>
      <For each={found()} fallback={<p class="lead">No coffee you’ve brewed this way matches that.</p>}>
        {(x) => <Way mark={<Swatch hue={x.c.hue} />} name={x.c.coffee} about={x.about.join(' · ')} facts={numbers(x.s.params)} pick={() => take(x.c.coffee, x.s.params, x.s.steps ?? recipe()!.steps)} />}
      </For>
    </Show>
  );
}

const numbers = (x: Params) => [grams(x.dose), grams(x.water), x.grind === null ? grindText(x, recipe()?.grindWord ?? '') : `Grind ${grindText(x, '')}`];

function take(name: string, to: Params, its: Step[]) {
  const undo = undoableTweak(() => tweak(plain(to), scaleSteps(plain(its), to.water)));
  closeSheet(() => toast(`Starting from ${name}`, undo));
}

const MethodRow = (props: { recipe: Recipe; pick: () => void; edit?: () => void }) => (
  <Way
    mark={<WayIcon brewing={find<Gear>('gear', props.recipe.brewerId)?.brewing ?? 'other'} />}
    name={titleOf(props.recipe)}
    facts={[grams(props.recipe.dose), grams(waterOf(props.recipe.steps)), lengthOf(props.recipe.steps)]}
    on={recipe()?.id === props.recipe.id}
    pick={props.pick}
    edit={props.edit}
  />
);

/** What to brew with. Every recipe is here, and every brewer that hasn't got one yet: whatever they own can be brewed with. */
export function pickMethod() {
  const bare = () => gearByName('brewer').filter((g) => !recipes().some((r) => r.brewerId === g.id));
  openSheet({
    title: 'Which method?',
    view: () => (
      <div class="picks">
        <For each={recipesByName()}>{(r) => <MethodRow recipe={r} pick={() => { pickRecipe(r.id); closeSheet(); }} edit={() => openRecipe(r.id)} />}</For>
        <For each={bare()}>
          {(g) => <Way mark={<WayIcon brewing={g.brewing} />} name={g.name} facts={['Not brewed with yet']} pick={() => { beginWith(g); closeSheet(); }} />}
        </For>
        <div class="pair">
          <button type="button" class="btn" onClick={() => closeSheet(addBrewer)}>
            <Icon name="plus" size={20} /> Add a brewer
          </button>
          <button type="button" class="btn" onClick={() => closeSheet(() => openNewRecipe(pickRecipe))}>
            <Icon name="plus" size={20} /> Add a method
          </button>
        </div>
      </div>
    ),
  });
}

/**
 * From the dial-in: other numbers to begin with, for the brewer in use. Which brewer that is gets chosen on the card; what
 * was done with another one says nothing about this one. Only tried until the dial-in is saved.
 */
function openStartFrom() {
  const pick = (r: Recipe) => {
    // The one in use, picked again: back to what a coffee nobody has brewed yet would get.
    if (r.id === recipe()?.id) return take('the method', startFor(null, { ...r, seeds: [] }, [], Date.now(), grinder(), brewer()?.brewing).params, r.steps);
    const undo = undoableTweak(() => pickRecipe(r.id));
    closeSheet(() => toast(`Starting from ${titleOf(r)}`, undo));
  };
  openSheet({
    title: 'Start from',
    view: () => (
      <div class="picks">
        <For each={recipesByName().filter((r) => r.id === recipe()?.id || (r.brewerId !== null && r.brewerId === recipe()?.brewerId))}>{(r) => <MethodRow recipe={r} pick={() => pick(r)} />}</For>
        <PastCoffees />
      </div>
    ),
  });
}

/** `at`: what was tapped, ready to be typed over. */
export function openDialIn(at?: Spot) {
  if (!params() || !recipe()) return;
  const p = () => params()!;
  const fahrenheit = () => settings().temp === 'F';
  tryDials();
  const now = () => print([recipe()?.id, params(), steps()]);
  const was = now();
  openSheet({
    title: 'Dial in',
    form: {
      changed: () => now() !== was,
      save: () => {
        const undo = keepDials();
        return () => toast('Saved', undo);
      },
    },
    onClose: dropDials,
    view: () => (
      <Show when={params() && recipe()}>
        <p class="lead">
          {bag() ? `For ${bag()!.name}, from its next cup on.` : 'For your next cup.'} The method, {titleOf(recipe()!)}, stays as it is.
        </p>
        <button type="button" class="btn" onClick={openStartFrom}>
          <Icon name="swap" size={20} /> Start from another coffee or method
        </button>
        <div class="grid">
          <Field label="Coffee">{(f) => <NumberInput id={f} unit="g" by={0.5} focus={at === 'dose'} value={p().dose} onChange={(n) => n && tweak({ dose: within(n, 0.5, 200) })} />}</Field>
          <Field label="Grind">
            {(f) => (
              <NumberInput
                id={f}
                by={grinder()?.step ?? 1}
                digits={2}
                focus={at === 'grind'}
                value={p().grind}
                placeholder={grindText({ grind: null, nudge: p().nudge }, recipe()!.grindWord)}
                onChange={(n) => (n !== null ? tweak({ grind: onDial(grinder(), n), nudge: 0 }) : !grinder() && tweak({ grind: null }))}
              />
            )}
          </Field>
          <Show when={p().temp !== null || !heatsItself(brewer()?.brewing)}>
            <Field label="Temp">
              {(f) => (
                <NumberInput
                  id={f}
                  unit={`°${settings().temp}`}
                  by={1}
                  digits={0}
                  focus={at === 'temp'}
                  value={p().temp === null ? null : fahrenheit() ? toF(p().temp!) : p().temp}
                  onChange={(n) => n !== null && tweak({ temp: fahrenheit() ? toC(within(n, 32, 212)) : within(n, 0, 100) })}
                />
              )}
            </Field>
          </Show>
        </div>
        <div class="section-head" ref={(el) => at === 'steps' && setTimeout(() => el.scrollIntoView({ block: 'start' }))}>
          <h2>Steps</h2>
          <span>{[grams(p().water), ratio(p()), lengthOf(steps())].filter(Boolean).join(' · ')}</span>
        </div>
        <StepList
          steps={steps()}
          brewing={brewer()?.brewing}
          change={(fn) => {
            const its = fn(plain(steps()));
            tweak({ water: waterOf(its) }, its);
          }}
        />
        <Show when={tweaked()}>
          <button type="button" class="btn" onClick={untweak}>
            <Icon name="undo" size={20} /> Reset to suggested
          </button>
        </Show>
      </Show>
    ),
  });
}
