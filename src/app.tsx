import { createRouter, useLocation } from '@solidjs/router';
import { Show } from 'solid-js';
import { dbReady } from './db/store';
import './forms/brew';
import './forms/method';
import './forms/records';
import { type FormKind, openForm } from './forms/registry';
import { Brews, BrewDetail } from './pages/brews';
import { Home } from './pages/home';
import { Library } from './pages/library';
import { BrewLive } from './pages/live';
import { NotFound } from './pages/page';
import { Settings, Trash } from './pages/settings';
import { Icon, type IconName } from './ui/icons';
import { openSheet, OverlayHost, Sheet } from './ui/overlay';

const Router = createRouter({
  routes: [
    { path: '/', component: Home },
    { path: '/brews', component: Brews },
    { path: '/brews/:id', component: BrewDetail },
    { path: '/brew/:id', component: BrewLive },
    { path: '/library/:section?', component: Library },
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

function Tabs() {
  return (
    <nav class="tabs" aria-label="Main">
      <a href="/">
        <Icon name="home" />
        <span>Home</span>
      </a>
      <a href="/brews">
        <Icon name="cup" />
        <span>Brews</span>
      </a>
      <button type="button" class="tab-add" aria-label="Add" onClick={openAddMenu}>
        <Icon name="plus" size={26} />
      </button>
      <a href="/library">
        <Icon name="shelf" />
        <span>Library</span>
      </a>
      <a href="/settings">
        <Icon name="gear" />
        <span>Settings</span>
      </a>
    </nav>
  );
}

function Shell(props: { children?: unknown }) {
  const location = useLocation();
  // The guided brew takes the whole screen.
  const immersive = () => /^\/brew\/[^/]+$/.test(location.pathname);
  return (
    <Show when={dbReady()} fallback={<div class="splash">Bhinzi</div>}>
      <div class={['app', { immersive: immersive() }]}>
        {props.children as never}
        <Show when={!immersive()}>
          <Tabs />
        </Show>
      </div>
      <OverlayHost />
    </Show>
  );
}

export default function App() {
  return <Router>{(props) => <Shell>{props.children}</Shell>}</Router>;
}
