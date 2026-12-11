import { For, Show, untrack } from 'solid-js';
import { type Backup, exportBackup, mergeBackup, parseBackup, planMerge, replaceWithBackup } from '../db/backup';
import { deleted, purge, restore } from '../db/store';
import type { AnyRec, Prefs, Table } from '../db/types';
import { fmtDateTime, prefs, recordLabel, setPrefs, tableNames, tagKinds, type UnitKind } from '../domain';
import { Icon } from '../ui/icons';
import { Choice, Empty, Notice, NumField, Row, Rows, Section } from '../ui/kit';
import { closeAllSheets, confirmDialog, openSheet, Sheet, toast } from '../ui/overlay';
import { platform } from '../platform';
import { Page } from './page';

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
/** What kind of thing a record is, e.g. "Beans" or "Tasting note". */
const kindName = (r: AnyRec) => (r.table === 'tag' ? capital(tagKinds[r.kind].one) : tableNames[r.table]);

const weightUnits = [
  { value: 'g', label: 'Grams' },
  { value: 'oz', label: 'Ounces' },
];
const volumeUnits = [
  { value: 'ml', label: 'Millilitres' },
  { value: 'l', label: 'Litres' },
  { value: 'floz', label: 'Fluid ounces' },
];
const tempUnits = [
  { value: 'C', label: 'Celsius' },
  { value: 'F', label: 'Fahrenheit' },
];

function UnitChoice(props: { kind: UnitKind; label: string; options: { value: string; label: string }[] }) {
  return (
    <Choice
      label={props.label}
      value={prefs()[props.kind]}
      options={props.options}
      onChange={(v) => v && setPrefs({ [props.kind]: v } as Partial<Prefs>)}
    />
  );
}

// ---------- Backup: export, merge, replace ----------

async function exportToFile() {
  const { name, text, count } = exportBackup();
  try {
    if (await platform.saveFile(name, text)) toast(`Backup saved: ${count} ${count === 1 ? 'record' : 'records'}`);
  } catch (e) {
    console.error(e);
    toast("Couldn't save the backup");
  }
}

const plurals: [Table, string][] = [
  ['brew', 'Brews'],
  ['review', 'Reviews'],
  ['beans', 'Beans'],
  ['coffee', 'Coffees'],
  ['roaster', 'Roasters'],
  ['method', 'Methods'],
  ['dialin', 'Dial-ins'],
  ['equipment', 'Equipment'],
  ['tag', 'Tags'],
];

/** What's in a backup file, and the two ways to bring it in. */
function ImportSheet(props: { name: string; backup: Backup }) {
  const live = props.backup.records.filter((r) => r.deletedAt === null);
  const counts = plurals.map(([t, label]) => ({ label, n: live.filter((r) => r.table === t).length })).filter((c) => c.n);
  const trashed = props.backup.records.length - live.length;
  // Read once: the sheet describes this device as it is now.
  const plan = untrack(() => planMerge(props.backup));
  const changes = plan.added + plan.updated + plan.write.revisions.length;

  const run = async (work: () => Promise<void>, done: string) => {
    try {
      await work();
      closeAllSheets();
      toast(done);
    } catch (e) {
      console.error(e);
      toast("Couldn't import that file");
    }
  };
  const merge = () => run(() => mergeBackup(plan), `Merged: ${plan.added} added, ${plan.updated} updated`);
  const replace = async () => {
    const ok = await confirmDialog({
      title: 'Replace everything on this device?',
      message: 'This device becomes an exact copy of the file. Anything here that is not in the file is gone for good, so export a backup first if you might want it back.',
      confirm: 'Replace everything',
      danger: true,
    });
    if (ok) await run(() => replaceWithBackup(props.backup), 'Replaced with the backup');
  };

  return (
    <Sheet title="Import" compact>
      <div class="card">
        <strong class="file-name">{props.name}</strong>
        <span class="muted">
          {props.backup.exportedAt ? `Backup made ${fmtDateTime(props.backup.exportedAt)}` : 'Not made by Export: no date or history'}
        </span>
      </div>
      <Show when={props.backup.records.length} fallback={<Notice kind="info">This file has no records in it.</Notice>}>
        <dl class="facts">
          <For each={counts}>
            {(c) => (
              <div>
                <dt>{c.label}</dt>
                <dd>{c.n}</dd>
              </div>
            )}
          </For>
          <Show when={trashed}>
            <div>
              <dt>In the Trash</dt>
              <dd>{trashed}</dd>
            </div>
          </Show>
        </dl>
      </Show>

      <Section title="Merge">
        <p class="field-hint">
          Adds what this device doesn't have, including every earlier version of each record. Where both have a record, the most recent version becomes the current one; the others stay in its History.
        </p>
        <Show when={changes} fallback={<Notice kind="info">Everything in this file is already on this device.</Notice>}>
          <dl class="facts">
            <div>
              <dt>New here</dt>
              <dd>{plan.added}</dd>
            </div>
            <div>
              <dt>Newer in the file</dt>
              <dd>{plan.updated}</dd>
            </div>
            <div>
              <dt>Newer here (kept)</dt>
              <dd>{plan.kept}</dd>
            </div>
            <div>
              <dt>Identical</dt>
              <dd>{plan.same}</dd>
            </div>
            <Show when={plan.reused}>
              <div>
                <dt>Already here under the same name</dt>
                <dd>{plan.reused}</dd>
              </div>
            </Show>
          </dl>
          <button type="button" class="btn primary block lg" onClick={merge}>
            Merge into this device
          </button>
        </Show>
      </Section>

      <Section title="Replace">
        <p class="field-hint">Makes this device an exact copy of the file, history and Trash included. Everything else here is erased.</p>
        <button type="button" class="btn danger block" onClick={replace}>
          Replace everything on this device
        </button>
      </Section>
    </Sheet>
  );
}

