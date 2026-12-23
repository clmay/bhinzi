import '@fontsource-variable/bricolage-grotesque/standard.css';
import { render } from '@solidjs/web';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { openDisk, startDb } from './db';
import { startNav } from './nav';
import { startKeep } from './keep';
import './styles.css';
import { startClock, tintBrowser, toast } from './ui';

startNav();
startClock();
startKeep();
void startDb(openDisk);
const update = registerSW({ immediate: true, onNeedRefresh: () => toast('A new Bhinzi is ready', () => void update(true), 'Update') });

render(() => <App />, document.getElementById('root')!);
tintBrowser();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', tintBrowser);
// The brew screen's drawings, fetched once everything else is up.
setTimeout(() => void import('./world'), 1500);
