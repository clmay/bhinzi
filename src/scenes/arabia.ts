// Yemen and its neighbors: dry mountains, wadis, and the Red Sea.
import baboon from '../animals/baboon';
import beardedVulture from '../animals/beardedVulture';
import butterflyfish from '../animals/butterflyfish';
import camel from '../animals/camel';
import dolphin from '../animals/dolphin';
import dugong from '../animals/dugong';
import gazelle from '../animals/gazelle';
import greenTurtle from '../animals/greenTurtle';
import hawksbill from '../animals/hawksbill';
import ibex from '../animals/ibex';
import leopard from '../animals/leopard';
import manta from '../animals/manta';
import oryx from '../animals/oryx';
import tang from '../animals/tang';
import { acacia, palm } from '../land';
import type { Scene } from './scene';

export default {
  beyond: 'peaks',
  sky: { a: beardedVulture, h: 40 },
  parade: { a: camel, h: 46 },
  ridge: [{ t: acacia, x: 0.12, h: 44, H: 62, seed: 11 }, { t: palm, x: 0.93, X: 0.9, h: 52, H: 60, seed: 4 }],
  mid: [
    { a: camel, x: 0.21, X: 0.12, h: 94 },
    { a: gazelle, x: 0.45, X: 0.25, h: 46 },
    { a: gazelle, x: 0.6, X: 0.33, h: 40, left: true },
    { a: oryx, x: 0.87, X: 0.55, h: 76, left: true },
  ],
  midTrees: [{ t: palm, x: 0.05, X: 0.95, h: 110, H: 170, seed: 8 }],
  near: [{ a: ibex, x: 0.23, X: 0.14, h: 84 }, { a: baboon, x: 0.56, X: 0.34, h: 48, left: true }, { a: leopard, x: null, X: 0.93, h: 54, left: true }],
  nearTrees: [{ t: acacia, x: 0.8, X: 0.78, h: 156, H: 300, seed: 17 }],
  shoal: butterflyfish,
  swim: [
    { a: manta, y: 292, h: 62, secs: 110, at: 0.66 },
    { a: hawksbill, y: 350, h: 42, secs: 130, at: 0.2 },
    { a: dolphin, y: 450, h: 42, secs: 74, at: 0.5, left: true },
    { a: tang, y: 530, h: 28, secs: 66, at: 0.78 },
  ],
  bed: [{ a: dugong, x: 0.29, X: 0.18, h: 76 }, { a: dugong, x: null, X: 0.8, h: 56, left: true }, { a: butterflyfish, x: 0.75, X: 0.53, h: 24, left: true }],
  floats: { a: greenTurtle, w: 96 },
} satisfies Scene;
