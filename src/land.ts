// Acacias, hills, and grass, worked out from geometry.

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

/** Waterweed: long blades that sway up from the bed. */
export function weed(x: number, y: number, h: number, seed: number): string {
  const r = dice(seed * 7919);
  let d = '';
  for (let i = 0; i < 6; i++) {
    const at = x + (i - 2.5) * h * 0.07;
    const top = h * (0.55 + r() * 0.5);
    const lean = (r() - 0.5) * h * 0.3;
    d += `M${f(at)} ${f(y)}c${f(lean * 0.9)} ${f(-top * 0.3)} ${f(-lean * 0.9)} ${f(-top * 0.6)} ${f(lean * 0.5)} ${f(-top)}`;
  }
  return d;
}

/** A palm: a slim trunk and a burst of drooping fronds. */
export function palm(x: number, y: number, h: number, seed: number): Tree {
  const r = dice(seed * 7919);
  r();
  const lean = (r() - 0.5) * h * 0.16;
  const top: [number, number] = [x + lean, y - h * 0.8];
  const limbs = [{ d: `M${f(x)} ${f(y)}Q${f(x - lean * 0.4)} ${f(y - h * 0.45)} ${f(top[0])} ${f(top[1])}`, w: f(h * 0.034) }];
  let crown = '';
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (-0.12 + (1.24 * i) / 10);
    const len = h * (0.29 + r() * 0.07);
    const dx = Math.cos(a) * len;
    const dy = -Math.sin(a) * len * 0.72;
    const tip: [number, number] = [top[0] + dx, top[1] + dy + Math.abs(dx) * 0.42];
    const mid: [number, number] = [top[0] + dx * 0.55, top[1] + dy * 1.15 - h * 0.02];
    // Ragged along the lower edge, as leaflets are.
    crown += `M${f(top[0])} ${f(top[1])}Q${f(mid[0])} ${f(mid[1])} ${f(tip[0])} ${f(tip[1])}`;
    for (let j = 1; j <= 5; j++) {
      const t = 1 - j / 5.5;
      const bx = (1 - t) ** 2 * top[0] + 2 * t * (1 - t) * mid[0] + t * t * tip[0];
      const by = (1 - t) ** 2 * top[1] + 2 * t * (1 - t) * mid[1] + t * t * tip[1];
      crown += `L${f(bx + dx * 0.03)} ${f(by + h * 0.05)}L${f(bx)} ${f(by + h * 0.012)}`;
    }
    crown += 'Z';
  }
  return { limbs, crown };
}

/** A tall forest tree: a straight bole, a heaped crown, and creepers trailing from it. */
export function giant(x: number, y: number, h: number, seed: number): Tree {
  const r = dice(seed * 7919);
  r();
  const fork = y - h * 0.58;
  const limbs: Tree['limbs'] = [
    { d: `M${f(x)} ${f(y)}Q${f(x + h * 0.02)} ${f(y - h * 0.3)} ${f(x)} ${f(fork)}`, w: f(h * 0.055) },
    // Buttress roots
    { d: `M${f(x - h * 0.07)} ${f(y)}Q${f(x - h * 0.015)} ${f(y - h * 0.03)} ${f(x)} ${f(y - h * 0.16)}Q${f(x + h * 0.015)} ${f(y - h * 0.03)} ${f(x + h * 0.07)} ${f(y)}`, w: f(h * 0.022) },
  ];
  for (const reach of [-0.27, -0.12, 0.13, 0.28]) limbs.push({ d: `M${f(x)} ${f(fork + h * 0.03)}Q${f(x + reach * h * 0.3)} ${f(fork - h * 0.08)} ${f(x + reach * h)} ${f(y - h * 0.74)}`, w: f(h * 0.022) });
  const heap = (cx: number, cy: number, w: number, t: number) => {
    let d = '';
    const n = 11;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (Math.PI * i) / n;
      const px = cx + Math.cos(a) * w;
      const py = cy + Math.sin(a) * t;
      if (!i) d += `M${f(px)} ${f(py)}`;
      else {
        const b = a - Math.PI / n / 2;
        const out = 1.12 + r() * 0.1;
        d += `Q${f(cx + Math.cos(b) * w * out)} ${f(cy + Math.sin(b) * t * out)} ${f(px)} ${f(py)}`;
      }
    }
    return `${d}Q${f(cx)} ${f(cy + t * 0.45)} ${f(cx - w)} ${f(cy)}Z`;
  };
  const crown =
    heap(x - h * 0.24, y - h * 0.7, h * 0.2, h * 0.13) +
    heap(x + h * 0.25, y - h * 0.72, h * 0.19, h * 0.14) +
    heap(x, y - h * 0.76, h * 0.27, h * 0.22);
  for (let i = 0; i < 5; i++) {
    const vx = x + (r() - 0.5) * h * 0.75;
    const len = h * (0.1 + r() * 0.2);
    limbs.push({ d: `M${f(vx)} ${f(y - h * 0.72)}q${f(h * 0.02)} ${f(len / 2)} 0 ${f(len)}`, w: f(h * 0.007) });
  }
  return { limbs, crown };
}

