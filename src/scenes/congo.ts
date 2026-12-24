// The rainforests of Central and West Africa, and the forested edge of the Great Lakes.
import bongo from '../animals/bongo';
import bottlenose from '../animals/bottlenose';
import chimp from '../animals/chimp';
import colobus from '../animals/colobus';
import croc from '../animals/croc';
import forestElephant from '../animals/forestElephant';
import giantPangolin from '../animals/giantPangolin';
import gorilla from '../animals/gorilla';
import hippo from '../animals/hippo';
import hornbill from '../animals/hornbill';
import lungfish from '../animals/lungfish';
import manatee from '../animals/manatee';
import okapi from '../animals/okapi';
import perch from '../animals/perch';
import riverHog from '../animals/riverHog';
import terrapin from '../animals/terrapin';
import tilapia from '../animals/tilapia';
import { giant, palm } from '../land';
import type { Scene } from './scene';

export default {
  sky: { a: hornbill, h: 44 },
  parade: { a: forestElephant, h: 44 },
  ridge: [{ t: giant, x: 0.1, X: 0.08, h: 72, H: 96, seed: 3 }, { t: giant, x: 0.22, X: 0.16, h: 54, H: 70, seed: 14 }, { t: giant, x: 0.94, X: 0.9, h: 70, H: 88, seed: 21 }],
  mid: [
    { a: okapi, x: 0.24, X: 0.13, h: 72 },
    { a: bongo, x: 0.56, X: 0.34, h: 50, left: true },
    { a: bongo, x: null, X: 0.42, h: 38, left: true },
    { a: forestElephant, x: null, X: 0.57, h: 74, left: true },
  ],
  midTrees: [{ t: giant, x: 0.87, X: 0.95, h: 138, H: 220, seed: 17 }, { t: palm, x: 0.04, X: 0.24, h: 104, H: 150, seed: 6 }],
  near: [{ a: gorilla, x: 0.25, X: 0.15, h: 88 }, { a: riverHog, x: 0.57, X: 0.36, h: 40, left: true }, { a: giantPangolin, x: null, X: 0.94, h: 32, left: true }],
  nearTrees: [{ t: giant, x: 0.8, X: 0.77, h: 156, H: 290, seed: 13 }],
  hanging: [{ a: chimp, dx: -0.2, up: 0.7, h: 0.2 }, { a: colobus, dx: 0.2, up: 0.7, h: 0.17 }],
  shoal: bottlenose,
  swim: [
    { a: tilapia, y: 280, h: 38, secs: 74, at: 0.62 },
    { a: terrapin, y: 350, h: 34, secs: 130, at: 0.2 },
    { a: perch, y: 440, h: 50, secs: 88, at: 0.5, left: true },
    { a: tilapia, y: 540, h: 26, secs: 60, at: 0.7 },
  ],
  bed: [{ a: manatee, x: 0.3, X: 0.18, h: 78 }, { a: hippo, x: null, X: 0.81, h: 78, left: true }, { a: lungfish, x: 0.76, X: 0.52, h: 28, left: true }],
  floats: { a: croc, w: 176 },
} satisfies Scene;
