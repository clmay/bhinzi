// The Caribbean islands.
import americanCroc from '../animals/americanCroc';
import brownPelican from '../animals/brownPelican';
import dolphin from '../animals/dolphin';
import flamingo from '../animals/flamingo';
import grouper from '../animals/grouper';
import grunt from '../animals/grunt';
import hawksbill from '../animals/hawksbill';
import manatee from '../animals/manatee';
import parrot from '../animals/parrot';
import rockIguana from '../animals/rockIguana';
import { giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'peaks',
  sky: { a: brownPelican, h: 46 },
  parade: { a: flamingo, h: 46 },
  ridge: [{ t: palm, x: 0.1, X: 0.08, h: 62, H: 84, seed: 4 }, { t: palm, x: 0.2, X: 0.14, h: 48, H: 62, seed: 9 }, { t: palm, x: 0.94, X: 0.9, h: 62, H: 78, seed: 19 }],
  mid: [
    { a: flamingo, x: 0.18, X: 0.11, h: 74 },
    { a: flamingo, x: 0.33, X: 0.17, h: 62, left: true },
    { a: flamingo, x: 0.46, X: 0.33, h: 56 },
    { a: flamingo, x: 0.62, X: 0.4, h: 48, left: true },
    { a: flamingo, x: null, X: 0.55, h: 66, left: true },
  ],
  midTrees: [{ t: palm, x: 0.88, X: 0.95, h: 140, H: 210, seed: 12 }, { t: palm, x: 0.05, X: 0.25, h: 112, H: 160, seed: 3 }],
  near: [{ a: rockIguana, x: 0.29, X: 0.17, h: 46 }, { a: rockIguana, x: 0.6, X: 0.38, h: 28, left: true }],
  nearTrees: [{ t: giant, x: 0.8, X: 0.77, h: 204, H: 370, seed: 7 }, { t: palm, x: null, X: 0.93, h: 150, H: 220, seed: 2 }],
  hanging: [{ a: parrot, dx: -0.2, up: 0.7, h: 0.14 }, { a: parrot, dx: 0.19, up: 0.7, h: 0.12 }],
  shoal: grunt,
  swim: [
    { a: dolphin, y: 280, h: 40, secs: 70, at: 0.66 },
    { a: hawksbill, y: 350, h: 42, secs: 130, at: 0.2 },
    { a: grouper, y: 450, h: 50, secs: 100, at: 0.5, left: true },
    { a: grunt, y: 530, h: 28, secs: 66, at: 0.78 },
    { a: grunt, y: 562, h: 22, secs: 62, at: 0.7 },
  ],
  bed: [{ a: manatee, x: 0.3, X: 0.18, h: 82 }, { a: manatee, x: null, X: 0.81, h: 60, left: true }, { a: grouper, x: 0.76, X: 0.53, h: 26, left: true }],
  floats: { a: americanCroc, w: 170 },
} satisfies Scene;
