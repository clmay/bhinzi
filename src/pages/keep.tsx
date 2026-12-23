// Putting the app on the home screen: one set of steps, for the browser it's open in.
import { createSignal, For, Show } from 'solid-js';
import { bags, cups } from '../db';
import { Icon } from '../icons';
import { type Browser, browsersOn, guideFor, nameOf } from '../install';
import { forgetful, here, installed, installer, onPhone } from '../keep';
import { closeSheet, openSheet } from '../nav';
import { Bean } from '../scene';
import { toast } from '../ui';
import { backUp } from './settings';

const DISMISSED = 'bhinzi:keep-later';
const [later, setLater] = createSignal(typeof localStorage !== 'undefined' && localStorage.getItem(DISMISSED) === '1');

/** Words in **stars** are what the screen says. */
const Said = (props: { text: string }) => (
  <span>
    {props.text.split('**').map((part, i) => (i % 2 ? <b>{part}</b> : part))}
  </span>
);

function openHow() {
  const [picked, setPicked] = createSignal<Browser | null>(null);
  const place = () => ({ ...here(), ...(picked() ? { browser: picked()!, version: picked() === 'safari' ? here().version || 27 : 0 } : {}) });
  const guide = () => guideFor(place());
  const some = () => cups().length > 0 || bags().length > 0;
  /** Moving house: the new app starts empty, or this window is about to forget. */
  const moving = () => some() && (guide().ownStore || forgetful() || !!guide().cant);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      toast('Address copied');
    } catch {
      toast(location.origin + location.pathname);
    }
  };
  openSheet({
    title: onPhone() ? 'Put Bhinzi on your home screen' : 'Install Bhinzi',
    view: () => (
      <>
        <Show when={installer() && !picked()} fallback={
          <>
            <Show when={guide().cant}>
              <p class="lead">{guide().cant}</p>
            </Show>
            <Show when={moving()}>
              <div class="how-part">
                <h3>First, take your coffee with you</h3>
                <p class="lead">{guide().ownStore ? 'The app starts empty, so save a backup now and open it there.' : 'This window won’t hand over what’s in it, so save a backup now.'}</p>
                <button type="button" class="btn" onClick={backUp}>
                  Save a backup
                </button>
              </div>
            </Show>
            <div class="how-part">
              <Show when={!guide().cant}>
                <h3>In {nameOf(place().browser)}</h3>
              </Show>
              <ol class="how">
                <Show when={forgetful() && !guide().cant}>
                  <li>
                    <span>Open this page in an ordinary tab, not a private one.</span>
                  </li>
                </Show>
                <For each={guide().steps}>{(s) => <li><Said text={s} /></li>}</For>
                <Show when={!guide().cant}>
                  <li>
                    <span>Open Bhinzi from its new icon.{moving() ? ' ' : ''}<Show when={moving()}>Choose <b>I have a backup</b> and pick the file.</Show></span>
                  </li>
                </Show>
              </ol>
              <Show when={guide().cant || forgetful()}>
                <button type="button" class="btn" onClick={copy}>
                  Copy the address
                </button>
              </Show>
            </div>
            <Show when={!guide().ownStore && !guide().cant}>
              <p class="hint">The app shares {nameOf(place().browser)}’s storage. If {nameOf(place().browser)} clears its data when you close it, your coffee goes too.</p>
            </Show>
          </>
        }>
          <p class="lead">One tap. It opens like any other app, and works offline.</p>
          <button type="button" class="btn primary" onClick={() => { void installer()!.prompt(); closeSheet(); }}>
            Install Bhinzi
          </button>
        </Show>
        <label class="how-other">
          <span>Using another browser?</span>
          <select value={place().browser} onChange={(e) => setPicked(e.currentTarget.value as Browser)}>
            <Show when={!browsersOn(here().system).includes(place().browser)}>
              <option value={place().browser}>Something else</option>
            </Show>
            <For each={browsersOn(here().system)}>{(b) => <option value={b}>{nameOf(b)}</option>}</For>
          </select>
        </label>
      </>
    ),
  });
}

/** Speaks up at once in a private window; otherwise on a phone, once there is a cup to lose. */
export const KeepCard = (props: { always?: boolean }) => {
  const show = () => !installed() && (forgetful() || props.always || (onPhone() && cups().length > 0 && !later()));
  return (
    <Show when={show()}>
      <div class="card keep">
        <Bean size={30} />
        <button type="button" class="keep-main" onClick={openHow}>
          <strong>{forgetful() ? 'This is a private window' : onPhone() ? 'Put Bhinzi on your home screen' : 'Install Bhinzi'}</strong>
          <small>{forgetful() ? 'Your coffee is gone when it closes. Here’s how to keep it.' : 'It opens like any other app, and works offline.'}</small>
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
