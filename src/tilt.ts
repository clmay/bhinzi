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

/**
 * How far the screen leans from level, in radians, positive when its right side is down. Upright or lying on the
 * counter, held either way round.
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
  // Lying flat there's hardly any "down" in the screen; the floor of 0.5 keeps that from swinging wildly.
  const a = Math.atan2(right, Math.max(-up, 0.5));
  return Math.max(-0.5, Math.min(0.5, a));
}

/** Water with some weight to it: it overshoots, comes back, and gets choppy when it's thrown about. */
export function slosher() {
  let target = 0;
  let angle = 0;
  let speed = 0;
  let chop = 0;
  let last = 0;
  const hear = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const now = lean(e.beta, e.gamma, screen.orientation?.angle ?? 0);
    chop = Math.min(2.2, chop + Math.abs(now - target) * 5);
    target = now;
  };
  window.addEventListener('deviceorientation', hear);
  return {
    /** Call once a frame. */
    step(t: number) {
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0);
      last = t;
      speed += ((target - angle) * 46 - speed * 3.4) * dt;
      angle += speed * dt;
      chop *= Math.exp(-dt * 1.1);
      return { angle, chop };
    },
    stop: () => window.removeEventListener('deviceorientation', hear),
  };
}
