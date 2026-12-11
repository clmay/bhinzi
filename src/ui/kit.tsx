// Shared building blocks: fields, choices, rows, empty states.
import type { JSX } from '@solidjs/web';
import {
  createSignal,
  createStore,
  createUniqueId,
  For,
  Show,
  type Store,
  type StoreSetter,
} from 'solid-js';
import { to } from '../base';
import { create } from '../db/store';
import type { TagKind } from '../db/types';
import { fromDisplay, round, tagKinds, tagsOf, toDisplay, type UnitKind, unitLabels, unitOf } from '../domain';
import { Icon, type IconName, Star } from './icons';

// ---------- Drafts ----------

/**
 * A form's working copy. It starts from `source()` and is replaced whenever the
 * source changes (e.g. the record is undone or rolled back while the form is open).
 */
export function useDraft<T extends object>(source: () => T) {
  // The derived form of createStore; its overloads can't be resolved for a generic T.
  const derive = createStore as unknown as (fn: () => T) => [Store<T>, StoreSetter<T>];
  const [d, setD] = derive(() => source());
  const [dirty, setDirty] = createSignal(false);
  const set = (fn: (draft: T) => void) => {
    setDirty(true);
    setD((x) => void fn(x));
  };
  return { d, set, dirty, clean: () => setDirty(false) };
}

/** Remove a value from a draft array in place (stores track items, so don't replace the array). */
export function pull<T>(list: T[], item: T) {
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
}

// ---------- Fields ----------

export function Field(props: { label: string; hint?: string; for?: string; children: JSX.Element }) {
  return (
    <div class="field">
      <label class="field-label" for={props.for}>
        {props.label}
      </label>
      {props.children}
      <Show when={props.hint}>
        <p class="field-hint">{props.hint}</p>
      </Show>
    </div>
  );
}

export function TextField(props: {
  label: string;
  value: string;
  onInput: (v: string) => void;
  type?: 'text' | 'url' | 'date';
  placeholder?: string;
  hint?: string;
  multiline?: boolean;
  autofocus?: boolean;
}) {
  const id = createUniqueId();
  const focus = (el: HTMLElement) => props.autofocus && queueMicrotask(() => el.focus());
  return (
    <Field label={props.label} hint={props.hint} for={id}>
      <Show
        when={props.multiline}
        fallback={
          <input
            id={id}
            ref={focus}
            class="input"
            type={props.type ?? 'text'}
            value={props.value}
            placeholder={props.placeholder}
            autocomplete="off"
            onInput={(e) => props.onInput(e.currentTarget.value)}
          />
        }
      >
        <textarea
          id={id}
          class="input"
          rows="3"
          value={props.value}
          placeholder={props.placeholder}
          onInput={(e) => props.onInput(e.currentTarget.value)}
        />
      </Show>
    </Field>
  );
}

/**
 * Number input. With `kind`, the value is stored in the canonical unit and
 * shown in the user's unit (or in `unit`, when given).
 */
export function NumField(props: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  kind?: UnitKind;
  unit?: string;
  suffix?: string;
  placeholder?: string;
  hint?: string;
}) {
  const id = createUniqueId();
  const unit = () => (props.kind ? ((props.unit as ReturnType<typeof unitOf>) ?? unitOf(props.kind)) : undefined);
  const show = (v: number | null) =>
    v === null ? '' : String(props.kind ? round(toDisplay(props.kind, v, unit()), unit()!) : v);
  const parse = (t: string): number | null => {
    if (t.trim() === '') return null;
    const n = Number(t.replace(',', '.'));
    if (!Number.isFinite(n)) return null;
    return props.kind ? fromDisplay(props.kind, n, unit()) : n;
  };
  // While the user is typing here the field shows exactly what they typed;
  // otherwise it shows the value, formatted.
  const [typed, setTyped] = createSignal<string | null>(null);
  const text = () => typed() ?? show(props.value);
  return (
    <Field label={props.label} hint={props.hint} for={id}>
      <div class="input adorned">
        <input
          id={id}
          type="text"
          inputmode="decimal"
          autocomplete="off"
          value={text()}
          placeholder={props.placeholder}
          onBlur={() => setTyped(null)}
          onInput={(e) => {
            setTyped(e.currentTarget.value);
            props.onChange(parse(e.currentTarget.value));
          }}
        />
        <Show when={unit() || props.suffix}>
          <span class="adornment">{unit() ? unitLabels[unit()!] : props.suffix}</span>
        </Show>
      </div>
    </Field>
  );
}

