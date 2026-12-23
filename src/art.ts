// The drawings, worked out from geometry: acacias, a sun, hills, and the weaves on the bags.
// Everything is plain path data, computed once.

/** Small, repeatable randomness, so a tree is the same tree every time. */
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const f = (n: number) => +n.toFixed(1);

export interface Tree {
  /** Tapering limbs: path data and stroke width. */
  limbs: { d: string; w: number }[];
  /** Flat tiers of leaves. */
  crown: string;
}

/** An umbrella acacia standing at (x, y): a bare leaning trunk that fans out into a wide, flat crown. */
export function acacia(x: number, y: number, h: number, seed: number): Tree {
  const r = dice(seed * 7919);
  r();
  const lean = (r() - 0.5) * h * 0.22;
  const fork = [x + lean, y - h * (0.36 + r() * 0.08)];
  const half = h * (0.66 + r() * 0.12);
  const mid = fork[0] + lean * 0.5;
  const base = y - h * 0.79;
  const limbs: Tree['limbs'] = [
    { d: `M${f(x)} ${f(y)}Q${f(x - lean * 0.15)} ${f(y - h * 0.2)} ${f(fork[0])} ${f(fork[1])}`, w: f(h * 0.05) },
    // The foot spreads a little where it meets the ground.
    { d: `M${f(x - h * 0.03)} ${f(y)}L${f(x + lean * 0.1)} ${f(y - h * 0.12)}L${f(x + h * 0.03)} ${f(y)}`, w: f(h * 0.022) },
  ];
  // Four boughs sweep up and out; each divides into twigs that end inside the leaves.
  for (const reach of [-0.72, -0.24, 0.27, 0.7]) {
    const to = mid + half * (reach + (r() - 0.5) * 0.12);
    const elbow = [fork[0] + (to - fork[0]) * 0.55, fork[1] - (fork[1] - base) * (0.5 + r() * 0.12)];
    limbs.push({ d: `M${f(fork[0])} ${f(fork[1])}Q${f(fork[0] + (to - fork[0]) * 0.18)} ${f(elbow[1] + h * 0.07)} ${f(elbow[0])} ${f(elbow[1])}`, w: f(h * 0.03) });
    for (const spread of [-0.15, 0.02, 0.17]) {
      const tx = to + half * spread;
      limbs.push({ d: `M${f(elbow[0])} ${f(elbow[1])}Q${f(elbow[0] + (tx - elbow[0]) * 0.4)} ${f(base + h * 0.1)} ${f(tx)} ${f(base - h * 0.03)}`, w: f(h * 0.013) });
    }
  }
  // Leaves in shallow tiers: flat below, softly scalloped above.
  const tier = (cx: number, cy: number, w: number, t: number) => {
    const n = Math.max(5, Math.round(w / (h * 0.075)));
    const rise = (u: number) => t * Math.pow(Math.max(0, 1 - ((u - cx) / w) ** 2), 0.6);
    let d = `M${f(cx - w)} ${f(cy)}`;
    for (let i = 0; i < n; i++) {
      const from = cx - w + ((2 * w) / n) * i;
      const to = from + (2 * w) / n;
      d += `Q${f((from + to) / 2)} ${f(cy - rise((from + to) / 2) * (1.1 + r() * 0.3) - t * 0.12)} ${f(to)} ${f(cy - rise(to))}`;
    }
    for (let i = n; i > 0; i--) {
      const from = cx - w + ((2 * w) / n) * i;
      const to = from - (2 * w) / n;
      d += `Q${f((from + to) / 2)} ${f(cy + t * (0.12 + r() * 0.22))} ${f(to)} ${f(cy)}`;
    }
    return `${d}Z`;
  };
  const crown =
    tier(mid, base, half, h * 0.085) +
    tier(mid - half * 0.3, base - h * 0.065, half * 0.55, h * 0.075) +
    tier(mid + half * 0.38, base - h * 0.06, half * 0.46, h * 0.07) +
    tier(mid + half * 0.04, base - h * 0.115, half * 0.42, h * 0.07);
  return { limbs, crown };
}

