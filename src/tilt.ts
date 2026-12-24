// Which way is down, so the water on the brew screen can stay level when the phone doesn't.
import { createSignal } from 'solid-js';
import { CELLS, fluid } from './fluid';

type Asks = { requestPermission?: () => Promise<'granted' | 'denied'> };
const sensor = () => (typeof DeviceOrientationEvent === 'undefined' ? undefined : (DeviceOrientationEvent as unknown as Asks));

const KEY = 'bhinzi:tilt';
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
/** 'yes' and 'no' are answers; null = not asked. */
const [answer, setAnswer] = createSignal(read());

/** iPhones and iPads want to be asked, from a tap. Everything else that has a sensor just gives it. */
export const mustAsk = () => !!sensor()?.requestPermission;
export const offerTilt = () => mustAsk() && answer() === null;
export const tiltWanted = () => (mustAsk() ? answer() === 'yes' : answer() !== 'no');
/** Something to switch on or off at all: a touch screen with a motion sensor. */
export const canTilt = () => !!sensor() && navigator.maxTouchPoints > 0;

const keep = (v: 'yes' | 'no') => {
  setAnswer(v);
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* lasts until the app closes */
  }
};

/** From a tap. iOS forgets between visits, so this is called again before each brew; it only asks out loud the first time. */
export async function allowTilt(on = true) {
  if (!on) return keep('no');
  if (!mustAsk()) return keep('yes');
  try {
    // One question covers both, but each has to be asked for.
    void (globalThis as { DeviceMotionEvent?: Asks }).DeviceMotionEvent?.requestPermission?.().catch(() => {});
    keep((await sensor()!.requestPermission!()) === 'granted' ? 'yes' : 'no');
  } catch {
    /* not from a tap, or refused outright: leave things as they are */
  }
}

/** The same angle, the short way round: from -π to π. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * How far the screen leans from level, in radians, all the way round: positive when its right side is down, π when it's
 * upside down.
 */
export function lean(beta: number, gamma: number, screenAngle: number): number {
  const b = (beta * Math.PI) / 180;
  const g = (gamma * Math.PI) / 180;
  const s = (screenAngle * Math.PI) / 180;
  // Gravity, as the screen sees it: x to its right, y towards its top.
  const x = Math.cos(b) * Math.sin(g);
  const y = -Math.sin(b);
  const right = x * Math.cos(s) - y * Math.sin(s);
  const up = x * Math.sin(s) + y * Math.cos(s);
  // Lying on the counter there's hardly any "down" in the screen, so the last of it is taken to be the bottom edge.
  return Math.atan2(right, -up + Math.max(0, 0.5 - Math.hypot(right, up)));
}

/** Where water filling `level` of a w × h screen comes to when it leans by `angle`. There's as much of it at any angle. */
export function surface(w: number, h: number, level: number, angle: number) {
  // Which way is down, on a screen where y grows downwards; and along the water, which is to the right when upright.
  const down = { x: Math.sin(angle), y: Math.cos(angle) };
  const along = { x: down.y, y: -down.x };
  const across = w * Math.abs(down.x);
  const upright = h * Math.abs(down.y);
  const a = Math.min(across, upright);
  const b = Math.max(across, upright);
  // A corner fills as a triangle, then the sides are straight, then the far corner.
  const corner = a / (2 * b);
  const depth = level < corner ? Math.sqrt(2 * a * b * level) : level > 1 - corner ? a + b - Math.sqrt(2 * a * b * (1 - level)) : level * b + a / 2;
  const c = (a + b) / 2 - depth;
  const x = w / 2 + down.x * c;
  const y = h / 2 + down.y * c;
  // The part of that line that's on the screen, to find its middle.
  let from = -Infinity;
  let to = Infinity;
  for (const [at, by, size] of [[x, along.x, w], [y, along.y, h]]) {
    if (Math.abs(by) < 1e-6) continue;
    const ends = [-at / by, (size - at) / by];
    from = Math.max(from, Math.min(...ends));
    to = Math.min(to, Math.max(...ends));
  }
  const mid = (from + to) / 2;
  return { x, y, down, along, depth, above: a + b - depth, from, to, middle: { x: x + along.x * mid, y: y + along.y * mid } };
}

/** How far the page is turned from the way the phone is made. The old answer first: Safari's new one can count from the wrong side. */
const screenAngle = () => (window as { orientation?: number }).orientation ?? screen.orientation?.angle ?? 0;

