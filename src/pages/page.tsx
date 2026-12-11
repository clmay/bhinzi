import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { to } from '../base';
import { Icon } from '../ui/icons';

/** A screen: large title, optional back link and action, then content. */
export function Page(props: { title: string; back?: string; action?: JSX.Element; children: JSX.Element }) {
  return (
    <div class="page">
      <header class="page-head">
        <Show when={props.back}>
          <a class="back" href={to(props.back!)} aria-label="Back">
            <Icon name="left" size={22} />
          </a>
        </Show>
        <h1>{props.title}</h1>
        <div class="page-action">{props.action}</div>
      </header>
      <main>{props.children}</main>
    </div>
  );
}

export const NotFound = () => (
  <Page title="Not found" back="/">
    <p class="muted">This page doesn't exist, or the item was permanently deleted.</p>
  </Page>
);
