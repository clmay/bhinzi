// Where the user is: a tab, a stack of sheets over it, and Back doing the obvious thing with both.
// The browser's history is the single source of truth; each sheet is one entry in it.
import type { JSX } from '@solidjs/web';
import { createSignal, flush, untrack } from 'solid-js';
import { isNew } from './db';

export type Tab = 'brew' | 'beans' | 'journal' | 'settings';
const TABS: Tab[] = ['brew', 'beans', 'journal', 'settings'];

export interface SheetSpec {
  title: string | (() => string);
  view: () => JSX.Element;
  /** A button bar that stays in reach under the content. */
  foot?: (changed: () => boolean) => JSX.Element;
  /** What the closing button says. Without it, "Save" once `watch` has changed and "Close" until then; '' for no button. */
  done?: string;
  /** What can be changed here. Changes are kept as they're made. */
  watch?: () => unknown;
  /** `back`: by the Back button, rather than one on the sheet. */
  onClose?: (back: boolean) => void;
  /** Keeps its height while its contents change, as a search does. */
  tall?: boolean;
}
export interface OpenSheet extends SheetSpec {
  id: number;
  leaving: () => boolean;
  /** What had the focus before; it gets it back. */
  from: Element | null;
}

const fromHash = (): Tab => TABS.find((t) => location.hash === `#/${t}`) ?? 'brew';
const urlOf = (t: Tab) => (t === 'brew' ? location.pathname + location.search : `#/${t}`);
const [tab, setTab] = createSignal<Tab>(typeof location === 'undefined' ? 'brew' : fromHash());
const [sheets, setSheets] = createSignal<OpenSheet[]>([]);
export { sheets, tab };

/** Open sheets that aren't on their way out. */
let stack: (OpenSheet & { leave: () => void })[] = [];
let ids = 0;
let after: (() => void) | undefined;
let going = false;
/** While a brew runs, Back is a question instead of a way out. */
let guard: (() => void) | undefined;

const depth = () => (history.state?.d as number | undefined) ?? 0;

export function go(to: Tab) {
  if (to === tab()) return window.scrollTo({ top: 0, behavior: 'smooth' });
  history.pushState({ d: 0 }, '', urlOf(to));
  flush(() => setTab(to));
  window.scrollTo(0, 0);
}

/** Back to the start once there's nothing left to show here. Back shouldn't return to the emptied page, so this takes its place. */
export function goHome() {
  if (fromHash() === 'brew') return;
  history.replaceState({ d: 0 }, '', urlOf('brew'));
  setTab('brew');
  window.scrollTo(0, 0);
}

/** An address that names no tab shows Brew, so it should say so. */
function tidy() {
  if (location.hash && fromHash() === 'brew') history.replaceState(history.state, '', urlOf('brew'));
}

export function openSheet(spec: SheetSpec) {
  const [leaving, setLeaving] = createSignal(false);
  const sheet = { ...spec, id: ++ids, leaving, from: document.activeElement, leave: () => setLeaving(true) };
  stack = [...stack, sheet];
  history.pushState({ d: stack.length }, '');
  setSheets((s) => [...s, sheet]);
}

/** Close the top sheet, or `count` of them; `then` runs once they are gone. */
export function closeSheet(then?: () => void, count = 1) {
  if (going || !stack.length) return;
  going = true;
  after = then;
  history.go(-Math.min(count, stack.length));
}
export const closeAll = (then?: () => void) => closeSheet(then, stack.length);

function trim(to: number, back = false) {
  const closed: OpenSheet[] = [];
  while (stack.length > to) {
    const s = stack[stack.length - 1];
    stack = stack.slice(0, -1);
    // A number still being typed is taken when its field loses the focus.
    (document.activeElement as HTMLElement | null)?.blur?.();
    s.leave();
    // Long enough for the way out to play.
    setTimeout(() => {
      flush(() => setSheets((all) => all.filter((x) => x.id !== s.id)));
      const from = s.from as HTMLElement | null;
      if (from?.isConnected && document.activeElement === document.body) from.focus({ preventScroll: true });
    }, 180);
    closed.push(s);
  }
  // Only now: closing one sheet may open the next, which must not be swept away with it.
  for (const s of closed) s.onClose?.(back);
}

export function startNav() {
  // Sheets don't survive a reload.
  if (depth()) history.replaceState({ d: 0 }, '');
  tidy();
  window.addEventListener('popstate', () => {
    if (guard && !going && !stack.length) {
      history.pushState({ d: 0, live: true }, '');
      return guard();
    }
    const back = !going;
    going = false;
    // Forward (or a reload) can land on an entry for a sheet that's no longer there.
    if (depth() > stack.length) history.replaceState({ ...history.state, d: stack.length }, '');
    tidy();
    trim(depth(), back);
    setTab(fromHash());
    // An older entry can be for a tab that has since been emptied.
    if (!stack.length && untrack(isNew)) goHome();
    const then = after;
    after = undefined;
    then?.();
  });
}

/** Stop guarding without going anywhere: the brew ended somewhere else, such as in another tab. */
export function unguard(ask: () => void) {
  if (guard !== ask) return;
  guard = undefined;
  if (history.state?.live) history.replaceState({ d: 0 }, '');
}

/** Take over Back until released. Releasing steps out of the guarded entry, then runs `then`. */
export function guardBack(ask: () => void): (then?: () => void) => void {
  guard = ask;
  if (!history.state?.live) history.pushState({ d: 0, live: true }, '');
  return (then) => {
    if (guard !== ask) return;
    guard = undefined;
    if (!history.state?.live) return then?.();
    going = true;
    after = then;
    history.back();
  };
}