/** Giant lobelia, of the Ethiopian highlands: a rosette on a stalk, and a flower spike like a candle. */
export function lobelia(x: number, y: number, h: number, seed: number): Tree {
  const r = dice(seed * 7919);
  r();
  const rose = y - h * 0.36;
  let crown = '';
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (-0.12 + (1.24 * i) / 12);
    const len = h * (0.24 + r() * 0.05);
    const tx = x + Math.cos(a) * len;
    const ty = rose - Math.sin(a) * len * 0.8;
    const nx = Math.sin(a) * h * 0.02;
    const ny = Math.cos(a) * h * 0.02;
    crown += `M${f(x - nx)} ${f(rose - ny)}Q${f((x + tx) / 2 - nx * 1.6)} ${f((rose + ty) / 2 - ny * 1.6)} ${f(tx)} ${f(ty)}Q${f((x + tx) / 2 + nx * 1.6)} ${f((rose + ty) / 2 + ny * 1.6)} ${f(x + nx)} ${f(rose + ny)}Z`;
  }
  const w = h * 0.05;
  crown += `M${f(x - w)} ${f(rose)}`;
  for (let i = 1; i <= 9; i++) crown += `q${f(-w * 0.35)} ${f(-h * 0.034)} ${f(i > 6 ? w * 0.28 : 0)} ${f(-h * 0.066)}`;
  crown += `L${f(x)} ${f(y - h)}`;
  crown += `L${f(x + w * 0.2)} ${f(rose - h * 0.594)}`;
  for (let i = 9; i >= 1; i--) crown += `q${f(w * 0.35 + (i > 6 ? w * 0.28 : 0))} ${f(h * 0.034)} ${f(i > 6 ? w * 0.28 : 0)} ${f(h * 0.066)}`;
  return { limbs: [{ d: `M${f(x)} ${f(y)}V${f(rose)}`, w: f(h * 0.045) }], crown: `${crown}Z` };
}

/** A mountain range along the whole horizon: broad shoulders, few summits, rough edges. */
export function peaks(w: number, y: number, rise: number, floor: number, seed: number): string {
  const r = dice(seed * 7919);
  r();
  // Roughen a line of summits and saddles by halving it again and again, with less wander each time.
  let points: [number, number][] = [[0, 0.3]];
  const n = Math.max(3, Math.round(w / 190));
  for (let i = 0; i < n; i++) points.push([((i + 0.5 + (r() - 0.5) * 0.5) * w) / n, 0.72 + r() * 0.28], [((i + 1) * w) / n, 0.22 + r() * 0.26]);
  for (let pass = 0, rough = 0.13; pass < 4; pass++, rough *= 0.55) {
    points = points.flatMap((p, i) => {
      const q = points[i + 1];
      return q ? [p, [(p[0] + q[0]) / 2 + (r() - 0.5) * (q[0] - p[0]) * 0.3, (p[1] + q[1]) / 2 + (r() - 0.55) * rough] as [number, number]] : [p];
    });
  }
  return `M0 ${floor}${points.map(([x, h]) => `L${f(x)} ${f(y - h * rise)}`).join('')}V${floor}Z`;
}

