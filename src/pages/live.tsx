// The brew itself. One instruction, one clock, and the colour of the beans rising behind them.
import { Dynamic } from '@solidjs/web';
import { createEffect, createMemo, createSignal, onSettled, Show } from 'solid-js';
import { cups, current, find, patchSettings, plain, settings } from '../db';
import { Icon } from '../icons';
import { type Bag, clock, comingChanges, cupsLeft, degrees, grams, grindText, leftIn, type Live, momentAt, PLAIN, plural, type Recipe, type Step, stepLength, stepName } from '../model';
import { guardBack, unguard } from '../nav';
import { abandonBrew, changeLive, finishBag, finishBrew } from '../next';
import { buzz, cancelChimes, keepAwake, planChimes, unlockSound } from '../platform';
import { ask, toast } from '../ui';
import { openCup } from './journal';

const verb = (s: Step) => `${s.cup ? 'Top up' : /^fill/i.test(s.name) ? 'Fill' : /^(shot|pull)/i.test(s.name) ? 'Pull' : 'Pour'} to`;
const order = (s: Step, i: number) => (s.to === null ? stepName(s, i) : `${verb(s)} ${grams(s.to)}`);

export function LivePage(props: { live: Live }) {
  const [now, setNow] = createSignal(Date.now());
  const m = createMemo(() => momentAt(props.live, now()));
  const index = createMemo(() => m().index);
  const step = () => props.live.steps[index()];
  const next = () => props.live.steps[index() + 1] as Step | undefined;
  /** The numbers are up, the clock isn't running. */
  const ready = createMemo(() => props.live.startAt === null);
  const last = () => index() === props.live.steps.length - 1;
  const hue = () => find<Bag>('bag', props.live.bagId)?.hue ?? PLAIN;

  let fill!: HTMLDivElement;
  let swell!: HTMLDivElement;
  let main!: HTMLButtonElement;
  /** The crocodile, above the water and below it. */
  const floats: HTMLElement[] = [];
  let shine: HTMLElement | undefined;
  let page!: HTMLElement;
  const [world, setWorld] = createSignal<typeof import('../world') | null>(null);
  const tall = matchMedia('(max-aspect-ratio: 1 / 1)').matches;
  let release: (then?: () => void) => void = () => {};

  const stop = () => {
    if (props.live.startAt === null) return leave(false);
    const dose = grams(props.live.params.dose);
    if (find<Bag>('bag', props.live.bagId))
      ask(
        'Did you use the coffee?',
        '',
        [
          { label: `Yes, take ${dose} off the bag`, run: () => leave(true) },
          { label: 'No, leave it in the bag', run: () => leave(false) },
        ],
        'Keep brewing',
      );
    else ask('Stop this brew?', '', [{ label: 'Stop', run: () => leave(false) }], 'Keep brewing');
  };
  const leave = (used: boolean) => {
    const l = plain(props.live);
    release(() => abandonBrew(l, used));
  };
  const finish = () => {
    const l = plain(props.live);
    release(() => {
      const id = finishBrew(l);
      openCup(id, true, () => {
        const b = current<Bag>(l.bagId ?? '');
        const left = b && !b.finishedAt ? leftIn(b, cups()) : null;
        if (!b || left === null) return;
        const n = cupsLeft(left, l.params.dose);
        if (n < 1) toast(`That was the last of ${b.name}`, () => finishBag(b.id), 'Finish the bag');
        else if (n <= settings().lowCups) toast(`${plural(n, 'cup')} left of ${b.name}`);
      });
    });
  };

  onSettled(() => {
    release = guardBack(stop);
    main.focus({ preventScroll: true });
    void import('../world').then((w) => setWorld(() => w));
    const awake = keepAwake();
    const tick = setInterval(() => setNow(Date.now()), 100);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let shown = momentAt(props.live, Date.now()).progress;
    let base = props.live.startAt === null ? 0 : 0.06;
    const draw = (t: number) => {
      const p = momentAt(props.live, Date.now()).progress;
      // Ease towards the true level, so skipping a step pours rather than jumps.
      shown += (p - shown) * 0.04;
      const h = fill.clientHeight;
      const w = fill.clientWidth;
      // Dry land until the clock starts; then the water comes in.
      base += ((props.live.startAt === null ? 0 : 0.06) - base) * 0.04;
      const level = base + shown * (1 - base);
      const y = h * (1 - level);
      const height = calm.matches ? 0 : Math.min(9, y / 2, (h - y) / 2);
      const points: string[] = [];
      const behind: string[] = [];
      for (let i = 0; i <= 28; i++) {
        const x = (i / 28) * w;
        const dy = Math.sin(x / 95 + t / 900) * height + Math.sin(x / 41 - t / 1300) * height * 0.35;
        points.push(`${x.toFixed(1)}px ${(y + dy).toFixed(1)}px`);
        const dz = Math.sin(x / 80 - t / 1100 + 2) * height * 1.3 - height;
        behind.push(`${x.toFixed(1)}px ${(y + dz).toFixed(1)}px`);
      }
      fill.style.clipPath = `polygon(${points.join(',')},${w}px ${h}px,0 ${h}px)`;
      swell.style.clipPath = `polygon(${behind.join(',')},${w}px ${h}px,0 ${h}px)`;
      // The sun is down by the time the water reaches the ridge it sets behind.
      const set = Math.min(1, level / 0.56);
      page.style.setProperty('--set', set.toFixed(4));
      if (shine) {
        shine.style.transform = `translateY(${y.toFixed(1)}px)`;
        shine.style.opacity = String(props.live.startAt === null ? 0 : Math.max(0, Math.min(1, (1 - set) * 3)));
      }
      const bob = `translateY(${(y + Math.sin(t / 900) * height * 0.5).toFixed(1)}px)`;
      // Out of sight before the start, and gone again before it bumps into the buttons at the top.
      const seen = props.live.startAt === null ? 0 : Math.max(0, Math.min(1, (y - 70) / 60));
      for (const el of floats) {
        el.style.transform = bob;
        el.style.opacity = String(seen);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      awake();
      clearInterval(tick);
      cancelAnimationFrame(frame);
      cancelChimes();
      unguard(stop);
    };
  });

  // Every coming chime is planned ahead; a skip, an extra ten seconds or a return to the app plans them afresh.
  const [returned, setReturned] = createSignal(0);
  onSettled(() => {
    const back = () => {
      setNow(Date.now());
      if (document.visibilityState === 'visible') setReturned((n) => n + 1);
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  });
  createEffect(
    () => ({ sound: settings().sound, live: plain(props.live), again: returned() }),
    ({ sound, live }) => (sound ? planChimes(comingChanges(live, Date.now())) : cancelChimes()),
  );
  createEffect(
    () => `${index()}${ready()}`,
    () => buzz([180, 80, 180]),
    { defer: true },
  );

  /** Browsers only play sound after a tap, and a reload forgets the earlier ones. */
  const wake = () => {
    if (unlockSound() && settings().sound) setReturned((n) => n + 1);
  };
  const [undoable, setUndoable] = createSignal<{ index: number; was: number | undefined } | null>(null);
  const advance = () => {
    const t = Date.now();
    const at = momentAt(props.live, t);
    // Too soon after a change, by tap or by itself: this one was meant for the step before.
    if (props.live.startAt === null) {
      setNow(t);
      return changeLive((l) => void (l.startAt = t));
    }
    if (at.into < 0.7) return;
    if (at.index === props.live.steps.length - 1) return finish();
    const was = props.live.took[at.index];
    changeLive((l) => void (l.took[at.index] = at.into));
    setNow(t);
    const mine = { index: at.index, was };
    setUndoable(mine);
    setTimeout(() => {
      setUndoable((u) => (u === mine ? null : u));
      setTimeout(() => document.activeElement === document.body && main?.focus({ preventScroll: true }));
    }, 5000);
  };
  const goBack = () => {
    const u = undoable();
    if (!u) return;
    changeLive((l) => {
      if (u.was === undefined) delete l.took[u.index];
      else l.took[u.index] = u.was;
    });
    setUndoable(null);
  };
  const extend = () =>
    changeLive((l) => {
      const at = momentAt(l, Date.now());
      const len = stepLength(l, at.index);
      // On a last step that has run over, ten more seconds count from now.
      if (len !== null) l.took[at.index] = Math.max(len, at.into) + 10;
    });

  // Laid out like the running step, so starting only sets it going.
  const Ready = () => (
    <>
      <p class="live-name">{step().to === null ? 'First' : `First, ${verb(step()).toLowerCase()}`}</p>
      <h1>{step().to === null ? order(step(), 0) : grams(step().to!)}</h1>
      <Clock text={clock(step().secs ?? 0)} quiet />
      <p class="live-note">{step().note}</p>
    </>
  );
  const Numbers = () => (
      <dl class="live-set">
        <div><dt>Coffee</dt><dd>{grams(props.live.params.dose)}</dd></div>
        <div><dt>Grind</dt><dd>{grindText(props.live.params, find<Recipe>('recipe', props.live.recipeId)?.grindWord ?? '')}</dd></div>
        <div><dt>Temp</dt><dd>{degrees(props.live.params.temp, settings().temp)}</dd></div>
      </dl>
  );

  const Scene = (scene: { wet?: boolean }) => (
    <Show when={world()}>
      {(w) => (
        <>
          <Show when={!scene.wet}>
            <Dynamic component={w().Sunset} shape={tall ? 'tall' : 'wide'} />
          </Show>
          <Show when={tall} fallback={<Dynamic component={scene.wet ? w().Lake : w().Savanna} shape="wide" />}>
            <Dynamic component={scene.wet ? w().Lake : w().Savanna} shape="tall" />
          </Show>
          <Show when={scene.wet}>
            <Dynamic component={w().Weeds} shape={tall ? 'tall' : 'wide'} />
            <div class="shine" ref={(el) => (shine = el)}>
              <Dynamic component={w().Glitter} />
            </div>
          </Show>
          <div class="float" ref={(el) => floats.push(el)}>
            <Dynamic component={w().Croc} />
          </div>
        </>
      )}
    </Show>
  );

  // Drawn twice, light on dark and dark on light; the rising colour uncovers the second.
  const Face = (face: { over?: boolean }) => (
    <div class={['live-face', { over: !!face.over }]}>
      <header>
        <button type="button" class="icon-btn" aria-label="Stop" onClick={stop}>
          <Icon name="x" />
        </button>
        <span class="live-count">
          {ready() ? find<Recipe>('recipe', props.live.recipeId)?.name : `${index() + 1} of ${props.live.steps.length}`}
          <Show when={!ready()}>
            <time>{clock(Math.floor(m().t))}</time>
          </Show>
        </span>
        <button
          type="button"
          class="icon-btn"
          aria-label={settings().sound ? 'Turn sound off' : 'Turn sound on'}
         
          onClick={() => {
            patchSettings({ sound: !settings().sound });
          }}
        >
          <Icon name={settings().sound ? 'sound' : 'mute'} />
        </button>
      </header>

      <div class="live-main">
        <Show when={!ready()} fallback={<Ready />}>
          <p class="live-name">{step().to === null ? '\u00a0' : verb(step())}</p>
          <h1>{step().to === null ? order(step(), index()) : grams(step().to!)}</h1>
          <Show when={m().left !== null} fallback={<Clock text={clock(Math.floor(m().into))} quiet />}>
            <Clock text={m().left! > 0 ? clock(Math.ceil(m().left!)) : `+${clock(Math.floor(-m().left!))}`} />
          </Show>
          <p class="live-note">{step().note}</p>
        </Show>
      </div>

      <footer>
        <div class="live-under">
          <Show when={!ready()} fallback={<Numbers />}>
            <p class="live-next">
              <Show when={next()} fallback={m().left === null || m().left! <= 0 ? 'Tap Done when it’s ready' : 'Then it’s ready'}>
                Then <strong>{order(next()!, index() + 1)}</strong>
              </Show>
            </p>
          </Show>
        </div>
        <div class="live-buttons">
          <Show when={!ready()}>
            <Show
              when={undoable()}
              fallback={
                <Show when={m().left !== null}>
                  <button type="button" class="btn ghost" onClick={extend}>
                    +10 s
                  </button>
                </Show>
              }
            >
              <button type="button" class="btn ghost" onClick={goBack}>
                <Icon name="undo" size={20} /> Back
              </button>
            </Show>
          </Show>
          <button type="button" class="btn start" ref={(el) => !face.over && (main = el)} onClick={advance}>
            {ready() ? 'Start the clock' : last() ? 'Done' : 'Next'}
          </button>
        </div>
      </footer>
    </div>
  );

  return (
    <main class="live" ref={(el) => (page = el)} data-hue={hue()} onClick={wake}>
      <Scene />
      <div class="live-swell" ref={(el) => (swell = el)} aria-hidden="true" />
      <Face />
      {/* Paint only: taps and focus belong to the first face. */}
      <div class="live-fill" ref={(el) => (fill = el)} aria-hidden="true" inert>
        <Scene wet />
        <Face over />
      </div>
      <p class="sr-only" role="status">
        {ready() ? '' : `${order(step(), index())}. ${step().note}`}
      </p>
    </main>
  );
}

/** Each character has a slot of its own, so the digits hold still while they change. */
const Clock = (props: { text: string; quiet?: boolean }) => (
  <div
    class={['live-clock', { quiet: !!props.quiet }]}
    style={{ '--wide': String([...props.text].reduce((n, ch) => n + (ch === ':' ? 0.3 : 0.62), 0)) }}
    role="timer"
    aria-label={props.text}
  >
    {[...props.text].map((ch) => (
      <span class={{ colon: ch === ':' }}>{ch}</span>
    ))}
  </div>
);
