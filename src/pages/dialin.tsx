// The dial-in: everything about the next cup of one coffee, pours and times included. The recipe stays as it is.
import { Show } from 'solid-js';
import { plain, settings } from '../db';
import { Icon } from '../icons';
import { grams, grindText, heatsItself, lengthOf, onDial, ratio, sameSteps, toC, toF, waterOf } from '../model';
import { openSheet } from '../nav';
import { bag, brewer, grinder, params, recipe, steps, tweak, tweaked, untweak } from '../next';
import { Field, NumberInput } from '../ui';
import { StepList } from './recipes';

export type Spot = 'dose' | 'grind' | 'temp' | 'steps';

const within = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** `at`: what was tapped, ready to be typed over. */
export function openDialIn(at: Spot) {
  if (!params() || !recipe()) return;
  const p = () => params()!;
  const fahrenheit = () => settings().temp === 'F';
  /** A grind in the recipe only counts on the grinder it's for. Without one, the coffee's own stays. */
  const grindOf = () => (recipe()!.grind !== null && recipe()!.grinderId === (grinder()?.id ?? null) ? { grind: recipe()!.grind, nudge: 0 } : {});
  const likeRecipe = () => {
    const r = recipe()!;
    const { grind = p().grind } = grindOf();
    return p().dose === r.dose && p().temp === r.temp && p().grind === grind && sameSteps(steps(), r.steps);
  };
  const asRecipe = () => {
    const r = plain(recipe()!);
    tweak({ dose: r.dose, temp: r.temp, water: waterOf(r.steps), ...grindOf() }, r.steps);
  };
  openSheet({
    title: 'Dial in',
    watch: () => [params(), steps()],
    view: () => (
      <Show when={params() && recipe()}>
        <p class="lead">
          {bag() ? `For ${bag()!.name}, from its next cup on.` : 'For your next cup.'} The recipe, {recipe()!.name}, stays as it is.
        </p>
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
            <Field label="Water temp">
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
          <span>{[grams(p().water), ratio(p()), lengthOf(steps())].filter(Boolean).join(', ')}</span>
        </div>
        <StepList
          steps={steps()}
          brewing={brewer()?.brewing}
          change={(fn) => {
            const its = fn(plain(steps()));
            tweak({ water: waterOf(its) }, its);
          }}
        />
        <Show when={!likeRecipe()}>
          <button type="button" class="btn" onClick={asRecipe}>
            <Icon name="swap" size={20} /> Use the recipe’s numbers
          </button>
        </Show>
        <Show when={tweaked()}>
          <button type="button" class="btn" onClick={untweak}>
            <Icon name="undo" size={20} /> Undo these changes
          </button>
        </Show>
      </Show>
    ),
  });
}
