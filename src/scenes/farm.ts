// A coffee farm that could be anywhere: for blends, for origins nobody wrote down, and for places with no scene of their own.
import barnOwl from '../animals/barnOwl';
import carp from '../animals/carp';
import cat from '../animals/cat';
import cow from '../animals/cow';
import donkey from '../animals/donkey';
import duck from '../animals/duck';
import eel from '../animals/eel';
import goat from '../animals/goat';
import goldfish from '../animals/goldfish';
import hen from '../animals/hen';
import rooster from '../animals/rooster';
import terrapin from '../animals/terrapin';
import { coffee, giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'peaks',
  sky: { a: barnOwl, h: 42 },
  parade: { a: goat, h: 34 },
  ridge: [{ t: giant, x: 0.09, X: 0.07, h: 62, H: 84, seed: 6 }, { t: palm, x: 0.2, X: 0.14, h: 50, H: 66, seed: 4 }, { t: giant, x: 0.94, X: 0.9, h: 60, H: 78, seed: 19 }],
  mid: [{ a: donkey, x: 0.23, X: 0.14, h: 66 }, { a: cow, x: 0.57, X: 0.36, h: 54, left: true }, { a: donkey, x: null, X: 0.57, h: 52, left: true }],
  midTrees: [
    { t: coffee, x: 0.05, X: 0.04, h: 58, H: 82, seed: 3 },
    { t: coffee, x: 0.4, X: 0.23, h: 52, H: 76, seed: 5 },
    { t: coffee, x: 0.74, X: 0.45, h: 56, H: 80, seed: 8 },
    { t: giant, x: 0.92, X: 0.95, h: 128, H: 200, seed: 12 },
  ],
  near: [{ a: goat, x: 0.24, X: 0.13, h: 76 }, { a: hen, x: 0.46, X: 0.24, h: 32 }, { a: rooster, x: 0.6, X: 0.31, h: 44, left: true }, { a: cat, x: null, X: 0.42, h: 36, left: true }],
  nearTrees: [{ t: giant, x: 0.8, X: 0.77, h: 156, H: 290, seed: 7 }, { t: coffee, x: null, X: 0.93, h: 110, H: 150, seed: 2 }],
  shoal: goldfish,
  swim: [
    { a: carp, y: 285, h: 48, secs: 92, at: 0.64 },
    { a: terrapin, y: 350, h: 36, secs: 130, at: 0.2 },
    { a: eel, y: 445, h: 20, secs: 110, at: 0.5, left: true },
    { a: goldfish, y: 520, h: 32, secs: 66, at: 0.78 },
    { a: goldfish, y: 556, h: 24, secs: 62, at: 0.7 },
  ],
  bed: [{ a: carp, x: 0.3, X: 0.18, h: 66 }, { a: carp, x: null, X: 0.8, h: 50, left: true }, { a: eel, x: 0.74, X: 0.52, h: 13, left: true }],
  floats: { a: duck, w: 104 },
} satisfies Scene;
