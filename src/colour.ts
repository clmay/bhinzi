// What a bag wears: up to three colours that run into one another, and words that can be read on all of them.
// A hue is a name from the list below, or a mix the owner made: "mix:70;262,72;285,90" is how vivid, then the hue and
// the depth of each colour. Depth runs from pale (0) to deep (99), and skips the middle, where no words can be read.

const NAMED: Record<string, [string, string, string, string]> = {
  sunrise: ['#ffd36b', '#fdb65a', '#f68b4c', '#331603'],
  lake: ['#8edbc4', '#6fc4c2', '#559fc6', '#04212c'],
  clay: ['#f8ae72', '#ef9160', '#df7250', '#2b0c03'],
  savanna: ['#f9d56f', '#b9cc86', '#62bda6', '#10271c'],
  indigo: ['#a5d2e6', '#83b6da', '#6b98cd', '#071c39'],
  caramel: ['#f2cc97', '#e4ae70', '#cf8c50', '#2b1405'],
  dusk: ['#f9a75e', '#f5cf78', '#6fbdb2', '#2b1407'],
  latte: ['#f6e6cb', '#ead0a9', '#d5ab7c', '#2e190c'],
  cobalt: ['#2c52ab', '#254496', '#1d357d', '#ffe7a3'],
  mist: ['#b9e8d8', '#abd9de', '#a2c5e8', '#0b2430'],
  paper: ['#fffaf0', '#f7eedd', '#e8dac0', '#17110d'],
  charcoal: ['#55545a', '#403f45', '#2c2b30', '#f8efdf'],
  cherry: ['#b02a30', '#94212d', '#721829', '#ffe8d6'],
  rose: ['#fccbc7', '#f3a6ab', '#e08397', '#360a18'],
  plum: ['#dcc3ec', '#c0a3dc', '#a389cb', '#1f0d35'],
  leaf: ['#d3e392', '#a0ca78', '#6fae68', '#0d230f'],
};
export const HUES = Object.keys(NAMED);
export type Hue = string;
/** What a cup without a bag wears. */
export const PLAIN: Hue = 'dusk';

/** Somewhere to start, as far apart as they come. New bags take turns with them. */
export const PRESETS: { name: string; hue: Hue }[] = [
  { name: 'Dusk', hue: 'dusk' },
  { name: 'Lagoon', hue: 'mix:85;165,20;200,38;250,48' },
  { name: 'Orchid', hue: 'mix:80;20,20;350,36;305,46' },
  { name: 'Meadow', hue: 'mix:85;105,10;130,30;155,46' },
  { name: 'Cobalt', hue: 'cobalt' },
  { name: 'Ember', hue: 'mix:100;75,30;45,44;25,49' },
  { name: 'Berry', hue: 'mix:90;20,50;0,66;320,90' },
  { name: 'Paper', hue: 'paper' },
];

export interface Dot { h: number; t: number }
export interface Mix { vivid: number; dots: Dot[] }
type RGB = [number, number, number];
type Lab = [number, number, number];

const between = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const write = (m: Mix): Hue => `mix:${Math.round(m.vivid)};${m.dots.map((d) => `${Math.round(d.h) % 360},${Math.round(d.t)}`).join(';')}`;
const read = (hue: Hue): Mix | null => {
  if (!/^mix:\d{1,3}(;\d{1,3},\d{1,2}){1,3}$/.test(hue)) return null;
  const [vivid, ...dots] = hue.slice(4).split(';');
  const mix = { vivid: Number(vivid), dots: dots.map((d) => ({ h: Number(d.split(',')[0]), t: Number(d.split(',')[1]) })) };
  return mix.vivid <= 100 && mix.dots.every((d) => d.h < 360) ? mix : null;
};
export const isHue = (v: unknown): v is Hue => typeof v === 'string' && (Object.hasOwn(NAMED, v) || read(v) !== null);

