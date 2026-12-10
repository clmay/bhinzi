import { For, Show } from 'solid-js';
import { deleted, purge, restore } from '../db/store';
import type { AnyRec, Prefs } from '../db/types';
import { fmtDateTime, prefs, recordLabel, setPrefs, tableNames, tagKinds } from '../domain';
import { Icon } from '../ui/icons';
import { Choice, Empty, NumField, Row, Rows, Section } from '../ui/kit';
import { confirmDialog, toast } from '../ui/overlay';
import { Page } from './page';

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
/** What kind of thing a record is, e.g. "Beans" or "Tasting note". */
const kindName = (r: AnyRec) => (r.table === 'tag' ? capital(tagKinds[r.kind].one) : tableNames[r.table]);

export function Settings() {
  return (
    <Page title="Settings">
      <Section title="Units">
        <div class="card">
          <Choice
            label="Weight"
            value={prefs().weight}
            options={[
              { value: 'g', label: 'Grams' },
              { value: 'oz', label: 'Ounces' },
            ]}
            onChange={(v) => v && setPrefs({ weight: v as Prefs['weight'] })}
          />
          <Choice
            label="Volume"
            value={prefs().volume}
            options={[
              { value: 'ml', label: 'Millilitres' },
              { value: 'floz', label: 'Fluid ounces' },
            ]}
            onChange={(v) => v && setPrefs({ volume: v as Prefs['volume'] })}
          />
          <Choice
            label="Temperature"
            value={prefs().temp}
            options={[
              { value: 'C', label: 'Celsius' },
              { value: 'F', label: 'Fahrenheit' },
            ]}
            onChange={(v) => v && setPrefs({ temp: v as Prefs['temp'] })}
          />
        </div>
      </Section>

      <Section title="Low stock">
        <div class="card">
          <div class="grid2 end">
            <NumField
              label="Warn me when beans run below"
              kind="weight"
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
