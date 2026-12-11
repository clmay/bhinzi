// "Start a brew": pick Beans + Method, check the plan, go.
import { useNavigate } from '@solidjs/router';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { to } from '../base';
import { clone, create, get } from '../db/store';
import type { ScaleMode, Step, Values } from '../db/types';
import {
  activeBrew,
  currentDialIn,
  daysSinceRoast,
  fmt,
  fmtDuration,
  gearOf,
  pickStage,
  scaleValues,
  stageValues,
  topUp,
} from '../domain';
import { platform } from '../platform';
import { Icon } from '../ui/icons';
import { Choice, Notice, NumField, Section } from '../ui/kit';
import { closeAllSheets, Sheet } from '../ui/overlay';
import { openForm, registerForm } from './registry';
import { RefField, Totals } from './shared';

/** "Add 120 g → 160 g total", or for a top-up after the brew, "Top up to 280 g · about 154 g more" */
export function waterTarget(steps: Step[], v: Values, i: number): string {
  const w = v.steps[i]?.water;
  if (w == null) return 'No water';
  if (steps[i]?.postBrew) return `Top up to ${fmt('water', w)} · about ${fmt('water', Math.round(topUp(steps, v, i) ?? 0))} more`;
  const total = v.steps.slice(0, i + 1).reduce((sum, s, j) => sum + (steps[j]?.postBrew ? 0 : (s.water ?? 0)), 0);
  return total === w ? `Add ${fmt('water', w)}` : `Add ${fmt('water', w)} → ${fmt('water', total)} total`;
}

export function Plan(props: { steps: Step[]; values: Values }) {
  return (
    <ol class="plan">
      <For each={props.steps}>
        {(s, i) => (
          <li>
            <div class="plan-line">
              <strong>{s.name || 'Step'}</strong>
              <span class="muted">{fmtDuration(props.values.steps[i()]?.duration)}</span>
            </div>
            <span class="muted">
              {waterTarget(props.steps, props.values, i())}
              {s.instructions && ` · ${s.instructions}`}
            </span>
          </li>
        )}
      </For>
    </ol>
  );
}