/** A small set of mutually exclusive options, shown as chips. */
export function Choice<T extends string>(props: {
  label?: string;
  value: T | '';
  options: { value: T; label: string }[];
  onChange: (v: T | '') => void;
  /** Tapping the selected option clears it. */
  optional?: boolean;
  hint?: string;
}) {
  const chips = (
    <div class="choice" role="radiogroup" aria-label={props.label}>
      {/* Options are often built inline, so rows are keyed by value, not by object. */}
      <For each={props.options} keyed={(o) => o.value}>
        {(o) => (
          <button
            type="button"
            role="radio"
            aria-checked={props.value === o().value ? 'true' : 'false'}
            class={['chip', { on: props.value === o().value }]}
            onClick={() => props.onChange(props.optional && props.value === o().value ? '' : o().value)}
          >
            {o().label}
          </button>
        )}
      </For>
    </div>
  );
  return (
    <Show when={props.label} fallback={chips}>
      <Field label={props.label!} hint={props.hint}>
        {chips}
      </Field>
    </Show>
  );
}

export function Check(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label class="check">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.currentTarget.checked)} />
      <span>{props.label}</span>
    </label>
  );
}

/** Free-text list (e.g. a brewer's filter types). */
export function ListInput(props: {
  label: string;
  items: string[];
  onAdd: (item: string) => void;
  onRemove: (item: string) => void;
  placeholder?: string;
  hint?: string;
}) {
  const id = createUniqueId();
  const [text, setText] = createSignal('');
  const add = () => {
    const v = text().trim();
    if (v && !props.items.includes(v)) props.onAdd(v);
    setText('');
  };
  return (
    <Field label={props.label} hint={props.hint} for={id}>
      <Show when={props.items.length}>
        <div class="chips">
          <For each={props.items}>
            {(item) => (
              <span class="chip on removable">
                {item}
                <button
                  type="button"
                  aria-label={`Remove ${item}`}
                  onClick={() => props.onRemove(item)}
                >
                  <Icon name="x" size={14} />
                </button>
              </span>
            )}
          </For>
        </div>
      </Show>
      <div class="input adorned">
        <input
          id={id}
          type="text"
          autocomplete="off"
          value={text()}
          placeholder={props.placeholder}
          onInput={(e) => setText(e.currentTarget.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" class="adornment-btn" onClick={add} disabled={!text().trim()}>
          Add
        </button>
      </div>
    </Field>
  );
}

/**
 * Tags of one kind: a searchable list of every tag of that kind entered
 * before, plus "Add [x]". Tasting notes and review tags never mix.
 */
export function TagInput(props: {
  kind: TagKind;
  ids: string[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onManage?: () => void;
}) {
  const id = createUniqueId();
  const [q, setQ] = createSignal('');
  const [open, setOpen] = createSignal(false);
  const info = () => tagKinds[props.kind];
  const term = () => q().trim().toLowerCase();
  const selected = () => tagsOf(props.kind).filter((t) => props.ids.includes(t.id));
  const matches = () =>
    tagsOf(props.kind).filter((t) => !props.ids.includes(t.id) && t.name.toLowerCase().includes(term()));
  const exact = () => tagsOf(props.kind).find((t) => t.name.toLowerCase() === term());
  const add = (tagId: string) => {
    if (!props.ids.includes(tagId)) props.onAdd(tagId);
    setQ('');
  };
  const addTyped = () => {
    if (!term()) return;
    add(exact()?.id ?? create('tag', { kind: props.kind, name: q().trim() }).id);
  };
  return (
    <Field label={info().title} for={id}>
      <Show when={selected().length}>
        <div class="chips">
          <For each={selected()}>
            {(t) => (
              <span class={['chip', 'on', 'removable', `tag-${props.kind}`]}>
                {t.name}
                <button
                  type="button"
                  aria-label={`Remove ${t.name}`}
                  onClick={() => props.onRemove(t.id)}
                >
                  <Icon name="x" size={14} />
                </button>
              </span>
            )}
          </For>
        </div>
      </Show>
      <div class="combo">
        <div class="input adorned">
          <Icon name="search" size={18} class="lead" />
          <input
            id={id}
            type="text"
            autocomplete="off"
            value={q()}
            placeholder={`Search or add a ${info().one}`}
            onInput={(e) => setQ(e.currentTarget.value)}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTyped();
              }
            }}
          />
        </div>
        <Show when={open() && (matches().length > 0 || term())}>
          {/* preventDefault keeps the input focused, so the list stays open */}
          <ul class="dropdown" onPointerDown={(e) => e.preventDefault()}>
            <For each={matches()}>
              {(t) => (
                <li>
                  <button type="button" onClick={() => add(t.id)}>
                    {t.name}
                  </button>
                </li>
              )}
            </For>
            <Show when={term() && !exact()}>
              <li>
                <button type="button" class="add" onClick={addTyped}>
                  <Icon name="plus" size={16} /> Add “{q().trim()}”
                </button>
              </li>
            </Show>
          </ul>
        </Show>
      </div>
      <Show when={props.onManage}>
        <button type="button" class="btn text sm start" onClick={() => props.onManage?.()}>
          Rename or delete {info().title.toLowerCase()}
        </button>
      </Show>
    </Field>
  );
}

