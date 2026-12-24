// India, Myanmar, Thailand, Laos, Vietnam, southern China.
import asianElephant from '../animals/asianElephant';
import boar from '../animals/boar';
import clownfish from '../animals/clownfish';
import dugong from '../animals/dugong';
import gibbon from '../animals/gibbon';
import hawksbill from '../animals/hawksbill';
import hornbill from '../animals/hornbill';
import manta from '../animals/manta';
import peafowl from '../animals/peafowl';
import saltCroc from '../animals/saltCroc';
import tiger from '../animals/tiger';
import { giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'peaks',
  sky: { a: hornbill, h: 44 },
  parade: { a: asianElephant, h: 46 },
  ridge: [{ t: giant, x: 0.1, X: 0.08, h: 66, H: 88, seed: 23 }, { t: palm, x: 0.21, X: 0.15, h: 52, H: 70, seed: 4 }, { t: palm, x: 0.94, X: 0.9, h: 66, H: 84, seed: 19 }],
  mid: [
    { a: asianElephant, x: 0.2, X: 0.12, h: 92 },
    { a: peafowl, x: 0.58, X: 0.36, h: 34 },
    { a: boar, x: null, X: 0.5, h: 38, left: true },
  ],
  midTrees: [{ t: giant, x: 0.86, X: 0.95, h: 138, H: 220, seed: 13 }, { t: palm, x: null, X: 0.26, h: 110, H: 160, seed: 8 }],
  near: [{ a: tiger, x: 0.27, X: 0.16, h: 68 }, { a: boar, x: 0.58, X: 0.38, h: 34, left: true }],
  nearTrees: [{ t: giant, x: 0.8, X: 0.77, h: 156, H: 290, seed: 17 }, { t: palm, x: null, X: 0.93, h: 140, H: 200, seed: 2 }],
  hanging: [{ a: gibbon, dx: -0.2, up: 0.7, h: 0.17 }],
  shoal: clownfish,
  swim: [
    { a: hawksbill, y: 276, h: 44, secs: 120, at: 0.64 },
    { a: manta, y: 356, h: 52, secs: 120, at: 0.24 },
    { a: hawksbill, y: 446, h: 38, secs: 130, at: 0.52, left: true },
    { a: clownfish, y: 520, h: 26, secs: 66, at: 0.78 },
    { a: clownfish, y: 556, h: 20, secs: 62, at: 0.7 },
  ],
  bed: [{ a: dugong, x: 0.29, X: 0.18, h: 76 }, { a: dugong, x: null, X: 0.8, h: 56, left: true }, { a: clownfish, x: 0.75, X: 0.53, h: 22, left: true }],
  floats: { a: saltCroc, w: 160 },
} satisfies Scene;
