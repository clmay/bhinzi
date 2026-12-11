// Forms for Method and Dial-in (including the post-review adjustment).
import { createMemo, createSignal, For, Show } from 'solid-js';
import { clone, create, get, save } from '../db/store';
import type { Base, DialIn, Method, Stage, Values } from '../db/types';
import {
  adjustDialIn,
  applyOverrides,
  coffeeTitle,
  currentDialIn,
  currentDialIns,
  dialInVersions,
  diffValues,
  emptyValues,
  equipmentLabel,
  fmtDateTime,
  gearOf,
  stageValues,
} from '../domain';
import { Icon } from '../ui/icons';
import { Check, Notice, NumField, Row, Rows, Section, TextField, useDraft } from '../ui/kit';
import { Sheet, toast } from '../ui/overlay';
import { openForm, registerForm } from './registry';
import { CoreValues, RecordActions, RefField, type SetValues, topUpHint, Totals, TrashedNotice, ValuesForm } from './shared';

type MethodDraft = Omit<Method, keyof Base>;

const emptyMethod = (): MethodDraft => ({
  name: '',
  kettleId: '',
  grinderId: '',
  brewerId: '',
  steps: [{ name: '', instructions: '', kettle: true, postBrew: false }],
  values: emptyValues(1),
});

registerForm('method', (props) => {
  const rec = () => get('method', props.id);
  const { d, set, dirty } = useDraft<MethodDraft>(() => {
    const m = rec();
    if (m) return clone(m);
    const from = get('method', props.preset?.fromId);
    if (!from) return emptyMethod();
    const { id: _id, table: _table, createdAt: _c, updatedAt: _u, deletedAt: _d, ...fields } = clone(from);
    return { ...fields, name: `${from.name} (copy)` };
  });
  // Kettle + grinder + brewer + steps are what a Method is; once saved they're fixed.
  const locked = () => !!props.id;
  const setValues: SetValues = (fn) => set((x) => fn(x.values));
  const gear = createMemo(() => gearOf(d));

  const addStep = () =>
    set((x) => {
      x.steps.push({ name: '', instructions: '', kettle: true, postBrew: false });
      x.values.steps.push({ water: null, duration: null });
    });
  const removeStep = (i: number) =>
    set((x) => {
      x.steps.splice(i, 1);
      x.values.steps.splice(i, 1);
    });
  const move = (i: number, by: number) =>
    set((x) => {
      const j = i + by;
      if (j < 0 || j >= x.steps.length) return;
      const [step] = x.steps.splice(i, 1);
      x.steps.splice(j, 0, step);
      const [vals] = x.values.steps.splice(i, 1);
      x.values.steps.splice(j, 0, vals);
    });

  const onSave = () => {
    const saved = props.id ? save(clone(d) as Method) : create('method', clone(d));
    props.onSaved?.(saved);
    props.close();
  };
  const dialIns = () => currentDialIns().filter((x) => x.methodId === props.id);

  return (
    <Sheet title={props.id ? 'Method' : 'New method'} onSave={onSave} canSave={!!d.name.trim()} dirty={dirty()}>
      <TrashedNotice rec={rec()} />
      <TextField
        label="Name"
        placeholder="AeroPress inverted"
        autofocus={!props.id}
        value={d.name}
        onInput={(v) => set((x) => void (x.name = v))}
      />

      <Show
        when={!locked()}
        fallback={
          <>
            <Section title="Equipment">
              <dl class="facts">
                <div>
                  <dt>Kettle</dt>
                  <dd>{gear().kettle ? equipmentLabel(gear().kettle) : '—'}</dd>
                </div>
                <div>
                  <dt>Grinder</dt>
                  <dd>{gear().grinder ? equipmentLabel(gear().grinder) : '—'}</dd>
                </div>
                <div>
                  <dt>Brewer</dt>
                  <dd>{gear().brewer ? equipmentLabel(gear().brewer) : '—'}</dd>
                </div>
              </dl>
              <p class="field-hint">
                A method is its equipment and its steps. To change either, make a new method from this one.
              </p>
              <button
                type="button"
                class="btn block"
                onClick={() => {
                  props.close();
                  openForm('method', { preset: { fromId: props.id } });
                }}
              >
                <Icon name="copy" size={18} /> Duplicate as a new method
              </button>
            </Section>
            <Section title="Starting values">
              <ValuesForm steps={d.steps} values={d.values} set={setValues} gear={gear()} />
            </Section>
          </>
        }
      >
        <Section title="Equipment">
          <RefField kind="kettle" label="Kettle" optional value={d.kettleId} onChange={(id) => set((x) => void (x.kettleId = id))} />
          <RefField kind="grinder" label="Grinder" optional value={d.grinderId} onChange={(id) => set((x) => void (x.grinderId = id))} />
          <RefField kind="brewer" label="Brewer" optional value={d.brewerId} onChange={(id) => set((x) => void (x.brewerId = id))} />
        </Section>

        <Section title="Starting values">
          <CoreValues values={d.values} set={setValues} gear={gear()} />
        </Section>

        <Section title="Steps">
          <For each={d.steps}>
            {(step, i) => (
              <div class="step-card">
                <div class="step-head">
                  <span class="step-num">{i() + 1}</span>
                  <strong>{step.name || 'Step'}</strong>
                  <span class="step-tools">
                    <button type="button" class="btn icon-only" aria-label="Move up" disabled={i() === 0} onClick={() => move(i(), -1)}>
                      <Icon name="up" size={18} />
                    </button>
                    <button
                      type="button"
                      class="btn icon-only"
                      aria-label="Move down"
                      disabled={i() === d.steps.length - 1}
                      onClick={() => move(i(), 1)}
                    >
                      <Icon name="down" size={18} />
                    </button>
                    <button
                      type="button"
                      class="btn icon-only danger"
                      aria-label="Remove step"
                      disabled={d.steps.length === 1}
                      onClick={() => removeStep(i())}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </span>
                </div>
                <TextField label="Name" placeholder="Bloom" value={step.name} onInput={(v) => set((x) => void (x.steps[i()].name = v))} />
                <TextField
                  label="Instructions"
                  placeholder="Stir"
                  value={step.instructions}
                  onInput={(v) => set((x) => void (x.steps[i()].instructions = v))}
                />
                <div class="grid2">
                  <NumField
                    label={step.postBrew ? 'Top up to' : 'Water to add'}
                    kind="water"
                    placeholder="None"
                    hint={topUpHint(d.steps, d.values, i())}
                    value={d.values.steps[i()]?.water ?? null}
                    onChange={(v) => setValues((x) => void (x.steps[i()].water = v))}
                  />
                  <NumField
                    label="Duration"
                    suffix="sec"
                    placeholder="Untimed"
                    value={d.values.steps[i()]?.duration ?? null}
                    onChange={(v) => setValues((x) => void (x.steps[i()].duration = v))}
                  />
                </div>
                <Check
                  label="Water comes from the kettle"
                  checked={step.kettle}
                  onChange={(v) => set((x) => void (x.steps[i()].kettle = v))}
                />
                <Check
                  label="Happens after the brewer is emptied"
                  checked={step.postBrew}
                  onChange={(v) => set((x) => void (x.steps[i()].postBrew = v))}
                />
              </div>
            )}
          </For>
          <button type="button" class="btn block" onClick={addStep}>
            <Icon name="plus" size={18} /> Add a step
          </button>
          <Totals steps={d.steps} values={d.values} gear={gear()} />
        </Section>
      </Show>

      <Show when={props.id}>
        <Show when={locked()}>
          <Section title="Steps">
            <ol class="plan">
              <For each={d.steps}>
                {(s) => (
                  <li>
                    <strong>{s.name || 'Step'}</strong>
                    <Show when={s.instructions}>
                      <span class="muted"> — {s.instructions}</span>
                    </Show>
                  </li>
                )}
              </For>
            </ol>
          </Section>
        </Show>
        <Show when={dialIns().length}>
          <Section title="Dial-ins">
            <Rows>
              <For each={dialIns()}>
                {(x) => (
                  <Row
                    title={coffeeTitle(get('coffee', x.coffeeId))}
                    sub={`Version ${x.version}`}
                    onClick={() => openForm('dialin', { id: x.id })}
                  />
                )}
              </For>
            </Rows>
          </Section>
        </Show>
        <RecordActions id={props.id!} name="Method" close={props.close} />
      </Show>
    </Sheet>
  );
});