/** Read the file the user picked, then show what importing it would do. */
async function importFile(input: HTMLInputElement) {
  const file = input.files?.[0];
  input.value = ''; // so the same file can be picked again
  if (!file) return;
  try {
    const backup = parseBackup(await file.text());
    openSheet(() => <ImportSheet name={file.name} backup={backup} />);
  } catch {
    toast("That isn't a Bhinzi backup file");
  }
}

export function Settings() {
  let picker!: HTMLInputElement;
  return (
    <Page title="Settings">
      <Section title="Units">
        <div class="card">
          <p class="field-hint">Each kind of measurement has its own unit, so a bag can be in ounces while a dose is in grams.</p>
          <UnitChoice kind="bag" label="Bag of beans" options={weightUnits} />
          <UnitChoice kind="dose" label="Coffee dose" options={weightUnits} />
          <UnitChoice kind="water" label="Brew water" options={weightUnits} />
          <UnitChoice kind="kettle" label="Kettle capacity" options={volumeUnits} />
          <UnitChoice kind="temp" label="Water temperature" options={tempUnits} />
          <UnitChoice kind="brewer" label="Brewer capacity" options={volumeUnits} />
        </div>
      </Section>

      <Section title="Low stock">
        <div class="card">
          <Choice
            label="Warn me when a bag runs low, by"
            value={prefs().lowStockBy ?? 'weight'}
            options={[
              { value: 'weight', label: 'Weight left' },
              { value: 'doses', label: 'Doses left' },
            ]}
            onChange={(v) => v && setPrefs({ lowStockBy: v })}
          />
          <Show
            when={prefs().lowStockBy === 'doses'}
            fallback={
              <div class="grid2 end">
                <NumField
                  label="Warn below"
                  kind="bag"
                  unit={prefs().lowStockUnit}
                  placeholder="Off"
                  value={prefs().lowStock}
                  onChange={(v) => setPrefs({ lowStock: v })}
                />
                <Choice
                  value={prefs().lowStockUnit}
                  options={[
                    { value: 'g', label: 'g' },
                    { value: 'oz', label: 'oz' },
                  ]}
                  onChange={(v) => v && setPrefs({ lowStockUnit: v as Prefs['lowStockUnit'] })}
                />
              </div>
            }
          >
            <NumField
              label="Warn when fewer than"
              suffix="doses left"
              placeholder="Off"
              value={prefs().lowStockDoses ?? null}
              onChange={(v) => setPrefs({ lowStockDoses: v })}
              hint="A dose is what your next brew of that coffee would use: the dial-in of the method you last brewed it with. A coffee with no dial-in yet gets no warning."
            />
          </Show>
        </div>
      </Section>

      <Section title="Data">
        <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(e) => void importFile(e.currentTarget)} />
        <Rows>
          <Row icon="export" title="Export a backup" sub="Everything on this device in one file, history and Trash included" onClick={exportToFile} />
          <Row
            icon="import"
            title="Import a backup"
            sub="Merge it into this device, or replace everything with it"
            onClick={() => picker.click()}
          />
          <Row
            icon="trash"
            href="/trash"
            title="Trash"
            sub="Restore deleted items, or remove them for good"
            badge={deleted().length ? String(deleted().length) : undefined}
          />
        </Rows>
      </Section>
    </Page>
  );
}

export function Trash() {
  return (
    <Page title="Trash" back="/settings">
      <Show
        when={deleted().length}
        fallback={<Empty icon="trash" title="The Trash is empty" text="Anything you delete lands here first, with its full history." />}
      >
        <div class="rows">
          <For each={deleted()}>
            {(r) => (
              <div class="row static">
                <span class="row-text">
                  <span class="row-title">{recordLabel(r)}</span>
                  <span class="row-sub">
                    {kindName(r)} · {fmtDateTime(r.deletedAt!)}
                  </span>
                </span>
                <button
                  type="button"
                  class="btn sm"
                  onClick={() => {
                    restore(r.id);
                    toast(`${kindName(r)} restored`);
                  }}
                >
                  <Icon name="restore" size={16} /> Restore
                </button>
                <button
                  type="button"
                  class="btn sm danger icon-only"
                  aria-label={`Permanently delete ${recordLabel(r)}`}
                  onClick={async () => {
                    const ok = await confirmDialog({
                      title: 'Delete permanently?',
                      message: `“${recordLabel(r)}” and its history will be gone for good.`,
                      confirm: 'Delete permanently',
                      danger: true,
                    });
                    if (ok) purge(r.id);
                  }}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            )}
          </For>
        </div>
      </Show>
    </Page>
  );
}