/** Pixels per second per second. A phone-sized tank would really have about 55,000, and slosh three times a second: a blur behind the words. */
const GRAVITY = 24000;
const WAVES = 9;

/**
 * The top of water in a tank, as the standing waves it's made of: linear wave theory, in which each has a pace of its own, set by
 * gravity, how long it is, and how deep the water. Turning the tank leaves the top where it was, so it's no longer level, and
 * the waves are how it gets there.
 */
export function tank() {
  const size = new Float64Array(WAVES + 1);
  const speed = new Float64Array(WAVES + 1);
  return {
    /** `turn`: how far the tank has turned since the last step, in radians, its right side going down. */
    step(dt: number, turn: number, width: number, depth: number) {
      for (let n = 1; n <= WAVES; n++) {
        // The slope it's left with, as waves. Only the lopsided ones have a part in it.
        if (n % 2) size[n] += (4 * turn * width) / (n * Math.PI) ** 2;
        const k = (n * Math.PI) / width;
        const pull = GRAVITY * k * Math.tanh(k * depth);
        // Short waves die out first.
        const drag = 1.5 + 0.22 * n * n;
        // Small enough steps for the quickest wave.
        const steps = Math.ceil((dt * Math.sqrt(pull)) / 0.25) || 1;
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          speed[n] += (-pull * size[n] - drag * speed[n]) * h;
          size[n] += speed[n] * h;
        }
      }
    },
    /** How far above level the water is, `at` 0 for the left wall to 1 for the right. */
    height(at: number) {
      const u = Math.PI * Math.min(1, Math.max(0, at));
      let y = 0;
      for (let n = 1; n <= WAVES; n++) y += size[n] * Math.cos(n * u);
      return y;
    },
  };
}

const FLAT = () => 0;
/** With no sensor, or none wanted. */
export const STILL = { angle: 0, height: FLAT, lift: 0, shape: null };

const G = 9.81;
/** How far from level, in radians, or how hard a knock, in gravities, before still water has to be worked out drop by drop. */
const STIRS = 0.035;
const KNOCK = 0.12;
/** A phone this slow, in milliseconds a frame, gets coarser water; and only if the coarsest is too much for it, waves alone. */
const SLOW = 9;

