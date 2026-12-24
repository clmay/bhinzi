// The brew itself. One instruction, one clock, and the colour of the beans rising behind them.
import { Dynamic } from '@solidjs/web';
import { createEffect, createMemo, createSignal, For, onSettled, Show, untrack } from 'solid-js';
import { cups, current, find, patchSettings, plain, settings } from '../db';
import { Icon } from '../icons';
import { type Bag, clock, cupsLeft, degrees, type Gear, grams, grindText, isInverted, isLow, leftIn, type Live, momentAt, plural, type Recipe, type Step, stepName, timeUp, weight } from '../model';
import { guardBack, unguard } from '../nav';
import { abandonBrew, changeLive, finishBag, finishBrew, grinder, kettle, titleOf } from '../next';
import { buzz, cancelChimes, keepAwake, planChimes, unlockSound } from '../platform';
import { factsFor, sceneFor } from '../origin';
import { prepFor } from '../prep';
import { loadScene } from '../scenes';
import type { Scene as Scenery } from '../scenes/scene';
import { allowTilt, mustAsk, offerTilt, slosher, STILL, surface, tiltWanted } from '../tilt';
import { ask, toast } from '../ui';
import { openCup } from './journal';

/** A machine or a stove does the pouring. */
const runs = (s: Step) => /^brew/i.test(s.name);
const verb = (s: Step) => runs(s) ? 'Brew' : `${/^top/i.test(s.name) ? 'Top up' : /^fill/i.test(s.name) ? 'Fill' : /^(shot|pull)/i.test(s.name) ? 'Pull' : 'Pour'} to`;
/** "Bloom: pour to", but just "Pour to" for a step called Pour. */
const lead = (s: Step) => (!s.name.trim() || /pour|top|fill|shot|pull|brew/i.test(s.name) ? verb(s) : `${s.name.trim()}: ${verb(s).toLowerCase()}`);
const order = (s: Step, i: number) => (s.to === null ? stepName(s, i) : `${lead(s)} ${grams(s.to)}`);
/** What to do, and which water to do it with. */
const advice = (s: Step) => [s.note.trim(), s.elsewhere && s.to !== null && 'Not from the kettle.'].filter(Boolean).join(/[\p{L}\p{N}]$/u.test(s.note.trim()) ? '. ' : ' ');

