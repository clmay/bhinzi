const PATHS = {
  cup: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v2.5M12 3v2.5',
  bag: 'M6 7l1.5-3h9L18 7v12a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19zM6 7.500h12M9.500 13.500h5',
  journal: 'M6 3.500h11a1.500 1.500 0 0 1 1.500 1.500v15.500H7A1.500 1.500 0 0 1 5.500 19V4zM9 8.500h6M9 12.500h6',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.800v4.400M9 14.800v4.400',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  down: 'M6 9.500l6 6 6-6',
  up: 'M6 14.500l6-6 6 6',
  right: 'M9.500 6l6 6-6 6',
  pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13',
  sound: 'M4 10v4h3.500L12 18V6L7.500 10zM15.500 9.500a4 4 0 0 1 0 5M18 7a7.500 7.500 0 0 1 0 10',
  mute: 'M4 10v4h3.500L12 18V6L7.500 10zM16 10l4 4M20 10l-4 4',
  swap: 'M7 4L3.500 7.500 7 11M4 7.500h15M17 13l3.500 3.500L17 20M20 16.500H5',
  search: 'M10.500 4.500a6 6 0 1 0 0 12 6 6 0 1 0 0-12zM15 15l5 5',
  undo: 'M8 5L4 9l4 4M4.500 9H14a5 5 0 0 1 0 10h-3',
  camera: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 10a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 1 0 0-6.600z',
  moon: 'M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8zM12 2.800v1.700M12 19.500v1.700M2.800 12h1.700M19.500 12h1.700M5.500 5.500l1.200 1.200M17.300 17.300l1.200 1.200M18.500 5.500l-1.200 1.200M6.700 17.300l-1.200 1.200',
  halves: 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 4v16M12 8h6.900M12 12h8M12 16h6.900',
} as const;
export type IconName = keyof typeof PATHS;

export const Icon = (props: { name: IconName; size?: number }) => (
  <svg
    width={props.size ?? 22}
    height={props.size ?? 22}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.9"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d={PATHS[props.name]} />
  </svg>
);
