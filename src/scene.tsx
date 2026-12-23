// The drawings from art.ts, as components.
import { createUniqueId, For } from 'solid-js';
import { acacia, BEAN, CREASE, grass, land, rolling, type Tree, WEAVES } from './art';
import { type Hue, HUES } from './model';

const Acacia = (props: { tree: Tree }) => (
  <g>
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      {props.tree.limbs.map((l) => (
        <path d={l.d} stroke-width={l.w} />
      ))}
    </g>
    <path d={props.tree.crown} fill="currentColor" />
  </g>
);

const W = 400;
const far = rolling(W, 112, 9, 1);
const near = rolling(W, 129, 7, 3.4);
const front = rolling(W, 151, 5, 5);
const at = (line: (x: number) => number, x: number, h: number, seed: number) => acacia(x, line(x) + 1, h, seed);
const small = [at(near, 60, 30, 11), at(near, 176, 22, 5), at(near, 352, 26, 19)];
const big = at(front, 300, 104, 7);
const LAND = [land(W, far, 180), land(W, near, 180), land(W, front, 180)];
const GRASS = grass(W, front, 8, 5);

/** Evening over the savanna. `front` land takes the page's colour, so the page grows out of it. */
export const Savanna = (props: { class?: string; whole?: boolean }) => {
  const id = createUniqueId();
  return (
    <svg class={['savanna', props.class]} viewBox="0 20 400 148" preserveAspectRatio={props.whole ? 'xMidYMax meet' : 'xMidYMax slice'} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.1" style={{ 'stop-color': 'var(--sky-1)' }} />
          <stop offset="0.36" style={{ 'stop-color': 'var(--sky-2)' }} />
          <stop offset="0.56" style={{ 'stop-color': 'var(--sky-3)' }} />
          <stop offset="0.72" style={{ 'stop-color': 'var(--sky-4)' }} />
        </linearGradient>
      </defs>
      <rect y="0" width="400" height="180" fill={`url(#${id})`} />
      <g class="sun">
        <circle cx="212" cy="108" r="54" opacity="0.13" />
        <circle cx="212" cy="108" r="44" opacity="0.18" />
        <circle cx="212" cy="108" r="35" opacity="0.26" />
        <circle cx="212" cy="108" r="26" />
      </g>
      <path class="far" d={LAND[0]} />
      <g class="near">
        <For each={small}>{(t) => <Acacia tree={t} />}</For>
        <path d={LAND[1]} fill="currentColor" />
      </g>
      <g class="front">
        <g class="big">
          <Acacia tree={big} />
        </g>
        <path d={GRASS} fill="none" stroke="currentColor" stroke-width="0.8" stroke-linecap="round" />
        <path d={LAND[2]} fill="currentColor" />
      </g>
    </svg>
  );
};

const tall = at(rolling(W, 700, 8, 2), 285, 330, 7);
const wee = [at(rolling(W, 640, 12, 4), 70, 74, 11), at(rolling(W, 640, 12, 4), 150, 50, 19)];
const TALL = [land(W, rolling(W, 640, 12, 4), 800), land(W, rolling(W, 700, 8, 2), 800)];
const REEDS = grass(W, rolling(W, 700, 8, 2), 20, 9);

/** The same country standing up, in one ink. The brew uncovers it from the ground to the sun as it rises. */
export const SavannaTall = () => (
  <svg class="savanna-tall" viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g fill="none" stroke="currentColor">
      <circle cx="120" cy="170" r="62" fill="currentColor" stroke="none" opacity="0.8" />
      <For each={[78, 96, 116, 138]}>{(r, i) => <circle cx="120" cy="170" r={r} stroke-width={5 - i()} opacity={0.7 - i() * 0.14} />}</For>
    </g>
    <g opacity="0.55">
      <For each={wee}>{(t) => <Acacia tree={t} />}</For>
      <path d={TALL[0]} fill="currentColor" />
    </g>
    <Acacia tree={tall} />
    <path d={REEDS} fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
    <path d={TALL[1]} fill="currentColor" />
  </svg>
);

const tiles = WEAVES.map(([w, lines, shapes]) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='26' viewBox='0 0 ${w} 26'><path d='${lines}' fill='none' stroke='#000' stroke-width='1.7'/><path d='${shapes}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / auto 100% round`;
});

/** A woven band. Each bag colour has a pattern of its own. */
export const Weave = (props: { hue?: Hue; n?: number; class?: string }) => {
  const tile = () => tiles[props.n ?? Math.max(0, HUES.indexOf(props.hue as Hue))];
  return <span class={['weave', props.class]} style={{ mask: tile(), '-webkit-mask': tile() }} aria-hidden="true" />;
};

export const Bean = (props: { size?: number }) => (
  <svg class="bean" width={props.size ?? 24} height={props.size ?? 24} viewBox="0 0 24 24" aria-hidden="true">
    <path class="bean-body" d={BEAN} />
    <path class="bean-crease" d={CREASE} />
  </svg>
);

export const Swatch = (props: { hue: Hue }) => (
  <span class="swatch" data-hue={props.hue}>
    <Bean size={24} />
  </span>
);
