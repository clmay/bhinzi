// The country behind the brew: savanna above the water, lake below it. One place seen twice, so as the
// brew rises the antelope's bank becomes the hippo's bed. Loaded on its own, since the drawings are heavy.
import type { JSX } from '@solidjs/web';
import * as A from './animals';
import type { Animal } from './animals';
import { acacia, grass, land, rolling, type Tree, weed } from './land';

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

const Acacia = (props: { t: Tree }) => (
  <>
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      {props.t.limbs.map((l) => (
        <path d={l.d} stroke-width={l.w} />
      ))}
    </g>
    <path d={props.t.crown} />
  </>
);

const Sun = (props: { x: number; y: number; r: number }) => (
  <g fill="none" stroke="currentColor">
    <circle cx={props.x} cy={props.y} r={props.r} fill="currentColor" stroke="none" opacity="0.8" />
    {[1.28, 1.58, 1.92, 2.3].map((k, i) => (
      <circle cx={props.x} cy={props.y} r={props.r * k} stroke-width={props.r * (0.085 - i * 0.017)} opacity={0.7 - i * 0.14} />
    ))}
  </g>
);

const stand = (line: Line, x: number, h: number, seed: number) => acacia(x, line(x) + 2, h, seed);

function Frame(props: { place: Place; class: string; children: JSX.Element }) {
  return (
    <svg class={['world', props.class]} viewBox={`0 0 ${props.place.w} ${props.place.h}`} preserveAspectRatio="xMidYMax slice" fill="currentColor" aria-hidden="true">
      {props.children}
    </svg>
  );
}

/** Dry land, dusk. */
export function Savanna(props: { shape: 'tall' | 'wide' }) {
  const p = PLACES[props.shape];
  const tall = props.shape === 'tall';
  const on = (line: Line, a: Animal, x: number, h: number, left = false) => <Beast a={a} x={x} y={line(x) + 1} h={h} left={left} />;
  return (
    <Frame place={p} class="dry">
      <Sun x={tall ? 292 : 860} y={tall ? 186 : 170} r={tall ? 46 : 62} />
      <Crossing w={p.w} at={0.3} secs={95}>
        <Beast a={A.eagle} x={0} y={tall ? 206 : 190} h={tall ? 40 : 58} />
      </Crossing>
      <g opacity="0.3">
        <Acacia t={stand(p.far, p.w * 0.12, tall ? 48 : 70, 11)} />
        <Acacia t={stand(p.far, p.w * 0.9, tall ? 38 : 58, 19)} />
        {on(p.far, A.elephant, p.w * 0.34, tall ? 40 : 58)}
        {on(p.far, A.elephant, p.w * 0.51, tall ? 32 : 46)}
        {on(p.far, A.elephant, p.w * 0.63, tall ? 21 : 30)}
        <path d={land(p.w, p.far, p.h)} />
      </g>
      <g opacity="0.45">
        {on(p.mid, A.giraffe, p.w * (tall ? 0.16 : 0.1), tall ? 112 : 150)}
        {on(p.mid, A.giraffe, p.w * (tall ? 0.36 : 0.17), tall ? 84 : 112, true)}
        {on(p.mid, A.impala, p.w * (tall ? 0.6 : 0.42), tall ? 48 : 70)}
        {on(p.mid, A.zebra, p.w * (tall ? 0.87 : 0.57), tall ? 46 : 72, true)}
        {!tall && on(p.mid, A.antelope, p.w * 0.34, 84)}
        {!tall && <Acacia t={stand(p.mid, p.w * 0.95, 150, 5)} />}
        <path d={land(p.w, p.mid, p.h)} />
      </g>
      <Acacia t={stand(p.near, p.w * (tall ? 0.8 : 0.78), tall ? 156 : 300, 7)} />
      {on(p.near, A.lion, p.w * (tall ? 0.24 : 0.14), tall ? 78 : 112)}
      {on(p.near, A.warthog, p.w * (tall ? 0.6 : 0.33), tall ? 42 : 62, true)}
      {!tall && on(p.near, A.secretary, p.w * 0.93, 96, true)}
      <path d={grass(p.w, p.near, tall ? 17 : 26, 9)} fill="none" stroke="currentColor" stroke-width={tall ? 1.5 : 2.2} stroke-linecap="round" />
      <path d={land(p.w, p.near, p.h)} />
    </Frame>
  );
}

