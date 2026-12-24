import { For, Show } from 'solid-js';
import { stepFacts } from './dialin';
import { restoreBackup, exportText } from '../backup';
import { emptyTrash, eraseAll, eraseSample, find, hasSample, patchSettings, recipes, restore, settings, trash, undoable } from '../db';
import { Icon } from '../icons';
import { dayName, type Gear, OZ, type Rec, timeOfDay } from '../model';
import { openSheet } from '../nav';
import { saveFile } from '../platform';
import { ask, Choice, NumberInput, now, setTheme, theme, Title, toast } from '../ui';
import { recipesByName, titleOf } from '../next';
import { allowTilt, canTilt, tiltWanted } from '../tilt';
import { GearList, WayIcon } from './gear';
import { KeepCard } from './keep';
import { openNewRecipe, openRecipe } from './recipes';
import { addSample } from './welcome';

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
            const { count, what, undo } = restoreBackup(await file.text());
            if (count) toast(`Brought in ${what}`, undo);
            else toast('Everything in that file is already here');
          } catch (err) {
            toast(err instanceof Error ? err.message : "That file couldn’t be read");
          }
          el.value = '';
        }}
      />
    </>
  );
}

const nameOf = (r: Rec) => (r.type === 'cup' ? `${r.coffee || 'Coffee'}, ${dayName(r.at, now())} ${timeOfDay(r.at)}` : r.type === 'settings' ? '' : r.type === 'recipe' ? titleOf(r) : r.name);

function openTrash() {
  openSheet({
    title: 'Recently deleted',
    view: () => (
      <Show when={trash().length} fallback={<p class="lead">Nothing here.</p>}>
        <p class="lead">Kept for 30 days</p>
        <div class="rows">
          <For each={trash()}>
            {(r) => (
              <div class="row">
                <span class="row-text">
                  <strong>{nameOf(r)}</strong>
                  <small>{{ bag: 'Beans', recipe: 'Method', cup: 'Cup', gear: 'Gear', settings: '' }[r.type]}</small>
                </span>
                <button type="button" class="text-btn" aria-label={`Put back ${nameOf(r)}`} onClick={() => { const name = nameOf(r); toast(`${name} put back`, undoable(() => restore(r.id))); }}>
                  Put back
                </button>
              </div>
            )}
          </For>
        </div>
        <button type="button" class="btn danger" onClick={() => ask('Delete these for good?', "This can’t be undone.", [{ label: 'Delete for good', danger: true, run: emptyTrash }])}>
          Delete for good
        </button>
      </Show>
    ),
  });
}

const per = () => (settings().bagUnit === 'oz' ? OZ : 1);

export function SettingsPage() {
  return (
    <main class="page narrow">
      <header class="page-head">
        <Title text="Settings" weave={5} />
      </header>

      <GearList />

      <section>
        <div class="section-head">
          <h2>Methods</h2>
          <button type="button" class="text-btn" onClick={() => openNewRecipe(() => {})}>
            <Icon name="plus" size={18} /> Add
          </button>
        </div>
        <Show when={!recipes().length}>
          <p class="lead">No methods yet</p>
        </Show>
        <div class="rows">
          <For each={recipesByName()}>
            {(r) => (
              <button type="button" class="row" onClick={() => openRecipe(r.id)}>
                <WayIcon brewing={find<Gear>('gear', r.brewerId)?.brewing ?? 'other'} />
                <span class="row-text">
                  <strong>{titleOf(r)}</strong>
                  <small>
                    {stepFacts(r).filter(Boolean).join(' · ')}
                  </small>
                </span>
                <Icon name="right" size={18} />
              </button>
            )}
          </For>
        </div>
      </section>

      <section class="stack">
        <div class="section-head">
          <h2>Preferences</h2>
        </div>
        <Choice label="Look" options={[{ value: 'auto', label: 'Automatic', icon: 'halves' }, { value: 'dark', label: 'Dark roast', icon: 'moon' }, { value: 'light', label: 'Latte', icon: 'sun' }]} value={theme()} onChange={setTheme} />
        <Choice label="Temperature" options={[{ value: 'C', label: 'Celsius' }, { value: 'F', label: 'Fahrenheit' }]} value={settings().temp} onChange={(temp) => patchSettings({ temp })} />
        <Choice label="Bag weight" options={[{ value: 'g', label: 'Grams' }, { value: 'oz', label: 'Ounces' }]} value={settings().bagUnit} onChange={(bagUnit) => patchSettings({ bagUnit })} />
        <div class="stack low">
          <Choice label="Measure coffee in" options={[{ value: 'g', label: 'Grams' }, { value: 'tbsp', label: 'Tablespoons' }]} value={settings().spoon ? 'tbsp' : 'g'} onChange={(by) => patchSettings({ spoon: by === 'tbsp' ? (settings().spoon ?? 5) : null })} />
          <Show when={settings().spoon}>
            {(spoon) => (
              <div class="remaining">
                <NumberInput label="Grams in a tablespoon" unit="g" by={0.5} value={spoon()} onChange={(n) => n && patchSettings({ spoon: Math.min(20, Math.max(1, n)) })} />
                <span>per tablespoon</span>
              </div>
            )}
          </Show>
        </div>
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
              <NumberInput label="Weight remaining" unit={settings().bagUnit} placeholder="How much?" value={settings().lowWeight === null ? null : settings().lowWeight! / per()} onChange={(n) => patchSettings({ lowWeight: n ? n * per() : null })} />
              <span>remaining</span>
            </div>
          </Show>
        </div>
        <label class="check">
          Chime when a step’s time is up
          <input type="checkbox" class="switch" checked={settings().sound} onChange={(e) => patchSettings({ sound: e.currentTarget.checked })} />
        </label>
        <label class="check">
          Something to read while it brews
          <input type="checkbox" class="switch" checked={settings().facts} onChange={(e) => patchSettings({ facts: e.currentTarget.checked })} />
        </label>
        <Show when={canTilt()}>
          <label class="check">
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
        <p class="lead">Stored only on this device</p>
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
              <button type="button" class="btn" onClick={addSample}>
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
            onClick={() => ask('Erase everything?', "All your beans, methods, cups, and gear on this device. This can’t be undone, so back up first if you might want them.", [{ label: 'Erase everything', danger: true, run: eraseAll }])}
          >
            Erase everything
          </button>
        </div>
      </section>
      <a class="text-btn center" href={`${import.meta.env.BASE_URL}colophon/`}>
        Colophon
      </a>
    </main>
  );
}
