import { createEffect, Match, Show, Switch, For } from 'solid-js';
import { dbError, dbReady, isNew, settings } from './db';
import { Icon, type IconName } from './icons';
import { closeSheet, go, goHome, sheets, type Tab, tab } from './nav';
import { BeansPage } from './pages/beans';
import { BrewPage } from './pages/brew';
import { JournalPage } from './pages/journal';
import { LivePage } from './pages/live';
import { SettingsPage } from './pages/settings';
import { WelcomePage } from './pages/welcome';
import { waiting } from './picking';
import { Cloth } from './scene';
import { Sheets, Toast, Wordmark } from './ui';

const TABS: { tab: Tab; icon: IconName; label: string }[] = [
  { tab: 'brew', icon: 'cup', label: 'Brew' },
  { tab: 'beans', icon: 'bag', label: 'Beans' },
  { tab: 'journal', icon: 'journal', label: 'Journal' },
  { tab: 'settings', icon: 'gear', label: 'Settings' },
];

const Nav = () => (
  <nav aria-label="Main" inert={waiting()}>
    <Cloth class="edging" />
    <span class="nav-brand">
      <Wordmark />
    </span>
    <For each={TABS}>
      {(t) => (
        <button type="button" aria-current={tab() === t.tab ? 'page' : undefined} onClick={() => go(t.tab)}>
          <Icon name={t.icon} />
          <span>{t.label}</span>
        </button>
      )}
    </For>
  </nav>
);

export function App() {
  // The welcome page takes over whichever tab was open, however it came to that: cleared, undone, or emptied in another window.
  // The address has to follow. Open sheets have entries of their own in the history, so they go first.
  createEffect(
    () => isNew() && !sheets().length,
    (welcome) => {
      if (welcome) goHome();
    },
  );
  // The same goes for a list that was being picked from.
  createEffect(
    () => isNew() && sheets().some((s) => !s.leaving()) && sheets().every((s) => s.bar),
    (stranded) => {
      if (stranded) closeSheet();
    },
  );
  return (
    <>
      <Switch
        fallback={
          <>
            <Switch>
              <Match when={tab() === 'brew'}><BrewPage /></Match>
              <Match when={tab() === 'beans'}><BeansPage /></Match>
              <Match when={tab() === 'journal'}><JournalPage /></Match>
              <Match when={tab() === 'settings'}><SettingsPage /></Match>
            </Switch>
            <Nav />
          </>
        }
      >
        <Match when={dbError()}>
          <main class="welcome">
            <Wordmark />
            <h1>Storage is closed</h1>
            <p class="lead">Bhinzi keeps everything on this device, and the browser wouldn’t open its storage. A private window or a full disk can do that.</p>
            <button type="button" class="btn primary" onClick={() => location.reload()}>Try again</button>
          </main>
        </Match>
        <Match when={!dbReady()}>
          <main class="splash"><Wordmark /></main>
        </Match>
        <Match when={settings().live}>{(live) => <LivePage live={live()} />}</Match>
        <Match when={isNew()}><WelcomePage /></Match>
      </Switch>
      <Sheets />
      <Show when={dbReady() && !sheets().some((s) => !s.leaving())}><Toast /></Show>
    </>
  );
}
