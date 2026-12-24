// First run: what they brew with, one or several, and the first cup is ready.
import { For, Show } from 'solid-js';
import { eraseSample, gear, patch, patchSettings, recipes, remove, undoable } from '../db';
import { Icon } from '../icons';
import { type Gear, heatsItself } from '../model';
import { recipeFor, usualFor } from '../presets';
import { grinder } from '../next';
import { loadSample, wanted } from '../sample';
import { Cloth } from '../scene';
import { ask, toast, Wordmark } from '../ui';
import { askForTheRest, openGearSearch, WAYS, WayIcon } from './gear';
import { KeepCard } from './keep';
import { addRecipe } from './recipes';
import { RestoreButton } from './settings';

/** A brewer's first recipe, chosen for the next cup. Every brewer gets one, so it can be brewed with at once. */
export function beginWith(g: Gear) {
  patchSettings({ recipeId: addRecipe(recipeFor(g, usualFor(g), grinder()?.id ?? null)) });
  setTimeout(() => window.scrollTo(0, 0));
}

const titleOf = (w: (typeof WAYS)[number]) => `Which ${w.label.replace(/^[^A]/, (c) => c.toLowerCase())}?`;

/** An AeroPress is used one way up or the other, and its owner knows which. Without an answer it's back to the search. */
export function whichWayUp(g: Gear, undo: () => void, again: () => void, then: (g: Gear) => void) {
  if (g.brewing !== 'aeropress') return then(g);
  const stand = (inverted: boolean) => () => {
    patch<Gear>(g.id, { inverted });
    then({ ...g, inverted });
  };
  ask(
    'Which way up?',
    '',
    [
      { label: 'Upright', sub: 'The original way, standing on the cup', run: stand(false) },
      { label: 'Inverted', sub: 'Upside down, then flipped onto the cup', run: stand(true) },
    ],
    'Back',
    () => {
      undo();
      again();
    },
  );
}

export const Ways = (props: { then: (g: Gear, undo: () => void, again: () => void) => void }) => (
  <div class="ways">
    <For each={WAYS}>
      {(w) => (
        <button type="button" class="card way-card" onClick={() => {
            // oxlint-disable-next-line solid/reactivity -- only ever called from a tap
            const search = () => openGearSearch('brewer', (g, undo) => props.then(g, undo, search), { brewing: w.brewing, title: titleOf(w) });
            search();
          }}>
          <WayIcon brewing={w.brewing} />
          <strong>{w.label}</strong>
          <small>{w.like}</small>
        </button>
      )}
    </For>
  </div>
);

export function addSample() {
  loadSample();
  toast('Sample beans and cups added', eraseSample, 'Clear');
}

/** Setup is done: a recipe for each brewer, the first one picked up next, then what else they own. */
function finish() {
  const mine = gear('brewer');
  const undo = undoable(() => {
    for (const g of mine) beginWith(g);
    patchSettings({ welcomed: true, recipeId: recipes().find((r) => r.brewerId === mine[0].id)?.id ?? null });
  });
  askForTheRest(undo, mine.every((g) => heatsItself(g.brewing)), () => {
    // While this is a prototype there should be something to play with.
    if (wanted()) addSample();
  });
}

export const WelcomePage = () => (
  <main class={['welcome', { picked: gear('brewer').length > 0 }]}>
    <Cloth class="border" />
    <div class="welcome-top">
      <Wordmark />
      <h1>How do you brew?</h1>
      <p class="lead">Pick each one you use.</p>
    </div>
    <Ways then={(g, undo, again) => whichWayUp(g, undo, again, () => {})} />
    <Show
      when={gear('brewer').length}
      fallback={
        <>
          <KeepCard />
          <div class="welcome-more">
            <button type="button" class="btn" onClick={() => { loadSample(); setTimeout(() => window.scrollTo(0, 0)); toast('Sample data added. Clear it in Settings'); }}>
              Look around with sample data
            </button>
            <RestoreButton label="I have a backup" class="text-btn center" />
          </div>
        </>
      }
    >
      <div class="welcome-bar">
        <div class="chips">
          <For each={gear('brewer')}>
            {(g) => (
              <button type="button" class="chip on" aria-label={`Remove ${g.name}`} onClick={() => remove(g.id)}>
                {g.name}{g.brewing === 'aeropress' && g.inverted ? ', inverted' : ''}
                <Icon name="x" size={14} />
              </button>
            )}
          </For>
        </div>
        <button type="button" class="btn primary" onClick={finish}>
          {gear('brewer').length > 1 ? 'That’s all of them' : 'That’s the one'}
        </button>
      </div>
    </Show>
  </main>
);
