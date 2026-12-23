// First run: how do you brew, which one is it, and the first cup is ready.
import { For } from 'solid-js';
import { patchSettings } from '../db';
import type { Gear } from '../model';
import { recipeFor, usualFor } from '../presets';
import { grinder } from '../next';
import { loadSample } from '../sample';
import { Cloth } from '../scene';
import { toast, Wordmark } from '../ui';
import { askForTheRest, openGearSearch, WAYS, WayIcon } from './gear';
import { KeepCard } from './keep';
import { addRecipe } from './recipes';
import { RestoreButton } from './settings';

/** A brewer's first recipe, chosen for the next cup. */
export const beginWith = (g: Gear) => patchSettings({ recipeId: addRecipe(recipeFor(g, usualFor(g), grinder()?.id ?? null)) });

export const Ways = (props: { then: (g: Gear) => void }) => (
  <div class="ways">
    <For each={WAYS}>
      {(w) => (
        <button type="button" class="card way-card" onClick={() => openGearSearch('brewer', props.then, { brewing: w.brewing, title: w.brewing === 'other' ? 'What is it called?' : `Which ${w.label.replace(/^[^A]/, (c) => c.toLowerCase())}?` })}>
          <WayIcon brewing={w.brewing} />
          <strong>{w.label}</strong>
          <small>{w.like}</small>
        </button>
      )}
    </For>
  </div>
);

export const WelcomePage = () => (
  <main class="welcome">
    <Cloth class="border" />
    <div class="welcome-top">
      <Wordmark />
      <h1>How do you brew?</h1>
      <p class="lead">Start with one. You can add the others later.</p>
    </div>
    <Ways
      then={(g) => {
        beginWith(g);
        askForTheRest();
      }}
    />
    <KeepCard />
    <div class="welcome-more">
      <button type="button" class="btn" onClick={() => { loadSample(); toast('Sample data added. Clear it in Settings'); }}>
        Look around with sample data
      </button>
      <RestoreButton label="I have a backup" class="text-btn center" />
    </div>
  </main>
);
