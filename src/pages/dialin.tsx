// The two choices behind every cup. The method: its steps. The dial-in: its coffee, water, grind, and temperature.
import { createMemo, createSignal, For, Show } from 'solid-js';
import { cups, find, gearByName, recipes, undoable } from '../db';
import { Icon } from '../icons';
import { type Gear, grams, grindText, heatsItself, lengthOf, mentions, onDial, type Params, pastCoffees, plural, ratio, type Recipe, standing } from '../model';
import { closeSheet, openSheet } from '../nav';
import { print } from '../draft';
import { aboutCoffee, bag, brewer, defaults, dropDials, estimated, grinder, keepDials, last, params, pickRecipe, recipe, recipesByName, source, titleOf, tryDials, tweak, useCoffee, useDefaults, useLast } from '../next';
import { coffee, DoseInput, Field, NumberInput, Pick, TempInput, toast } from '../ui';
import { Swatch } from '../scene';
import { addBrewer } from './brew';
import { WayIcon } from './gear';
import { openNewRecipe, openRecipe } from './recipes';
import { beginWith } from './welcome';

export type Spot = 'dose' | 'water' | 'grind' | 'temp';

/** "4 steps", "2:00+" */
export const stepFacts = (r: Pick<Recipe, 'steps'>) => [plural(r.steps.length, 'step'), lengthOf(r.steps)];

/** Every recipe is here, and every brewer that hasn't got one yet: whatever they own can be brewed with. */
export function pickMethod() {
  const bare = () => gearByName('brewer').filter((g) => !recipes().some((r) => r.brewerId === g.id));
  openSheet({
    title: 'Method',
    view: () => (
      <div class="picks">
        <For each={recipesByName()}>
          {(r) => (
            <Pick
              mark={<WayIcon brewing={find<Gear>('gear', r.brewerId)?.brewing ?? 'other'} />}
              name={titleOf(r)}
              facts={stepFacts(r)}
              on={recipe()?.id === r.id}
              pick={() => { pickRecipe(r.id); closeSheet(); }}
              edit={() => openRecipe(r.id)}
            />
          )}
        </For>
        <For each={bare()}>
          {(g) => <Pick mark={<WayIcon brewing={g.brewing} />} name={g.name} pick={() => { beginWith(g); closeSheet(); }} />}
        </For>
        <div class="pair">
          <button type="button" class="btn" onClick={() => closeSheet(() => addBrewer())}>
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

const numbers = (x: Params) => [coffee(x.dose), grams(x.water), x.grind === null ? grindText(x, recipe()?.grindWord ?? '') : `Grind ${grindText(x, '')}`];

/** Whose numbers to brew with: this coffee's last cup, the method's defaults, or those of another coffee from the same brewer. */
export function pickDialIn() {
  const [text, setText] = createSignal('');
  const past = createMemo(() =>
    !recipe() ? [] : pastCoffees(cups(), recipe()!, bag()).map((c) => ({ c, to: standing(c, recipe()!, grinder(), brewer()?.brewing).params, about: aboutCoffee(c) })),
  );
  const found = () => past().filter((x) => mentions([x.c.coffee, ...x.about], text()));
  const own = () => !!last()?.cup || !!last()?.seeded;
  const pick = (name: string, use: () => void) => () => {
    const undo = undoable(use);
    closeSheet(() => toast(`Dial-in: ${name}`, undo));
  };
  const from = () => { const s = source(); return typeof s === 'object' ? s.coffee : null; };
  openSheet({
    title: 'Dial-in',
    view: () => (
      <Show when={recipe() && defaults()}>
        <div class="picks">
          <Show when={own()}>
            <Pick name={last()!.cup ? 'Last cup' : 'Saved dial-in'} facts={numbers(last()!.params)} on={source() === 'last' || source() === 'kept'} pick={pick(last()!.cup ? 'Last cup' : 'Saved dial-in', useLast)} />
          </Show>
          <Pick name="Method defaults" facts={numbers(defaults()!.params)} on={source() === 'defaults'} pick={pick('Method defaults', own() ? useDefaults : useLast)} />
          <Show when={past().length > 5}>
            <div class="search">
              <Icon name="search" size={20} />
              <input type="text" aria-label="Search your past beans" placeholder="Name, roaster, origin, process…" value={text()} autocomplete="off" autocapitalize="off" spellcheck={false} onInput={(e) => setText(e.currentTarget.value)} />
            </div>
          </Show>
          <For each={found()} fallback={<Show when={text()}><p class="lead">No matches</p></Show>}>
            {(x) => <Pick mark={<Swatch hue={x.c.hue} />} name={x.c.coffee} about={x.about.join(' · ')} facts={numbers(x.to)} on={from() === x.c.coffee} pick={pick(x.c.coffee, () => useCoffee(x.c.coffee, x.to))} />}
          </For>
        </div>
      </Show>
    ),
  });
}

/** `at`: what was tapped, ready to be typed over. */
export function openDialIn(at?: Spot) {
  if (!params() || !recipe()) return;
  const p = () => params()!;
  tryDials();
  const now = () => print([params()]);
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
        <div class="grid">
          <Field label="Coffee">{(f) => <DoseInput id={f} focus={at === 'dose'} value={p().dose} onChange={(dose) => tweak({ dose })} />}</Field>
          <Field label={brewer()?.brewing === 'espresso' ? 'Out' : 'Water'}>
            {(f) => <NumberInput id={f} unit="g" focus={at === 'water'} value={p().water} onChange={(water) => water && tweak({ water })} />}
          </Field>
          <Field label={estimated() ? 'Grind, est.' : 'Grind'}>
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
              {(f) => <TempInput id={f} focus={at === 'temp'} value={p().temp} onChange={(temp) => temp !== null && tweak({ temp })} />}
            </Field>
          </Show>
        </div>
        <p class="hint">Ratio {ratio(p())}</p>
      </Show>
    ),
  });
}
