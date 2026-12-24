// Which way is down, so the water on the brew screen can stay level when the phone doesn't.
import { createSignal } from 'solid-js';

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
export const STILL = { angle: 0, height: FLAT };

/** Water in the phone: down is wherever the sensor says, and the water finds its own way there. */
export function slosher() {
  const water = tank();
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
  window.addEventListener('deviceorientation', hear);
  return {
    /** Call once a frame, with the size of the screen and how full it is. */
    step(t: number, w: number, h: number, level: number) {
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0);
      last = t;
      // Quick, but never so far in a frame that the slope left behind makes no sense.
      const turn = Math.max(-9 * dt, Math.min(9 * dt, wrap(target - angle) * (1 - Math.exp(-dt * 24))));
      angle += turn;
      const s = surface(w, h, level, angle);
      const width = Math.max(1, s.to - s.from);
      water.step(dt, turn, width, Math.max(1, (level * w * h) / width));
      // It can't dip below the floor, or leap past the roof.
      const most = Math.max(1, Math.min(s.above, s.depth, width / 2.5));
      return { angle, height: (at: number) => most * Math.tanh(water.height(at) / most) };
    },
    stop: () => window.removeEventListener('deviceorientation', hear),
  };
}
