// Help for keeping the data: what to do when this window won't, and how to put the app on the home screen.
import { createSignal, For, Show } from 'solid-js';
import { bags, cups } from '../db';
import { Icon } from '../icons';
import { type Device, device, forgetful, installed, installer } from '../keep';
import { closeSheet, openSheet } from '../nav';
import { Bean } from '../scene';
import { backUp } from './settings';

const DISMISSED = 'bhinzi:keep-later';
const [later, setLater] = createSignal(typeof localStorage !== 'undefined' && localStorage.getItem(DISMISSED) === '1');

const HOW: Record<Device, string[]> = {
  ios: ['Tap the Share button.', 'Choose “Add to Home Screen”.', 'Open bhinzi from its new icon.'],
  android: ['Open the browser’s menu.', 'Choose “Install” or “Add to Home screen”.', 'Open bhinzi from its new icon.'],
  desktop: ['Open bhinzi in an ordinary window, and it keeps everything there.', 'In Chrome, Edge or Safari you can also install it from the menu, as an app of its own.'],
};

function openHow() {
  const steps = () => [
    ...(cups().length || bags().length ? ['Back up what’s here, with the button below. The new app starts empty.'] : []),
    ...(forgetful() && device() !== 'desktop' ? ['Open this page in an ordinary tab, not a private one.'] : []),
    ...HOW[device()],
    ...(cups().length || bags().length ? ['Choose “I have a backup” there, and pick the file.'] : []),
  ];
  openSheet({
    title: 'Keep your coffee',
    view: () => (
      <>
        <p class="lead">
          Once it’s on your home screen, bhinzi has a store of its own on this device. Your everyday browsing can stay private.
        </p>
        <Show when={installer()}>
          {(e) => (
            <button type="button" class="btn primary" onClick={() => { void e().prompt(); closeSheet(); }}>
              Install bhinzi
            </button>
          )}
        </Show>
        <ol class="how">
          <For each={steps()}>{(s) => <li>{s}</li>}</For>
        </ol>
        <Show when={cups().length || bags().length}>
          <button type="button" class="btn" onClick={backUp}>
            Back up
          </button>
        </Show>
      </>
    ),
  });
}

/** Speaks up at once in a private window; otherwise on a phone, once there is a cup to lose. */
export const KeepCard = (props: { always?: boolean }) => {
  const show = () => !installed() && (forgetful() || props.always || (device() !== 'desktop' && cups().length > 0 && !later()));
  return (
    <Show when={show()}>
      <div class="card keep">
        <Bean size={30} />
        <button type="button" class="keep-main" onClick={openHow}>
          <strong>{forgetful() ? 'This is a private window' : 'Put bhinzi on your home screen'}</strong>
          <small>{forgetful() ? 'Your coffee is gone when it closes. Here’s how to keep it.' : 'It keeps your coffee there, and works offline.'}</small>
        </button>
        <Show when={!forgetful() && !props.always} fallback={<Icon name="right" size={18} />}>
          <button type="button" class="icon-btn" aria-label="Not now" onClick={() => { setLater(true); localStorage.setItem(DISMISSED, '1'); }}>
            <Icon name="x" size={18} />
          </button>
        </Show>
      </div>
    </Show>
  );
};
