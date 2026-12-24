import { For, Show } from 'solid-js';
import { methodFacts } from './amounts';
import { restoreBackup, exportText } from '../backup';
import { eraseAll, eraseSample, find, hasSample, patchSettings, purge, recipes, restore, settings, trash, undoable } from '../db';
import { Icon } from '../icons';
import { dayName, type Gear, OZ, plural, type Rec, type Recipe, timeOfDay } from '../model';
import { openSheet } from '../nav';
import { saveFile } from '../platform';
import { ask, Choice, NumberInput, now, setTheme, theme, Title, toast } from '../ui';
import { deleteWithUndo, recipesByName, titleOf } from '../next';
import { holdable, Mark, PickBar, picking, RowEnd, SelectButton, waiting } from '../picking';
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

function putBack(ids: string[]) {
  const what = ids.length === 1 ? nameOf(trash().find((r) => r.id === ids[0])!) : plural(ids.length, 'thing');
  toast(`${what} put back`, undoable(() => ids.forEach(restore)));
}

function openTrash() {
  openSheet({
    title: 'Recently deleted',
    view: () => (
      <Show when={trash().length} fallback={<p class="lead">Nothing here.</p>}>
        <div class="section-head">
          <p class="lead">Kept for 30 days</p>
          <SelectButton list="trash" count={trash().length} />
        </div>
        <div class="rows">
          <For each={trash()}>
            {(r) => {
              const what = (
                <span class="row-text">
                  <strong>{nameOf(r)}</strong>
                  <small>{{ bag: 'Beans', recipe: 'Method', cup: 'Cup', gear: 'Gear', settings: '' }[r.type]}</small>
                </span>
              );
              return (
                <Show
                  when={picking('trash')}
                  fallback={
                    <div class="row" {...holdable('trash', r.id)}>
                      {what}
                      <button type="button" class="text-btn" aria-label={`Put back ${nameOf(r)}`} onClick={() => putBack([r.id])}>
                        Put back
                      </button>
                    </div>
                  }
                >
                  <button type="button" class="row" {...holdable('trash', r.id)}>
                    {what}
                    <Mark />
                  </button>
                </Show>
              );
            }}
          </For>
        </div>
        <Show when={!picking('trash')}>
          <button type="button" class="btn danger" onClick={() => ask('Delete all of these for good?', "This can’t be undone.", [{ label: 'Delete all for good', danger: true, run: () => purge(trash().map((r) => r.id)) }])}>
            Delete all for good
          </button>
        </Show>
        <PickBar
          list="trash"
          ids={trash().map((r) => r.id)}
          actions={[
            { label: 'Put back', run: putBack },
            { label: 'Delete for good', danger: true, sure: (n) => (n === 1 ? 'Delete this for good?' : `Delete these ${n} for good?`), run: purge },
          ]}
        />
      </Show>
    ),
  });
}

const per = () => (settings().bagUnit === 'oz' ? OZ : 1);

export function SettingsPage() {
  return (
    <main class="page narrow">
      <header class="page-head">
        <Title text="Settings" weave={5} out={[0.022, 0.057]} />
      </header>

      <GearList />

      <section inert={waiting('recipe')}>
        <div class="section-head">
          <h2>Methods</h2>
          <div class="head-btns">
            <SelectButton list="recipe" count={recipes().length} />
            <button type="button" class={['text-btn', { away: picking('recipe') }]} onClick={() => openNewRecipe(() => {})}>
              <Icon name="plus" size={18} /> Add
            </button>
          </div>
        </div>
        <Show when={!recipes().length}>
          <p class="lead">No methods yet</p>
        </Show>
        <div class="rows">
          <For each={recipesByName()}>
            {(r) => (
              <button type="button" class="row" {...holdable('recipe', r.id, () => openRecipe(r.id))}>
                <WayIcon brewing={find<Gear>('gear', r.brewerId)?.brewing ?? 'other'} />
                <span class="row-text">
                  <strong>{titleOf(r)}</strong>
                  <small>
                    {methodFacts(r).filter(Boolean).join(' · ')}
                  </small>
                </span>
                <RowEnd list="recipe" />
              </button>
            )}
          </For>
        </div>
        <PickBar list="recipe" ids={recipesByName().map((r) => r.id)} actions={[{ label: 'Delete', danger: true, run: (ids) => deleteWithUndo(ids, ids.length === 1 ? titleOf(find<Recipe>('recipe', ids[0])!) : plural(ids.length, 'method')) }]} />
      </section>

      <section class="stack" inert={waiting()}>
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

      <section class="stack" inert={waiting()}>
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
      <a inert={waiting()} class="text-btn center" href={`${import.meta.env.BASE_URL}colophon/`}>
        Colophon
      </a>
    </main>
  );
}
