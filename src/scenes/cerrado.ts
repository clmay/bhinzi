// Brazil: the cerrado, and the wetlands beside it.
import arapaima from '../animals/arapaima';
import armadillo from '../animals/armadillo';
import caiman from '../animals/caiman';
import capybara from '../animals/capybara';
import gardenTetra from '../animals/gardenTetra';
import giantOtter from '../animals/giantOtter';
import macaw from '../animals/macaw';
import manedWolf from '../animals/manedWolf';
import pacu from '../animals/pacu';
import rhea from '../animals/rhea';
import stingray from '../animals/stingray';
import tapir from '../animals/tapir';
import toucan from '../animals/toucan';
import { acacia, palm } from '../land';
import type { Scene } from './scene';

export default {
  sky: { a: macaw, h: 46 },
  parade: { a: rhea, h: 52 },
  ridge: [{ t: acacia, x: 0.11, h: 48, H: 66, seed: 23 }, { t: palm, x: 0.92, X: 0.88, h: 66, H: 84, seed: 19 }, { t: palm, x: 0.98, X: 0.92, h: 52, H: 66, seed: 4 }],
  mid: [
    { a: tapir, x: 0.2, X: 0.12, h: 54 },
    { a: rhea, x: 0.45, X: 0.28, h: 62 },
    { a: rhea, x: 0.57, X: 0.34, h: 48, left: true },
    { a: capybara, x: null, X: 0.52, h: 40, left: true },
  ],
  midTrees: [{ t: palm, x: 0.9, X: 0.95, h: 134, H: 210, seed: 5 }, { t: palm, x: 0.79, X: 0.88, h: 96, H: 160, seed: 13 }],
  near: [{ a: manedWolf, x: 0.25, X: 0.15, h: 82 }, { a: armadillo, x: 0.58, X: 0.35, h: 34, left: true }],
  nearTrees: [{ t: acacia, x: 0.81, X: 0.78, h: 156, H: 290, seed: 3 }],
  hanging: [{ a: toucan, dx: -0.28, up: 0.6, h: 0.17 }],
  shoal: gardenTetra,
  swim: [
    { a: pacu, y: 268, h: 40, secs: 74, at: 0.62 },
    { a: giantOtter, y: 346, h: 44, secs: 84, at: 0.24 },
    { a: arapaima, y: 436, h: 34, secs: 120, at: 0.52, left: true },
    { a: pacu, y: 524, h: 34, secs: 66, at: 0.78 },
    { a: pacu, y: 562, h: 26, secs: 62, at: 0.68 },
  ],
  bed: [{ a: capybara, x: 0.28, X: 0.18, h: 72 }, { a: stingray, x: 0.76, X: 0.55, h: 44 }, { a: caiman, x: null, X: 0.82, h: 50, left: true }],
  floats: { a: caiman, w: 112 },
} satisfies Scene;
