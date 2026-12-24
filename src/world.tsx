// The country behind the brew: land above the water, and what lives under it below. One place seen twice, so as
// the brew rises the lion's bank becomes the hippo's bed. What stands where comes from src/scenes,
// and is settled once, when the brew opens: hence the untracked reads.
import type { JSX } from '@solidjs/web';
import { untrack } from 'solid-js';
import { grass, land, peaks, rolling, standing, type Tree, volcano, weed } from './land';
import type { Animal, Growing, Scene, Standing } from './scenes/scene';

type Line = (x: number) => number;

interface Place {
  w: number;
  h: number;
  far: Line;
  mid: Line;
  near: Line;
}
/** Upright for phones, wide for everything else. */
const PLACES: Record<'tall' | 'wide', Place> = {
  tall: { w: 400, h: 800, far: rolling(400, 330, 14, 4), mid: rolling(400, 486, 13, 1.2), near: rolling(400, 654, 9, 2) },
  wide: { w: 1200, h: 750, far: rolling(1200, 330, 20, 4), mid: rolling(1200, 470, 20, 1.2), near: rolling(1200, 620, 14, 2) },
};

const Beast = (props: { a: Animal; x: number; y: number; h: number; left?: boolean }) => {
  const k = () => props.h / props.a.h;
  return <path d={props.a.d} transform={`translate(${props.x} ${props.y}) scale(${(props.left ? -k() : k()).toFixed(3)} ${k().toFixed(3)})`} />;
};

/** Feet on the ground, whatever the slope. */
const OnFoot = (props: { a: Animal; x: number; h: number; line: Line; left?: boolean; lies?: number }) => {
  const at = untrack(() => standing(props.a, props.x, props.h, props.line, props.left));
  return <path d={props.a.d} transform={`translate(${at.x.toFixed(1)} ${(at.y + props.h * (props.lies ?? 0)).toFixed(1)}) rotate(${((at.turn * 180) / Math.PI).toFixed(2)}) scale(${(props.left ? -at.k : at.k).toFixed(3)} ${at.k.toFixed(3)})`} />;
};

/** Something crossing the scene for ever. `at` is how far along it is when the brew begins (0–1). */
const Crossing = (props: { w: number; at: number; secs: number; left?: boolean; children: JSX.Element }) => {
  const from = () => (props.left ? props.w + 120 : -120);
  const to = () => (props.left ? -120 : props.w + 120);
  return (
    <g
      class="crossing"
      style={{
        '--from': `${from()}px`,
        '--to': `${to()}px`,
        '--rest': `${from() + (to() - from()) * props.at}px`,
        '--secs': `${props.secs}s`,
        '--delay': `${-props.at * props.secs}s`,
      }}
    >
      {props.children}
    </g>
  );
};

const Plant = (props: { t: Tree }) => (
  <>
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      {props.t.limbs.map((l) => (
        <path d={l.d} stroke-width={l.w} />
      ))}
    </g>
    <path d={props.t.crown} />
  </>
);

type Shape = 'tall' | 'wide';
/** Wide screens show the same things larger. */
const GROW = 1.42;

/** Where something is on this kind of screen, or null if it isn't. */
const across = (p: Place, i: { x: number | null; X?: number | null }) => {
  const x = p.w < p.h ? i.x : i.X === undefined ? i.x : i.X;
  return x === null ? null : x * p.w;
};

const Herd = (props: { p: Place; line: Line; items: Standing[] }) => (
  <>
    {props.items.map((i) => {
      const x = across(props.p, i);
      return x !== null && <OnFoot a={i.a} x={x} line={props.line} h={i.h * (props.p.w < props.p.h ? 1 : GROW)} left={i.left} lies={i.lies} />;
    })}
  </>
);

const plantIn = (p: Place, line: Line, i: Growing) => {
  const x = across(p, i);
  return x === null ? null : { x, y: line(x) + 2, h: p.w < p.h ? i.h : (i.H ?? i.h * GROW) };
};

