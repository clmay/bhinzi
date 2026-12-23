// Mexico and Central America: volcanoes, cloud forest, and the Caribbean.
import caiman from '../animals/caiman';
import coati from '../animals/coati';
import deer from '../animals/deer';
import greenTurtle from '../animals/greenTurtle';
import hawksbill from '../animals/hawksbill';
import jaguar from '../animals/jaguar';
import macaw from '../animals/macaw';
import sloth from '../animals/sloth';
import spiderMonkey from '../animals/spiderMonkey';
import tamandua from '../animals/tamandua';
import tetra from '../animals/tetra';
import trogon from '../animals/trogon';
import { giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'volcano',
  sky: { a: macaw, h: 46 },
  parade: { a: deer, h: 48 },
  ridge: [{ t: giant, x: 0.08, X: 0.07, h: 58, H: 76, seed: 11 }, { t: palm, x: 0.18, X: 0.13, h: 50, H: 66, seed: 4 }, { t: palm, x: 0.94, X: 0.9, h: 60, H: 70, seed: 19 }],
  mid: [
    { a: tamandua, x: 0.2, X: 0.12, h: 44 },
    { a: coati, x: 0.47, X: 0.3, h: 46 },
    { a: coati, x: 0.61, X: 0.36, h: 34 },
    { a: deer, x: null, X: 0.55, h: 60, left: true },
  ],
  midTrees: [{ t: giant, x: 0.87, X: 0.95, h: 122, H: 190, seed: 5 }, { t: palm, x: 0.04, X: 0.22, h: 104, H: 150, seed: 8 }],
  near: [{ a: jaguar, x: 0.27, X: 0.16, h: 66 }, { a: tamandua, x: null, X: 0.42, h: 40, left: true }],
  nearTrees: [{ t: giant, x: 0.8, X: 0.77, h: 196, H: 360, seed: 7 }, { t: palm, x: 0.55, X: 0.93, h: 84, H: 180, seed: 2 }],
  hanging: [{ a: spiderMonkey, dx: -0.2, up: 0.66, h: 0.19 }, { a: sloth, dx: 0.17, up: 0.69, h: 0.12 }, { a: trogon, dx: -0.36, up: 0.9, h: 0.13 }],
  shoal: tetra,
  swim: [
    { a: tetra, y: 262, h: 26, secs: 70, at: 0.62 },
    { a: greenTurtle, y: 344, h: 52, secs: 130, at: 0.24 },
    { a: hawksbill, y: 436, h: 46, secs: 110, at: 0.55, left: true },
    { a: tetra, y: 520, h: 26, secs: 62, at: 0.78 },
    { a: tetra, y: 556, h: 20, secs: 58, at: 0.68 },
  ],
  bed: [{ a: caiman, x: 0.29, X: 0.18, h: 62 }, { a: greenTurtle, x: 0.79, X: 0.8, h: 40, left: true }],
  floats: { a: caiman, w: 112 },
} satisfies Scene;
