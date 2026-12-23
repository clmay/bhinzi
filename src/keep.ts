// Will this device keep the data? A private window never does; an installed app does.
import { createSignal } from 'solid-js';
import { type Here, whereAmI } from './install';

export const installed = () =>
  // Firefox's app windows on Windows call themselves minimal-ui.
  ['standalone', 'minimal-ui', 'window-controls-overlay'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || (navigator as { standalone?: boolean }).standalone === true;

/** Private windows refuse the browser's private file storage; that refusal is the tell. (Chrome's don't, so there it stays unknown.) */
const [forgetful, setForgetful] = createSignal(false);
export { forgetful };

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
const [installer, setInstaller] = createSignal<InstallEvent | null>(null);
export { installer };

export function startKeep() {
  void (navigator as { brave?: { isBrave(): Promise<boolean> } }).brave?.isBrave().then(setBrave);
  navigator.storage?.getDirectory?.().catch(() => setForgetful(true));
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setInstaller(() => e as InstallEvent);
  });
  window.addEventListener('appinstalled', () => setInstaller(null));
}

/** Ask the browser not to clear this under pressure. Firefox puts up a question, so only once there is a cup to keep. */
export function askToKeep() {
  if (!forgetful()) void navigator.storage?.persist?.().catch(() => {});
}

const [brave, setBrave] = createSignal(false);
export const here = (): Here => whereAmI(navigator.userAgent, navigator.maxTouchPoints, brave());
export const onPhone = () => ['iphone', 'ipad', 'android'].includes(here().system);