// ---------- Dial-in ----------

const stageRange = (s: Stage) => `Days ${s.fromDay}${s.toDay === null ? '+' : `–${s.toDay}`}`;

registerForm('dialin', (props) => {
  const rec = () => get('dialin', props.id);
  const method = () => get('method', rec()?.methodId);
  const steps = () => method()?.steps ?? [];
  const gear = createMemo(() => gearOf(method()));
  const { d, set, dirty } = useDraft<Pick<DialIn, 'values' | 'stages'>>(() => {
    const r = rec();
    return r ? clone({ values: r.values, stages: r.stages }) : { values: emptyValues(0), stages: [] };
  });
  const versions = () => (rec() ? dialInVersions(rec()!.methodId, rec()!.coffeeId) : []);
  const [openStage, setOpenStage] = createSignal(-1);
  const onSave = () => {
    const r = rec();
    if (r) {
      const saved = save({ ...clone(r), ...clone(d) });
      props.onSaved?.(saved);
    }
    props.close();
  };

  return (
    <Sheet title="Dial-in" onSave={onSave} dirty={dirty()}>
      <TrashedNotice rec={rec()} />
      <div class="card">
        <strong>{coffeeTitle(get('coffee', rec()?.coffeeId))}</strong>
        <span class="muted">
          {method()?.name ?? 'Deleted method'} · Version {rec()?.version}
          {versions()[0]?.id === props.id ? ' (current)' : ' (older)'}
        </span>
      </div>

      <Section title="Values">
        <ValuesForm steps={steps()} values={d.values} set={(fn) => set((x) => fn(x.values))} gear={gear()} />
      </Section>

      <Section title="Freshness stages">
        <p class="field-hint">
          Day ranges since the roast date. A stage keeps only the values that differ from the ones above; the beans'
          roast date picks the stage when you brew.
        </p>
        <For each={d.stages}>
          {(stage, i) => {
            const effective = createMemo(() => applyOverrides(d.values, stage.overrides));
            const setStage: SetValues = (fn) => {
              const v: Values = clone(effective());
              fn(v);
              set((x) => void (x.stages[i()].overrides = diffValues(clone(x.values), v)));
            };
            return (
              <div class={['stage', { open: openStage() === i() }]}>
                <button type="button" class="stage-head" onClick={() => setOpenStage(openStage() === i() ? -1 : i())}>
                  <span class="row-text">
                    <span class="row-title">{stage.name || 'Unnamed stage'}</span>
                    <span class="row-sub">
                      {stageRange(stage)} · {Object.keys(stage.overrides).length ? 'Has its own values' : 'Same values as above'}
                    </span>
                  </span>
                  <Icon name={openStage() === i() ? 'up' : 'down'} size={18} class="row-chevron" />
                </button>
                <Show when={openStage() === i()}>
                  <div class="stage-body">
                    <TextField
                      label="Name"
                      placeholder="Peak"
                      value={stage.name}
                      onInput={(v) => set((x) => void (x.stages[i()].name = v))}
                    />
                    <div class="grid2">
                      <NumField label="From day" value={stage.fromDay} onChange={(v) => set((x) => void (x.stages[i()].fromDay = v ?? 0))} />
                      <NumField
                        label="To day"
                        placeholder="No end"
                        value={stage.toDay}
                        onChange={(v) => set((x) => void (x.stages[i()].toDay = v))}
                      />
                    </div>
                    <ValuesForm steps={steps()} values={effective()} set={setStage} gear={gear()} />
                    <button
                      type="button"
                      class="btn danger block"
                      onClick={() => {
                        setOpenStage(-1);
                        set((x) => void x.stages.splice(i(), 1));
                      }}
                    >
                      <Icon name="trash" size={18} /> Remove this stage
                    </button>
                  </div>
                </Show>
              </div>
            );
          }}
        </For>
        <button
          type="button"
          class="btn block"
          onClick={() => {
            setOpenStage(d.stages.length);
            set((x) => {
              const last = x.stages[x.stages.length - 1];
              x.stages.push({ name: '', fromDay: last?.toDay != null ? last.toDay + 1 : 0, toDay: null, overrides: {} });
            });
          }}
        >
          <Icon name="plus" size={18} /> Add a stage
        </button>
      </Section>

      <Show when={versions().length > 1}>
        <Section title="Versions">
          <Rows>
            <For each={versions()}>
              {(v) => (
                <Row
                  title={`Version ${v.version}${v.id === props.id ? ' — this one' : ''}`}
                  sub={fmtDateTime(v.createdAt)}
                  onClick={() => {
                    if (v.id === props.id) return;
                    props.close();
                    openForm('dialin', { id: v.id });
                  }}
                />
              )}
            </For>
          </Rows>
        </Section>
      </Show>
      <Show when={props.id}>
        <RecordActions id={props.id!} name="Dial-in" close={props.close} />
      </Show>
    </Sheet>
  );
});

