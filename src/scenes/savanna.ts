// East and southern Africa.
import antelope from '../animals/antelope';
import bottlenose from '../animals/bottlenose';
import bream from '../animals/bream';
import catfish from '../animals/catfish';
import croc from '../animals/croc';
import eagle from '../animals/eagle';
import elephant from '../animals/elephant';
import giraffe from '../animals/giraffe';
import hippo from '../animals/hippo';
import hippoGrazing from '../animals/hippoGrazing';
import impala from '../animals/impala';
import lion from '../animals/lion';
import perch from '../animals/perch';
import secretary from '../animals/secretary';
import terrapin from '../animals/terrapin';
import tilapia from '../animals/tilapia';
import warthog from '../animals/warthog';
import zebra from '../animals/zebra';
import { acacia } from '../land';
import type { Scene } from './scene';

export default {
  sky: { a: eagle, h: 40 },
  parade: { a: elephant, h: 42 },
  ridge: [{ t: acacia, x: 0.12, X: null, h: 48, seed: 11 }, { t: acacia, x: 0.93, X: 0.9, h: 54, H: 58, seed: 19 }],
  mid: [
    { a: giraffe, x: 0.16, X: 0.1, h: 96 },
    { a: giraffe, x: 0.36, X: 0.17, h: 72, left: true },
    { a: antelope, x: null, X: 0.34, h: 58 },
    { a: impala, x: 0.6, X: 0.42, h: 48 },
    { a: zebra, x: 0.87, X: 0.57, h: 48, left: true },
  ],
  midTrees: [{ t: acacia, x: null, X: 0.95, h: 105, seed: 5 }],
  near: [{ a: lion, x: 0.24, X: 0.14, h: 78 }, { a: warthog, x: 0.6, X: 0.33, h: 42, left: true }, { a: secretary, x: null, X: 0.93, h: 66, left: true }],
  nearTrees: [{ t: acacia, x: 0.8, X: 0.78, h: 156, H: 300, seed: 7 }],
  shoal: bottlenose,
  swim: [
    { a: tilapia, y: 268, h: 38, secs: 74, at: 0.62 },
    { a: terrapin, y: 330, h: 34, secs: 130, at: 0.2 },
    { a: perch, y: 420, h: 52, secs: 88, at: 0.5, left: true },
    { a: bream, y: 520, h: 34, secs: 66, at: 0.78 },
    { a: tilapia, y: 560, h: 26, secs: 60, at: 0.7 },
  ],
  bed: [{ a: hippo, x: 0.29, X: 0.17, h: 88 }, { a: hippoGrazing, x: null, X: 0.82, h: 72, left: true }, { a: catfish, x: 0.76, X: 0.52, h: 24, left: true }],
  floats: { a: croc, w: 176 },
} satisfies Scene;
