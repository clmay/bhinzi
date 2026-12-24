// Hawaii, and the wide Pacific.
import albatross from '../animals/albatross';
import butterflyfish from '../animals/butterflyfish';
import dolphin from '../animals/dolphin';
import greenTurtle from '../animals/greenTurtle';
import humpback from '../animals/humpback';
import monkSeal from '../animals/monkSeal';
import monkSealLying from '../animals/monkSealLying';
import nene from '../animals/nene';
import tang from '../animals/tang';
import { palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'volcano',
  sky: { a: albatross, h: 46 },
  parade: { a: nene, h: 32 },
  ridge: [{ t: palm, x: 0.1, X: 0.08, h: 62, H: 84, seed: 4 }, { t: palm, x: 0.2, X: 0.14, h: 48, H: 62, seed: 9 }, { t: palm, x: 0.94, X: 0.9, h: 62, H: 78, seed: 19 }],
  mid: [
    { a: nene, x: 0.22, X: 0.13, h: 46 },
    { a: nene, x: 0.42, X: 0.22, h: 38, left: true },
    { a: nene, x: 0.6, X: 0.42, h: 34 },
    { a: nene, x: null, X: 0.56, h: 44, left: true },
  ],
  midTrees: [{ t: palm, x: 0.88, X: 0.95, h: 140, H: 210, seed: 5 }, { t: palm, x: 0.05, X: 0.27, h: 112, H: 160, seed: 8 }],
  near: [{ a: monkSealLying, x: 0.27, X: 0.17, h: 30, lies: 0.3 }, { a: nene, x: 0.57, X: 0.36, h: 52, left: true }],
  nearTrees: [{ t: palm, x: 0.82, X: 0.78, h: 164, H: 290, seed: 7 }, { t: palm, x: null, X: 0.92, h: 150, H: 220, seed: 2 }],
  shoal: butterflyfish,
  swim: [
    { a: dolphin, y: 280, h: 40, secs: 70, at: 0.66 },
    { a: greenTurtle, y: 345, h: 50, secs: 130, at: 0.2 },
    { a: humpback, y: 440, h: 74, secs: 150, at: 0.5, left: true },
    { a: tang, y: 530, h: 32, secs: 66, at: 0.78 },
    { a: tang, y: 566, h: 24, secs: 62, at: 0.7 },
  ],
  bed: [{ a: monkSeal, x: 0.29, X: 0.18, h: 74 }, { a: greenTurtle, x: null, X: 0.8, h: 54, left: true }, { a: butterflyfish, x: 0.75, X: 0.53, h: 26, left: true }],
  floats: { a: greenTurtle, w: 96 },
} satisfies Scene;
