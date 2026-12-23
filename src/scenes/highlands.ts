// Ethiopia: the roof of Africa, and Lake Tana.
import baboon from '../animals/baboon';
import beardedVulture from '../animals/beardedVulture';
import bream from '../animals/bream';
import catfish from '../animals/catfish';
import croc from '../animals/croc';
import hippo from '../animals/hippo';
import hippoGrazing from '../animals/hippoGrazing';
import ibex from '../animals/ibex';
import pelican from '../animals/pelican';
import perch from '../animals/perch';
import terrapin from '../animals/terrapin';
import tilapia from '../animals/tilapia';
import wolf from '../animals/wolf';
import { lobelia } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'peaks',
  sky: { a: beardedVulture, h: 32 },
  parade: { a: ibex, h: 46 },
  ridge: [{ t: lobelia, x: 0.1, h: 66, H: 84, seed: 4 }, { t: lobelia, x: 0.18, X: 0.15, h: 44, H: 58, seed: 9 }, { t: lobelia, x: 0.94, X: 0.9, h: 58, H: 72, seed: 6 }],
  mid: [
    { a: baboon, x: 0.17, X: 0.1, h: 58 },
    { a: baboon, x: 0.37, X: 0.2, h: 42 },
    { a: ibex, x: 0.62, X: 0.4, h: 60, left: true },
    { a: baboon, x: null, X: 0.57, h: 50, left: true },
  ],
  midTrees: [{ t: lobelia, x: 0.88, X: 0.94, h: 104, H: 170, seed: 5 }, { t: lobelia, x: null, X: 0.3, h: 90, seed: 8 }],
  near: [{ a: wolf, x: 0.27, X: 0.16, h: 66 }, { a: pelican, x: 0.57, X: 0.36, h: 54 }, { a: pelican, x: null, X: 0.42, h: 44, left: true }],
  nearTrees: [{ t: lobelia, x: 0.83, X: 0.76, h: 170, H: 300, seed: 7 }, { t: lobelia, x: 0.97, X: 0.88, h: 116, H: 200, seed: 3 }],
  shoal: bream,
  swim: [
    { a: tilapia, y: 268, h: 38, secs: 74, at: 0.62 },
    { a: terrapin, y: 330, h: 30, secs: 130, at: 0.2 },
    { a: perch, y: 420, h: 46, secs: 88, at: 0.5, left: true },
    { a: tilapia, y: 520, h: 32, secs: 66, at: 0.78 },
    { a: bream, y: 560, h: 24, secs: 60, at: 0.7 },
  ],
  bed: [{ a: hippo, x: 0.29, X: 0.17, h: 88 }, { a: hippoGrazing, x: null, X: 0.82, h: 72, left: true }, { a: catfish, x: 0.76, X: 0.52, h: 24, left: true }],
  floats: { a: croc, w: 176 },
} satisfies Scene;
