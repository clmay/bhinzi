// What a place is made of. Positions are fractions of the width: on a phone, then (if it differs) on a wide screen.
// Heights are for a phone; wide screens draw everything larger.
import type { Tree } from '../land';

export interface Animal {
  w: number;
  h: number;
  d: string;
}
type Grow = (x: number, y: number, h: number, seed: number) => Tree;

export interface Standing {
  a: Animal;
  /** null = not on that kind of screen. */
  x: number | null;
  X?: number | null;
  h: number;
  left?: boolean;
  /** Lying down: how much of its height is in the ground, so it's on its belly and not on a limb. */
  lies?: number;
}
export interface Growing {
  t: Grow;
  x: number | null;
  X?: number | null;
  h: number;
  H?: number;
  seed: number;
}

export interface Scene {
  /** Behind the ridge, in front of the sun. */
  beyond?: 'peaks' | 'volcano';
  sky: { a: Animal; h: number };
  /** Three in a row along the ridge, each smaller. */
  parade: { a: Animal; h: number };
  ridge: Growing[];
  mid: Standing[];
  midTrees: Growing[];
  near: Standing[];
  /** Kept below the row behind, so their leaves don't cover what stands there. */
  nearTrees: Growing[];
  /** Hanging in the big tree: how far from its trunk and how high up it, as fractions of its height. */
  hanging?: { a: Animal; dx: number; up: number; h: number }[];
  shoal: Animal;
  /** From the surface down. */
  swim: { a: Animal; y: number; h: number; secs: number; at: number; left?: boolean }[];
  /** On the bottom. */
  bed: Standing[];
  /** Rides on the surface. */
  floats: { a: Animal; w: number };
}
