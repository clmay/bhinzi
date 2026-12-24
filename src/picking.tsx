// Picking several things in a list to deal with at once: press and hold one of them, or press Select.
import { createMemo, createSignal, For, onSettled, Show, untrack } from 'solid-js';
import { Icon } from './icons';
import { closeSheet, openSheet } from './nav';
import { ask } from './ui';

type List = 'bag' | 'cup' | 'gear' | 'recipe' | 'trash';
const [picked, setPicked] = createSignal<{ list: List; on: ReadonlySet<string> } | null>(null);

export const picking = (list: List) => picked()?.list === list;
/** Something other than this list is being picked from, so this has to wait. */
export const waiting = (list?: List) => !!picked() && picked()!.list !== list;

function begin(list: List, id?: string) {
  if (untrack(picked)) return;
  setPicked({ list, on: new Set(id ? [id] : []) });
  // It's a step of its own, so Back leaves it.
  openSheet({ title: '', view: () => null, bar: true, onClose: () => setPicked(null) });
}

function toggle(id: string) {
  setPicked((p) => {
    if (!p) return p;
    const on = new Set(p.on);
    if (!on.delete(id)) on.add(id);
    return { ...p, on };
  });
}

const HOLD = 450;
// Only one finger can be holding.
let timer: ReturnType<typeof setTimeout> | undefined;
let down: { x: number; y: number } | null = null;
let held = false;
const letGo = () => {
  clearTimeout(timer);
  down = null;
};

/** What makes a row open when it's tapped, and start the picking when it's held. Spread it on the row. */
export const holdable = (list: List, id: string, open?: () => void) => {
  const hold = () => {
    clearTimeout(timer);
    // Letting go is a click too, and that shouldn't undo it.
    held = !!down;
    if (untrack(picked)) return;
    begin(list, id);
    navigator.vibrate?.(10);
  };
  return {
    get 'aria-pressed'(): 'true' | 'false' | undefined {
      return picking(list) ? (picked()!.on.has(id) ? 'true' : 'false') : undefined;
    },
    onPointerDown: (e: PointerEvent) => {
      held = false;
      clearTimeout(timer);
      down = { x: e.clientX, y: e.clientY };
      // A button inside the row has a press of its own.
      const inner = (e.target as Element).closest('button');
      if (e.button === 0 && !untrack(picked) && (!inner || inner === e.currentTarget)) timer = setTimeout(hold, HOLD);
    },
    onPointerMove: (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) clearTimeout(timer);
    },
    onPointerUp: letGo,
    onPointerLeave: letGo,
    onPointerCancel: letGo,
    // A right click, the menu key, or Android's own idea of a long press.
    onContextMenu: (e: Event) => {
      e.preventDefault();
      hold();
    },
    onClick: () => {
      if (held) held = false;
      else if (untrack(() => picking(list))) toggle(id);
      else open?.();
    },
  };
};

/** At the end of a row: whether it's picked, or else that it opens. */
export const RowEnd = (props: { list: List }) => (
  <Show when={picking(props.list)} fallback={<Icon name="right" size={18} />}>
    <Mark />
  </Show>
);
export const Mark = () => (
  <span class="mark" aria-hidden="true">
    <Icon name="check" size={16} />
  </span>
);

/** For those who can't hold, or wouldn't think to. With one thing in the list there's nothing to pick from. */
export const SelectButton = (props: { list: List; count: number }) => (
  <Show when={props.count > 1}>
    <button type="button" class={['text-btn', { away: picking(props.list) }]} onClick={() => begin(props.list)}>
      Select
    </button>
  </Show>
);

interface Action {
  label: string;
  danger?: boolean;
  /** What to ask first, if it can't be undone. */
  sure?: (count: number) => string;
  run: (ids: string[]) => void;
}

/** What can be done with those picked. Takes the place of the tabs, or sits at the foot of a sheet. */
export function PickBar(props: { list: List; ids: string[]; actions: Action[] }) {
  return (
    <Show when={picking(props.list)}>
      <Bar {...props} />
    </Show>
  );
}

function Bar(props: { list: List; ids: string[]; actions: Action[] }) {
  let bar!: HTMLDivElement;
  // Something picked may have been deleted in another window since.
  const chosen = createMemo(() => props.ids.filter((id) => picked()?.on.has(id)));
  const all = () => chosen().length === props.ids.length;
  const act = (a: Action) => {
    const ids = chosen();
    const go = () => closeSheet(() => a.run(ids));
    if (a.sure) ask(a.sure(ids.length), 'This can’t be undone.', [{ label: a.label, danger: a.danger, run: go }]);
    else go();
  };
  onSettled(() => {
    // Begun by holding a row, that row keeps the focus.
    if (!untrack(chosen).length) bar.focus({ preventScroll: true });
  });
  return (
    <div class="pick-bar" role="group" aria-label="Selected" tabindex="-1" ref={(el) => (bar = el)}>
      <div class="pick-count">
        <button type="button" class="text-btn" onClick={() => closeSheet()}>
          Cancel
        </button>
        <strong aria-live="polite">{chosen().length} selected</strong>
        <button type="button" class="text-btn" onClick={() => setPicked({ list: props.list, on: new Set(all() ? [] : props.ids) })}>
          {all() ? 'None' : 'All'}
        </button>
      </div>
      <div class="pick-actions">
        <For each={props.actions}>
          {(a) => (
            <button type="button" class={['btn', { danger: !!a.danger }]} disabled={!chosen().length} onClick={() => act(a)}>
              {a.label}
            </button>
          )}
        </For>
      </div>
    </div>
  );
}
