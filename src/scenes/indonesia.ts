// Indonesia: the rainforest, and the reefs around it.
import asianElephant from '../animals/asianElephant';
import boar from '../animals/boar';
import clownfish from '../animals/clownfish';
import dugong from '../animals/dugong';
import gibbon from '../animals/gibbon';
import hawksbill from '../animals/hawksbill';
import hornbill from '../animals/hornbill';
import manta from '../animals/manta';
import monitor from '../animals/monitor';
import orangutan from '../animals/orangutan';
import rhino from '../animals/rhino';
import saltCroc from '../animals/saltCroc';
import tiger from '../animals/tiger';
import { giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'volcano',
  sky: { a: hornbill, h: 44 },
  parade: { a: asianElephant, h: 44 },
  ridge: [{ t: giant, x: 0.1, X: 0.08, h: 72, H: 96, seed: 11 }, { t: palm, x: 0.21, X: 0.15, h: 50, H: 66, seed: 4 }, { t: giant, x: 0.94, X: 0.9, h: 70, H: 88, seed: 19 }],
  mid: [
    { a: rhino, x: 0.22, X: 0.13, h: 60 },
    { a: boar, x: 0.55, X: 0.34, h: 38, left: true },
    { a: boar, x: null, X: 0.4, h: 30, left: true },
    { a: rhino, x: null, X: 0.56, h: 48, left: true },
  ],
  midTrees: [{ t: giant, x: 0.86, X: 0.95, h: 138, H: 220, seed: 5 }, { t: palm, x: 0.04, X: 0.24, h: 112, H: 160, seed: 8 }],
  near: [{ a: tiger, x: 0.27, X: 0.16, h: 68 }, { a: monitor, x: 0.57, X: 0.38, h: 32, left: true }],
  nearTrees: [{ t: giant, x: 0.8, X: 0.77, h: 156, H: 290, seed: 7 }, { t: palm, x: null, X: 0.93, h: 140, H: 200, seed: 2 }],
  hanging: [{ a: orangutan, dx: -0.2, up: 0.7, h: 0.24 }, { a: gibbon, dx: 0.2, up: 0.7, h: 0.15 }],
  shoal: clownfish,
  swim: [
    { a: manta, y: 292, h: 62, secs: 110, at: 0.66 },
    { a: hawksbill, y: 350, h: 42, secs: 130, at: 0.2 },
    { a: manta, y: 452, h: 44, secs: 120, at: 0.5, left: true },
    { a: clownfish, y: 520, h: 26, secs: 66, at: 0.78 },
    { a: clownfish, y: 556, h: 20, secs: 62, at: 0.7 },
  ],
  bed: [{ a: dugong, x: 0.29, X: 0.18, h: 76 }, { a: dugong, x: null, X: 0.8, h: 56, left: true }, { a: clownfish, x: 0.75, X: 0.53, h: 22, left: true }],
  floats: { a: saltCroc, w: 160 },
} satisfies Scene;