/** A volcano, with a little smoke. */
export function volcano(x: number, y: number, h: number): string {
  const side = (s: number) => `Q${f(x + s * h * 0.42)} ${f(y - h * 0.28)}`;
  return (
    `M${f(x - h * 1.35)} ${f(y)}${side(-1)} ${f(x - h * 0.12)} ${f(y - h)}l${f(h * 0.07)} ${f(h * 0.035)}l${f(h * 0.06)} ${f(-h * 0.02)}l${f(h * 0.11)} ${f(-h * 0.015)}${side(1)} ${f(x + h * 1.35)} ${f(y)}Z` +
    `M${f(x - h * 0.05)} ${f(y - h * 1.05)}c${f(-h * 0.07)} ${f(-h * 0.1)} ${f(h * 0.05)} ${f(-h * 0.14)} ${f(h * 0.02)} ${f(-h * 0.24)}c${f(h * 0.02)} ${f(-h * 0.09)} ${f(h * 0.15)} ${f(-h * 0.13)} ${f(h * 0.24)} ${f(-h * 0.1)}c${f(-h * 0.08)} ${f(h * 0.05)} ${f(-h * 0.1)} ${f(h * 0.09)} ${f(-h * 0.1)} ${f(h * 0.15)}c${f(-h * 0.01)} ${f(h * 0.08)} ${f(-h * 0.11)} ${f(h * 0.1)} ${f(-h * 0.1)} ${f(h * 0.19)}Z`
  );
}

/** A coffee bush: a few stems, and drooping branches with paired leaves and cherries along them. */
export function coffee(x: number, y: number, h: number, seed: number): Tree {
  const r = dice(seed * 7919);
  r();
  const limbs: Tree['limbs'] = [];
  let crown = '';
  const leaf = (cx: number, cy: number, dx: number, dy: number) => {
    const [px, py] = [-dy * 0.3, dx * 0.3];
    crown += `M${f(cx)} ${f(cy)}Q${f(cx + dx * 0.45 + px)} ${f(cy + dy * 0.45 + py)} ${f(cx + dx)} ${f(cy + dy)}Q${f(cx + dx * 0.45 - px)} ${f(cy + dy * 0.45 - py)} ${f(cx)} ${f(cy)}Z`;
  };
  const dot = (cx: number, cy: number, s: number) => {
    crown += `M${f(cx - s)} ${f(cy)}a${f(s)} ${f(s)} 0 1 0 ${f(s * 2)} 0a${f(s)} ${f(s)} 0 1 0 ${f(-s * 2)} 0Z`;
  };
  for (const lean of [-0.16, 0.02, 0.18]) {
    const top = [x + lean * h, y - h * (0.93 - Math.abs(lean) * 0.7)];
    limbs.push({ d: `M${f(x + lean * h * 0.15)} ${f(y)}Q${f(x + lean * h * 0.3)} ${f(y - h * 0.5)} ${f(top[0])} ${f(top[1])}`, w: f(h * 0.022) });
    leaf(top[0], top[1], h * 0.05, -h * 0.13);
    leaf(top[0], top[1], -h * 0.05, -h * 0.13);
  }
  for (let i = 0; i < 7; i++) {
    const up = 0.2 + i * 0.105;
    // Widest a third of the way up.
    const reach = h * (0.47 - Math.abs(up - 0.38) * 0.5);
    for (const side of [-1, 1]) {
      const len = reach * (0.85 + r() * 0.3);
      const at = (k: number): [number, number] => [x + side * len * k, y - h * up - h * 0.09 * Math.sin(k * 2.2) + h * 0.07 * k * k];
      const [mid, end] = [at(0.5), at(1)];
      limbs.push({ d: `M${f(x)} ${f(y - h * up)}Q${f(mid[0])} ${f(mid[1] - h * 0.02)} ${f(end[0])} ${f(end[1])}`, w: f(h * 0.011) });
      for (let k = 0.25; k <= 1.01; k += 0.25) {
        const [bx, by] = at(k);
        const l = h * (0.12 + r() * 0.04);
        leaf(bx, by, side * l * 0.75, -l * 0.6);
        leaf(bx, by, side * l * 0.6, l * 0.75);
        dot(bx - side * h * 0.02, by + h * 0.022, h * 0.015);
      }
    }
  }
  return { limbs, crown };
}