export function Stars(props: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <div class={['stars', { readonly: !props.onChange }]} role="radiogroup" aria-label="Rating">
      <For each={[1, 2, 3, 4, 5]}>
        {(n) => (
          <button
            type="button"
            role="radio"
            aria-checked={props.value === n ? 'true' : 'false'}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            class={{ on: n <= props.value }}
            disabled={!props.onChange}
            // Tapping the current rating again clears it to 0.
            onClick={() => props.onChange?.(props.value === n ? 0 : n)}
          >
            <Star on={n <= props.value} size={props.size} />
          </button>
        )}
      </For>
    </div>
  );
}

// ---------- Lists, sections, empty states ----------

export function Section(props: { title: string; action?: JSX.Element; children: JSX.Element }) {
  return (
    <section class="section">
      <header class="section-head">
        <h2>{props.title}</h2>
        {props.action}
      </header>
      {props.children}
    </section>
  );
}

export function Rows(props: { children: JSX.Element }) {
  return <div class="rows">{props.children}</div>;
}

/** One line in a list. Renders a link with `href`, otherwise a button. */
export function Row(props: {
  title: string;
  sub?: string;
  icon?: IconName;
  /** Colours the icon; tags use it to show their kind. */
  tone?: 'tasting' | 'review';
  badge?: string;
  badgeTone?: 'warn';
  trailing?: JSX.Element;
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <Show when={props.icon}>
        <span class={['row-icon', props.tone]}>
          <Icon name={props.icon!} size={20} />
        </span>
      </Show>
      <span class="row-text">
        <span class="row-title">
          {props.title}
          <Show when={props.badge}>
            <span class={['badge', props.badgeTone]}>{props.badge}</span>
          </Show>
        </span>
        <Show when={props.sub}>
          <span class="row-sub">{props.sub}</span>
        </Show>
      </span>
      {props.trailing ?? <Icon name="right" size={18} class="row-chevron" />}
    </>
  );
  return (
    <Show
      when={props.href}
      fallback={
        <button type="button" class="row" onClick={() => props.onClick?.()}>
          {body}
        </button>
      }
    >
      <a class="row" href={to(props.href!)}>
        {body}
      </a>
    </Show>
  );
}

export function Empty(props: { icon: IconName; title: string; text?: string; action?: JSX.Element }) {
  return (
    <div class="empty">
      <span class="empty-icon">
        <Icon name={props.icon} size={28} />
      </span>
      <h3>{props.title}</h3>
      <Show when={props.text}>
        <p>{props.text}</p>
      </Show>
      {props.action}
    </div>
  );
}

export function Meter(props: { value: number; max: number; low?: boolean }) {
  const pct = () => (props.max > 0 ? Math.max(0, Math.min(100, (props.value / props.max) * 100)) : 0);
  return (
    <div class={['meter', { low: props.low }]} role="img" aria-label={`${Math.round(pct())}% left`}>
      <span style={{ width: `${pct()}%` }} />
    </div>
  );
}

export function Notice(props: { children: JSX.Element; kind?: 'warn' | 'info' }) {
  return (
    <p class={['notice', props.kind ?? 'warn']}>
      <Icon name="alert" size={18} />
      <span>{props.children}</span>
    </p>
  );
}
