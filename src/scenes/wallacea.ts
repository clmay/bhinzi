// Timor, the Philippines, and the islands of eastern Indonesia, where neither tigers nor orangutans live.
import boar from '../animals/boar';
import buffalo from '../animals/buffalo';
import civet from '../animals/civet';
import clownfish from '../animals/clownfish';
import cockatoo from '../animals/cockatoo';
import dolphin from '../animals/dolphin';
import dugong from '../animals/dugong';
import flyingFox from '../animals/flyingFox';
import greenTurtle from '../animals/greenTurtle';
import macaque from '../animals/macaque';
import saltCroc from '../animals/saltCroc';
import whaleShark from '../animals/whaleShark';
import { giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'volcano',
  sky: { a: flyingFox, h: 48 },
  parade: { a: buffalo, h: 40 },
  ridge: [{ t: palm, x: 0.1, X: 0.08, h: 62, H: 84, seed: 4 }, { t: palm, x: 0.2, X: 0.14, h: 48, H: 62, seed: 9 }, { t: palm, x: 0.94, X: 0.9, h: 62, H: 78, seed: 19 }],
  mid: [
    { a: buffalo, x: 0.23, X: 0.13, h: 62 },
    { a: boar, x: 0.55, X: 0.32, h: 38, left: true },
    { a: boar, x: null, X: 0.38, h: 28, left: true },
    { a: buffalo, x: null, X: 0.56, h: 50, left: true },
  ],
  midTrees: [{ t: giant, x: 0.87, X: 0.95, h: 138, H: 220, seed: 21 }, { t: palm, x: 0.04, X: 0.25, h: 112, H: 160, seed: 8 }],
  near: [{ a: macaque, x: 0.24, X: 0.15, h: 72 }, { a: civet, x: 0.57, X: 0.35, h: 40, left: true }],
  nearTrees: [{ t: giant, x: 0.8, X: 0.77, h: 204, H: 370, seed: 4 }, { t: palm, x: null, X: 0.93, h: 140, H: 200, seed: 2 }],
  hanging: [{ a: cockatoo, dx: -0.2, up: 0.7, h: 0.15 }, { a: macaque, dx: 0.2, up: 0.7, h: 0.17 }],
  shoal: clownfish,
  swim: [
    { a: dolphin, y: 280, h: 38, secs: 70, at: 0.66 },
    { a: greenTurtle, y: 345, h: 46, secs: 130, at: 0.2 },
    { a: whaleShark, y: 440, h: 62, secs: 140, at: 0.5, left: true },
    { a: clownfish, y: 530, h: 26, secs: 66, at: 0.78 },
  ],
  bed: [{ a: dugong, x: 0.29, X: 0.18, h: 76 }, { a: dugong, x: null, X: 0.8, h: 56, left: true }, { a: clownfish, x: 0.75, X: 0.53, h: 22, left: true }],
  floats: { a: saltCroc, w: 160 },
} satisfies Scene;
