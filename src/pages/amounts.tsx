// Which method to brew by, and what's different about it for this coffee.
import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';
import { find, gearByName, recipes, settings } from '../db';
import { Icon } from '../icons';
import { degrees, type Gear, grams, grindText, heatsItself, lengthOf, onDial, poured, poursIn, ratio, type Recipe, stepName, type Step, waterOf } from '../model';
import { closeSheet, openSheet } from '../nav';
import { print } from '../draft';
import { brewer, dropDials, estimated, grinder, keepDials, own, params, pickRecipe, recipe, recipesByName, steps, titleOf, tryDials, tweak } from '../next';
import { coffee, DoseInput, Field, NumberInput, Pick, TempInput, toast } from '../ui';
import { addBrewer } from './brew';
import { WayIcon } from './gear';
import { openNewRecipe, openRecipe } from './recipes';
import { beginWith } from './welcome';

export type Spot = 'dose' | 'water' | 'grind' | 'temp';

/** "15 g", "250 g", "3:00" */
export const methodFacts = (r: Pick<Recipe, 'dose' | 'steps'>) => [coffee(r.dose), grams(waterOf(r.steps)), lengthOf(r.steps)];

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
              facts={methodFacts(r)}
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

/** Each pour, by its step's name. With only one, it's simply the water. */
export function Pours(props: { steps: Step[]; espresso?: boolean; focus?: boolean; onPour: (step: number, amount: number) => void; beneath?: (step: number, label: string) => JSX.Element }) {
  const all = () => poursIn(props.steps);
  const label = (i: number) => (all().length > 1 ? stepName(props.steps[i], i) : props.espresso ? 'Out' : 'Water');
  return (
    <For each={all()}>
      {(i) => (
        <div class="own">
          <Field label={label(i)}>
            {(f) => <NumberInput id={f} unit="g" focus={props.focus && all().length === 1} value={poured(props.steps, i)} onChange={(n) => n && props.onPour(i, n)} />}
          </Field>
          {props.beneath?.(i, label(i))}
        </div>
      )}
    </For>
  );
}

/** The next cup of this coffee. `at`: what was tapped, ready to be typed over. */
export function openAmounts(at?: Spot) {
  if (!params() || !recipe()) return;
  const p = () => params()!;
  tryDials();
  const now = () => print([params(), steps()]);
  const was = now();
  /** Gives a number back to the method, once it's this coffee's own. */
  const Back = (props: { what: string; to: string; when: boolean; go: () => void }) => (
    <Show when={props.when}>
      <button type="button" class="text-btn small" aria-label={`${props.what}, back to ${props.to}`} onClick={() => props.go()}>
        Back to {props.to}
      </button>
    </Show>
  );
  openSheet({
    title: 'Next cup',
    form: {
      changed: () => now() !== was,
      save: () => {
        const undo = keepDials();
        return () => toast('Saved', undo);
      },
    },
    onClose: dropDials,
    view: () => (
      <Show when={params() && recipe() && own()}>
        <div class="grid">
          <div class="own">
            <Field label="Coffee">{(f) => <DoseInput id={f} focus={at === 'dose'} value={p().dose} onChange={(dose) => tweak({ dose })} />}</Field>
            <Back what="Coffee" to={coffee(own()!.dose)} when={p().dose !== own()!.dose} go={() => tweak({ dose: own()!.dose })} />
          </div>
          <div class="own">
            <Field label={estimated() ? 'Grind, est.' : 'Grind'}>
              {(f) => (
                <NumberInput
                  id={f}
                  by={grinder()?.step ?? 1}
                  digits={2}
                  focus={at === 'grind'}
                  value={p().grind}
                  placeholder={grindText({ grind: null, nudge: p().nudge }, recipe()!.grindWord)}
                  onChange={(n) => (n !== null ? tweak({ grind: onDial(grinder(), n) }) : !grinder() && tweak({ grind: undefined }))}
                />
              )}
            </Field>
            <Back what="Grind" to={grindText(own()!, recipe()!.grindWord)} when={p().grind !== own()!.grind || !!p().nudge} go={() => tweak({ grind: undefined })} />
          </div>
          <Show when={p().temp !== null || !heatsItself(brewer()?.brewing)}>
            <div class="own">
              <Field label="Temp">
                {(f) => <TempInput id={f} focus={at === 'temp'} value={p().temp} onChange={(temp) => temp !== null && tweak({ temp })} />}
              </Field>
              <Back what="Temp" to={degrees(own()!.temp, settings().temp)} when={own()!.temp !== null && p().temp !== own()!.temp} go={() => tweak({ temp: own()!.temp! })} />
            </div>
          </Show>
        </div>
        <div class="grid">
          <Pours
            steps={steps()}
            espresso={brewer()?.brewing === 'espresso'}
            focus={at === 'water'}
            onPour={(i, amount) => tweak({ pours: { [steps()[i].id!]: amount } })}
            beneath={(i, label) => {
              const usual = () => poured(recipe()!.steps, i) ?? 0;
              return <Back what={label} to={grams(usual())} when={poured(steps(), i) !== usual()} go={() => tweak({ pours: { [steps()[i].id!]: usual() } })} />;
            }}
          />
        </div>
        <p class="hint">{grams(p().water)} · {ratio(p())}</p>
      </Show>
    ),
  });
}
