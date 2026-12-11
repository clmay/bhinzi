// The guided brew: prep, then one timed step after another.
import { useBeforeLeave, useNavigate, useParams } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import { to } from '../base';
import { clone, get, update } from '../db/store';
import type { Brew } from '../db/types';
import { coffeeTitle, currentStep, equipmentLabel, fmt, fmtDuration, gearOf } from '../domain';
import { waterTarget } from '../forms/brew';
import { platform } from '../platform';
import { Icon } from '../ui/icons';
import { NumField } from '../ui/kit';
import { choose } from '../ui/overlay';
import { NotFound } from './page';

/** Asks what happened to the dose, then ends the brew. Resolves false if the user keeps brewing. */
async function discard(brew: Brew): Promise<boolean> {
  const choice = await choose(
    'Discard this brew?',
    [
      { label: 'Discard — dose goes back in the bag', value: 'retained' },
      { label: 'Discard — dose was thrown out', value: 'discarded', kind: 'danger' },
      { label: 'Keep brewing', value: 'cancel', kind: 'primary' },
    ],
    "There's no pause and no going back a step. What happened to the coffee you weighed?",
  );
  if (choice === 'cancel') return false;
  update(brew, { status: 'discarded', doseOutcome: choice as Brew['doseOutcome'], endedAt: Date.now() });
  return true;
}

export function BrewLive() {
  const params = useParams();
  const navigate = useNavigate();
  const brew = () => get('brew', params.id);
  // A finished or discarded brew has nothing to guide: show its page instead.
  createEffect(
    () => {
      const b = brew();
      return b && b.status !== 'in_progress' ? b.id : undefined;
    },
    (id) => {
      if (id) navigate(to(`/brews/${id}`), { replace: true });
    },
  );
  return (
    <Show when={brew()} fallback={<NotFound />}>
      {(b) => (
        <Show when={b().status === 'in_progress'}>
          <Live brew={b()} />
        </Show>
      )}
    </Show>
  );
}

const RING = 2 * Math.PI * 54;