interface Drawn {
  w: number;
  h: number;
  d: string;
}

/** Points all round a drawing's outline. The drawings use only moves, lines, and curves. */
export function outline(d: string): [number, number][] {
  const points: [number, number][] = [];
  let x = 0;
  let y = 0;
  let from = [0, 0];
  for (const [, way, rest] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const size = way.toLowerCase() === 'c' ? 6 : 2;
    const own = way === way.toLowerCase();
    if (way.toLowerCase() === 'z') [x, y] = from;
    for (let i = 0; i + size <= n.length; i += size) {
      const p = n.slice(i, i + size).map((v, k) => (own ? v + (k % 2 ? y : x) : v));
      if (size === 6) {
        for (const t of [0.25, 0.5, 0.75]) {
          const at = (a: number, b: number, c: number, e: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e;
          points.push([at(x, p[0], p[2], p[4]), at(y, p[1], p[3], p[5])]);
        }
      }
      [x, y] = p.slice(-2);
      points.push([x, y]);
      if (way.toLowerCase() === 'm' && i === 0) from = [x, y];
    }
  }
  return points;
}

/** What touches the ground: everything near the foot of the drawing. */
const soles = new Map<string, [number, number][]>();
const solesOf = (a: Drawn) => {
  let s = soles.get(a.d);
  if (!s) {
    const all = outline(a.d);
    const low = Math.max(...all.map((p) => p[1]));
    soles.set(a.d, (s = all.filter((p) => p[1] > low - a.h * 0.12)));
  }
  return s;
};

/** As far as an animal leans to suit its footing. More looks like falling over. */
const STEEPEST = 0.14;

/**
 * How to stand something on a slope: turned and lowered until its feet are on the ground both in front and behind,
 * and a little into it. Something on a narrow foot, such as a bird on one leg, stays upright.
 */
export function standing(a: Drawn, x: number, h: number, line: (x: number) => number, left = false): { x: number; y: number; k: number; turn: number } {
  const k = h / a.h;
  const feet = solesOf(a).map(([px, py]) => [px * k * (left ? -1 : 1), py * k]);
  const xs = feet.map((p) => p[0]);
  const back = Math.min(...xs);
  const front = Math.max(...xs);
  const middle = (back + front) / 2;
  /** How far each foot could drop before it lands. */
  const drop = feet.map(([px, py]) => [px, line(x + px) - py]);
  /** How low its middle can come at this slope before a foot is on the ground. The lowest of all is resting on both. */
  const low = (slope: number) => Math.min(...drop.map((p) => p[1] - slope * (p[0] - middle)));
  let turn = 0;
  if (front - back > a.w * k * 0.25) {
    let [from, to] = [-STEEPEST, STEEPEST];
    while (to - from > 0.001) {
      const third = (to - from) / 3;
      if (low(from + third) < low(to - third)) from += third;
      else to -= third;
    }
    turn = (from + to) / 2;
  }
  const y = Math.min(...drop.map((p) => p[1] - turn * p[0]));
  return { x, y: y + 0.6 + h * 0.018, k, turn: Math.atan(turn) };
}
