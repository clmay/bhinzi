// The patterns, as plain path data: weaves for the bags, and a grid of small motifs for edges.

/** Woven courses, one per bag colour, and round again. Each is a tile that repeats sideways: [width, stroked paths, filled paths]. */
const WEAVES: [number, string, string][] = [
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

/** Line-drawn motifs on a 32 box: [stroked paths, filled paths]. */
export const MOTIFS: Record<string, [string, string]> = {
  bean: ['M21.900 7.300c4.200 2.400 4.900 8.500 1.700 14s-8.900 8.200-12.900 5.800-4.900-8.500-1.700-14 8.900-8.200 12.900-5.800zM21.600 7.900c-1.400 3.600-2.200 6-5 8.300-3.300 2.600-4.900 5.700-5.600 10.300', ''],
  chevrons: ['M5 13l11-7 11 7M5 19.500l11-7 11 7M5 26l11-7 11 7', ''],
  sun: ['M16 9a7 7 0 1 0 0 14 7 7 0 1 0 0-14zM16 3.500V6M16 26v2.500M3.500 16H6M26 16h2.500M7.200 7.200L9 9M23 23l1.800 1.800M24.800 7.200L23 9M9 23l-1.800 1.800', 'M16 12.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 1 0 0-6.400z'],
  diamond: ['M16 4l12 12-12 12L4 16zM16 9.500l6.500 6.500-6.500 6.500L9.500 16z', 'M16 13.600l2.400 2.400-2.400 2.400-2.400-2.400z'],
  water: ['M4 10q3-4 6 0t6 0 6 0 6 0M4 16.500q3-4 6 0t6 0 6 0 6 0M4 23q3-4 6 0t6 0 6 0 6 0', ''],
  tree: ['M16 27.500V20M16 20l-6.500-6M16 20l6.500-6M16 20v-6M10 27.500h12', 'M4 14c2.500-5 7-7.500 12-7.500S25.500 9 28 14z'],
  steps: ['M5 26.500h22', 'M13.500 6h5v5.500H23V17h4v5.500H5V17h4v-5.500h4.500z'],
  arcs: ['M6.500 26.500a9.500 9.500 0 0 1 19 0M11 26.500a5 5 0 0 1 10 0M6.500 5.500a9.500 9.500 0 0 0 19 0M11 5.500a5 5 0 0 0 10 0', ''],
  sprig: ['M16 28V5M16 24c-5 .5-8-1.500-9.500-5 4.500-.8 8 .8 9.500 5zM16 24c5 .5 8-1.500 9.500-5-4.500-.8-8 .8-9.500 5zM16 15c-4.500.5-7-1.500-8-5 4-.6 7 1 8 5zM16 15c4.500.5 7-1.500 8-5-4-.6-7 1-8 5z', ''],
  hourglass: ['M5 5.500h22M5 26.500h22', 'M7.500 8.500h17L16 15.200zM7.500 23.500h17L16 16.800z'],
  lattice: ['M5 5l22 22M27 5L5 27', 'M16 5.500l2.500 2.500-2.500 2.500L13.500 8zM16 21.500l2.500 2.500-2.500 2.500-2.500-2.500zM8 13.500l2.500 2.500L8 18.500 5.500 16zM24 13.500l2.500 2.500-2.500 2.500-2.500-2.500z'],
};

/** The weaves as CSS masks. */
export const TILES = WEAVES.map(([w, lines, shapes]) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='26' viewBox='0 0 ${w} 26'><path d='${lines}' fill='none' stroke='#000' stroke-width='1.7'/><path d='${shapes}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / auto 100% round`;
});
