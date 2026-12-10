// Brew log and one brew's page (review, planned vs actual).
import { useNavigate, useParams } from '@solidjs/router';
import { For, Show } from 'solid-js';
import { all, clone, create, get, update } from '../db/store';
import type { Brew, Review } from '../db/types';
import { actualDuration, coffeeSub, coffeeTitle, fmt, fmtDateTime, fmtDuration } from '../domain';
import { openForm } from '../forms/registry';
import { deleteRecord, openHistory, TrashedNotice } from '../forms/shared';
import { openTagManager } from '../forms/records';
import { Icon } from '../ui/icons';
import { Empty, pull, Rows, Section, Stars, TagInput, TextField, useDraft } from '../ui/kit';
import { toast } from '../ui/overlay';
import { BrewRow, reviewOf } from './home';
import { NotFound, Page } from './page';

export function Brews() {
  return (
    <Page
      title="Brews"
      action={
        <button type="button" class="btn primary sm" onClick={() => openForm('brew')}>
          <Icon name="plus" size={16} /> New brew
        </button>
      }
    >
      <Show
        when={all('brew').length}
        fallback={
          <Empty
            icon="cup"
            title="No brews yet"
            text="Start one and the app walks you through each step, then asks how it tasted."
            action={
              <button type="button" class="btn primary" onClick={() => openForm('brew')}>
                Start a brew
              </button>
            }
          />
        }
      >
        <Rows>
          <For each={all('brew')}>{(b) => <BrewRow brew={b} />}</For>
        </Rows>
      </Show>
    </Page>
  );
}

function ReviewCard(props: { brew: Brew }) {
  const review = () => reviewOf(props.brew.id);
  const { d, set, dirty, clean } = useDraft<Pick<Review, 'rating' | 'tagIds' | 'text'>>(() => {
    const r = review();
    return r ? clone({ rating: r.rating, tagIds: r.tagIds, text: r.text }) : { rating: 0, tagIds: [], text: '' };
  });
  const onSave = () => {
    const r = review();
    if (r) update(r, clone(d));
    else create('review', { brewId: props.brew.id, ...clone(d) });
    clean();
    toast('Review saved');
  };
  return (
    <div class="card review">
      <Stars value={d.rating} size={36} onChange={(v) => set((x) => void (x.rating = v))} />
      <TagInput
        kind="review"
        ids={d.tagIds}
        onAdd={(id) => set((x) => void x.tagIds.push(id))}
        onRemove={(id) => set((x) => pull(x.tagIds, id))}
        onManage={() => openTagManager('review')}
      />
      <TextField label="Notes" multiline placeholder="How was it?" value={d.text} onInput={(v) => set((x) => void (x.text = v))} />
      <button type="button" class="btn primary block" disabled={!dirty() && !!review()} onClick={onSave}>
        {review() && !dirty() ? 'Review saved' : 'Save review'}
      </button>
      <Show when={review()}>
        {(r) => (
          <div class="record-actions">
            <button type="button" class="btn" onClick={() => openHistory(r().id)}>
              <Icon name="history" size={18} /> History
            </button>
            <button type="button" class="btn danger" onClick={() => deleteRecord(r().id, 'Review')}>
              <Icon name="trash" size={18} /> Delete
            </button>
          </div>
        )}
      </Show>
    </div>
  );
}

const statusText: Record<Brew['status'], string> = {
  in_progress: 'In progress',
  completed: 'Completed',
  discarded: 'Discarded',
};

export function BrewDetail() {
  const params = useParams();
  const navigate = useNavigate();
  const brew = () => get('brew', params.id);
  const coffee = () => get('coffee', get('beans', brew()?.beansId)?.coffeeId);
  return (
    <Show when={brew()} fallback={<NotFound />}>
      {(b) => (
        <Page title={coffeeTitle(coffee())} back="/brews">
          <TrashedNotice rec={b()} />
          <p class="lede">
            {coffeeSub(coffee())}
            <br />
            {get('method', b().methodId)?.name ?? 'Deleted method'} · {fmtDateTime(b().startedAt)} · {statusText[b().status]}
            {b().status === 'discarded' && (b().doseOutcome === 'retained' ? ' (dose kept)' : ' (dose thrown out)')}
          </p>

          <Show when={b().status === 'in_progress'}>
            <a class="btn primary block lg" href={`/brew/${b().id}`}>
              <Icon name="timer" size={20} /> Resume brew
            </a>
          </Show>

          <Show when={b().status === 'completed'}>
            <Section title="Review">
              <ReviewCard brew={b()} />
            </Section>
            <button type="button" class="btn block" onClick={() => openForm('adjust', { preset: { brewId: b().id } })}>
              <Icon name="gear" size={18} /> Adjust for next time
            </button>
          </Show>

          <Section title="Planned vs actual">
            <div class="card flush">
              <table class="compare">
                <thead>
                  <tr>
                    <th />
                    <th>Planned</th>
                    <th>Actual</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Dose</th>
                    <td>{fmt('weight', b().planned.dose)}</td>
                    <td>{fmt('weight', b().actualDose)}</td>
                  </tr>
                  <tr>
                    <th>Temperature</th>
                    <td>{fmt('temp', b().planned.temp)}</td>
                    <td />
                  </tr>
                  <tr>
                    <th>Grind</th>
                    <td>{b().planned.grind ?? '—'}</td>
                    <td />
                  </tr>
                  <tr>
                    <th>Filter</th>
                    <td>{b().planned.filter || '—'}</td>
                    <td />
                  </tr>
                  <For each={b().steps}>
                    {(s, i) => (
                      <>
                        <tr class="group">
                          <th colspan="3">{s.name || 'Step'}</th>
                        </tr>
                        <tr>
                          <th>Water</th>
                          <td>{fmt('weight', b().planned.steps[i()]?.water)}</td>
                          <td>{fmt('weight', b().actual[i()]?.water)}</td>
                        </tr>
                        <tr>
                          <th>Time</th>
                          <td>{fmtDuration(b().planned.steps[i()]?.duration)}</td>
                          <td>{fmtDuration(actualDuration(b(), i()))}</td>
                        </tr>
                      </>
                    )}
                  </For>
                </tbody>
              </table>
            </div>
          </Section>

          <div class="record-actions">
            <button type="button" class="btn" onClick={() => openHistory(b().id)}>
              <Icon name="history" size={18} /> History
            </button>
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                const id = b().id;
                navigate('/brews', { replace: true });
                deleteRecord(id, 'Brew');
              }}
            >
              <Icon name="trash" size={18} /> Delete
            </button>
          </div>
        </Page>
      )}
    </Show>
  );
}
