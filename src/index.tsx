import '@fontsource-variable/bricolage-grotesque/standard.css';
import { render } from '@solidjs/web';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { openDisk, recipes, settings, startDb } from './db';
import { startNav } from './nav';
import { bag } from './next';
import { sceneFor } from './origin';
import { loadScene } from './scenes';
import { startKeep } from './keep';
import { addSample } from './pages/welcome';
import { wanted } from './sample';
import './styles.css';
import { startClock, tintBrowser, toast } from './ui';

startNav();
startClock();
startKeep();
void startDb(openDisk).then(() => {
  // Set up before there was a sample shelf: give them one, once.
  if (recipes().length && !settings().live && wanted()) addSample();
});
const update = registerSW({ immediate: true, onNeedRefresh: () => toast('A new Bhinzi is ready', () => void update(true), 'Update') });

render(() => <App />, document.getElementById('root')!);
tintBrowser();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', tintBrowser);
// The brew screen's drawings, fetched once everything else is up.
setTimeout(() => {
  // Only a head start: both are asked for again when they're needed.
  void import('./world').catch(() => {});
  void loadScene(sceneFor(bag()?.origin ?? '')).catch(() => {});
}, 1500);
