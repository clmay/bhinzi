// Where the user is: a tab, a stack of sheets over it, and Back doing the obvious thing with both.
// The browser's history is the single source of truth; each sheet is one entry in it.
import type { JSX } from '@solidjs/web';
import { createSignal, flush, untrack } from 'solid-js';
import { isNew } from './db';

export type Tab = 'brew' | 'beans' | 'journal' | 'settings';
const TABS: Tab[] = ['brew', 'beans', 'journal', 'settings'];

/** Something to fill in or change. It's kept when the user saves it, and at no other time. */
export interface Form {
  changed: () => boolean;
  /** Keeps it. What it returns runs once the sheet is gone. */
  save: () => (() => void) | void;
  /** Whether it can be saved as it stands. */
  can?: () => boolean;
  /** What the saving button says, if not "Save". */
  word?: () => string;
  /** Something new: it can be saved without a change. */
  fresh?: boolean;
}

export interface SheetSpec {
  title: string | (() => string);
  view: () => JSX.Element;
  /** What the closing button says, if not "Close". It never saves: a form with changes says "Cancel", and asks. */
  done?: string;
  form?: Form;
  /** `back`: by the Back button, rather than one on the sheet. */
  onClose?: (back: boolean) => void;
  /** Keeps its height while its contents change, as a search does. */
  tall?: boolean;
  /** Not a sheet to look at, only a step for Back to leave: the page shows what it's for. */
  bar?: boolean;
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
type Stacked = OpenSheet & { leave: () => void; settled?: boolean };
let stack: Stacked[] = [];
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

const unsaved = (s: Stacked) => !s.settled && !!s.form && untrack(s.form.changed);

/** A number still being typed is taken when its field loses the focus. */
function finishTyping() {
  (document.activeElement as HTMLElement | null)?.blur?.();
  flush();
}

let askUnsaved: (form: Form, save: () => void, discard: () => void) => void = (_form, _save, discard) => discard();
/** How to ask what becomes of unsaved changes. */
export const askUnsavedWith = (fn: typeof askUnsaved) => void (askUnsaved = fn);

/** Close the top sheet, or `count` of them, as the user would: if that would lose changes, they're asked first. */
export function leave(then?: () => void, count = 1) {
  if (going || !stack.length) return;
  finishTyping();
  const s = stack.slice(-count).findLast(unsaved);
  if (!s) return closeSheet(then, count);
  const settle = (after?: (() => void) | void) => {
    s.settled = true;
    leave(() => {
      after?.();
      then?.();
    }, count);
  };
  askUnsaved(s.form!, () => settle(s.form!.save()), () => settle());
}
export const leaveAll = (then?: () => void) => leave(then, stack.length);

/** Keep what's in the top sheet, and close it. */
export function saveSheet() {
  const s = stack.at(-1);
  if (going || !s?.form || s.settled) return;
  finishTyping();
  if (s.form.can && !untrack(s.form.can)) return;
  s.settled = true;
  const after = s.form.fresh || untrack(s.form.changed) ? s.form.save() : undefined;
  closeSheet(after ?? undefined);
}

function trim(to: number, back = false) {
  const closed: OpenSheet[] = [];
  while (stack.length > to) {
    const s = stack[stack.length - 1];
    stack = stack.slice(0, -1);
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
  window.addEventListener('beforeunload', (e) => stack.some(unsaved) && e.preventDefault());
  window.addEventListener('popstate', () => {
    if (guard && !going && !stack.length) {
      history.pushState({ d: 0, live: true }, '');
      return guard();
    }
    const back = !going;
    if (back && depth() < stack.length) {
      finishTyping();
      if (stack.slice(depth()).some(unsaved)) {
        // Stay, and ask.
        const to = depth();
        for (let d = to + 1; d <= stack.length; d++) history.pushState({ d }, '');
        return leave(undefined, stack.length - to);
      }
    }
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
