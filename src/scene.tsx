// The patterns from art.ts, as components.
import { BEAN, CREASE, MOTIFS, TILES } from './art';
import { type Hue, HUES, mixOf, wear } from './colour';

/** Eleven motifs in an eleven-by-eleven grid, each row starting four further on, so nothing lines up. */
const cloth = (() => {
  const all = Object.values(MOTIFS);
  const n = all.length;
  let cells = '';
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [lines, shapes] = all[(x + y * 4) % n];
      cells += `<g transform='translate(${x * 32} ${y * 32})'><path d='M0 0h32M0 0v32' stroke-width='1'/><path d='${lines}'/><path d='${shapes}' fill='#000' stroke='none'/></g>`;
    }
  const size = n * 32;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}' fill='none' stroke='#000' stroke-width='1.500' stroke-linecap='round' stroke-linejoin='round'>${cells}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / calc(var(--cell) * ${n}) auto`;
})();

/** Painted cloth: one cell tall it's a border, one cell wide an edging, larger a whole cloth. */
export const Cloth = (props: { class?: string }) => (
  <div class={['cloth', props.class]} style={{ mask: cloth, '-webkit-mask': cloth }} aria-hidden="true" />
);

/** A woven band. The pattern goes with the bag's colour. */
export const Weave = (props: { hue?: Hue; n?: number; class?: string }) => {
  const tile = () => {
    const hue = props.hue ?? HUES[0];
    const named = HUES.indexOf(hue);
    return TILES[(props.n ?? (named < 0 ? Math.floor(mixOf(hue).dots[0].h / 45) : named)) % TILES.length];
  };
  return <span class={['weave', props.class]} style={{ mask: tile(), '-webkit-mask': tile() }} aria-hidden="true" />;
};

export const Bean = (props: { size?: number }) => (
  <svg class="bean" width={props.size ?? 24} height={props.size ?? 24} viewBox="0 0 24 24" aria-hidden="true">
    <path class="bean-body" d={BEAN} />
    <path class="bean-crease" d={CREASE} />
  </svg>
);

export const Swatch = (props: { hue: Hue }) => (
  <span class="swatch" {...wear(props.hue)}>
    <Bean size={24} />
  </span>
);