// ---------- Oklab: where equal steps look equal ----------

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const linearOf = ([L, a, b]: Lab): RGB => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
};
export const labOf = (rgb: RGB): Lab => {
  const [r, g, b] = rgb.map((v) => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
/** The nearest colour a screen can show, giving up strength before anything else. */
const show = (lab: Lab): RGB => {
  let [L, a, b] = lab;
  let c = linearOf([L, a, b]);
  for (let i = 0; i < 40 && c.some((v) => v < -0.002 || v > 1.002); i++) c = linearOf([L, (a *= 0.92), (b *= 0.92)]);
  return c.map((v) => Math.round(255 * toGamma(between(v, 0, 1)))) as RGB;
};
const polar = (L: number, C: number, h: number): Lab => [L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
const hueOf = ([, a, b]: Lab) => ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
const rgbOf = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const css = (c: RGB) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

// ---------- From a mix to colours, and back ----------

const PALE = 50;
const lightness = (t: number) => (t < PALE ? 0.96 - (0.25 * t) / 49 : 0.45 - (0.18 * (t - PALE)) / 49);
const strength = (t: number) => (t < PALE ? 0.05 + (0.13 * t) / 49 : 0.18 - (0.05 * (t - PALE)) / 49);
export const dotColour = (d: Dot, vivid: number): RGB => show(polar(lightness(d.t), (strength(d.t) * vivid) / 100, d.h));

/** The dots of any hue, so that one of ours can be a start for one of theirs. */
export function mixOf(hue: Hue): Mix {
  const mix = read(hue);
  if (mix) return mix;
  return fromLabs((NAMED[hue] ?? NAMED[PLAIN]).slice(0, 3).map((x) => labOf(rgbOf(x))));
}
/** How vivid it is goes for all the dots, so it leans to those that `share` most of the picture. */
function fromLabs(labs: Lab[], share = labs.map(() => 1)): Mix {
  const dots = labs.map((lab) => ({ h: Math.round(hueOf(lab)) % 360, t: Math.round(lab[0] >= 0.58 ? between(((0.96 - lab[0]) / 0.25) * 49, 0, 49) : between(PALE + ((0.45 - lab[0]) / 0.18) * 49, PALE, 99)) }));
  const vivid = labs.reduce((sum, [, a, b], i) => sum + (share[i] * Math.hypot(a, b)) / strength(dots[i].t), 0) / share.reduce((x, y) => x + y, 0);
  return { vivid: Math.round(between(vivid * 100, 0, 100)), dots };
}

export interface Colours { a: string; m: string; b: string; on: string; deep: boolean }
export function coloursOf(hue: Hue): Colours {
  const mix = read(hue);
  if (!mix) {
    const [a, m, b, on] = NAMED[hue] ?? NAMED[PLAIN];
    return { a, m, b, on, deep: labOf(rgbOf(a))[0] < 0.6 };
  }
  // Pale and deep together leave nothing to write with, so the few go along with the many.
  const deep = mix.dots.filter((d) => d.t >= PALE).length * 2 > mix.dots.length;
  const stops = mix.dots.map((d) => dotColour({ h: d.h, t: deep ? Math.max(PALE, d.t) : Math.min(PALE - 1, d.t) }, mix.vivid));
  const [a, b] = [stops[0], stops[stops.length - 1]];
  const [x, y] = [labOf(a), labOf(b)];
  const m = stops.length === 3 ? stops[1] : show(x.map((v, i) => (v + y[i]) / 2) as Lab);
  return { a: css(a), m: css(m), b: css(b), on: css(show(deep ? polar(0.96, 0.04, 85) : polar(0.2, 0.04, mix.dots[0].h))), deep };
}

/** What to put on an element for it to wear a hue. */
export const wear = (hue: Hue) => {
  const { a, m, b, on, deep } = coloursOf(hue);
  return { 'data-hue': hue, style: { '--a': a, '--m': m, '--b': b, '--on': on, '--pane': deep ? '9%' : '34%' } };
};

/** Neighbouring hues, a little deeper each time: they always blend. */
export function surprise(roll = Math.random): Mix {
  const h = roll() * 360;
  const turn = (25 + roll() * 45) * (roll() < 0.5 ? -1 : 1);
  const from = roll() < 0.35 ? 52 : 12;
  return { vivid: Math.round(65 + roll() * 35), dots: [0, 1, 2].map((i) => ({ h: Math.round(h + i * turn + 720) % 360, t: Math.round(from + i * (12 + roll() * 4)) })) };
}

/** The colours that stand out in a picture, given as red, green, blue, and opacity for each point. */
export function mixFrom(points: ArrayLike<number>): Mix | null {
  const bins = new Map<string, { n: number; lab: Lab }>();
  for (let i = 0; i + 3 < points.length; i += 4) {
    if (points[i + 3] < 128) continue;
    const lab = labOf([points[i], points[i + 1], points[i + 2]]);
    const key = `${Math.round(lab[0] * 9)},${Math.round(lab[1] * 24)},${Math.round(lab[2] * 24)}`;
    const bin = bins.get(key) ?? { n: 0, lab: [0, 0, 0] };
    bins.set(key, { n: bin.n + 1, lab: lab.map((v, j) => bin.lab[j] + v) as Lab });
  }
  // A strong colour counts for more than its share: bags are mostly brown paper, black, or white.
  const found = [...bins.values()]
    .map(({ n, lab }) => ({ n, lab: lab.map((v) => v / n) as Lab }))
    .sort((x, y) => y.n * (0.1 + Math.hypot(y.lab[1], y.lab[2]) * 8) - x.n * (0.1 + Math.hypot(x.lab[1], x.lab[2]) * 8));
  if (!found.length) return null;
  const first = found[0].lab;
  const all = found.reduce((sum, x) => sum + x.n, 0);
  const picked = [first];
  const share = [found[0].n];
  for (const { n, lab } of found) {
    // Black ink next to paper, or gold on blue, can't be one card's colours: they'd have to turn into something else.
    const goes = n > all * 0.03 && lab[0] >= 0.58 === first[0] >= 0.58 && Math.hypot(lab[1], lab[2]) > Math.hypot(first[1], first[2]) * 0.4;
    if (goes && picked.length < 3 && picked.every((p) => Math.hypot(p[0] - lab[0], 2 * (p[1] - lab[1]), 2 * (p[2] - lab[2])) > 0.16)) {
      picked.push(lab);
      share.push(n);
    }
  }
  // Photos come out duller than the bag.
  return fromLabs(picked.map(([L, a, b]) => [L, a * 1.3, b * 1.3]), share);
}
