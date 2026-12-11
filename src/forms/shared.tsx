// Pieces every record form uses: reference pickers that can create what they
// need, the history/delete actions, and the brew-values editor.
import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';
import { all, canUndo, get, restore, revisionsOf, rollback, softDelete, stateBefore, undo } from '../db/store';
import type { AnyRec, EquipmentType, Revision, Step, Table, Values } from '../db/types';
import {
  brewWater,
  estYield,
  finalRatio,
  fmtRatio,
  topUp,
  coffeeSub,
  coffeeTitle,
  daysSinceRoast,
  equipmentLabel,
  fmt,
  fmtDateTime,
  fmtDuration,
  type Gear,
  kettleWater,
  remaining,
  totalTime,
  warnings,
} from '../domain';
import { Icon, type IconName } from '../ui/icons';
import { Choice, Field, Notice, NumField } from '../ui/kit';
import { openSheet, Sheet, toast } from '../ui/overlay';
import { openForm } from './registry';

// ---------- Reference fields ----------

interface Option {
  id: string;
  title: string;
  sub?: string;
}

interface RefInfo {
  one: string;
  icon: IconName;
  table: Table;
  options: () => Option[];
  create: (onSaved: (rec: AnyRec) => void) => void;
}

const equipmentRef = (type: EquipmentType, icon: IconName): RefInfo => ({
  one: type,
  icon,
  table: 'equipment',
  options: () =>
    all('equipment')
      .filter((e) => e.type === type)
      .map((e) => ({ id: e.id, title: equipmentLabel(e) })),
  create: (onSaved) => openForm('equipment', { preset: { type, lockType: true }, onSaved }),
});

const refs = {
  roaster: {
    one: 'roaster',
    icon: 'flame',
    table: 'roaster',
    options: () => all('roaster').map((r) => ({ id: r.id, title: r.name || 'Unnamed roaster', sub: r.location })),
    create: (onSaved) => openForm('roaster', { onSaved }),
  },
  coffee: {
    one: 'coffee',
    icon: 'bean',
    table: 'coffee',
    options: () => all('coffee').map((c) => ({ id: c.id, title: coffeeTitle(c), sub: coffeeSub(c) })),
    create: (onSaved) => openForm('coffee', { onSaved }),
  },
  beans: {
    one: 'bag of beans',
    icon: 'bag',
    table: 'beans',
    options: () =>
      all('beans').map((b) => {
        const c = get('coffee', b.coffeeId);
        const days = daysSinceRoast(b);
        return {
          id: b.id,
          title: coffeeTitle(c),
          sub: [
            get('roaster', c?.roasterId)?.name,
            `${fmt('bag', remaining(b), b.qtyUnit)} left`,
            days === null ? null : `day ${days}`,
          ]
            .filter(Boolean)
            .join(' · '),
        };
      }),
    create: (onSaved) => openForm('beans', { onSaved }),
  },
  method: {
    one: 'method',
    icon: 'cup',
    table: 'method',
    options: () =>
      all('method').map((m) => ({
        id: m.id,
        title: m.name || 'Unnamed method',
        sub: `${equipmentLabel(get('equipment', m.brewerId))} · ${m.steps.length} steps · ${fmtDuration(totalTime(m.steps, m.values))}`,
      })),
    create: (onSaved) => openForm('method', { onSaved }),
  },
  kettle: equipmentRef('kettle', 'drop'),
  grinder: equipmentRef('grinder', 'gear'),
  brewer: equipmentRef('brewer', 'cup'),
} satisfies Record<string, RefInfo>;

export type RefKind = keyof typeof refs;

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

/**
 * Picks a related record. If none exists yet the field is an "Add" button;
 * otherwise the picker lists them with "New …" on top. Either way the new
 * record is created in a sheet over the current form and selected on save.
 */
