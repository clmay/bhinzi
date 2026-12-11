import { For, Show } from 'solid-js';
import { to } from '../base';
import { all, get } from '../db/store';
import type { Beans, Brew } from '../db/types';
import {
  activeBrew,
  coffeeTitle,
  daysSinceRoast,
  fmt,
  fmtDateTime,
  isLow,
  remaining,
} from '../domain';
import { openForm } from '../forms/registry';
import { Icon } from '../ui/icons';
import { Empty, Meter, Row, Rows, Section, Stars } from '../ui/kit';
import { Page } from './page';

export const reviewOf = (brewId: string) => all('review').find((r) => r.brewId === brewId);

const statusLabel: Record<Brew['status'], string> = {
  in_progress: 'In progress',
  completed: 'Not reviewed',
  discarded: 'Discarded',
};

export function BrewRow(props: { brew: Brew }) {
  const review = () => reviewOf(props.brew.id);
  return (
    <Row
      href={`/brews/${props.brew.id}`}
      title={coffeeTitle(get('coffee', get('beans', props.brew.beansId)?.coffeeId))}
      sub={`${get('method', props.brew.methodId)?.name ?? 'Deleted method'} · ${fmtDateTime(props.brew.startedAt)}`}
      trailing={
        <Show
          when={props.brew.status === 'completed' && review()}
          fallback={<span class={['badge', { live: props.brew.status === 'in_progress' }]}>{statusLabel[props.brew.status]}</span>}
        >
          <Stars value={review()!.rating} size={15} />
        </Show>
      }
    />
  );
}

function Bag(props: { beans: Beans }) {
  const coffee = () => get('coffee', props.beans.coffeeId);
  const days = () => daysSinceRoast(props.beans);
  return (
    <article class="bag">
      <button type="button" class="bag-main" onClick={() => openForm('beans', { id: props.beans.id })}>
        <span class="bag-title">
          {coffeeTitle(coffee())}
          <Show when={isLow(props.beans)}>
            <span class="badge warn">Low</span>
          </Show>
        </span>
        <span class="row-sub">{get('roaster', coffee()?.roasterId)?.name ?? 'No roaster'}</span>
        <Meter value={remaining(props.beans)} max={props.beans.qty} low={isLow(props.beans)} />
        <span class="bag-meta">
          <span>{fmt('bag', remaining(props.beans), props.beans.qtyUnit)} left</span>
          <Show when={days() !== null}>
            <span>Day {days()}</span>
          </Show>
        </span>
      </button>
      <button
        type="button"
        class="btn sm block"
        onClick={() => openForm('brew', { preset: { beansId: props.beans.id } })}
      >
        Brew
      </button>
    </article>
  );
}

export function Home() {
  return (
    <Page title="Bhinzi">
      <Show
        when={activeBrew()}
        fallback={
          <button type="button" class="hero" onClick={() => openForm('brew')}>
            <span class="hero-icon">
              <Icon name="cup" size={26} />
            </span>
            <span class="row-text">
              <span class="hero-title">Start a brew</span>
              <span class="hero-sub">Pick your beans and a method</span>
            </span>
            <Icon name="right" size={20} />
          </button>
        }
      >
        {(b) => (
          <a class="hero live" href={to(`/brew/${b().id}`)}>
            <span class="hero-icon">
              <Icon name="timer" size={26} />
            </span>
            <span class="row-text">
              <span class="hero-title">Brew in progress</span>
              <span class="hero-sub">{coffeeTitle(get('coffee', get('beans', b().beansId)?.coffeeId))} · tap to resume</span>
            </span>
            <Icon name="right" size={20} />
          </a>
        )}
      </Show>

      <Section
        title="Your beans"
        action={
          <Show when={all('beans').length}>
            <button type="button" class="btn text sm" onClick={() => openForm('beans')}>
              <Icon name="plus" size={16} /> Add beans
            </button>
          </Show>
        }
      >
        <Show
          when={all('beans').length}
          fallback={
            <Empty
              icon="bag"
              title="No beans yet"
              text="Add a bag when it arrives. Each brew takes its dose off what's left."
              action={
                <button type="button" class="btn primary" onClick={() => openForm('beans')}>
                  Add beans
                </button>
              }
            />
          }
        >
          <div class="bags">
            <For each={all('beans')}>{(b) => <Bag beans={b} />}</For>
          </div>
        </Show>
      </Section>

      <Section
        title="Recent brews"
        action={
          <Show when={all('brew').length > 3}>
            <a class="btn text sm" href={to('/brews')}>
              See all
            </a>
          </Show>
        }
      >
        <Show when={all('brew').length} fallback={<Empty icon="cup" title="No brews yet" text="Your brews and their reviews show up here." />}>
          <Rows>
            <For each={all('brew').slice(0, 3)}>{(b) => <BrewRow brew={b} />}</For>
          </Rows>
        </Show>
      </Section>
    </Page>
  );
}
