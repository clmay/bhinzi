// Sheets (stackable modal forms), dialogs and toasts.
import type { JSX } from '@solidjs/web';
import { createContext, createEffect, createSignal, For, onSettled, Show, useContext } from 'solid-js';
import { Icon } from './icons';

// ---------- Sheets ----------

interface SheetEntry {
  key: number;
  render: (close: () => void) => JSX.Element;
  /** Set by the <Sheet> inside: asks to close, honouring unsaved changes. */
  requestClose?: () => void;
}

const [sheets, setSheets] = createSignal<SheetEntry[]>([]);
let nextKey = 1;

/** Open a sheet on top of whatever is showing. `render` receives a function that closes it. */
export function openSheet(render: (close: () => void) => JSX.Element) {
  setSheets((s) => [...s, { key: nextKey++, render }]);
}

export const sheetOpen = () => sheets().length > 0;

export const closeAllSheets = () => setSheets([]);

const SheetContext = createContext<SheetEntry & { close: () => void }>();

export function Sheet(props: {
  title: string;
  children: JSX.Element;
  /** With onSave the header shows Cancel + a primary action; without, just Close. */
  onSave?: () => void;
  saveLabel?: string;
  canSave?: boolean;
  dirty?: boolean;
  /** Hug the content instead of filling the screen (pickers, menus). */
  compact?: boolean;
}) {
  const entry = useContext(SheetContext);
  const cancel = async () => {
    if (props.dirty && !(await confirmDialog({ title: 'Discard your changes?', confirm: 'Discard', danger: true })))
      return;
    entry.close();
  };
  entry.requestClose = cancel;
  return (
    <section class={['sheet', { compact: props.compact }]} role="dialog" aria-modal="true" aria-label={props.title}>
      <header class="sheet-head">
        <button type="button" class="btn text" onClick={cancel}>
          {props.onSave ? 'Cancel' : 'Close'}
        </button>
        <h2>{props.title}</h2>
        <Show when={props.onSave} fallback={<span class="sheet-head-pad" />}>
          <button
            type="button"
            class="btn primary sm"
            disabled={props.canSave === false}
            onClick={() => props.onSave?.()}
          >
            {props.saveLabel ?? 'Save'}
          </button>
        </Show>
      </header>
      <div class="sheet-body">{props.children}</div>
    </section>
  );
}

// ---------- Dialogs ----------

interface Choice {
  label: string;
  value: string;
  kind?: 'primary' | 'danger';
}

interface DialogState {
  title: string;
  message?: string;
  choices: Choice[];
  done: (value: string) => void;
}

const [dialog, setDialog] = createSignal<DialogState>();

/** Ask the user to pick one of several actions. */
export function choose(title: string, choices: Choice[], message?: string): Promise<string> {
  return new Promise((done) => setDialog({ title, message, choices, done }));
}

export async function confirmDialog(opts: { title: string; message?: string; confirm: string; danger?: boolean }) {
  const answer = await choose(
    opts.title,
    [
      { label: opts.confirm, value: 'yes', kind: opts.danger ? 'danger' : 'primary' },
      { label: 'Cancel', value: 'no' },
    ],
    opts.message,
  );
  return answer === 'yes';
}

// ---------- Toasts ----------

interface Toast {
  key: number;
  message: string;
  action?: { label: string; run: () => void };
}

const [toasts, setToasts] = createSignal<Toast[]>([]);

export function toast(message: string, action?: Toast['action']) {
  const key = nextKey++;
  setToasts((t) => [...t.slice(-2), { key, message, action }]);
  setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), action ? 6000 : 2600);
}

// ---------- Host ----------

export function OverlayHost() {
  onSettled(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || dialog()) return;
      sheets().at(-1)?.requestClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  // Keep the page behind from scrolling while something is open.
  createEffect(
    () => sheets().length > 0 || !!dialog(),
    (open) => void document.documentElement.classList.toggle('locked', open),
  );
  return (
    <>
      <For each={sheets()}>
        {(entry) => {
          const close = () => setSheets((s) => s.filter((e) => e.key !== entry.key));
          const ctx = Object.assign(entry, { close });
          return (
            <div class="scrim" onClick={(e) => e.target === e.currentTarget && entry.requestClose?.()}>
              <SheetContext value={ctx}>{entry.render(close)}</SheetContext>
            </div>
          );
        }}
      </For>
      <Show when={dialog()}>
        {(d) => (
          <div class="scrim dialog-scrim">
            <div class="dialog" role="alertdialog" aria-modal="true" aria-label={d().title}>
              <h2>{d().title}</h2>
              <Show when={d().message}>
                <p>{d().message}</p>
              </Show>
              <div class="dialog-actions">
                <For each={d().choices}>
                  {(c) => (
                    <button
                      type="button"
                      class={['btn', 'block', c.kind]}
                      onClick={() => {
                        const done = d().done;
                        setDialog(undefined);
                        done(c.value);
                      }}
                    >
                      {c.label}
                    </button>
                  )}
                </For>
              </div>
            </div>
          </div>
        )}
      </Show>
      <div class="toasts" aria-live="polite">
        <For each={toasts()}>
          {(t) => (
            <div class="toast">
              <span>{t.message}</span>
              <Show when={t.action}>
                {(a) => (
                  <button
                    type="button"
                    class="btn text"
                    onClick={() => {
                      a().run();
                      setToasts((list) => list.filter((x) => x.key !== t.key));
                    }}
                  >
                    {a().label}
                  </button>
                )}
              </Show>
              <button
                type="button"
                class="btn icon-only"
                aria-label="Dismiss"
                onClick={() => setToasts((list) => list.filter((x) => x.key !== t.key))}
              >
                <Icon name="x" size={16} />
              </button>
            </div>
          )}
        </For>
      </div>
    </>
  );
}