export function RefField(props: {
  kind: RefKind;
  label: string;
  value: string;
  onChange: (id: string) => void;
  optional?: boolean;
  hint?: string;
}) {
  const info = (): RefInfo => refs[props.kind];
  const options = () => info().options();
  const current = (): Option | undefined => {
    const found = options().find((o) => o.id === props.value);
    if (found || !props.value) return found;
    // Selected, but since deleted: still show what it is.
    return { id: props.value, title: `${info().one} in the Trash` };
  };
  const createNew = (then?: () => void) =>
    info().create((rec) => {
      props.onChange(rec.id);
      then?.();
    });
  const pick = () =>
    openSheet((close) => (
      <Sheet title={`Choose ${article(info().one)} ${info().one}`} compact>
        <div class="rows">
          <button type="button" class="row accent" onClick={() => createNew(close)}>
            <span class="row-icon">
              <Icon name="plus" size={20} />
            </span>
            <span class="row-text">
              <span class="row-title">New {info().one}</span>
            </span>
          </button>
          <For each={options()} keyed={(o) => o.id}>
            {(o) => (
              <button
                type="button"
                class="row"
                aria-pressed={o().id === props.value ? 'true' : 'false'}
                onClick={() => {
                  props.onChange(o().id);
                  close();
                }}
              >
                <span class="row-text">
                  <span class="row-title">{o().title}</span>
                  <Show when={o().sub}>
                    <span class="row-sub">{o().sub}</span>
                  </Show>
                </span>
                <Show when={o().id === props.value}>
                  <Icon name="check" size={20} class="row-check" />
                </Show>
              </button>
            )}
          </For>
          <Show when={props.optional && props.value}>
            <button
              type="button"
              class="row"
              onClick={() => {
                props.onChange('');
                close();
              }}
            >
              <span class="row-text">
                <span class="row-title muted">None</span>
              </span>
            </button>
          </Show>
        </div>
      </Sheet>
    ));
  return (
    <Field label={props.label} hint={props.hint}>
      <Show
        when={options().length > 0 || props.value}
        fallback={
          <button type="button" class="btn block" onClick={() => createNew()}>
            <Icon name="plus" size={18} />
            Add {article(info().one)} {info().one}
          </button>
        }
      >
        <button type="button" class="ref" onClick={pick}>
          <Icon name={info().icon} size={20} class="ref-icon" />
          <span class="row-text">
            <span class={['row-title', { placeholder: !current() }]}>
              {current()?.title ?? `Choose ${article(info().one)} ${info().one}`}
            </span>
            <Show when={current()?.sub}>
              <span class="row-sub">{current()!.sub}</span>
            </Show>
          </span>
          <Icon name="down" size={18} class="row-chevron" />
        </button>
      </Show>
    </Field>
  );
}

// ---------- History + delete ----------

const fieldNames: Record<string, string> = {
  qty: 'bag weight',
  qtyUnit: 'weight unit',
  tagIds: 'tags',
  beansId: 'beans',
  coffeeId: 'coffee',
  roasterId: 'roaster',
  methodId: 'method',
  kettleId: 'kettle',
  grinderId: 'grinder',
  brewerId: 'brewer',
  dialInId: 'dial-in',
  maxCapacity: 'capacity',
  grindMin: 'lowest grind setting',
  grindMax: 'highest grind setting',
  values: 'starting values',
  overrides: 'adjustments',
  stages: 'freshness stages',
  actual: 'what you did',
  actualDose: 'dose used',
  text: 'notes',
  lowStock: 'low-stock weight',
  lowStockBy: 'low-stock warning type',
  lowStockDoses: 'low-stock doses',
  lowStockUnit: 'low-stock unit',
  temp: 'temperature unit',
  bag: 'bag unit',
  dose: 'dose unit',
  water: 'water unit',
  kettle: 'kettle capacity unit',
  brewer: 'brewer capacity unit',
  endedAt: 'end time',
  startedAt: 'start time',
  doseOutcome: 'what happened to the dose',
};
const words = (key: string) => fieldNames[key] ?? key.replace(/([A-Z])/g, ' $1').toLowerCase();