// ---------- Adjust for next time (after a review) ----------

registerForm('adjust', (props) => {
  const brew = () => get('brew', props.preset?.brewId);
  const current = () => {
    const d = get('dialin', brew()?.dialInId);
    return d && (currentDialIn(d.methodId, d.coffeeId) ?? d);
  };
  const stage = () => {
    const i = brew()?.stageIndex ?? null;
    return i !== null && current()?.stages[i] ? i : null;
  };
  const { d, set, dirty } = useDraft<{ values: Values }>(() => {
    const c = current();
    return { values: c ? stageValues(c, stage()) : emptyValues(0) };
  });
  const onSave = () => {
    const c = current();
    if (c) {
      const next = adjustDialIn(c, stage(), clone(d.values));
      toast(`Saved as dial-in version ${next.version}`);
      props.onSaved?.(next);
    }
    props.close();
  };
  return (
    <Sheet title="Adjust for next time" onSave={onSave} saveLabel="Save version" canSave={dirty()} dirty={dirty()}>
      <p class="lede">
        Change what you'd do differently. This saves version {(current()?.version ?? 0) + 1} of the dial-in for{' '}
        {coffeeTitle(get('coffee', current()?.coffeeId))}
        <Show when={stage() !== null}> ({current()!.stages[stage()!].name || 'stage'} stage)</Show>. The method's
        starting values stay as they are.
      </p>
      <Show when={brew()?.scaleMode}>
        <Notice kind="info">This brew was scaled. These are the dial-in's unscaled values.</Notice>
      </Show>
      <ValuesForm
        steps={brew()?.steps ?? []}
        values={d.values}
        set={(fn) => set((x) => fn(x.values))}
        gear={gearOf(get('method', brew()?.methodId))}
      />
    </Sheet>
  );
});
