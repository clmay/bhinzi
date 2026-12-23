// Where the user is: a tab, a stack of sheets over it, and Back doing the obvious thing with both.
// The browser's history is the single source of truth; each sheet is one entry in it.
import type { JSX } from '@solidjs/web';
import { createSignal, flush } from 'solid-js';

export type Tab = 'brew' | 'beans' | 'journal' | 'settings';
const TABS: Tab[] = ['brew', 'beans', 'journal', 'settings'];

export interface SheetSpec {
  title: string | (() => string);
  view: () => JSX.Element;
  /** A button bar that stays in reach under the content. */
  foot?: () => JSX.Element;
  /** What the closing button says; default "Done". */
  done?: string;
  onClose?: () => void;
}
export interface OpenSheet extends SheetSpec {
  id: number;
  leaving: () => boolean;
}

const fromHash = (): Tab => TABS.find((t) => location.hash === `#/${t}`) ?? 'brew';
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
  history.pushState({ d: 0 }, '', to === 'brew' ? location.pathname + location.search : `#/${to}`);
  flush(() => setTab(to));
  window.scrollTo(0, 0);
}

export function openSheet(spec: SheetSpec) {
  const [leaving, setLeaving] = createSignal(false);
  const sheet = { ...spec, id: ++ids, leaving, leave: () => setLeaving(true) };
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

function trim(to: number) {
  while (stack.length > to) {
    const s = stack[stack.length - 1];
    stack = stack.slice(0, -1);
    s.leave();
    // Long enough for the way out to play.
    setTimeout(() => setSheets((all) => all.filter((x) => x.id !== s.id)), 180);
    s.onClose?.();
  }
}

export function startNav() {
  // Sheets don't survive a reload.
  if (depth()) history.replaceState({ d: 0 }, '');
  window.addEventListener('popstate', () => {
    if (guard && !going && !stack.length) {
      history.pushState({ d: 0, live: true }, '');
      return guard();
    }
    going = false;
    trim(depth());
    setTab(fromHash());
    const then = after;
    after = undefined;
    then?.();
  });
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
