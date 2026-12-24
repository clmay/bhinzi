// The parts every screen is made of.
import type { JSX } from '@solidjs/web';
import { createMemo, createSignal, createUniqueId, For, onSettled, Show, untrack } from 'solid-js';
import { Icon, type IconName } from './icons';
import { settings } from './db';
import { clock, coffeeText, type Cup, degrees, grams, grindText, parseNumber, parseSpoons, roastWord, spoonsText, tagged, toC, toF } from './model';
import { askUnsavedWith, closeSheet, leave, type OpenSheet, openSheet, saveSheet, sheets } from './nav';
import { Bean, Weave } from './scene';

// ---------- Brand ----------

/** The name over two chevron courses, a hair wider than it is. */
export function Wordmark() {
  // Its own gradient each time: one inside a hidden copy would paint nothing.
  const id = createUniqueId();
  return (
  <span class="wordmark">
    <span>Bhinzi</span>
    <svg viewBox="0 0 96 13" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stop-color="#f0783c" />
          <stop offset="0.36" stop-color="#f7c04f" />
          <stop offset="0.68" stop-color="#4fb3a5" />
          <stop offset="1" stop-color="#4a93c9" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${id})`} stroke-width="2.200" stroke-linejoin="miter">
        <path d="M0 6l6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500" />
        <path d="M0 11.500l6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500 6-4.500 6 4.500" />
      </g>
    </svg>
  </span>
  );
}

// ---------- Fields ----------

export function Field(props: { label: string; hint?: string; whole?: boolean; children: (id: string) => JSX.Element }) {
  const id = createUniqueId();
  return (
    <div class={['field', { whole: !!props.whole }]}>
      <label for={id}>{props.label}</label>
      {props.children(id)}
      <Show when={props.hint}>
        <p class="hint">{props.hint}</p>
      </Show>
    </div>
  );
}

export function TextField(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; focus?: boolean }) {
  return (
    <Field label={props.label}>
      {(id) => (
        <input
          id={id}
          type={props.type ?? 'text'}
          value={props.value}
          placeholder={props.placeholder}
          autocomplete="off"
          autofocus={props.focus}
          onInput={(e) => props.onChange(e.currentTarget.value)}
        />
      )}
    </Field>
  );
}

/** One thing offered while typing: what it writes, and what's shown. */
export interface Offer {
  value: string;
  name: string;
  beside: string;
  note?: string;
  /** More than its name to fill in. */
  take?: () => void;
}

/** A text field that offers answers: all of them at a tap, the ones that fit as it's typed in, and what was typed as a new one. */
export function Combo(props: {
  id?: string;
  label: string;
  value: string;
  onType: (v: string) => void;
  onTake: (v: string) => void;
  search: (typed: string) => Offer[];
  placeholder?: string;
  focus?: boolean;
  /** Takes several: the list stays, for the next. */
  many?: boolean;
  onOpen?: (open: boolean) => void;
}) {
  const list = createUniqueId();
  const [open, setOpen] = createSignal(false);
  /** Looking through all there is, until something's typed. */
  const [all, setAll] = createSignal(true);
  /** The row Enter takes. None until the arrows are used, so Enter never swaps what was typed. */
  const [at, setAt] = createSignal(-1);
  const offers = createMemo((): Offer[] => {
    if (!open()) return [];
    const typed = all() ? '' : props.value.trim();
    const found = props.search(typed);
    const same = (o: Offer) => o.value.toLowerCase() === typed.toLowerCase();
    // Nothing to add to what's already there.
    if (!props.many && found.length === 1 && found[0].value === props.value && !found[0].take) return [];
    return typed && !found.some(same) ? [...found, { value: typed, name: `Add “${typed}”`, beside: '' }] : found;
  });
  const shown = () => offers().length > 0;
  let box: HTMLDivElement | undefined;
  let pressed = false;
  const show = (everything: boolean) => {
    setAll(everything);
    setAt(-1);
    setOpen(true);
    props.onOpen?.(true);
    // Room for the list above a phone's keyboard.
    queueMicrotask(() => box?.querySelector('[role=listbox]')?.scrollIntoView({ block: 'nearest' }));
  };
  const close = () => {
    setOpen(false);
    setAt(-1);
    props.onOpen?.(false);
  };
  const take = (o: Offer) => {
    if (o.take) o.take();
    else props.onTake(o.value);
    if (props.many) show(true);
    else close();
  };
  return (
    <div class="suggest" ref={(el) => (box = el)}>
      <input
        id={props.id}
        aria-label={props.id ? undefined : props.label}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown() ? 'true' : 'false'}
        aria-controls={list}
        aria-activedescendant={shown() && at() >= 0 ? `${list}-${at()}` : undefined}
        value={props.value}
        placeholder={props.placeholder}
        autocomplete="off"
        autocorrect="off"
        autocapitalize={props.many ? 'none' : undefined}
        autofocus={props.focus}
        spellcheck={false}
        onInput={(e) => {
          props.onType(e.currentTarget.value);
          show(!e.currentTarget.value.trim());
        }}
        onPointerDown={() => (pressed = true)}
        // Not left to the click: what the last field does as it's left can move this one from under the finger.
        onFocus={() => pressed && show(true)}
        onClick={() => {
          pressed = false;
          if (!open()) show(true);
        }}
        onBlur={() => {
          pressed = false;
          close();
        }}
        onKeyDown={(e) => {
          const n = offers().length;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!shown()) show(true);
            // Past either end is the field itself.
            else setAt(((at() + 1 + (e.key === 'ArrowDown' ? 1 : -1) + n + 1) % (n + 1)) - 1);
            queueMicrotask(() => box?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
          } else if (e.key === 'Enter' && shown() && at() >= 0) take(offers()[at()]);
          else if (e.key === 'Enter' && props.many && props.value.trim()) props.onTake(props.value);
          else if (e.key === 'Escape' && shown()) close();
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      />
      <Show when={shown()}>
        {/* Pressing here must not take the focus, or the list would be gone before the tap lands. */}
        <div class="offers" id={list} role="listbox" aria-label={props.label} onMouseDown={(e) => e.preventDefault()}>
          <For each={offers()}>
            {(o, i) => (
              <button type="button" role="option" tabindex="-1" id={`${list}-${i()}`} aria-selected={at() === i() ? 'true' : 'false'} class="offer" onClick={() => take(o)}>
                <strong>{o.name}</strong>
                <Show when={o.beside}>
                  <small>{o.note ? `${o.beside}, ${o.note}` : o.beside}</small>
                </Show>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

/** A labelled field that offers answers. Anything else that's typed is just as good. */
export function SearchField(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string; focus?: boolean; search: (typed: string) => Offer[] }) {
  const [open, setOpen] = createSignal(false);
  return (
    <Field label={props.label} hint={open() ? undefined : props.hint}>
      {(id) => <Combo id={id} label={props.label} value={props.value} onType={props.onChange} onTake={props.onChange} search={props.search} placeholder={props.placeholder} focus={props.focus} onOpen={setOpen} />}
    </Field>
  );
}

/** Takes the number when you leave the field or press Enter, never a half-typed one on the way there. */
export function NumberInput(props: {
  id?: string;
  label?: string;
  value: number | null;
  onChange: (v: number | null) => void;
  unit?: string;
  /** The unit goes in front, as with most money. */
  before?: boolean;
  placeholder?: string;
  digits?: number;
  parse?: (text: string) => number | null;
  format?: (n: number) => string;
  /** What the up and down arrows add. */
  by?: number;
  /** The number pad will do, though it reads more than plain numbers. */
  pad?: boolean;
  focus?: boolean;
}) {
  const show = (n: number | null) =>
    n === null ? '' : props.format ? props.format(n) : String(Math.round(n * 10 ** (props.digits ?? 1)) / 10 ** (props.digits ?? 1));
  const [typed, setTyped] = createSignal<string | null>(null);
  return (
    <span class={['number', { before: !!props.before }]} style={{ '--unit': String(props.unit?.length ?? 0) }}>
      <input
        id={props.id}
        aria-label={props.label}
        type="text"
        inputmode={props.parse && !props.pad ? 'text' : 'decimal'}
        autocomplete="off"
        autofocus={props.focus}
        value={typed() ?? show(props.value)}
        placeholder={props.placeholder}
        onFocus={(e) => e.currentTarget.select()}
        onInput={(e) => setTyped(e.currentTarget.value)}
        onKeyDown={(e) => {
          const way = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
          if (way && props.by && props.value !== null) {
            e.preventDefault();
            setTyped(null);
            props.onChange(Math.round((props.value + way * props.by) * 1000) / 1000);
          }
          if (e.key !== 'Enter') return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const el = e.currentTarget;
          const text = el.value.trim();
          const n = (props.parse ?? parseNumber)(text);
          if (text !== show(props.value) && (n !== null || !text)) props.onChange(n);
          setTyped(null);
          // Once the change has landed, show it as the app understood it.
          queueMicrotask(() => document.activeElement !== el && (el.value = show(props.value)));
        }}
      />
      <Show when={props.unit}>
        <span class="unit">{props.unit}</span>
      </Show>
    </span>
  );
}

const within = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** An amount of coffee, the way they measure it. */
export const coffee = (g: number) => coffeeText(g, settings().spoon);

/** Coffee in a cup: typed the way they measure it, kept in grams. There's always some. */
export const DoseInput = (props: { id: string; value: number; focus?: boolean; onChange: (n: number) => void }) => (
  <Show
    when={settings().spoon}
    fallback={<NumberInput id={props.id} unit="g" by={0.5} focus={props.focus} value={props.value} onChange={(n) => n && props.onChange(within(n, 0.5, 200))} />}
  >
    {(spoon) => (
      <NumberInput id={props.id} unit="tbsp" by={0.25} pad parse={parseSpoons} format={spoonsText} focus={props.focus} value={props.value / spoon()} onChange={(n) => n && props.onChange(within(n * spoon(), spoon() / 4, 200))} />
    )}
  </Show>
);

/** Water temperature: typed in the owner's unit, kept in Celsius. */
export const TempInput = (props: { id: string; value: number | null; focus?: boolean; onChange: (celsius: number | null) => void }) => {
  const fahrenheit = () => settings().temp === 'F';
  return (
    <NumberInput
      id={props.id}
      unit={`°${settings().temp}`}
      by={1}
      digits={0}
      focus={props.focus}
      value={props.value !== null && fahrenheit() ? toF(props.value) : props.value}
      onChange={(n) => props.onChange(n === null ? null : fahrenheit() ? toC(within(n, 32, 212)) : within(n, 0, 100))}
    />
  );
};

/** One of several to choose from: beans, a brewer, a method, a grinder. They look and work the same wherever they're offered. */
export const Pick = (props: { mark?: JSX.Element; name: string; about?: string; facts?: (string | null | undefined | false)[]; children?: JSX.Element; on?: boolean; end?: IconName; pick: () => void; edit?: () => void }) => (
  <div class={['pick', { on: !!props.on }]}>
    <button type="button" class="pick-main" onClick={() => props.pick()}>
      {props.mark}
      <span class="pick-text">
        <strong>{props.name}</strong>
        <Show when={props.about}>
          <span class="about">{props.about}</span>
        </Show>
        <Show when={props.facts?.some(Boolean)}>
          <span class="facts">
            <For each={props.facts!.filter(Boolean)}>{(x) => <span>{x}</span>}</For>
          </span>
        </Show>
        {props.children}
      </span>
      <Show when={props.on || props.end}>
        <Icon name={props.on ? 'check' : props.end!} />
      </Show>
    </button>
    <Show when={props.edit}>
      <button type="button" class="text-btn" aria-label={`Edit ${props.name}`} onClick={() => props.edit!()}>
        Edit
      </button>
    </Show>
  </div>
);

/** A field answered by picking from a list of those. */
export const PickField = (props: { label: string; value: string; hint?: string; whole?: boolean; open: () => void }) => (
  <Field label={props.label} hint={props.hint} whole={props.whole}>
    {(id) => (
      <button type="button" id={id} class="picker" aria-label={`${props.label} ${props.value}. Change`} onClick={() => props.open()}>
        <span>{props.value}</span>
        <Icon name="down" size={18} />
      </button>
    )}
  </Field>
);

export function Choice<T extends string | number>(props: {
  label: string;
  hideLabel?: boolean;
  options: { value: T; label: string; icon?: IconName }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  const id = createUniqueId();
  return (
    <div class="field" role="group" aria-labelledby={id}>
      <span class={['label', { 'sr-only': !!props.hideLabel }]} id={id}>
        {props.label}
      </span>
      <div class="choice">
        <For each={props.options}>
          {(o) => (
            <button type="button" aria-pressed={props.value === o.value ? 'true' : 'false'} onClick={() => props.onChange(o.value)}>
              <Show when={o.icon}>{(icon) => <Icon name={icon()} size={20} />}</Show>
              {o.label}
            </button>
          )}
        </For>
      </div>
    </div>
  );
}

/** Light to dark in eleven stops, as many bags print it. Nothing is marked until it's touched. */
export function RoastSlider(props: { value: number | null; onChange: (v: number | null) => void }) {
  const id = createUniqueId();
  /** Did this press move it by itself? */
  let moved = false;
  return (
    <div class="field">
      <span class="label">
        <label for={id}>Roast</label>
        <Show when={props.value !== null}>
          <button type="button" class="text-btn small" onClick={() => props.onChange(null)}>
            Clear
          </button>
        </Show>
      </span>
      <div class={['roast', { unset: props.value === null }]}>
        <span class="stops" aria-hidden="true">
          <For each={Array.from({ length: 11 }, (_, i) => i)}>{() => <i />}</For>
        </span>
        <input
          id={id}
          type="range"
          min="0"
          max="10"
          step="1"
          value={props.value ?? 5}
          aria-valuetext={props.value === null ? 'Not set' : `${roastWord(props.value)}, ${props.value} of 10`}
          onPointerDown={() => (moved = false)}
          onInput={(e) => {
            moved = true;
            props.onChange(Number(e.currentTarget.value));
          }}
          onClick={(e) => {
            // A tap on the middle of an unset one changes nothing the browser can see, and iPhones only follow a drag.
            if (moved || !e.detail) return;
            const box = e.currentTarget.getBoundingClientRect();
            const n = Math.round(((e.clientX - box.left - 15) / (box.width - 30)) * 10);
            props.onChange(Math.min(10, Math.max(0, n)));
          }}
        />
        <span class="ends" aria-hidden="true">
          <span>Light</span>
          <span>Medium</span>
          <span>Dark</span>
        </span>
      </div>
    </div>
  );
}

/** Words, kept as chips. Enter or a comma adds one; ones used before are a tap away. */
export function Words(props: { label: string; value: string[]; search: (typed: string) => Offer[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = createSignal('');
  const has = (w: string) => props.value.some((x) => x.toLowerCase() === w.toLowerCase());
  const add = (raw: string) => {
    const fresh = tagged(raw.split(',')).filter((w) => !has(w));
    if (fresh.length) props.onChange([...props.value, ...fresh]);
    setText('');
  };
  return (
    <Field label={props.label}>
      {(id) => (
        <>
          <Show when={props.value.length}>
            <div class="chips">
              <For each={props.value}>
                {(w) => (
                  <button type="button" class="chip on" aria-label={`Remove ${w}`} onClick={() => props.onChange(props.value.filter((x) => x !== w))}>
                    {w}
                    <Icon name="x" size={14} />
                  </button>
                )}
              </For>
            </div>
          </Show>
          {/* Half-typed words count too: nobody should lose one by pressing Save. */}
          <div
            onFocusOut={(e) => {
              add(text());
              // If it's all one event, the text was '' before and after, so the binding won't clear the field.
              (e.target as HTMLInputElement).value = '';
            }}
          >
            <Combo
              id={id}
              label={props.label}
              many
              value={text()}
              placeholder={props.placeholder}
              search={(typed) => props.search(typed).filter((o) => !has(o.value))}
              onType={(v) => {
                if (!v.includes(',')) return void setText(v);
                add(v);
                (document.getElementById(id) as HTMLInputElement).value = '';
              }}
              onTake={add}
            />
          </div>
        </>
      )}
    </Field>
  );
}

export const Beans = (props: { value: number; size?: number }) => (
  <span class="beans" role="img" aria-label={`${props.value} out of 5`}>
    <For each={[1, 2, 3, 4, 5]}>
      {(n) => (
        <span class={{ on: n <= props.value }}>
          <Bean size={props.size ?? 16} />
        </span>
      )}
    </For>
  </span>
);

export const Rate = (props: { value: number; onChange: (n: number) => void }) => (
  <div class="rate" role="group" aria-label="Rating, in beans">
    <For each={[1, 2, 3, 4, 5]}>
      {(n) => (
        <button
          type="button"
          class={{ on: n <= props.value }}
          aria-label={`${n} out of 5`}
          aria-pressed={props.value === n ? 'true' : 'false'}
          // Tapping the same bean again clears it.
          onClick={() => props.onChange(props.value === n ? 0 : n)}
        >
          <Bean size={46} />
        </button>
      )}
    </For>
  </div>
);

/** What a cup was made with, each number under its name. */
export const CupNumbers = (props: { cup: Cup }) => {
  const rows = () =>
    [
      ['Coffee', coffee(props.cup.params.dose)],
      [props.cup.espresso ? 'Out' : 'Water', grams(props.cup.params.water)],
      ['Grind', grindText(props.cup.params, props.cup.grindWord)],
      ['Temp', props.cup.params.temp === null ? '' : degrees(props.cup.params.temp, settings().temp)],
      ['Time', props.cup.secs === null ? '' : clock(props.cup.secs)],
    ].filter((r) => r[1]);
  return (
    <span class="numbers">
      <For each={rows()} keyed={false}>
        {(r) => (
          <span>
            <small>{r()[0]}</small>
            {r()[1]}
          </span>
        )}
      </For>
    </span>
  );
};

/**
 * A page's name over a weave a hair wider than it is. `out` is how far the weave goes past the text's box, left and right,
 * in ems: each first and last letter leaves its own gap there.
 */
export const Title = (props: { text: string; weave: number; out: [left: number, right: number] }) => (
  <h1 class="title" style={{ '--left': `${-props.out[0]}em`, '--right': `${-props.out[1]}em` }}>
    {props.text}
    <Weave n={props.weave} />
  </h1>
);

export const IconButton = (props: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" class="icon-btn" aria-label={props.label} title={props.label} disabled={props.disabled} onClick={() => props.onClick()}>
    <Icon name={props.icon} />
  </button>
);

// ---------- Sheets ----------

function Frame(props: { sheet: OpenSheet }) {
  let dialog!: HTMLDialogElement;
  const id = createUniqueId();
  const title = () => (typeof props.sheet.title === 'function' ? props.sheet.title() : props.sheet.title);
  onSettled(() => {
    dialog.showModal();
    // The heading takes the focus, unless the sheet is there to be typed in.
    dialog.querySelector<HTMLElement>('input[autofocus]')?.focus();
    // Older news would only cover the new sheet.
    clearToast();
  });
  /** Something typed that its field hasn't handed over yet. */
  const [typing, setTyping] = createSignal(false);
  let before = '';
  const changed = createMemo(() => !!props.sheet.form && (typing() || props.sheet.form.changed()));
  const onTop = () => sheets().filter((s) => !s.leaving() && !s.bar).at(-1)?.id === props.sheet.id;
  /** Something in here is being picked from. Closing the sheet ends that too. */
  const picking = () => !!sheets().filter((s) => !s.leaving()).at(-1)?.bar;
  // Selecting text can end outside the sheet; only a press that began there closes it.
  let pressed = false;
  return (
    <dialog
      ref={(el) => (dialog = el)}
      class={['sheet', { leaving: props.sheet.leaving(), tall: !!props.sheet.tall }]}
      aria-labelledby={id}
      onCancel={(e) => {
        // Only this dialog's own Escape: a file picker inside it fires the same event.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        leave();
      }}
      onFocusIn={(e) => (before = (e.target as HTMLInputElement).value ?? '')}
      onInput={(e) => setTyping((e.target as HTMLInputElement).value !== before)}
      onFocusOut={() => setTyping(false)}
      // Enter is done with a field, on every screen. It never saves: that's what the button is for.
      onKeyDown={(e) => {
        const el = e.target as HTMLElement;
        if (e.key !== 'Enter' || e.defaultPrevented || !el.matches("input:not([type='checkbox'], [type='file']), textarea.step-note")) return;
        e.preventDefault();
        el.blur();
      }}
      onPointerDown={(e) => (pressed = e.target === e.currentTarget)}
      onClick={(e) => pressed && e.target === e.currentTarget && leave()}
    >
      <div class="sheet-box">
        <header>
          {/* Takes the first focus, so opening a sheet doesn't raise the keyboard. */}
          <h2 id={id} tabindex="-1" autofocus>
            {title()}
          </h2>
          {/* Pressing it leaves a field being typed in alone until the tap is over. Otherwise the number is
              taken half-way, a warning may appear, the sheet grows, and the button slips from under the finger. */}
          <button type="button" class="text-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => leave(undefined, untrack(picking) ? 2 : 1)}>
            {changed() ? 'Cancel' : (props.sheet.done ?? 'Close')}
          </button>
        </header>
        <div class="sheet-body">{props.sheet.view()}</div>
        <Show when={props.sheet.form}>
          {(form) => (
            <footer>
              <button type="button" class="btn primary" disabled={!(form().fresh || changed()) || form().can?.() === false} onMouseDown={(e) => e.preventDefault()} onClick={saveSheet}>
                {form().word?.() ?? 'Save'}
              </button>
            </footer>
          )}
        </Show>
      </div>
      {/* Nothing outside an open dialog can be tapped, so the message comes inside. */}
      <Show when={onTop()}>
        <Toast />
      </Show>
    </dialog>
  );
}

export const Sheets = () => <For each={sheets().filter((s) => !s.bar)}>{(s) => <Frame sheet={s} />}</For>;

/** A question with big, plain answers. `unanswered`: it was closed without one. */
export function ask(title: string, text: string, answers: { label: string; sub?: string; main?: boolean; danger?: boolean; run?: () => void }[], done = 'Cancel', unanswered?: () => void) {
  let answered = false;
  openSheet({
    title,
    done,
    onClose: () => !answered && unanswered?.(),
    view: () => (
      <>
        <Show when={text}>
          <p class="lead">{text}</p>
        </Show>
        <div class="answers">
          <For each={answers}>
            {(a) => (
              <button type="button" class={['btn', { primary: !!a.main, danger: !!a.danger }]} onClick={() => { answered = true; closeSheet(a.run); }}>
                <span>
                  {a.label}
                  <Show when={a.sub}>
                    <small>{a.sub}</small>
                  </Show>
                </span>
              </button>
            )}
          </For>
        </div>
      </>
    ),
  });
}

askUnsavedWith((form, save, discard) =>
  ask(
    'Unsaved changes',
    '',
    [...(form.can?.() === false ? [] : [{ label: form.word?.() ?? 'Save', main: true, run: save }]), { label: 'Discard changes', danger: true, run: discard }],
    'Keep editing',
  ),
);

// ---------- Toast ----------

const [toastNow, setToast] = createSignal<{ text: string; undo?: () => void; action: string } | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string, undo?: () => void, action = 'Undo') {
  clearTimeout(toastTimer);
  setToast({ text, undo, action });
  toastTimer = setTimeout(() => setToast(null), undo ? 7000 : Math.max(3500, text.length * 80));
}

export function clearToast() {
  clearTimeout(toastTimer);
  setToast(null);
}

export const Toast = () => (
  <div class="toast-place" role="status">
    <Show when={toastNow()}>
      {(t) => (
        <div class="toast">
          <span>{t().text}</span>
          <Show when={t().undo}>
            <button
              type="button"
              onClick={() => {
                t().undo!();
                clearToast();
              }}
            >
              {t().action}
            </button>
          </Show>
        </div>
      )}
    </Show>
  </div>
);

// ---------- Theme ----------

export type Theme = 'auto' | 'light' | 'dark';
const stored = (): Theme => {
  try {
    const t = localStorage.getItem('bhinzi:theme');
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return 'auto';
  }
};
const [theme, putTheme] = createSignal<Theme>(stored());
export { theme };
/** The browser's own bar takes the page's colour. */
export function tintBrowser() {
  const page = getComputedStyle(document.documentElement).getPropertyValue('--page').trim();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', page);
}
export function setTheme(t: Theme) {
  putTheme(t);
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  tintBrowser();
  try {
    localStorage.setItem('bhinzi:theme', t);
  } catch {
    /* lasts until the app closes */
  }
}

// ---------- Time ----------

const [now, setNow] = createSignal(Date.now());
/** The time, to the minute: ages and "Today" stay right in an app left open overnight. */
export { now };
export function startClock() {
  const tick = () => setNow(Date.now());
  setInterval(tick, 60_000);
  document.addEventListener('visibilitychange', tick);
}

