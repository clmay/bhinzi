// Papua New Guinea.
import boar from '../animals/boar';
import cassowary from '../animals/cassowary';
import clownfish from '../animals/clownfish';
import dugong from '../animals/dugong';
import hawksbill from '../animals/hawksbill';
import hornbill from '../animals/hornbill';
import manta from '../animals/manta';
import saltCroc from '../animals/saltCroc';
import { giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'peaks',
  sky: { a: hornbill, h: 44 },
  parade: { a: cassowary, h: 52 },
  ridge: [{ t: giant, x: 0.1, X: 0.08, h: 72, H: 96, seed: 5 }, { t: palm, x: 0.21, X: 0.15, h: 58, H: 76, seed: 4 }, { t: palm, x: 0.94, X: 0.9, h: 70, H: 88, seed: 19 }],
  mid: [
    { a: boar, x: 0.2, X: 0.12, h: 46 },
    { a: cassowary, x: 0.48, X: 0.32, h: 72, left: true },
    { a: cassowary, x: 0.61, X: 0.38, h: 46, left: true },
    { a: boar, x: null, X: 0.54, h: 36, left: true },
  ],
  midTrees: [{ t: giant, x: 0.87, X: 0.95, h: 138, H: 220, seed: 11 }, { t: palm, x: 0.04, X: 0.24, h: 112, H: 160, seed: 8 }],
  near: [{ a: cassowary, x: 0.27, X: 0.16, h: 98 }, { a: boar, x: 0.57, X: 0.38, h: 36, left: true }],
  nearTrees: [{ t: giant, x: 0.81, X: 0.77, h: 156, H: 290, seed: 23 }, { t: palm, x: null, X: 0.93, h: 140, H: 200, seed: 2 }],
  shoal: clownfish,
  swim: [
    { a: manta, y: 292, h: 62, secs: 110, at: 0.66 },
    { a: hawksbill, y: 350, h: 42, secs: 130, at: 0.2 },
    { a: manta, y: 452, h: 44, secs: 120, at: 0.5, left: true },
    { a: clownfish, y: 520, h: 26, secs: 66, at: 0.78 },
  ],
  bed: [{ a: dugong, x: 0.29, X: 0.18, h: 76 }, { a: dugong, x: null, X: 0.8, h: 56, left: true }, { a: clownfish, x: 0.75, X: 0.53, h: 22, left: true }],
  floats: { a: saltCroc, w: 160 },
} satisfies Scene;
