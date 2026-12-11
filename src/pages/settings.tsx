import { For, Show } from 'solid-js';
import { deleted, purge, restore } from '../db/store';
import type { AnyRec, Prefs } from '../db/types';
import { fmtDateTime, prefs, recordLabel, setPrefs, tableNames, tagKinds, type UnitKind } from '../domain';
import { Icon } from '../ui/icons';
import { Choice, Empty, NumField, Row, Rows, Section } from '../ui/kit';
import { confirmDialog, toast } from '../ui/overlay';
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
export function Settings() {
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
        <Rows>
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
