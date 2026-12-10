import { render } from '@solidjs/web';
import { registerSW } from 'virtual:pwa-register';
import App from './app';
import { idbPersistence } from './db/idb';
import { initDb } from './db/store';
import './styles.css';

void idbPersistence().then(initDb);
// Service workers don't apply inside the Tauri shell, which ships the app itself.
if (!('__TAURI_INTERNALS__' in window)) registerSW({ immediate: true });

render(() => <App />, document.getElementById('root')!);
