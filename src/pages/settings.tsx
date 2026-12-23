import { For, Show, lazy, Loading } from 'solid-js';
import { restoreBackup, exportText } from '../backup';
import { emptyTrash, eraseAll, eraseSample, hasSample, patchSettings, recipes, restore, settings, trash, undoable } from '../db';
import { Icon } from '../icons';
import { dayName, grams, lengthOf, OZ, plural, type Rec, timeOfDay, waterOf } from '../model';
import { COLOPHON, go, openSheet, tab } from '../nav';
import { saveFile } from '../platform';
import { ask, Choice, NumberInput, now, setTheme, theme, Title, toast } from '../ui';
import { loadSample } from '../sample';
import { allowTilt, canTilt, tiltWanted } from '../tilt';
import { GearList } from './gear';
import { KeepCard } from './keep';
import { openNewRecipe, openRecipe } from './recipes';

const Colophon = lazy(() => import('./colophon').then((m) => ({ default: m.Colophon })));

export function backUp() {
  const f = exportText();
  saveFile(f.name, f.text);
  toast(`Saved as ${f.name}`);
}

export function RestoreButton(props: { label: string; class?: string }) {
  let input!: HTMLInputElement;
  return (
    <>
      <button type="button" class={props.class ?? 'btn'} onClick={() => input.click()}>
        {props.label}
      </button>
      <input
        ref={(el) => (input = el)}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const el = e.currentTarget;
          const file = el.files?.[0];
          if (!file) return;
          try {
            const { count, undo } = restoreBackup(await file.text());
            if (count) toast(`Brought in ${plural(count, 'thing')}`, undo);
            else toast('Everything in that file is already here');
          } catch (err) {
            toast(err instanceof Error ? err.message : "That file couldn't be read.");
          }
          el.value = '';
        }}
      />
    </>
  );
}

const nameOf = (r: Rec) => (r.type === 'cup' ? `${r.coffee || 'Coffee'}, ${dayName(r.at, now())} ${timeOfDay(r.at)}` : r.type === 'settings' ? '' : r.name);

function openTrash() {
  openSheet({
    title: 'Recently deleted',
    view: () => (
      <Show when={trash().length} fallback={<p class="lead">Nothing here.</p>}>
        <p class="lead">Kept for 30 days, then gone for good.</p>
        <div class="rows">
          <For each={trash()}>
            {(r) => (
              <div class="row">
                <span class="row-text">
                  <strong>{nameOf(r)}</strong>
                  <small>{{ bag: 'Beans', recipe: 'Recipe', cup: 'Cup', gear: 'Gear', settings: '' }[r.type]}</small>
                </span>
                <button type="button" class="text-btn" aria-label={`Put back ${nameOf(r)}`} onClick={() => restore(r.id)}>
                  Put back
                </button>
              </div>
            )}
          </For>
        </div>
        <button type="button" class="btn danger" onClick={() => ask('Delete these for good?', "This can't be undone.", [{ label: 'Delete for good', danger: true, run: emptyTrash }])}>
          Delete for good
        </button>
      </Show>
    ),
  });
}

const per = () => (settings().bagUnit === 'oz' ? OZ : 1);

/** Fetched when someone looks: the list of thanks is long. */
export const openColophon = () =>
  openSheet({ title: 'Colophon', address: COLOPHON, view: () => <Loading fallback={<p class="lead">One moment.</p>}><Colophon /></Loading> });

