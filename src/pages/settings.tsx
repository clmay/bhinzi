import { createSignal, For, Show } from 'solid-js';
import { restoreBackup, exportText } from '../backup';
import { emptyTrash, eraseAll, patchSettings, recipes, restore, settings, trash } from '../db';
import { Icon } from '../icons';
import { clock, dayName, grams, plural, type Rec, timeOf, timeOfDay, waterOf } from '../model';
import { go, openSheet, tab } from '../nav';
import { saveFile } from '../platform';
import { ask, Choice, now, setTheme, theme, toast } from '../ui';
import { openNewRecipe, openRecipe } from './recipes';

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
                  <small>{{ bag: 'Beans', recipe: 'Recipe', cup: 'Cup', settings: '' }[r.type]}</small>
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

export function SettingsPage() {
  const [saving, setSaving] = createSignal(false);
  return (
    <main class="page narrow">
      <header class="page-head">
        <h1>Settings</h1>
      </header>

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
                    {grams(r.dose)} · {grams(waterOf(r.steps))} · {clock(timeOf(r.steps))}
                  </small>
                </span>
                <Icon name="right" size={18} />
              </button>
            )}
          </For>
        </div>
      </section>

      <section class="stack">
        <Choice label="Look" options={[{ value: 'auto', label: 'Match device' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} value={theme()} onChange={setTheme} />
        <Choice label="Temperature" options={[{ value: 'C', label: 'Celsius' }, { value: 'F', label: 'Fahrenheit' }]} value={settings().temp} onChange={(temp) => patchSettings({ temp })} />
        <label class="check wide">
          Chime at each step
          <input type="checkbox" class="switch" checked={settings().sound} onChange={(e) => patchSettings({ sound: e.currentTarget.checked })} />
        </label>
      </section>

      <section class="stack">
        <div class="section-head">
          <h2>Your data</h2>
        </div>
        <p class="lead">Everything stays on this device. Back it up now and then.</p>
        <div class="actions">
          <button
            type="button"
            class="btn"
            disabled={saving()}
            onClick={async () => {
              setSaving(true);
              try {
                const f = exportText();
                if (await saveFile(f.name, f.text)) toast('Backup saved');
              } catch (e) {
                console.error(e);
                toast("The backup couldn't be saved");
              }
              setSaving(false);
            }}
          >
            Back up
          </button>
          <RestoreButton label="Restore" />
          <button type="button" class="btn" onClick={openTrash}>
            Recently deleted
          </button>
          <button
            type="button"
            class="btn danger"
            onClick={() => ask('Erase everything?', "All beans, recipes and cups on this device. This can't be undone, so back up first if you might want them.", [{ label: 'Erase everything', danger: true, run: () => { eraseAll(); if (tab() !== 'brew') go('brew'); } }])}
          >
            Erase everything
          </button>
        </div>
      </section>
    </main>
  );
}