function describe(rev: Revision): string {
  const after = rev.state as unknown as Record<string, unknown>;
  const prev = stateBefore(rev) as Record<string, unknown> | undefined;
  if (!rev.parent) return 'Created';
  if (!prev) return 'Changed';
  if (prev.deletedAt === null && after.deletedAt !== null) return 'Deleted';
  if (prev.deletedAt !== null && after.deletedAt === null) return 'Restored';
  const verb = rev.kind === 'undo' ? 'Undid a change to' : rev.kind === 'rollback' ? 'Rolled back' : 'Changed';
  const keys = Object.keys({ ...prev, ...after }).filter(
    (k) => k !== 'updatedAt' && JSON.stringify(prev[k]) !== JSON.stringify(after[k]),
  );
  return `${verb} ${keys.map(words).join(', ') || 'nothing'}`;
}

function HistorySheet(props: { id: string }) {
  const revs = () => revisionsOf(props.id).slice().reverse();
  return (
    <Sheet title="History" compact>
      <button type="button" class="btn block" disabled={!canUndo(props.id)} onClick={() => undo(props.id)}>
        <Icon name="undo" size={18} /> Undo last change
      </button>
      <ol class="timeline">
        <For each={revs()}>
          {(rev, i) => (
            <li>
              <div>
                <strong>{describe(rev)}</strong>
                <span class="row-sub">{fmtDateTime(rev.at)}</span>
              </div>
              <Show when={i() > 0} fallback={<span class="badge">Current</span>}>
                <button type="button" class="btn sm" onClick={() => rollback(props.id, rev.id)}>
                  Roll back to here
                </button>
              </Show>
            </li>
          )}
        </For>
      </ol>
    </Sheet>
  );
}

export const openHistory = (id: string) => openSheet(() => <HistorySheet id={id} />);

export function deleteRecord(id: string, name: string, then?: () => void) {
  softDelete(id);
  then?.();
  toast(`${name} moved to the Trash`, { label: 'Undo', run: () => restore(id) });
}

/** History and Delete, at the bottom of every edit form. */
export function RecordActions(props: { id: string; name: string; close: () => void; children?: JSX.Element }) {
  return (
    <div class="record-actions">
      {props.children}
      <button type="button" class="btn" onClick={() => openHistory(props.id)}>
        <Icon name="history" size={18} /> History
      </button>
      <button type="button" class="btn danger" onClick={() => deleteRecord(props.id, props.name, props.close)}>
        <Icon name="trash" size={18} /> Delete
      </button>
    </div>
  );
}

export function TrashedNotice(props: { rec: AnyRec | undefined }) {
  return (
    <Show when={props.rec?.deletedAt}>
      <div class="notice warn">
        <Icon name="trash" size={18} />
        <span>This is in the Trash.</span>
        <button type="button" class="btn sm" onClick={() => restore(props.rec!.id)}>
          Restore
        </button>
      </div>
    </Show>
  );
}

// ---------- Brew values (the free variables of a Method / Dial-in) ----------

export type SetValues = (fn: (v: Values) => void) => void;

export function CoreValues(props: { values: Values; set: SetValues; gear: Gear }) {
  const range = () => {
    const g = props.gear.grinder;
    return g && (g.grindMin !== null || g.grindMax !== null) ? `${g.grindMin ?? '…'}–${g.grindMax ?? '…'}` : undefined;
  };
  const filters = () => {
    const list = props.gear.brewer?.filterTypes ?? [];
    const current = props.values.filter;
    return (current && !list.includes(current) ? [current, ...list] : list).map((f) => ({ value: f, label: f }));
  };
  return (
    <>
      <div class="grid2">
        <NumField
          label="Coffee dose"
          kind="dose"
          value={props.values.dose}
          onChange={(v) => props.set((d) => void (d.dose = v ?? 0))}
        />
        <NumField
          label="Water temperature"
          kind="temp"
          value={props.values.temp}
          onChange={(v) => props.set((d) => void (d.temp = v ?? 0))}
        />
      </div>
      <NumField
        label="Grind setting"
        value={props.values.grind}
        hint={range() ? `This grinder goes from ${range()}.` : undefined}
        onChange={(v) => props.set((d) => void (d.grind = v))}
      />
      <Show
        when={filters().length}
        fallback={
          <Show when={props.gear.brewer}>
            <Field label="Filter">
              <p class="field-hint">This brewer has no filter types yet. Add them to the brewer to choose one here.</p>
            </Field>
          </Show>
        }
      >
        <Choice
          label="Filter"
          optional
          value={props.values.filter}
          options={filters()}
          onChange={(v) => props.set((d) => void (d.filter = v))}
        />
      </Show>
    </>
  );
}