/** The height of a rolling line at x. */
export const rolling = (w: number, y: number, rise: number, phase: number) => (x: number) =>
  y - rise * (Math.sin(x / (w / 5.5) + phase) * 0.6 + Math.sin(x / (w / 11) + phase * 2.3) * 0.4);

/** Land under a rolling line, down to `floor`. */
export function land(w: number, line: (x: number) => number, floor: number): string {
  let d = `M0 ${floor}`;
  for (let i = 0; i <= 28; i++) d += `L${f((w / 28) * i)} ${f(line((w / 28) * i))}`;
  return `${d}L${w} ${floor}Z`;
}

/** Tall grass along a line, in tufts, leaning with the wind. */
export function grass(w: number, line: (x: number) => number, size: number, seed: number): string {
  const r = dice(seed * 7919);
  let d = '';
  for (let x = 0; x < w; x += size * (0.5 + r() * 2.4)) {
    for (let i = 0; i < 4; i++) {
      const at = x + i * size * 0.13;
      const h = size * (0.45 + r() * 0.75);
      const tip = h * (0.12 + r() * 0.4) * (i ? 1 : -0.5);
      d += `M${f(at)} ${f(line(at) + 1)}q${f(tip * 0.2)} ${f(-h * 0.65)} ${f(tip)} ${f(-h)}`;
    }
  }
  return d;
}

/** Woven courses, one per bag colour. Each is a tile that repeats sideways: [width, stroked paths, filled paths]. */
export const WEAVES: [number, string, string][] = [
  // Chevron courses, as in the walls of Great Zimbabwe
  [16, 'M-1 9.500L8 2.500l9 7M-1 16.500L8 9.500l9 7M-1 23.500L8 16.500l9 7', ''],
  // Diamonds within diamonds
  [24, 'M0 13L12 2.500 24 13 12 23.500zM5.500 13L12 7.300 18.500 13 12 18.700z', 'M12 10.700L14.600 13 12 15.300 9.400 13z'],
  // Facing triangles
  [20, 'M0 2.500h20M0 23.500h20', 'M1.500 5.500h17L10 12.300zM1.500 20.500h17L10 13.700z'],
  // Zigzag between dotted rows
  [16, 'M-1 17L8 9l9 8', 'M8 1.800l1.800 1.800L8 5.400 6.200 3.600zM0 20.600l1.800 1.800L0 24.200zM16 20.600l-1.800 1.800 1.800 1.800z'],
  // Stepped pyramids
  [24, '', 'M10 3h4v5h4v5h4v5h2v5H0v-5h2v-5h4V8h4z'],
  // Crossed lattice
  [18, 'M0 4l18 18M18 4L0 22M0 2.500h18M0 23.500h18', 'M9 9.800l3.200 3.200L9 16.200 5.800 13z'],
  // Water: nested arcs
  [22, 'M0 23a11 11 0 0 1 22 0M4.500 23a6.500 6.500 0 0 1 13 0M-11 13a11 11 0 0 1 22 0M11 13a11 11 0 0 1 22 0M-6.500 13a6.500 6.500 0 0 1 13 0M15.500 13a6.500 6.500 0 0 1 13 0', ''],
  // Bars and lozenges
  [28, 'M2 3v20M6 3v20M10 3v20', 'M20.500 3l5.500 10-5.500 10L15 13z'],
];

/** A coffee bean on a 24 box: outline and the crease down its middle. */
export const BEAN = 'M16.900 3.300c3.700 2.100 4.300 7.500 1.500 12.300s-7.800 7.200-11.400 5.100S2.700 13.200 5.500 8.400s7.800-7.200 11.400-5.100z';
export const CREASE = 'M16.600 3.800c-1.200 3.200-1.900 5.300-4.400 7.300-2.900 2.300-4.300 5-4.900 9.100';
