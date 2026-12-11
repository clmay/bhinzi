// Everything you've entered, by kind. Every row opens the same form sheet used elsewhere.
import type { JSX } from '@solidjs/web';
import { useParams } from '@solidjs/router';
import { For, Show } from 'solid-js';
import { all, get } from '../db/store';
import type { EquipmentType } from '../db/types';
import {
  coffeeSub,
  coffeeTitle,
  currentDialIns,
  daysSinceRoast,
  equipmentLabel,
  fmt,
  fmtDuration,
  isLow,
  remaining,
  tagKinds,
  tagNames,
  totalTime,
} from '../domain';
import { equipmentTypes, TagList } from '../forms/records';
import { type FormKind, openForm } from '../forms/registry';
import type { IconName } from '../ui/icons';
import { Icon } from '../ui/icons';
import { Empty, Row, Rows, Section } from '../ui/kit';
import { Page } from './page';

const sections = [
  { key: 'beans', title: 'Beans' },
  { key: 'coffees', title: 'Coffees' },
  { key: 'roasters', title: 'Roasters' },
  { key: 'methods', title: 'Methods' },
  { key: 'equipment', title: 'Equipment' },
  { key: 'dial-ins', title: 'Dial-ins' },
  { key: 'tags', title: 'Tags' },
] as const;

type SectionKey = (typeof sections)[number]['key'];

const AddButton = (props: { label: string; onClick: () => void }) => (
  <button type="button" class="btn primary sm" onClick={() => props.onClick()}>
    <Icon name="plus" size={16} /> {props.label}
  </button>
);

/** A list, or — when it's empty — what it's for and a button to add the first one. */
function Listing<T>(props: {
  items: T[];
  icon: IconName;
  emptyTitle: string;
  emptyText: string;
  add?: { label: string; kind: FormKind; preset?: unknown };
  children: (item: T) => JSX.Element;
}) {
  return (
    <Show
      when={props.items.length}
      fallback={
        <Empty
          icon={props.icon}
          title={props.emptyTitle}
          text={props.emptyText}
          action={
            <Show when={props.add}>
              {(a) => (
                <button type="button" class="btn primary" onClick={() => openForm(a().kind, { preset: a().preset as never })}>
                  {a().label}
                </button>
              )}
            </Show>
          }
        />
      }
    >
      <Rows>
        <For each={props.items}>{(item) => props.children(item)}</For>
      </Rows>
    </Show>
  );
}

function EquipmentGroup(props: { type: EquipmentType; label: string; plural: string }) {
  const add = () => openForm('equipment', { preset: { type: props.type, lockType: true } });
  return (
    <Section title={props.plural} action={<AddButton label={props.label} onClick={add} />}>
      <Listing
        items={all('equipment').filter((e) => e.type === props.type)}
        icon="kettle"
        emptyTitle={`No ${props.plural.toLowerCase()} yet`}
        emptyText={
          props.type === 'scale'
            ? 'Scales are only listed here; a method never depends on one.'
            : `Add your ${props.label.toLowerCase()} so methods can use it.`
        }
      >
        {(e) => (
          <Row
            title={equipmentLabel(e)}
            sub={
              e.type === 'grinder' && (e.grindMin !== null || e.grindMax !== null)
                ? `Settings ${e.grindMin ?? '…'}–${e.grindMax ?? '…'}`
                : e.maxCapacity !== null && (e.type === 'brewer' || e.type === 'kettle')
                  ? `Holds ${fmt('volume', e.maxCapacity)}${e.filterTypes.length ? ` · ${e.filterTypes.join(', ')}` : ''}`
                  : e.filterTypes.join(', ')
            }
            onClick={() => openForm('equipment', { id: e.id })}
          />
        )}
      </Listing>
    </Section>
  );
}

