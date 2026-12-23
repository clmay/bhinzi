// First run: one question, then the first cup.
import { patchSettings } from '../db';
import { Wordmark } from '../ui';
import { Cloth } from '../scene';
import { KeepCard } from './keep';
import { addRecipe, Presets } from './recipes';
import { RestoreButton } from './settings';

export const WelcomePage = () => (
  <main class="welcome first">
    <Cloth class="border" />
    <div class="welcome-top">
      <Wordmark />
      <h1>What do you brew with?</h1>
      <p class="lead">Pick one and you're ready to make a cup.</p>
    </div>
    <div class="picks">
      <Presets icon="right" pick={(r) => patchSettings({ recipeId: addRecipe(r) })} />
    </div>
    <KeepCard />
    <RestoreButton label="I have a backup" class="text-btn center" />
  </main>
);