const Grove = (props: { p: Place; line: Line; items: Growing[] }) => (
  <>
    {props.items.map((i) => {
      const at = plantIn(props.p, props.line, i);
      return at && <Plant t={i.t(at.x, at.y, at.h, i.seed)} />;
    })}
  </>
);

function Frame(props: { place: Place; class: string; children: JSX.Element }) {
  return (
    <svg class={['world', props.class]} viewBox={`0 0 ${props.place.w} ${props.place.h}`} preserveAspectRatio="xMidYMax slice" fill="currentColor" aria-hidden="true">
      {props.children}
    </svg>
  );
}

/** The far ridge and what walks on it, which the sun comes up or goes down behind. */
const Horizon = (props: { p: Place; scene: Scene }) => {
  const p = props.p;
  const tall = p.w < p.h;
  const { parade, ridge } = untrack(() => props.scene);
  const k = tall ? 1 : GROW;
  const spots = tall ? [0.5, 0.66, 0.77] : [0.56, 0.68, 0.755];
  return (
    <>
      <Grove p={p} line={p.far} items={ridge} />
      {spots.map((x, i) => (
        <OnFoot a={parade.a} x={p.w * x} line={p.far} h={parade.h * k * [1, 0.81, 0.52][i]} />
      ))}
      <path class="ridge" d={land(p.w, p.far, p.h)} />
    </>
  );
};

/** What rises behind the ridge, well to the side of the sun. */
const Beyond = (props: { p: Place; scene: Scene }) => {
  const p = props.p;
  const tall = p.w < p.h;
  const beyond = untrack(() => props.scene.beyond);
  if (!beyond) return null;
  const x = p.w * (tall ? 0.2 : 0.24);
  return <path class="beyond" d={beyond === 'peaks' ? peaks(p.w, p.far(0) + 8, tall ? 92 : 128, p.h, 9) : volcano(x, p.far(x) + 14, tall ? 104 : 168)} />;
};

/** Where the sun stands clear of the ridge, how big it is (half the horizon), and how far below that it hides. */
const SUN = { tall: { x: 288, y: 214, r: 106, down: 236 }, wide: { x: 905, y: 252, r: 200, down: 296 } };