export function LivePage(props: { live: Live }) {
  const [now, setNow] = createSignal(Date.now());
  const m = createMemo(() => momentAt(props.live, now()));
  const index = createMemo(() => m().index);
  const step = () => props.live.steps[index()];
  const next = () => props.live.steps[index() + 1] as Step | undefined;
  /** The numbers are up, the clock isn't running. */
  const ready = createMemo(() => props.live.startAt === null);
  const prepping = createMemo(() => ready() && !props.live.ready);
  const recipe = () => find<Recipe>('recipe', props.live.recipeId);
  const tasks = createMemo(() => {
    const r = recipe();
    const brewing = find<Gear>('gear', r?.brewerId)?.brewing ?? 'other';
    const word = r?.grindWord ?? '';
    return prepFor({
      params: props.live.params,
      steps: props.live.steps,
      brewing,
      inverted: !!r && isInverted(r),
      filter: r?.filter ?? '',
      temp: degrees(props.live.params.temp, settings().temp),
      grind: grindText(props.live.params, word),
      coffee: find<Bag>('bag', props.live.bagId)?.name,
      grinder: grinder()?.name,
      kettle: kettle()?.name,
    });
  });
  /** A machine that minds itself: nothing to time, only something to log. */
  const unattended = () => find<Gear>('gear', recipe()?.brewerId)?.brewing === 'drip';
  const got = (id: string) => !!props.live.got?.includes(id);
  const last = () => index() === props.live.steps.length - 1;
  /** Mornings the sun comes up; from noon, and through the night, it goes down. Settled when the screen opens. */
  const rising = (() => {
    const hour = new Date(untrack(() => props.live.startAt) ?? Date.now()).getHours();
    return hour >= 4 && hour < 12;
  })();

  let fill!: HTMLDivElement;
  let swell!: HTMLDivElement;
  let main!: HTMLButtonElement;
  /** The crocodile, above the water and below it. */
  const floats: HTMLElement[] = [];
  let shine: HTMLElement | undefined;
  let page!: HTMLElement;
  const over = createMemo(() => !ready() && m().left !== null && m().left! <= 0);
  const place = untrack(() => sceneFor(find<Bag>('bag', props.live.bagId)?.origin ?? ''));
  const [world, setWorld] = createSignal<(typeof import('../world') & { scene: Scenery }) | null>(null);
  /** One fact a step, in an order of its own for each brew, so two brews of a coffee don't read the same. */
  const [facts, setFacts] = createSignal<string[]>([]);
  const fact = () => {
    const s = step();
    // Nothing to read while pouring in a hurry, or once it's time to act.
    return settings().facts && !ready() && facts().length && (s.secs ?? 0) >= 20 && !over() ? facts()[index() % facts().length] : '';
  };
  const tall = matchMedia('(max-aspect-ratio: 1 / 1)').matches;
  let release: (then?: () => void) => void = () => {};

  const stop = () => {
    if (props.live.startAt === null) return prepping() ? leave(false) : changeLive((l) => void (l.ready = false));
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
        else if (isLow(settings(), left, l.params.dose)) toast(`${settings().lowBy === 'weight' ? weight(left, settings().bagUnit) : plural(n, 'cup')} left of ${b.name}`);
      });
    });
  };

  onSettled(() => {
    release = guardBack(stop);
    main.focus({ preventScroll: true });
    void Promise.all([import('../world'), loadScene(place)]).then(([w, scene]) => setWorld(() => ({ ...w, scene })));
    void import('../data/facts.json').then((m) => {
      setFacts(factsFor(m.default, place, parseInt(props.live.cupId.slice(-6), 16) || 0));
    });
    let water: ReturnType<typeof slosher> | null = null;
    const awake = keepAwake();
    const tick = setInterval(() => setNow(Date.now()), 100);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let shown = momentAt(props.live, Date.now()).progress;
    let base = props.live.startAt === null ? 0 : 0.06;
    /** Of the ripples. */
    let height = 0;
    const draw = (t: number) => {
      const p = momentAt(props.live, Date.now()).progress;
      // Ease towards the true level, so skipping a step pours rather than jumps.
      shown += (p - shown) * 0.04;
      const h = fill.clientHeight;
      const w = fill.clientWidth;
      // Dry land until the clock starts; then the water comes in.
      base += ((props.live.startAt === null ? 0 : 0.06) - base) * 0.04;
      const level = base + shown * (1 - base);
      // Permission can come while the screen is open.
      if (!water && untrack(tiltWanted)) water = slosher();
      // The ripples there always are.
      const ripple = (x: number) => Math.sin(x / 95 + t / 480) * height + Math.sin(x / 41 - t / 610) * height * 0.35;
      const { angle, height: slosh, lift: raised, shape } = water && !calm.matches ? water.step(t, w, h, level, (k) => -ripple(k + w / 2)) : STILL;
      /** Level with the ground, whichever way the screen leans. */
      const s = surface(w, h, level, angle);
      height = calm.matches ? 0 : Math.min(8, s.above / 2, s.depth / 2);
      const point = (k: number, d: number) => `${(s.x + s.along.x * k + s.down.x * d).toFixed(1)}px ${(s.y + s.along.y * k + s.down.y * d).toFixed(1)}px`;
      const far = Math.hypot(w, h);
      const points: string[] = [];
      const behind: string[] = [];
      const across = Math.max(1, s.to - s.from);
      const lift = (k: number) => slosh((k - s.from) / across);
      for (let i = 0; i <= 96; i++) {
        const k = (i / 48 - 1) * far;
        const x = k + w / 2;
        const up = lift(k);
        points.push(point(k, ripple(x) - up));
        behind.push(point(k, Math.sin(x / 80 - t / 560 + 2) * height * 1.3 - height - up * 0.8));
      }
      const bed = `${point(far, far * 2)},${point(-far, far * 2)}`;
      // While it's splashing about, it's whatever shape it has got into.
      fill.style.clipPath = shape ? `path('${shape.water}')` : `polygon(${points.join(',')},${bed})`;
      swell.style.clipPath = shape ? `path('${shape.rim}')` : `polygon(${behind.join(',')},${bed})`;
      // Coming up takes the whole brew, far slower than the water. Going down, it's gone by the time the water reaches the ridge.
      const low = rising ? 1 - level : Math.min(1, level / 0.56);
      page.style.setProperty('--low', low.toFixed(4));
      if (shine) {
        shine.style.transform = `translateY(${(h * (1 - level)).toFixed(1)}px)`;
        shine.style.opacity = String(props.live.startAt === null ? 0 : Math.max(0, Math.min(1, (1 - low) * 3, (0.82 - level) * 8, 4 * Math.cos(angle) - 2.6)));
      }
      const mid = (s.from + s.to) / 2;
      const up = Math.sin(t / 480) * height * 0.5 - raised;
      const slope = Math.atan2(lift(mid + 40) - lift(mid - 40), 80);
      const bob = `translate(${(s.middle.x - w / 2 + s.down.x * up).toFixed(1)}px, ${(s.middle.y + s.down.y * up).toFixed(1)}px) rotate(${(-angle - slope).toFixed(4)}rad)`;
      // Out of sight before the start, and gone again before it bumps into the buttons at the top.
      const seen = props.live.startAt === null ? 0 : Math.max(0, Math.min(1, (s.above - 70) / 60));
      for (const el of floats) {
        el.style.transform = bob;
        el.style.opacity = String(seen);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      awake();
      water?.stop();
      clearInterval(tick);
      cancelAnimationFrame(frame);
      cancelChimes();
      unguard(stop);
    };
  });

  // The chime at the end of a step is planned ahead, on the audio clock; moving on, or coming back to the app, plans it afresh.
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
    ({ sound, live }) => (sound ? planChimes([timeUp(live, Date.now())].filter((x) => x !== null)) : cancelChimes()),
  );
  // Time's up: say so. Moving on is up to them.
  createEffect(
    () => over(),
    (yes) => {
      if (yes) buzz([180, 80, 180]);
    },
    { defer: true },
  );

  /** Browsers only play sound after a tap, and a reload forgets the earlier ones. */
  const wake = () => {
    if (unlockSound() && settings().sound) setReturned((n) => n + 1);
  };
  const [undoable, setUndoable] = createSignal<{ index: number; was: number | undefined } | null>(null);
  const advance = () => {
    if (props.live.startAt === null && mustAsk() && tiltWanted()) void allowTilt();
    const t = Date.now();
    const at = momentAt(props.live, t);
    // Too soon after a change, by tap or by itself: this one was meant for the step before.
    if (prepping() && unattended()) {
      const l = plain(props.live);
      return release(() => {
        const id = finishBrew(l);
        toast('Pot logged', () => openCup(id, true), 'Rate');
      });
    }
    if (prepping()) return changeLive((l) => void (l.ready = true));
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

  // Laid out like the running step, so starting only sets it going.
  const Ready = () => (
    <>
      <p class="live-name">{step().to === null ? 'First' : `First, ${lead(step())[0].toLowerCase()}${lead(step()).slice(1)}`}</p>
      <h1>{step().to === null ? order(step(), 0) : grams(step().to!)}</h1>
      <Show when={step().secs}>{(secs) => <Clock text={clock(secs())} quiet />}</Show>
      <p class="live-note">{advice(step())}</p>
    </>
  );
  /** Tick things off, or don't: the button at the foot works either way. */
  const Prep = () => (
    <div class="live-face prep">
      <header>
        <button type="button" class="icon-btn" aria-label="Stop" onClick={stop}>
          <Icon name="x" />
        </button>
        <span class="live-count">{recipe() && titleOf(recipe()!)}</span>
        <span class="icon-btn" />
      </header>
      <div class="live-main">
        <h1>Get ready</h1>
        <ul>
          <For each={tasks()} keyed={false}>
            {(t) => (
              <li>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={got(t().id) ? 'true' : 'false'}
                  onClick={() => {
                    const id = t().id;
                    changeLive((l) => void (l.got = l.got?.includes(id) ? l.got.filter((x) => x !== id) : [...(l.got ?? []), id]));
                  }}
                >
                  <span class="tick">
                    <Icon name="check" size={18} />
                  </span>
                  <span>
                    <strong>{t().what}</strong>
                    <Show when={t().detail}>
                      <small>{t().detail}</small>
                    </Show>
                  </span>
                </button>
              </li>
            )}
          </For>
        </ul>
      </div>
      <footer>
        <Show when={offerTilt()}>
          <button type="button" class="tilt" onClick={() => void allowTilt()}>
            <strong>Let the water move</strong>
            <small>It sloshes when you tilt the screen. You’ll be asked to allow the motion sensors.</small>
          </button>
        </Show>
        <div class="live-buttons">
          <button type="button" class="btn start" ref={(el) => (main = el)} onClick={advance}>
            {unattended() ? 'Log the pot' : 'All set'}
          </button>
        </div>
      </footer>
    </div>
  );

  const Scene = (scene: { wet?: boolean }) => (
    <Show when={world()}>
      {(w) => (
        <>
          <Show when={!scene.wet}>
            <Dynamic component={w().Sun} shape={tall ? 'tall' : 'wide'} scene={w().scene} />
          </Show>
          <Dynamic component={scene.wet ? w().Wet : w().Dry} shape={tall ? 'tall' : 'wide'} scene={w().scene} />
          <Show when={scene.wet}>
            <Dynamic component={w().Weeds} shape={tall ? 'tall' : 'wide'} />
            <div class="shine" ref={(el) => (shine = el)}>
              <Dynamic component={w().Glitter} />
            </div>
          </Show>
          <div class="float" ref={(el) => floats.push(el)}>
            <Dynamic component={w().Floating} scene={w().scene} />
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
          {ready() ? recipe() && titleOf(recipe()!) : `${index() + 1} of ${props.live.steps.length}`}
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
          <p class="live-name">{step().to === null ? '\u00a0' : lead(step())}</p>
          <h1>{step().to === null ? order(step(), index()) : grams(step().to!)}</h1>
          {/* A step with no time has no clock. How long the brew has been going is at the top. */}
          <Show when={m().left !== null}>
            <Clock text={m().left! > 0 ? clock(Math.ceil(m().left!)) : `+${clock(Math.floor(-m().left!))}`} />
          </Show>
          <p class="live-note">{advice(step())}</p>
        </Show>
      </div>

      <footer>
        {/* The space is there whether or not there's a fact in it, so the step never shifts. */}
        <Show when={settings().facts}>
          <div class="fact-place">
            <Show when={fact()}>
              <p class="fact">{fact()}</p>
            </Show>
          </div>
        </Show>
        <div class="live-under">
          <Show when={!ready()}>
            <p class="live-next">
              <Show when={next()} fallback={m().left === null || m().left! <= 0 ? 'Tap Done when it’s ready' : 'Then it’s ready'}>
                Then <strong>{order(next()!, index() + 1)}</strong>
              </Show>
            </p>
          </Show>
        </div>
        <div class="live-buttons">
          <Show when={!ready()}>
            <Show when={undoable()}>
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
    <main class={['live', { rising }]} ref={(el) => (page = el)} onClick={wake}>
      <Scene />
      <div class="live-swell" ref={(el) => (swell = el)} aria-hidden="true" />
      <Show when={prepping()} fallback={<Face />}>
        <Prep />
      </Show>
      {/* Paint only: taps and focus belong to the first face. */}
      <div class="live-fill" ref={(el) => (fill = el)} aria-hidden="true" inert>
        <Scene wet />
        <Face over />
      </div>
      <p class="sr-only" role="status">
        {prepping() ? 'Get ready' : ready() ? '' : `${order(step(), index())}. ${advice(step())}`}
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