/** The same banks under water. */
export function Lake(props: { shape: 'tall' | 'wide' }) {
  const p = PLACES[props.shape];
  const tall = props.shape === 'tall';
  const k = tall ? 1 : 1.45;
  const swim = (a: Animal, y: number, h: number, secs: number, at: number, left = false) => (
    <Crossing w={p.w} at={at} secs={secs * (tall ? 1 : 2.2)} left={left}>
      <Beast a={a} x={0} y={y} h={h * k} left={left} />
    </Crossing>
  );
  const weeds = (line: Line, xs: number[], h: number) => xs.map((x, i) => <path class="weed" d={weed(p.w * x, line(p.w * x) + 3, h * k, i + 3)} />);
  return (
    <Frame place={p} class="wet">
      <g class="rays" opacity="0.34">
        {[0.12, 0.34, 0.58, 0.82].map((x, i) => (
          <path d={`M${p.w * x} -10L${p.w * (x + 0.07)} -10L${p.w * (x - 0.02 + i * 0.03)} ${p.h * 0.6}L${p.w * (x - 0.2 + i * 0.03)} ${p.h * 0.6}Z`} opacity={0.5 - i * 0.07} />
        ))}
      </g>
      {/* A shoal near the top */}
      <Crossing w={p.w} at={0.42} secs={tall ? 58 : 120} left>
        {[[0, 0, 20], [40, 14, 17], [34, -17, 16], [74, 4, 18], [82, 30, 14], [108, -10, 15]].map(([x, y, h]) => (
          <Beast a={A.bottlenose} x={x * k} y={(170 + y) * (tall ? 1 : 0.95)} h={h * k} left />
        ))}
      </Crossing>
      <g opacity="0.3">
        <path d={land(p.w, p.far, p.h)} />
        {weeds(p.far, [0.08, 0.46, 0.93], 40)}
      </g>
      {swim(A.tilapia, 268, 38, 74, 0.62)}
      {swim(A.terrapin, 330, 34, 130, 0.2)}
      <g opacity="0.45">
        <path d={land(p.w, p.mid, p.h)} />
        {weeds(p.mid, [0.05, 0.3, 0.72, 0.97], 62)}
      </g>
      {swim(A.perch, 420, 52, 88, 0.5, true)}
      {swim(A.bream, 520, 34, 66, 0.78)}
      {swim(A.tilapia, 560, 26, 60, 0.7)}
      <Beast a={A.hippo} x={p.w * (tall ? 0.29 : 0.17)} y={p.near(p.w * (tall ? 0.29 : 0.17)) + 3} h={tall ? 88 : 128} />
      {!tall && <Beast a={A.hippoGrazing} x={p.w * 0.82} y={p.near(p.w * 0.82) + 3} h={104} left />}
      <Beast a={A.catfish} x={p.w * (tall ? 0.76 : 0.52)} y={p.near(p.w * (tall ? 0.76 : 0.52)) - 4} h={tall ? 24 : 38} left />
      {weeds(p.near, tall ? [0.03, 0.55, 0.62, 0.95] : [0.03, 0.29, 0.38, 0.64, 0.7, 0.96], 120)}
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

/** A crocodile lying at the surface, half in each world. Drawn once above the water and once below. */
export const Croc = () => (
  <svg class="croc" viewBox="-80 -31 160 31" fill="currentColor" aria-hidden="true">
    <path d={A.croc.d} transform="scale(-1 1)" />
  </svg>
);