export function SettingsPage() {
  return (
    <main class="page narrow">
      <header class="page-head">
        <Title text="Settings" weave={5} />
      </header>

      <GearList />

      <section>
        <div class="section-head">
          <h2>Recipes</h2>
          <button type="button" class="text-btn" onClick={() => openNewRecipe(() => {})}>
            Add
          </button>
        </div>
        <div class="rows">
          <For each={recipes()}>
            {(r) => (
              <button type="button" class="row" onClick={() => openRecipe(r.id)}>
                <span class="row-text">
                  <strong>{r.name}</strong>
                  <small>
                    {[grams(r.dose), grams(waterOf(r.steps)), lengthOf(r.steps)].filter(Boolean).join(' · ')}
                  </small>
                </span>
                <Icon name="right" size={18} />
              </button>
            )}
          </For>
        </div>
      </section>

      <section class="stack">
        <Choice label="Look" options={[{ value: 'dark', label: 'Dark roast' }, { value: 'light', label: 'Latte' }, { value: 'auto', label: 'Automatic' }]} value={theme()} onChange={setTheme} />
        <Choice label="Temperature" options={[{ value: 'C', label: 'Celsius' }, { value: 'F', label: 'Fahrenheit' }]} value={settings().temp} onChange={(temp) => patchSettings({ temp })} />
        <div class="stack low">
          <Choice
            label="Say when a bag is running low"
            options={[{ value: 'never', label: 'Never' }, { value: 'cups', label: 'By cups' }, { value: 'weight', label: 'By weight' }]}
            value={settings().lowBy}
            onChange={(lowBy) => patchSettings({ lowBy })}
          />
          <Show when={settings().lowBy === 'cups'}>
            <div class="remaining">
              <NumberInput label="Cups remaining" digits={0} by={1} value={settings().lowCups} onChange={(n) => n && patchSettings({ lowCups: Math.max(1, Math.round(n)) })} />
              <span>{settings().lowCups === 1 ? 'cup' : 'cups'} remaining</span>
            </div>
          </Show>
          <Show when={settings().lowBy === 'weight'}>
            <div class="remaining">
              <NumberInput label="Weight remaining" placeholder="How much?" value={settings().lowWeight === null ? null : settings().lowWeight! / per()} onChange={(n) => patchSettings({ lowWeight: n ? n * per() : null })} />
              <Choice label="Unit" hideLabel options={[{ value: 'g', label: 'g' }, { value: 'oz', label: 'oz' }]} value={settings().bagUnit} onChange={(bagUnit) => patchSettings({ bagUnit })} />
              <span>remaining</span>
            </div>
          </Show>
        </div>
        <label class="check wide">
          Chime when a step’s time is up
          <input type="checkbox" class="switch" checked={settings().sound} onChange={(e) => patchSettings({ sound: e.currentTarget.checked })} />
        </label>
        <label class="check wide">
          Something to read while it brews
          <input type="checkbox" class="switch" checked={settings().facts} onChange={(e) => patchSettings({ facts: e.currentTarget.checked })} />
        </label>
        <Show when={canTilt()}>
          <label class="check wide">
            Water moves when you tilt the screen
            <input type="checkbox" class="switch" checked={tiltWanted()} onChange={(e) => void allowTilt(e.currentTarget.checked)} />
          </label>
        </Show>
      </section>

      <section class="stack">
        <div class="section-head">
          <h2>Your data</h2>
        </div>
        <KeepCard always />
        <p class="lead">Everything stays on this device. Back it up now and then.</p>
        <div class="actions">
          <button
            type="button"
            class="btn"
            onClick={backUp}
          >
            Back up
          </button>
          <RestoreButton label="Restore" />
          <Show
            when={hasSample()}
            fallback={
              <button type="button" class="btn" onClick={() => { loadSample(); toast('Sample data added'); }}>
                Add sample data
              </button>
            }
          >
            <button type="button" class="btn" onClick={() => toast('Sample data cleared', undoable(eraseSample))}>
              Clear sample data
            </button>
          </Show>
          <button type="button" class="btn" onClick={openTrash}>
            Recently deleted
          </button>
          <button
            type="button"
            class="btn danger"
            onClick={() => ask('Erase everything?', "All beans, recipes, and cups on this device. This can't be undone, so back up first if you might want them.", [{ label: 'Erase everything', danger: true, run: () => { eraseAll(); if (tab() !== 'brew') go('brew'); } }])}
          >
            Erase everything
          </button>
        </div>
      </section>
      <button type="button" class="text-btn center" onClick={openColophon}>
        Colophon
      </button>
    </main>
  );
}