registerForm('brew', (props) => {
  const navigate = useNavigate();
  const [beansId, setBeansId] = createSignal(props.preset?.beansId ?? '');
  const [methodId, setMethodId] = createSignal(props.preset?.methodId ?? '');
  const [stageChoice, setStageChoice] = createSignal('auto');
  const [dose, setDose] = createSignal<number | null>(null);
  const [mode, setMode] = createSignal<ScaleMode>('batch');

  const beans = () => get('beans', beansId());
  const method = () => get('method', methodId());
  const dial = createMemo(() => {
    const b = beans();
    const m = method();
    return b && m ? currentDialIn(m.id, b.coffeeId) : undefined;
  });
  // Until the first brew there is no Dial-in yet: preview the Method's starting values.
  const source = () => dial() ?? (method() ? { values: method()!.values, stages: [] } : undefined);
  const days = () => (beans() ? daysSinceRoast(beans()!) : null);
  const autoStage = () => pickStage(source()?.stages ?? [], days());
  const stageIndex = () =>
    stageChoice() === 'auto' ? autoStage() : stageChoice() === 'none' ? null : Number(stageChoice());
  const base = createMemo(() => (source() ? stageValues(source()!, stageIndex()) : undefined));
  const scaled = () => dose() !== null && base() !== undefined && dose() !== base()!.dose;
  const planned = createMemo(() => (scaled() ? scaleValues(base()!, dose()!, mode()) : base()));
  const reset = () => {
    setStageChoice('auto');
    setDose(null);
  };

  const start = () => {
    const b = beans();
    const m = method();
    const p = planned();
    if (!b || !m || !p) return;
    platform.prepareNotifications();
    const d =
      dial() ??
      create('dialin', { methodId: m.id, coffeeId: b.coffeeId, version: 1, values: clone(m.values), stages: [] });
    const brew = create('brew', {
      beansId: b.id,
      methodId: m.id,
      dialInId: d.id,
      stageIndex: stageIndex(),
      scaleMode: scaled() ? mode() : null,
      steps: clone(m.steps),
      planned: clone(p),
      status: 'in_progress',
      doseOutcome: null,
      startedAt: Date.now(),
      endedAt: null,
      actualDose: p.dose,
      actual: p.steps.map(() => ({ startedAt: null, endedAt: null, water: null })),
    });
    closeAllSheets();
    navigate(to(`/brew/${brew.id}`));
  };

  return (
    <Sheet title="Start a brew">
      <Show
        when={!activeBrew()}
        fallback={
          <>
            <Notice kind="info">A brew is already in progress.</Notice>
            <button
              type="button"
              class="btn primary block lg"
              onClick={() => {
                const id = activeBrew()?.id;
                closeAllSheets();
                if (id) navigate(to(`/brew/${id}`));
              }}
            >
              Resume it
            </button>
          </>
        }
      >
        <RefField
          kind="beans"
          label="Beans"
          value={beansId()}
          onChange={(id) => {
            setBeansId(id);
            reset();
          }}
        />
        <RefField
          kind="method"
          label="Method"
          value={methodId()}
          onChange={(id) => {
            setMethodId(id);
            reset();
          }}
        />

        <Show when={planned() && method()}>
          <Section
            title="Dial-in"
            action={
              <Show when={dial()}>
                <button type="button" class="btn text sm" onClick={() => openForm('dialin', { id: dial()!.id })}>
                  Edit
                </button>
              </Show>
            }
          >
            <p class="field-hint">
              <Show when={dial()} fallback="First brew of this coffee with this method, so it starts from the method's values.">
                Version {dial()!.version}
              </Show>
              {days() !== null && ` · Day ${days()} since roast`}
            </p>
            <Show when={(source()?.stages.length ?? 0) > 0}>
              <Choice
                label="Freshness stage"
                value={stageChoice()}
                options={[
                  {
                    value: 'auto',
                    label: `Auto (${autoStage() === null ? 'none' : source()!.stages[autoStage()!].name || 'stage'})`,
                  },
                  { value: 'none', label: 'None' },
                  ...source()!.stages.map((s, i) => ({ value: String(i), label: s.name || `Stage ${i + 1}` })),
                ]}
                onChange={(v) => {
                  setStageChoice(v || 'auto');
                  setDose(null);
                }}
              />
            </Show>
            <NumField label="Coffee dose for this brew" kind="dose" value={dose() ?? base()!.dose} onChange={setDose} />
            <Show when={scaled()}>
              <Choice
                label="Scale as"
                value={mode()}
                options={[
                  { value: 'batch', label: 'Bigger batch, same strength' },
                  { value: 'strength', label: 'Same batch, stronger' },
                ]}
                hint={
                  mode() === 'batch'
                    ? 'Coffee and every water amount scale together. Step times stay the same; adjust them yourself if needed.'
                    : 'Only the coffee changes. Water stays the same.'
                }
                onChange={(v) => v && setMode(v)}
              />
            </Show>
          </Section>

          <Section title="Plan">
            <dl class="stats">
              <div>
                <dt>Coffee</dt>
                <dd>{fmt('dose', planned()!.dose)}</dd>
              </div>
              <div>
                <dt>Water</dt>
                <dd>{fmt('temp', planned()!.temp)}</dd>
              </div>
              <div>
                <dt>Grind</dt>
                <dd>{planned()!.grind ?? '—'}</dd>
              </div>
              <div>
                <dt>Filter</dt>
                <dd>{planned()!.filter || '—'}</dd>
              </div>
            </dl>
            <Plan steps={method()!.steps} values={planned()!} />
            <Totals steps={method()!.steps} values={planned()!} gear={gearOf(method())} />
          </Section>
        </Show>
        <button type="button" class="btn primary block lg sticky" disabled={!planned() || !beans()} onClick={start}>
          <Icon name="cup" size={20} /> Start brew
        </button>
      </Show>
    </Sheet>
  );
});