/** Under a top-up's total: what that means in water to add. */
export function topUpHint(steps: Step[], v: Values, i: number): string | undefined {
  const add = topUp(steps, v, i);
  return add === null ? undefined : `About ${fmt('water', Math.round(add))} more, on an estimated ${fmt('water', Math.round(estYield(steps, v)))} from the brewer`;
}

export function Totals(props: { steps: Step[]; values: Values; gear: Gear }) {
  return (
    <>
      <dl class="stats">
        <div>
          <dt>Brew water</dt>
          <dd>{fmt('water', brewWater(props.steps, props.values))}</dd>
        </div>
        <div>
          <dt>From kettle</dt>
          <dd>{fmt('water', kettleWater(props.steps, props.values))}</dd>
        </div>
        <div>
          <dt>Total time</dt>
          <dd>{fmtDuration(totalTime(props.steps, props.values))}</dd>
        </div>
        <div>
          <dt>Est. yield</dt>
          <dd>{fmt('water', Math.round(estYield(props.steps, props.values)))}</dd>
        </div>
        <div>
          <dt>Brew ratio</dt>
          <dd>{fmtRatio(props.values.dose > 0 ? brewWater(props.steps, props.values) / props.values.dose : null)}</dd>
        </div>
        <div>
          <dt>Final ratio</dt>
          <dd>{fmtRatio(finalRatio(props.steps, props.values))}</dd>
        </div>
      </dl>
      <For each={warnings(props.steps, props.values, props.gear)}>{(w) => <Notice>{w}</Notice>}</For>
    </>
  );
}

/** Each step's water and duration. */
export function StepValuesFields(props: { steps: Step[]; values: Values; set: SetValues }) {
  return (
    <For each={props.steps}>
      {(step, i) => (
        <div class="step-card">
          <div class="step-head">
            <span class="step-num">{i() + 1}</span>
            <strong>{step.name || 'Step'}</strong>
            <Show when={step.postBrew}>
              <span class="badge">After brew</span>
            </Show>
          </div>
          <div class="grid2">
            <NumField
              label={step.postBrew ? 'Top up to' : step.kettle ? 'Water (kettle)' : 'Water'}
              kind="water"
              placeholder="None"
              hint={topUpHint(props.steps, props.values, i())}
              value={props.values.steps[i()]?.water ?? null}
              onChange={(v) => props.set((d) => void (d.steps[i()].water = v))}
            />
            <NumField
              label="Duration"
              suffix="sec"
              placeholder="Untimed"
              value={props.values.steps[i()]?.duration ?? null}
              onChange={(v) => props.set((d) => void (d.steps[i()].duration = v))}
            />
          </div>
        </div>
      )}
    </For>
  );
}

/** Dose, temperature, grind, filter, then every step, then totals and warnings. */
export function ValuesForm(props: { steps: Step[]; values: Values; set: SetValues; gear: Gear }) {
  return (
    <>
      <CoreValues values={props.values} set={props.set} gear={props.gear} />
      <StepValuesFields steps={props.steps} values={props.values} set={props.set} />
      <Totals steps={props.steps} values={props.values} gear={props.gear} />
    </>
  );
}
