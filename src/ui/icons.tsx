import type { JSX } from '@solidjs/web';

// Stroke icons on a 24px grid, drawn for this app.
const paths = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
  cup: 'M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 9.5h1.5a2.5 2.5 0 0 1 0 5H17M8 2.5v2.5M12 2.5v2.5',
  plus: 'M12 5v14M5 12h14',
  gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19 12a7 7 0 0 0-.1-1.3l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.3-1.3L14 3h-4l-.3 2.4a7 7 0 0 0-2.3 1.3l-2.300-.9-2 3.400 2 1.500a7 7 0 0 0 0 2.600l-2 1.500 2 3.400 2.300-.9a7 7 0 0 0 2.300 1.300L10 21h4l.3-2.400a7 7 0 0 0 2.300-1.300l2.300.9 2-3.400-2-1.500A7 7 0 0 0 19 12z',
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
  x: 'M6 6l12 12M18 6 6 18',
  check: 'M4.5 12.5l5 5 10-11',
  trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
  history: 'M3.500 12a8.500 8.500 0 1 0 2.600-6.100M3.500 4.500v4h4M12 7.500V12l3 2',
  undo: 'M8 5 3.500 9.500 8 14M4 9.500h10a5.500 5.500 0 0 1 0 11H10',
  bean: 'M12 3.500c4 0 6.500 3.500 6.500 8.500s-2.500 8.500-6.500 8.500S5.500 17 5.500 12 8 3.500 12 3.500zM13.500 4c-2.500 3-3.500 5-1.500 8s1 5-1.500 8',
  alert: 'M12 4 2.500 20h19zM12 10v4.500M12 17.200v.300',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 20 20',
  drop: 'M12 3.500s6 6.300 6 10.500a6 6 0 0 1-12 0c0-4.200 6-10.500 6-10.500z',
  timer: 'M12 21a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM12 9.500v4l2.500 1.500M9.500 3h5',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 20.500a2 2 0 0 0 4 0',
  tag: 'M3.500 12.500V4.500h8l9 9-8 8zM8 8.500v.010',
  flask: 'M9.500 3.500h5M10.500 3.500v5.500L5 19a1.500 1.500 0 0 0 1.300 2.200h11.400A1.500 1.500 0 0 0 19 19l-5.500-10V3.500M7.500 15h9',
  bag: 'M7.5 3.5h9l2 4.5v12h-13V8zM5.5 8h13M9.5 12.5h5',
  flame: 'M12 3c.5 3.5 5.5 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.200 1-3.800 2.200-5 .300 1.800 1 2.800 2 3.200C10.500 9 10.500 6 12 3z',
  kettle: 'M7 9.500h9.500l1.500 10H5.500zM9.500 9.500v-2.500h4.500v2.500M6.600 12.500 3.500 9.500M17 12h1.300a2.200 2.200 0 0 1 0 4.400h-.700',
  sliders: 'M4 7h8M16 7h4M4 17h4M12 17h8M14 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM10 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  grid: 'M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM13.500 13.500h6v6h-6z',
  import: 'M12 4v11M7.500 10.500 12 15l4.500-4.500M4.500 19.500h15',
  export: 'M12 15V4M7.500 8.500 12 4l4.500 4.500M4.500 19.500h15',
  restore: 'M4 7h16M6.500 7l1 13h9l1-13M9 7V4h6v3M12 16.500V11M9.500 13.500 12 11l2.500 2.500',
} satisfies Record<string, string>;

export type IconName = keyof typeof paths;

export function Icon(props: { name: IconName; size?: number; class?: string }): JSX.Element {
  return (
    <svg
      class={['icon', props.class]}
      width={props.size ?? 22}
      height={props.size ?? 22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={paths[props.name]} />
    </svg>
  );
}

export function Star(props: { on: boolean; size?: number }): JSX.Element {
  return (
    <svg width={props.size ?? 28} height={props.size ?? 28} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3.200l2.700 5.600 6.100.800-4.500 4.300 1.100 6.100L12 17.100 6.600 20l1.100-6.100L3.200 9.600l6.100-.8z"
        fill={props.on ? 'currentColor' : 'none'}
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
    </svg>
  );
}