/** The sun over the ridge, coming or going. `--low` is 1 while it's hidden and 0 when it stands clear. */
export function Sun(props: { shape: Shape; scene: Scene }) {
  const p = PLACES[props.shape];
  const s = SUN[props.shape];
  const horizon = p.far(s.x);
  return (
    <svg class="sunscape" viewBox={`0 0 ${p.w} ${p.h}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{ '--down': `${s.down}px` }}>
      <defs>
        <linearGradient id="sun-face" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffdc6b" />
          <stop offset="0.45" stop-color="#fb9a3c" />
          <stop offset="1" stop-color="#e2472c" />
        </linearGradient>
        <radialGradient id="sun-glow">
          <stop offset="0" stop-color="#ffb347" stop-opacity="0.75" />
          <stop offset="0.35" stop-color="#f3742f" stop-opacity="0.38" />
          <stop offset="0.7" stop-color="#c93f2f" stop-opacity="0.13" />
          <stop offset="1" stop-color="#a62f3a" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="sun-dusk" x1="0" y1="0" x2="0" y2="0.8">
          <stop offset="0" stop-color="#e0552c" stop-opacity="0" />
          <stop offset="0.6" stop-color="#e8622f" stop-opacity="0.34" />
          <stop offset="1" stop-color="#ffb14a" stop-opacity="0.72" />
        </linearGradient>
        {/* Bars of haze across its foot, wider the lower they lie. */}
        <mask id="sun-bars">
          <rect x={s.x - s.r * 1.1} y={s.y - s.r * 1.1} width={s.r * 2.2} height={s.r * 2.2} fill="#fff" />
          {[0.12, 0.34, 0.54, 0.72, 0.88].map((k, i) => (
            <rect x={s.x - s.r * 1.1} y={s.y + s.r * k} width={s.r * 2.2} height={s.r * (0.035 + i * 0.016)} fill="#000" />
          ))}
        </mask>
      </defs>
      {/* The sky is warmest along the ridge, and reaches down behind its lowest dip. */}
      <rect class="dusk" x="0" y={horizon - p.h * 0.34} width={p.w} height={p.h * 0.45} fill="url(#sun-dusk)" />
      <g class="sun">
        <circle cx={s.x} cy={s.y} r={s.r * 2.3} fill="url(#sun-glow)" />
        <g fill="none" stroke="#ffb84d">
          {[1.13, 1.29, 1.49, 1.74].map((k, i) => (
            <circle class="ring" cx={s.x} cy={s.y} r={s.r * k} stroke-width={s.r * (0.05 - i * 0.01)} opacity={0.62 - i * 0.14} style={{ 'animation-delay': `${i * 0.7}s` }} />
          ))}
        </g>
        <circle cx={s.x} cy={s.y} r={s.r} fill="url(#sun-face)" mask="url(#sun-bars)" />
      </g>
      <g class="near-dark" fill="currentColor">
        <Beyond p={p} scene={props.scene} />
        <Horizon p={p} scene={props.scene} />
      </g>
    </svg>
  );
}

/** The sun's path across the water: slivers of light, close and bright by the surface, looser and fainter below it. */
const SLIVERS = (() => {
  let seed = 23;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: { x: number; y: number; w: number; h: number; o: number; d: number }[] = [];
  for (let y = 5; y < 165; y += 4 + y * 0.035) {
    const spread = 13 + y * 0.2;
    for (let i = 0; i < 2; i++) {
      out.push({ x: (roll() - 0.5) * spread * 1.5, y: y + roll() * 3, w: spread * (0.25 + roll() * 0.55), h: 0.9 + roll() * 1.1, o: (1 - y / 170) * (0.55 + roll() * 0.45), d: roll() * 4 });
    }
  }
  return out;
})();
export const Glitter = () => (
  <svg class="glitter" viewBox="-60 0 120 170" aria-hidden="true">
    {SLIVERS.map((s) => (
      <g opacity={s.o.toFixed(2)}>
        <ellipse cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} rx={s.w.toFixed(1)} ry={s.h.toFixed(1)} style={{ 'animation-delay': `${(-s.d).toFixed(1)}s` }} />
      </g>
    ))}
  </svg>
);

/** Dry land. */
export function Dry(props: { shape: Shape; scene: Scene }) {
  const p = PLACES[props.shape];
  const tall = props.shape === 'tall';
  const s = untrack(() => props.scene);
  const big = s.nearTrees[0] && plantIn(p, p.near, s.nearTrees[0]);
  return (
    <Frame place={p} class="dry">
      <Crossing w={p.w} at={0.3} secs={95}>
        <Beast a={s.sky.a} x={0} y={tall ? 206 : 190} h={s.sky.h * (tall ? 1 : GROW)} />
      </Crossing>
      <g opacity="0.3">
        <Horizon p={p} scene={s} />
      </g>
      <g opacity="0.45">
        <Grove p={p} line={p.mid} items={s.midTrees} />
        <Herd p={p} line={p.mid} items={s.mid} />
        <path d={land(p.w, p.mid, p.h)} />
      </g>
      <g class="close">
      <Grove p={p} line={p.near} items={s.nearTrees} />
      {big && s.hanging?.map((i) => <Beast a={i.a} x={big.x + i.dx * big.h} y={big.y - i.up * big.h + i.h * big.h} h={i.h * big.h} left={i.dx > 0} />)}
      <Herd p={p} line={p.near} items={s.near} />
      <path d={grass(p.w, p.near, tall ? 17 : 26, 9)} fill="none" stroke="currentColor" stroke-width={tall ? 1.5 : 2.2} stroke-linecap="round" />
      <path d={land(p.w, p.near, p.h)} />
      </g>
    </Frame>
  );
}

/** The same banks under water. */
export function Wet(props: { shape: Shape; scene: Scene }) {
  const p = PLACES[props.shape];
  const tall = props.shape === 'tall';
  const k = tall ? 1 : 1.45;
  const s = untrack(() => props.scene);
  const swim = (part: Scene['swim']) =>
    part.map((i) => (
      <Crossing w={p.w} at={i.at} secs={i.secs * (tall ? 1 : 2.2)} left={i.left}>
        <Beast a={i.a} x={0} y={i.y} h={i.h * k} left={i.left} />
      </Crossing>
    ));
  return (
    <Frame place={p} class="wet">
      <defs>
        <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="currentColor" />
          <stop offset="1" stop-color="currentColor" stop-opacity="0" />
        </linearGradient>
      </defs>
      <g fill="url(#ray)" opacity="0.4">
        {[0.12, 0.34, 0.58, 0.82].map((x, i) => (
          <path d={`M${p.w * x} -10L${p.w * (x + 0.07)} -10L${p.w * (x - 0.02 + i * 0.03)} ${p.h * 0.6}L${p.w * (x - 0.2 + i * 0.03)} ${p.h * 0.6}Z`} opacity={0.5 - i * 0.07} />
        ))}
      </g>
      {/* A shoal near the top */}
      <Crossing w={p.w} at={0.42} secs={tall ? 58 : 120} left>
        {[[0, 0, 20], [40, 14, 17], [34, -17, 16], [74, 4, 18], [82, 30, 14], [108, -10, 15]].map(([x, y, h]) => (
          <Beast a={s.shoal} x={x * k} y={(170 + y) * (tall ? 1 : 0.95)} h={h * k} left />
        ))}
      </Crossing>
      <g opacity="0.3">
        <path d={land(p.w, p.far, p.h)} />
      </g>
      {swim(s.swim.filter((i) => i.y < 400))}
      <g opacity="0.45">
        <path d={land(p.w, p.mid, p.h)} />
      </g>
      {swim(s.swim.filter((i) => i.y >= 400))}
      <Herd p={p} line={p.near} items={s.bed} />
      {/* Lighter than what lives on it: the buttons and "Then" sit here. */}
      <path d={land(p.w, p.near, p.h)} opacity="0.45" />
      <g fill="none" stroke="currentColor" stroke-width={1.6 * k}>
        {[[0.47, 2.4, 0], [0.49, 3.6, 3], [0.46, 2, 5.5], [0.9, 3, 1.5], [0.88, 2, 6.5]].map(([x, r, d]) => (
          <circle class="bubble" cx={p.w * x} cy={p.near(p.w * x) - 40} r={r * k} style={{ 'animation-delay': `${-d}s` }} />
        ))}
      </g>
    </Frame>
  );
}

/** Weed on each bank, greener the nearer it grows. Apart from the lake, which is all one ink. */
export function Weeds(props: { shape: Shape }) {
  const p = PLACES[props.shape];
  const k = props.shape === 'tall' ? 1 : 1.45;
  const bed = (name: string, line: Line, xs: number[], h: number) => (
    <g class={name}>
      {xs.map((x, i) => (
        <path class="weed" d={weed(p.w * x, line(p.w * x) + 3, h * k, i + 3)} />
      ))}
    </g>
  );
  return (
    <Frame place={p} class="green">
      {bed('far-weed', p.far, [0.08, 0.46, 0.93], 40)}
      {bed('mid-weed', p.mid, [0.05, 0.3, 0.72, 0.97], 62)}
      {bed('near-weed', p.near, props.shape === 'tall' ? [0.03, 0.55, 0.62, 0.95] : [0.03, 0.29, 0.38, 0.64, 0.7, 0.96], 120)}
    </Frame>
  );
}

/** Something lying at the surface, half in each world. Drawn once above the water and once below. */
export const Floating = (props: { scene: Scene }) => {
  const { a, w } = untrack(() => props.scene).floats;
  const h = (w * a.h) / a.w;
  return (
    <svg class="croc" viewBox={`${-a.w / 2} ${-a.h} ${a.w} ${a.h}`} style={{ width: `${w}px`, top: `${-h * 0.5}px` }} fill="currentColor" aria-hidden="true">
      <path d={a.d} transform="scale(-1 1)" />
    </svg>
  );
};