/** Water in the phone: down is wherever the sensors say, and the water finds its own way there. */
export function slosher() {
  const waves = tank();
  let drops: ReturnType<typeof fluid> | null = null;
  let size = '';
  /** Being worked out drop by drop. Water that has settled is only a line, which costs nothing. */
  let awake = false;
  let slow = false;
  /** Which of CELLS this phone can keep up with. It costs more the fuller it gets. */
  let grade = 0;
  let cost = 0;
  let frames = 0;
  /** How much of what's drawn is the drops, and how much the line they settle to: 0 to 1. */
  let wild = 0;
  let calm = 0;
  let lift = 0;

  let target = 0;
  let angle = 0;
  let last = 0;
  let turned = screenAngle();
  const hear = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const way = screenAngle();
    const now = lean(e.beta, e.gamma, way);
    // When the page turns to face the user, the water stays where it was.
    if (way !== turned) angle += wrap(now - target);
    turned = way;
    target = now;
  };
  // What the water feels: gravity, and every shake and knock. In gravities, x to the right of the screen and y down it.
  let pull = { x: 0, y: 1 };
  let usual = { x: 0, y: 0 };
  let felt = -Infinity;
  let way = -1;
  const feel = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x === null || a.y === null) return;
    const s = (screenAngle() * Math.PI) / 180;
    const x = (a.x * Math.cos(s) - a.y * Math.sin(s)) / G;
    const y = -(a.x * Math.sin(s) + a.y * Math.cos(s)) / G;
    usual = { x: usual.x * 0.95 + x * 0.05, y: usual.y * 0.95 + y * 0.05 };
    // Phones disagree on which way is plus, so it's settled by which way it points on the whole: that's down.
    const points = usual.x * Math.sin(target) + usual.y * Math.cos(target);
    if (Math.abs(points) > 0.3) way = Math.sign(points);
    pull = { x: way * x, y: way * y };
    felt = performance.now();
  };
  window.addEventListener('deviceorientation', hear);
  window.addEventListener('devicemotion', feel);

  const force = () => {
    const level = { x: Math.sin(target), y: Math.cos(target) };
    if (performance.now() - felt > 300) return level;
    // Propped up or lying down, less of gravity is along the screen. Never so little that the water floats off.
    const more = Math.max(0, 0.6 - Math.hypot(usual.x, usual.y));
    const f = { x: pull.x + level.x * more, y: pull.y + level.y * more };
    const hard = Math.hypot(f.x, f.y);
    const cap = hard > 2.6 ? 2.6 / hard : 1;
    return { x: f.x * cap, y: f.y * cap };
  };

  return {
    /**
     * Call once a frame, with the size of the screen and how full it is. While the water is moving, `shape` gives its outline and a
     * paler one around it, and `lift` is how far above level it is in the middle. `ripple` is how far above level still water is, along it.
     */
    step(t: number, w: number, h: number, level: number, ripple: (along: number) => number) {
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0);
      last = t;
      // Quick, but never so far in a frame that the slope left behind makes no sense.
      const turn = Math.max(-9 * dt, Math.min(9 * dt, wrap(target - angle) * (1 - Math.exp(-dt * 24))));
      if (slow) {
        awake = false;
        angle += turn;
        const s = surface(w, h, level, angle);
        const width = Math.max(1, s.to - s.from);
        waves.step(dt, turn, width, Math.max(1, (level * w * h) / width));
        // It can't dip below the floor, or leap past the roof.
        const most = Math.max(1, Math.min(s.above, s.depth, width / 2.5));
        const height = (at: number) => most * Math.tanh(waves.height(at) / most);
        return { angle, height, lift: height(0.5), shape: null };
      }

      const f = force();
      if (size !== `${w} ${h}`) {
        size = `${w} ${h}`;
        drops = null;
        awake = false;
      }
      const under = (s: ReturnType<typeof surface>) => (x: number, y: number) => (x - s.x) * s.down.x + (y - s.y) * s.down.y + ripple((x - s.x) * s.along.x + (y - s.y) * s.along.y);
      if (!awake) {
        const knocked = performance.now() - felt < 300 && Math.hypot(pull.x - way * usual.x, pull.y - way * usual.y) > KNOCK;
        if (Math.abs(wrap(target - angle)) < STIRS && !knocked) {
          angle += turn * 0.15;
          lift *= 0.9;
          return { angle, height: FLAT, lift, shape: null };
        }
        awake = true;
        calm = 0;
        wild = 0;
        drops ??= fluid(w, h, CELLS[grade]);
        drops.pour(under(surface(w, h, level, angle)));
      }
      const began = performance.now();
      const water = drops!;
      water.keep(level, f.x, f.y);
      water.step(Math.max(0.004, Math.min(dt, 1 / 30)), f.x * GRAVITY, f.y * GRAVITY);
      const speed = water.speed();
      // The line it will settle to follows along, out of sight until the water slows.
      angle += wild > 0.9 ? wrap(target - angle) * (1 - Math.exp(-dt * 6)) : 0;
      const settled = speed < 45 && Math.abs(wrap(target - angle)) < STIRS;
      calm = settled ? calm + dt : 0;
      wild = calm > 0.25 ? Math.max(0, wild - dt * 1.6) : Math.min(1, wild + dt * 12);
      if (!wild) awake = false;
      const s = surface(w, h, level, angle);
      const shape = water.outline(under(s), wild);

      // Where the top is in the middle, for what floats on it. It has weight, so it doesn't jump with every drop.
      const reach = Math.min(240, s.above, s.depth);
      let up = -reach;
      while (up < reach && water.at(s.middle.x - s.down.x * up, s.middle.y - s.down.y * up) > 0.5) up += 6;
      lift += (up - lift) * (1 - Math.exp(-dt * 14));

      frames++;
      cost += (performance.now() - began - cost) / Math.min(frames, 40);
      if (frames > 40 && cost > SLOW) {
        frames = cost = 0;
        if (++grade === CELLS.length) slow = true;
        else {
          // The same water, going the same way, in fewer and bigger drops.
          drops = fluid(w, h, CELLS[grade]);
          drops.pour((x, y) => water.at(x, y) - 0.5, (x, y) => water.going(x, y));
        }
      }
      return { angle, height: FLAT, lift, shape };
    },
    stop: () => {
      window.removeEventListener('deviceorientation', hear);
      window.removeEventListener('devicemotion', feel);
    },
  };
}