function Live(props: { brew: Brew }) {
  const navigate = useNavigate();
  const gear = createMemo(() => gearOf(get('method', props.brew.methodId)));

  // Timers are computed from start timestamps; the tick only redraws.
  const [now, setNow] = createSignal(Date.now());
  onSettled(() => {
    const tick = setInterval(() => setNow(Date.now()), 200);
    const release = platform.keepAwake();
    return () => {
      clearInterval(tick);
      release();
      platform.stopAlarm();
    };
  });

  // Clamped so nothing reads past the last step while a finished brew navigates away.
  const idx = createMemo(() => {
    const i = currentStep(props.brew);
    return i < 0 ? props.brew.steps.length - 1 : i;
  });
  const step = () => props.brew.steps[idx()];
  const plan = () => props.brew.planned.steps[idx()];
  const startedAt = () => props.brew.actual[idx()]?.startedAt ?? null;
  const started = () => startedAt() !== null;
  const elapsed = () => (startedAt() === null ? 0 : Math.max(0, now() - startedAt()!) / 1000);
  const left = () => (plan()?.duration == null ? null : plan().duration! - elapsed());
  const overdue = createMemo(() => started() && left() !== null && left()! <= 0);
  const isLast = () => idx() === props.brew.steps.length - 1;
  const nextStep = () => props.brew.steps[idx() + 1];

  const [silenced, setSilenced] = createSignal(-1);
  const ringing = createMemo(() => overdue() && silenced() !== idx());
  const [dose, setDose] = createSignal<number | null>(null);
  // What the user typed for this step's water; until then, the planned amount.
  const [typed, setTyped] = createSignal<{ step: number; water: number | null }>();
  const water = () => (typed()?.step === idx() ? typed()!.water : (plan()?.water ?? null));

  // When the countdown hits zero the alarm starts; the stopwatch keeps running.
  createEffect(
    () => ringing(),
    (on) => {
      if (on) platform.startAlarm();
      else platform.stopAlarm();
    },
  );

  // Also schedule a notification for the end time, in case the screen is off.
  createEffect(
    () => {
      const at = startedAt();
      const d = plan()?.duration;
      if (at === null || d == null) return undefined;
      return {
        at: at + d * 1000,
        title: `${step().name || 'Step'}: time's up`,
        body: nextStep() ? `Next: ${nextStep().name || 'next step'}` : 'Finish the brew.',
      };
    },
    (n) => (n ? platform.scheduleNotification(n.at, n.title, n.body) : undefined),
  );

  // No pause and no stepping back: leaving the flow means discarding the brew.
  useBeforeLeave((e) => {
    const b = get('brew', props.brew.id);
    if (b?.status !== 'in_progress' || e.defaultPrevented) return;
    e.preventDefault();
    void discard(b).then((ok) => ok && e.retry(true));
  });

  const start = () => {
    platform.prepareNotifications();
    const actual = clone(props.brew.actual);
    actual[0].startedAt = Date.now();
    update(props.brew, { actual, actualDose: dose() ?? props.brew.planned.dose });
  };

  const done = () => {
    const t = Date.now();
    const i = idx();
    const actual = clone(props.brew.actual);
    actual[i].endedAt = t;
    actual[i].water = plan().water === null ? null : water();
    setNow(t);
    if (isLast()) {
      update(props.brew, { actual, status: 'completed', endedAt: t });
    } else {
      // Ending a step starts the next one.
      actual[i + 1].startedAt = t;
      update(props.brew, { actual });
    }
  };

  const quit = async () => {
    if (await discard(props.brew)) navigate(to('/'), { replace: true });
  };

  const ringOffset = () => {
    const d = plan()?.duration;
    if (!started() || d == null || d <= 0) return 0;
    return RING * Math.min(1, elapsed() / d);
  };

  return (
    <div class={['live', { overdue: ringing() }]}>
      <header class="live-head">
        <button type="button" class="btn icon-only" aria-label="Discard brew" onClick={quit}>
          <Icon name="x" size={22} />
        </button>
        <span class="live-title">{coffeeTitle(get('coffee', get('beans', props.brew.beansId)?.coffeeId))}</span>
        <span class="live-count">
          {started() ? `${idx() + 1} / ${props.brew.steps.length}` : 'Prep'}
        </span>
      </header>
      <div class="live-dots" aria-hidden="true">
        <For each={props.brew.steps}>
          {(_, i) => <span class={{ done: started() && i() < idx(), now: started() && i() === idx() }} />}
        </For>
      </div>

      <Show
        when={started()}
        fallback={
          <main class="live-main">
            <h1>Get ready</h1>
            <ol class="prep">
              <li>
                <Icon name="drop" size={22} />
                <div>
                  <span>
                    Start the kettle at <strong>{fmt('temp', props.brew.planned.temp)}</strong>
                  </span>
                  <Show when={gear().kettle}>
                    <span class="row-sub">{equipmentLabel(gear().kettle)}</span>
                  </Show>
                </div>
              </li>
              <li>
                <Icon name="bean" size={22} />
                <div>
                  <span>
                    Weigh <strong>{fmt('dose', props.brew.planned.dose)}</strong> of coffee
                  </span>
                  <NumField
                    label="What you actually weighed"
                    kind="dose"
                    value={dose() ?? props.brew.planned.dose}
                    onChange={setDose}
                  />
                </div>
              </li>
              <li>
                <Icon name="gear" size={22} />
                <div>
                  <span>
                    Grind at <strong>{props.brew.planned.grind ?? '—'}</strong>
                  </span>
                  <Show when={gear().grinder}>
                    <span class="row-sub">{equipmentLabel(gear().grinder)}</span>
                  </Show>
                </div>
              </li>
              <Show when={props.brew.planned.filter}>
                <li>
                  <Icon name="flask" size={22} />
                  <div>
                    <span>
                      Use the <strong>{props.brew.planned.filter}</strong> filter
                    </span>
                    <Show when={gear().brewer}>
                      <span class="row-sub">{equipmentLabel(gear().brewer)}</span>
                    </Show>
                  </div>
                </li>
              </Show>
            </ol>
            <div class="live-next">
              <span class="eyebrow">First step</span>
              <strong>{step().name || 'Step'}</strong>
              <span>
                {waterTarget(props.brew.steps, props.brew.planned, 0)}
                {plan().duration != null && ` · ${fmtDuration(plan().duration)}`}
              </span>
            </div>
          </main>
        }
      >
        <main class="live-main">
          <h1>{step().name || 'Step'}</h1>
          <p class="live-target">{waterTarget(props.brew.steps, props.brew.planned, idx())}</p>
          <Show when={step().instructions}>
            <p class="live-instructions">{step().instructions}</p>
          </Show>

          <div class="ring" role="timer" aria-live="off">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle class="ring-track" cx="60" cy="60" r="54" />
              <circle
                class="ring-bar"
                cx="60"
                cy="60"
                r="54"
                stroke-dasharray={String(RING)}
                stroke-dashoffset={String(ringOffset())}
              />
            </svg>
            <div class="ring-text">
              <Show when={left() !== null} fallback={<span class="clock">{fmtDuration(elapsed())}</span>}>
                <span class="clock">{left()! > 0 ? fmtDuration(Math.ceil(left()!)) : `+${fmtDuration(-left()!)}`}</span>
                <span class="ring-sub">{left()! > 0 ? `Elapsed ${fmtDuration(elapsed())}` : 'Over time'}</span>
              </Show>
            </div>
          </div>

          <Show when={ringing()}>
            <button type="button" class="btn block" onClick={() => setSilenced(idx())}>
              <Icon name="bell" size={18} /> Silence alarm
            </button>
          </Show>

          <Show when={plan().water !== null}>
            <NumField
              label={step().postBrew ? 'Total actually in the cup' : 'Water you actually added'}
              kind="water"
              value={water()}
              onChange={(v) => setTyped({ step: idx(), water: v })}
            />
          </Show>

          <div class="live-next">
            <span class="eyebrow">{nextStep() ? 'Next' : 'Last step'}</span>
            <Show when={nextStep()} fallback={<strong>Then enjoy!</strong>}>
              <strong>{nextStep().name || 'Step'}</strong>
              <span>
                {waterTarget(props.brew.steps, props.brew.planned, idx() + 1)}
                {props.brew.planned.steps[idx() + 1]?.duration != null &&
                  ` · ${fmtDuration(props.brew.planned.steps[idx() + 1].duration)}`}
              </span>
            </Show>
          </div>
        </main>
      </Show>

      <footer class="live-foot">
        <button type="button" class="btn primary block xl" onClick={() => (started() ? done() : start())}>
          {started() ? (isLast() ? 'Finish brew' : `Done · start ${nextStep()?.name || 'next step'}`) : 'Start brewing'}
        </button>
      </footer>
    </div>
  );
}
