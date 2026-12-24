// Madagascar and the islands around it.
import chameleon from '../animals/chameleon';
import coelacanth from '../animals/coelacanth';
import croc from '../animals/croc';
import dolphin from '../animals/dolphin';
import dugong from '../animals/dugong';
import flyingFox from '../animals/flyingFox';
import fossa from '../animals/fossa';
import hawksbill from '../animals/hawksbill';
import humpback from '../animals/humpback';
import lemur from '../animals/lemur';
import sifaka from '../animals/sifaka';
import tang from '../animals/tang';
import { giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  sky: { a: flyingFox, h: 40 },
  parade: { a: lemur, h: 40 },
  ridge: [{ t: giant, x: 0.1, X: 0.08, h: 72, H: 96, seed: 9 }, { t: giant, x: 0.22, X: 0.16, h: 54, H: 70, seed: 2 }, { t: giant, x: 0.94, X: 0.9, h: 70, H: 88, seed: 16 }],
  mid: [
    { a: lemur, x: 0.18, X: 0.11, h: 62 },
    { a: lemur, x: 0.38, X: 0.19, h: 52 },
    { a: sifaka, x: 0.6, X: 0.36, h: 58, left: true },
    { a: lemur, x: null, X: 0.54, h: 50, left: true },
  ],
  midTrees: [{ t: palm, x: 0.88, X: 0.95, h: 132, H: 200, seed: 5 }, { t: palm, x: 0.04, X: 0.26, h: 104, H: 150, seed: 3 }],
  near: [{ a: fossa, x: 0.29, X: 0.17, h: 50 }, { a: chameleon, x: 0.6, X: 0.37, h: 40, left: true }],
  nearTrees: [{ t: giant, x: 0.8, X: 0.77, h: 156, H: 290, seed: 18 }],
  hanging: [{ a: lemur, dx: -0.19, up: 0.71, h: 0.15 }, { a: sifaka, dx: 0.2, up: 0.7, h: 0.18 }],
  shoal: tang,
  swim: [
    { a: dolphin, y: 280, h: 40, secs: 70, at: 0.66 },
    { a: hawksbill, y: 345, h: 42, secs: 130, at: 0.2 },
    { a: humpback, y: 440, h: 72, secs: 150, at: 0.5, left: true },
    { a: tang, y: 540, h: 26, secs: 62, at: 0.75 },
  ],
  bed: [{ a: coelacanth, x: 0.31, X: 0.18, h: 62 }, { a: dugong, x: null, X: 0.8, h: 56, left: true }, { a: tang, x: 0.75, X: 0.53, h: 26, left: true }],
  floats: { a: croc, w: 168 },
} satisfies Scene;
