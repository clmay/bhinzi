// The dial-in: everything about the next cup of one coffee, pours and times included. The recipe stays as it is.
import { createMemo, createSignal, For, Show } from 'solid-js';
import { bagOf, cups, plain, settings } from '../db';
import { Icon } from '../icons';
import { grams, grindText, heatsItself, lengthOf, mentions, onDial, type Params, pastCoffees, ratio, roastWord, scaleSteps, standing, startFor, type Step, toC, toF, waterOf } from '../model';
import { closeSheet, openSheet } from '../nav';
import { print } from '../draft';
import { bag, brewer, dropDials, grinder, keepDials, params, recipe, steps, titleOf, tryDials, tweak, tweaked, undoableTweak, untweak } from '../next';
import { Beans, Field, NumberInput, toast } from '../ui';
import { StepList } from './recipes';

export type Spot = 'dose' | 'grind' | 'temp' | 'steps';

const within = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Take over the numbers and pours of a coffee brewed before, or the recipe's own. */
export function openStartFrom() {
  if (!recipe()) return;
  const [text, setText] = createSignal('');
  const past = createMemo(() =>
    pastCoffees(cups(), recipe()!, bag()).map((c) => {
      const b = bagOf(c);
      const s = standing(c, recipe()!, grinder(), brewer()?.brewing);
      return { c, s, about: [c.roaster, b?.origin, b?.process.toLowerCase(), b && b.roast !== null && `${roastWord(b.roast)} roast`, b?.notes.join(', ')].filter(Boolean) as string[] };
    }),
  );
  const found = () => past().filter((x) => mentions([x.c.coffee, ...x.about], text()));
  const take = (name: string, to: Params, its: Step[]) => {
    const undo = undoableTweak(() => tweak(plain(to), scaleSteps(plain(its), to.water)));
    closeSheet(() => toast(`Starting from ${name}`, undo));
  };
  const numbers = (x: Params) => `${grams(x.dose)}, ${grams(x.water)}, ${x.grind === null ? grindText(x, recipe()!.grindWord).toLowerCase() : `grind ${grindText(x, '')}`}`;
  /** What a coffee nobody has brewed yet would get. */
  const base = () => startFor(null, { ...recipe()!, seeds: [] }, [], Date.now(), grinder(), brewer()?.brewing).params;
  openSheet({
    title: 'Start from',
    done: 'Cancel',
    tall: true,
    view: () => (
      <div class="finder">
        <Show when={past().length}>
          <div class="search">
            <Icon name="search" size={20} />
            <input type="text" aria-label="Search your past beans" placeholder="Name, roaster, origin, process…" value={text()} autocomplete="off" autocapitalize="off" spellcheck={false} onInput={(e) => setText(e.currentTarget.value)} />
          </div>
        </Show>
        <div class="results">
          <Show when={!text().trim()}>
            <button type="button" class="result" onClick={() => take('the method', base(), recipe()!.steps)}>
              <span>
                <strong>The method</strong>
                <small>{titleOf(recipe()!)}</small>
                <small>{numbers(base())}</small>
              </span>
            </button>
          </Show>
          <For each={found()}>
            {(x) => (
              <button type="button" class="result" onClick={() => take(x.c.coffee, x.s.params, x.s.steps ?? recipe()!.steps)}>
                <span>
                  <strong>{x.c.coffee}</strong>
                  <small>{x.about.join(' · ')}</small>
                  <small>{numbers(x.s.params)}</small>
                </span>
                <Show when={x.c.rating}>
                  <Beans value={x.c.rating} />
                </Show>
              </button>
            )}
          </For>
          <Show when={!found().length && text().trim()}>
            <p class="lead">No coffee you’ve brewed this way matches that.</p>
          </Show>
          <Show when={!past().length}>
            <p class="lead">Other coffees show up here once you’ve brewed them this way.</p>
          </Show>
        </div>
      </div>
    ),
  });
}

/** `at`: what was tapped, ready to be typed over. */
export function openDialIn(at: Spot) {
  if (!params() || !recipe()) return;
  const p = () => params()!;
  const fahrenheit = () => settings().temp === 'F';
  tryDials();
  const now = () => print([params(), steps()]);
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
          <Icon name="search" size={20} /> Start from another coffee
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
        <Show when={tweaked()}>
          <button type="button" class="btn" onClick={untweak}>
            <Icon name="undo" size={20} /> Reset to suggested
          </button>
        </Show>
      </Show>
    ),
  });
}
