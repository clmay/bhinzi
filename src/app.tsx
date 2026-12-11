import { createRouter, useLocation } from '@solidjs/router';
import { createSignal, For, onSettled, Show } from 'solid-js';
import { appPath, base, to } from './base';
import { dbReady } from './db/store';
import './forms/brew';
import './forms/method';
import './forms/records';
import { type FormKind, openForm } from './forms/registry';
import { Brews, BrewDetail } from './pages/brews';
import { Home } from './pages/home';
import { BrewLive } from './pages/live';
import { NotFound } from './pages/page';
import { BeansPage, CoffeesPage, DialInsPage, EquipmentPage, MethodsPage, RoastersPage, TagsPage } from './pages/records';
import { Settings, Trash } from './pages/settings';
import { Icon, type IconName } from './ui/icons';
import { openSheet, OverlayHost, Sheet } from './ui/overlay';

const Router = createRouter({
  base,
  routes: [
    { path: '/', component: Home },
    { path: '/brews', component: Brews },
    { path: '/brews/:id', component: BrewDetail },
    { path: '/brew/:id', component: BrewLive },
    { path: '/beans', component: BeansPage },
    { path: '/coffees', component: CoffeesPage },
    { path: '/roasters', component: RoastersPage },
    { path: '/methods', component: MethodsPage },
    { path: '/equipment', component: EquipmentPage },
    { path: '/dial-ins', component: DialInsPage },
    { path: '/tags', component: TagsPage },
    { path: '/settings', component: Settings },
    { path: '/trash', component: Trash },
    { path: '*404', component: NotFound },
  ],
});

const addable: { kind: FormKind; icon: IconName; title: string; sub: string; preset?: unknown }[] = [
  { kind: 'brew', icon: 'cup', title: 'Brew', sub: 'Start a guided brew' },
  { kind: 'beans', icon: 'bag', title: 'Beans', sub: 'A new bag' },
  { kind: 'coffee', icon: 'bean', title: 'Coffee', sub: 'Origin, process, tasting notes' },
  { kind: 'roaster', icon: 'flame', title: 'Roaster', sub: 'Who roasts it' },
  { kind: 'method', icon: 'timer', title: 'Method', sub: 'Equipment and steps' },
  { kind: 'equipment', icon: 'kettle', title: 'Equipment', sub: 'Brewer, grinder, kettle or scale' },
  { kind: 'tag', icon: 'tag', title: 'Tag', sub: 'A tasting note or a review tag' },
];

/** The one place to add anything, reachable from every screen. */
const openAddMenu = () =>
  openSheet((close) => (
    <Sheet title="Add" compact>
      <div class="rows">
        {addable.map((a) => (
          <button
            type="button"
            class="row"
            onClick={() => {
              close();
              openForm(a.kind);
            }}
          >
            <span class="row-icon">
              <Icon name={a.icon} size={20} />
            </span>
            <span class="row-text">
              <span class="row-title">{a.title}</span>
              <span class="row-sub">{a.sub}</span>
            </span>
            <Icon name="right" size={18} class="row-chevron" />
          </button>
        ))}
      </div>
    </Sheet>
  ));

interface NavItem {
  href: string;
  icon: IconName;
  label: string;
}

/** Always on the phone's bottom bar, either side of the Add button. */
const primaryNav: NavItem[] = [
  { href: '/', icon: 'home', label: 'Home' },
  { href: '/brews', icon: 'cup', label: 'Brews' },
  { href: '/beans', icon: 'bag', label: 'Beans' },
];

/** In the drawer above the bar on a phone. A wide screen lists these in the sidebar with the rest. */
const drawerNav: NavItem[] = [
  { href: '/coffees', icon: 'bean', label: 'Coffees' },
  { href: '/roasters', icon: 'flame', label: 'Roasters' },
  { href: '/methods', icon: 'timer', label: 'Methods' },
  { href: '/equipment', icon: 'kettle', label: 'Equipment' },
  { href: '/dial-ins', icon: 'sliders', label: 'Dial-ins' },
  { href: '/tags', icon: 'tag', label: 'Tags' },
  { href: '/settings', icon: 'gear', label: 'Settings' },
];

const NavLink = (props: { item: NavItem }) => (
  <a href={to(props.item.href)} class={{ 'nav-home': props.item.href === '/', 'nav-end': props.item.href === '/settings' }}>
    <Icon name={props.item.icon} />
    <span>{props.item.label}</span>
  </a>
);

/**
 * One nav, two layouts (see styles.css). Phone: a bottom bar whose More button pulls a drawer
 * of the remaining pages up from behind it. Wide screen: a sidebar listing every page.
 */
function Nav() {
  const location = useLocation();
  const [open, setOpen] = createSignal(false);
  // The current page lives in the drawer (Trash is reached through Settings).
  const path = () => appPath(location.pathname);
  const inDrawer = () => path() === '/trash' || drawerNav.some((n) => path() === n.href || path().startsWith(`${n.href}/`));
  onSettled(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <nav
      class={['nav', { open: open() }]}
      aria-label="Main"
      // Following any link puts the drawer away.
      onClick={(e) => (e.target as Element).closest('a') && setOpen(false)}
    >
      <div class="nav-scrim" onClick={() => setOpen(false)} />
      <div class="nav-bar">
        <NavLink item={primaryNav[0]} />
        <NavLink item={primaryNav[1]} />
        <button
          type="button"
          class="nav-add"
          aria-label="Add"
          onClick={() => {
            setOpen(false);
            openAddMenu();
          }}
        >
          <Icon name="plus" size={26} />
        </button>
        <NavLink item={primaryNav[2]} />
        <button
          type="button"
          class={['nav-more', { current: inDrawer() }]}
          aria-expanded={open() ? 'true' : 'false'}
          aria-controls="nav-drawer"
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name={open() ? 'down' : 'grid'} />
          <span>More</span>
        </button>
      </div>
      <div class="nav-drawer" id="nav-drawer">
        <For each={drawerNav}>{(item) => <NavLink item={item} />}</For>
      </div>
    </nav>
  );
}

function Shell(props: { children?: unknown }) {
  const location = useLocation();
  // The guided brew takes the whole screen.
  const immersive = () => /^\/brew\/[^/]+$/.test(appPath(location.pathname));
  return (
    <Show when={dbReady()} fallback={<div class="splash">Bhinzi</div>}>
      <div class={['app', { immersive: immersive() }]}>
        {props.children as never}
        <Show when={!immersive()}>
          <Nav />
        </Show>
      </div>
      <OverlayHost />
    </Show>
  );
}

export default function App() {
  return <Router>{(props) => <Shell>{props.children}</Shell>}</Router>;
}
