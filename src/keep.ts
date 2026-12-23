// Will this device keep the data? A private window never does; an app on the home screen has storage of its own.
import { createSignal } from 'solid-js';

export const installed = () =>
  matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Private windows refuse the browser's private file storage; that refusal is the tell. (Chrome's don't, so there it stays unknown.) */
const [forgetful, setForgetful] = createSignal(false);
export { forgetful };

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
const [installer, setInstaller] = createSignal<InstallEvent | null>(null);
export { installer };

export function startKeep() {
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

export type Device = 'ios' | 'android' | 'desktop';
export const device = (): Device =>
  /android/i.test(navigator.userAgent) ? 'android' : /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : 'desktop';
