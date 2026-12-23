import '@fontsource-variable/bricolage-grotesque/standard.css';
import { render } from '@solidjs/web';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { openDisk, startDb } from './db';
import { startNav } from './nav';
import { inTauri } from './platform';
import './styles.css';
import { startClock } from './ui';

startNav();
startClock();
void startDb(openDisk);
// The desktop shell ships the app itself; only the web needs a service worker.
if (!inTauri()) registerSW({ immediate: true });

render(() => <App />, document.getElementById('root')!);