export function Library() {
  const params = useParams();
  const current = (): SectionKey => (sections.find((s) => s.key === params.section)?.key ?? 'beans') as SectionKey;
  return (
    <Page title="Library">
      <nav class="segments" aria-label="Library sections">
        <For each={sections}>
          {(s) => (
            <a href={`/library/${s.key}`} class={['chip', { on: current() === s.key }]} replace noscroll>
              {s.title}
            </a>
          )}
        </For>
      </nav>

      <Show when={current() === 'beans'}>
        <Section title="Beans" action={<AddButton label="Beans" onClick={() => openForm('beans')} />}>
          <Listing
            items={all('beans')}
            icon="bag"
            emptyTitle="No beans yet"
            emptyText="A bag of a coffee. Add it when it arrives; each brew takes its dose off what's left."
            add={{ label: 'Add beans', kind: 'beans' }}
          >
            {(b) => (
              <Row
                title={coffeeTitle(get('coffee', b.coffeeId))}
                badge={isLow(b) ? 'Low' : undefined}
                badgeTone="warn"
                sub={[
                  get('roaster', get('coffee', b.coffeeId)?.roasterId)?.name,
                  `${fmt('weight', remaining(b), b.qtyUnit)} of ${fmt('weight', b.qty, b.qtyUnit)} left`,
                  daysSinceRoast(b) === null ? null : `day ${daysSinceRoast(b)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onClick={() => openForm('beans', { id: b.id })}
              />
            )}
          </Listing>
        </Section>
      </Show>

      <Show when={current() === 'coffees'}>
        <Section title="Coffees" action={<AddButton label="Coffee" onClick={() => openForm('coffee')} />}>
          <Listing
            items={all('coffee')}
            icon="bean"
            emptyTitle="No coffees yet"
            emptyText="A coffee from a roaster: its origin, process and tasting notes. You can buy many bags of one coffee."
            add={{ label: 'Add a coffee', kind: 'coffee' }}
          >
            {(c) => (
              <Row
                title={coffeeTitle(c)}
                sub={[coffeeSub(c), tagNames(c.tagIds).join(', ')].filter(Boolean).join(' — ')}
                onClick={() => openForm('coffee', { id: c.id })}
              />
            )}
          </Listing>
        </Section>
      </Show>

      <Show when={current() === 'roasters'}>
        <Section title="Roasters" action={<AddButton label="Roaster" onClick={() => openForm('roaster')} />}>
          <Listing
            items={all('roaster')}
            icon="flame"
            emptyTitle="No roasters yet"
            emptyText="Who roasts your coffee. One roaster is shared by all of its coffees."
            add={{ label: 'Add a roaster', kind: 'roaster' }}
          >
            {(r) => <Row title={r.name || 'Unnamed roaster'} sub={r.location} onClick={() => openForm('roaster', { id: r.id })} />}
          </Listing>
        </Section>
      </Show>

      <Show when={current() === 'methods'}>
        <Section title="Methods" action={<AddButton label="Method" onClick={() => openForm('method')} />}>
          <Listing
            items={all('method')}
            icon="timer"
            emptyTitle="No methods yet"
            emptyText="A method is a kettle, a grinder, a brewer and the steps you follow. It works with any coffee."
            add={{ label: 'Add a method', kind: 'method' }}
          >
            {(m) => (
              <Row
                title={m.name || 'Unnamed method'}
                sub={`${equipmentLabel(get('equipment', m.brewerId))} · ${m.steps.length} steps · ${fmtDuration(totalTime(m.steps, m.values))}`}
                onClick={() => openForm('method', { id: m.id })}
              />
            )}
          </Listing>
        </Section>
      </Show>

      <Show when={current() === 'equipment'}>
        <For each={equipmentTypes}>{(t) => <EquipmentGroup type={t.value} label={t.label} plural={t.plural} />}</For>
      </Show>

      <Show when={current() === 'dial-ins'}>
        <Section title="Dial-ins">
          <Listing
            items={currentDialIns()}
            icon="sliders"
            emptyTitle="No dial-ins yet"
            emptyText="A dial-in holds the values for one method with one coffee. It's created the first time you brew that pair."
          >
            {(d) => (
              <Row
                title={coffeeTitle(get('coffee', d.coffeeId))}
                sub={`${get('method', d.methodId)?.name ?? 'Deleted method'} · Version ${d.version}${d.stages.length ? ` · ${d.stages.length} stages` : ''}`}
                onClick={() => openForm('dialin', { id: d.id })}
              />
            )}
          </Listing>
        </Section>
      </Show>

      <Show when={current() === 'tags'}>
        <For each={['tasting', 'review'] as const}>
          {(kind) => (
            <Section
              title={tagKinds[kind].title}
              action={<AddButton label={kind === 'tasting' ? 'Tasting note' : 'Review tag'} onClick={() => openForm('tag', { preset: { kind } })} />}
            >
              <p class="field-hint">{tagKinds[kind].where}.</p>
              <TagList kind={kind} />
            </Section>
          )}
        </For>
      </Show>
    </Page>
  );
}
