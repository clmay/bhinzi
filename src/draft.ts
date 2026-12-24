// What's being edited, apart from what's kept. Nothing on an edit screen reaches the user's records until they save it.
import { createSignal } from 'solid-js';
import { current, patch, undoable } from './db';
import type { Rec } from './model';
import type { Form } from './nav';
import { toast } from './ui';

export const print = (x: unknown) => JSON.stringify(x ?? null, (k, v: unknown) => (k === 'updatedAt' ? undefined : v));

export interface Draft<T> {
  it: () => T;
  /** As of the last edit, even in the middle of an event, when `it` may still say what it said before. */
  now: () => T;
  edit: (change: Partial<T>) => void;
  changed: () => boolean;
}

export function draftOf<T extends object>(from: T): Draft<T> {
  let is = from;
  const was = print(from);
  const [it, setIt] = createSignal<{ v: T }>({ v: from });
  return {
    it: () => it().v,
    now: () => is,
    edit: (change) => {
      is = { ...is, ...change };
      setIt({ v: is });
    },
    changed: () => {
      it();
      return print(is) !== was;
    },
  };
}

/** Edit a record in a sheet. `also`: what else has to follow the change; Undo takes that back too. */
export function editing<T extends Rec>(id: string, also?: (was: T, is: T) => void): (Draft<T> & { form: Form }) | undefined {
  const was = current<T>(id);
  if (!was) return;
  const draft = draftOf(was);
  const named = () => !('name' in was) || !!(draft.it() as { name: string }).name.trim();
  return {
    ...draft,
    form: {
      changed: draft.changed,
      can: named,
      word: () => (named() ? 'Save' : 'Name it to save'),
      save: () => {
        const is = draft.now();
        // Only what was changed here: the rest may have moved on in the meantime.
        const keys = (Object.keys(is) as (keyof T)[]).filter((k) => print(is[k]) !== print(was[k]));
        const undo = undoable(() => {
          patch<T>(id, Object.fromEntries(keys.map((k) => [k, k === 'name' ? String(is[k]).trim() : is[k]])) as Partial<T>);
          also?.(was, current<T>(id)!);
        });
        return () => toast('Saved', undo);
      },
    },
  };
}
