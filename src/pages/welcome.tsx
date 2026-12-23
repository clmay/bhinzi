// First run: one question, then the first cup.
import { For } from 'solid-js';
import { patchSettings } from '../db';
import { Icon } from '../icons';
import { PRESETS } from '../presets';
import { Wordmark } from '../ui';
import { addRecipe } from './recipes';
import { RestoreButton } from './settings';

export const WelcomePage = () => (
  <main class="welcome">
    <div class="welcome-top">
      <Wordmark />
      <h1>What do you brew with?</h1>
      <p class="lead">Pick one and you're ready to make a cup.</p>
    </div>
    <div class="picks">
      <For each={PRESETS}>
        {(p) => (
          <button type="button" class="pick" onClick={() => patchSettings({ recipeId: addRecipe(p.recipe) })}>
            <span class="pick-text">
              <strong>{p.recipe.name}</strong>
              <span class="facts">{p.blurb}</span>
            </span>
            <Icon name="right" />
          </button>
        )}
      </For>
    </div>
    <RestoreButton label="I have a backup" class="text-btn center" />
  </main>
);
