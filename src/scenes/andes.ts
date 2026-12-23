// Colombia, Ecuador, Peru, Bolivia: the high Andes, and the rivers that leave them.
import arapaima from '../animals/arapaima';
import bear from '../animals/bear';
import caiman from '../animals/caiman';
import capybara from '../animals/capybara';
import condor from '../animals/condor';
import gardenTetra from '../animals/gardenTetra';
import hummingbird from '../animals/hummingbird';
import llama from '../animals/llama';
import mountainTapir from '../animals/mountainTapir';
import riverDolphin from '../animals/riverDolphin';
import stingray from '../animals/stingray';
import vicuna from '../animals/vicuna';
import { palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'peaks',
  sky: { a: condor, h: 28 },
  parade: { a: llama, h: 50 },
  ridge: [{ t: palm, x: 0.09, X: 0.08, h: 74, H: 104, seed: 11 }, { t: palm, x: 0.19, X: 0.14, h: 56, H: 80, seed: 5 }, { t: palm, x: 0.94, X: 0.9, h: 66, H: 88, seed: 19 }],
  mid: [
    { a: vicuna, x: 0.19, X: 0.11, h: 62 },
    { a: vicuna, x: 0.42, X: 0.22, h: 48, left: true },
    { a: mountainTapir, x: 0.7, X: 0.42, h: 42, left: true },
    { a: llama, x: null, X: 0.57, h: 62, left: true },
  ],
  midTrees: [{ t: palm, x: 0.94, X: 0.95, h: 150, H: 230, seed: 5 }, { t: palm, x: null, X: 0.33, h: 120, seed: 8 }],
  near: [{ a: bear, x: 0.26, X: 0.16, h: 68 }, { a: capybara, x: 0.6, X: 0.38, h: 40, left: true }, { a: capybara, x: null, X: 0.45, h: 30, left: true }],
  nearTrees: [{ t: palm, x: 0.82, X: 0.76, h: 210, H: 380, seed: 7 }, { t: palm, x: 0.97, X: 0.9, h: 150, H: 270, seed: 3 }],
  hanging: [{ a: hummingbird, dx: -0.24, up: 0.6, h: 0.09 }],
  shoal: gardenTetra,
  swim: [
    { a: gardenTetra, y: 262, h: 28, secs: 70, at: 0.62 },
    { a: riverDolphin, y: 346, h: 56, secs: 96, at: 0.26 },
    { a: arapaima, y: 436, h: 34, secs: 120, at: 0.52, left: true },
    { a: riverDolphin, y: 530, h: 42, secs: 90, at: 0.76 },
  ],
  bed: [{ a: capybara, x: 0.28, X: 0.18, h: 72 }, { a: stingray, x: 0.76, X: 0.55, h: 44 }, { a: arapaima, x: null, X: 0.82, h: 34, left: true }],
  floats: { a: caiman, w: 112 },
} satisfies Scene;
