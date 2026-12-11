// Forms for Roaster, Coffee, Beans, Equipment and Tag.
import { For, Show } from 'solid-js';
import { all, clone, create, get, save } from '../db/store';
import type { Base, Beans, Coffee, Equipment, EquipmentType, Roaster, Tag, TagKind } from '../db/types';
import {
  coffeeTitle,
  currentDialIns,
  daysSinceRoast,
  fmt,
  isLow,
  prefs,
  brewed,
  dosesLeft,
  nextDose,
  remaining,
  round,
  tagKinds,
  tagsOf,
  tagUsage,
  toDisplay,
} from '../domain';
import { Icon } from '../ui/icons';
import {
  Choice,
  Empty,
  ListInput,
  Meter,
  NumField,
  pull,
  Row,
  Rows,
  Section,
  TagInput,
  TextField,
  useDraft,
} from '../ui/kit';
import { openSheet, Sheet } from '../ui/overlay';
import { openForm, registerForm } from './registry';
import { RecordActions, RefField, TrashedNotice } from './shared';

type Fields<T> = Omit<T, keyof Base>;

// ---------- Roaster ----------

registerForm('roaster', (props) => {
  const rec = () => get('roaster', props.id);
  const { d, set, dirty } = useDraft<Fields<Roaster>>(() => {
    const r = rec();
    return r ? clone(r) : { name: '', website: '', location: '' };
  });
  const onSave = () => {
    const saved = props.id ? save(clone(d) as Roaster) : create('roaster', clone(d));
    props.onSaved?.(saved);
    props.close();
  };
  return (
    <Sheet title={props.id ? 'Roaster' : 'New roaster'} onSave={onSave} canSave={!!d.name.trim()} dirty={dirty()}>
      <TrashedNotice rec={rec()} />
      <TextField label="Name" autofocus={!props.id} value={d.name} onInput={(v) => set((x) => void (x.name = v))} />
      <TextField
        label="Location"
        placeholder="City, State"
        value={d.location}
        onInput={(v) => set((x) => void (x.location = v))}
      />
      <TextField
        label="Website"
        type="url"
        placeholder="https://"
        value={d.website}
        onInput={(v) => set((x) => void (x.website = v))}
      />
      <Show when={props.id}>
        <RecordActions id={props.id!} name="Roaster" close={props.close} />
      </Show>
    </Sheet>
  );
});

// ---------- Coffee ----------

registerForm('coffee', (props) => {
  const rec = () => get('coffee', props.id);
  const { d, set, dirty } = useDraft<Fields<Coffee>>(() => {
    const c = rec();
    return c
      ? clone(c)
      : { roasterId: '', origin: '', estate: '', process: '', roastLevel: '', tagIds: [], url: '' };
  });
  const onSave = () => {
    const saved = props.id ? save(clone(d) as Coffee) : create('coffee', clone(d));
    props.onSaved?.(saved);
    props.close();
  };
  const dialIns = () => currentDialIns().filter((x) => x.coffeeId === props.id);
  return (
    <Sheet
      title={props.id ? 'Coffee' : 'New coffee'}
      onSave={onSave}
      canSave={!!(d.origin.trim() || d.estate.trim() || d.roasterId)}
      dirty={dirty()}
    >
      <TrashedNotice rec={rec()} />
      <RefField kind="roaster" label="Roaster" optional value={d.roasterId} onChange={(id) => set((x) => void (x.roasterId = id))} />
      <div class="grid2">
        <TextField label="Origin" placeholder="Ethiopia" value={d.origin} onInput={(v) => set((x) => void (x.origin = v))} />
        <TextField label="Estate" placeholder="Gedeb" value={d.estate} onInput={(v) => set((x) => void (x.estate = v))} />
      </div>
      <TextField label="Process" placeholder="Washed" value={d.process} onInput={(v) => set((x) => void (x.process = v))} />
      <Choice
        label="Roast level"
        optional
        value={d.roastLevel}
        options={[
          { value: 'light', label: 'Light' },
          { value: 'medium', label: 'Medium' },
          { value: 'dark', label: 'Dark' },
        ]}
        onChange={(v) => set((x) => void (x.roastLevel = v))}
      />
      <TagInput
        kind="tasting"
        ids={d.tagIds}
        onAdd={(id) => set((x) => void x.tagIds.push(id))}
        onRemove={(id) => set((x) => pull(x.tagIds, id))}
        onManage={() => openTagManager('tasting')}
      />
      <TextField
        label="Product page"
        type="url"
        placeholder="https://"
        value={d.url}
        onInput={(v) => set((x) => void (x.url = v))}
      />
      <Show when={props.id}>
        <Show when={dialIns().length}>
          <Section title="Dial-ins">
            <Rows>
              <For each={dialIns()}>
                {(x) => (
                  <Row
                    title={get('method', x.methodId)?.name ?? 'Deleted method'}
                    sub={`Version ${x.version}`}
                    onClick={() => openForm('dialin', { id: x.id })}
                  />
                )}
              </For>
            </Rows>
          </Section>
        </Show>
        <RecordActions id={props.id!} name="Coffee" close={props.close} />
      </Show>
    </Sheet>
  );
});

// ---------- Beans ----------

/** After a new bag is saved: brew it now, or set up a method first. */
function AfterBeans(props: { beansId: string; close: () => void }) {
  const hasMethods = () => all('method').length > 0;
  const brew = (methodId?: string) => {
    props.close();
    openForm('brew', { preset: { beansId: props.beansId, methodId } });
  };
  return (
    <Sheet title="Beans added" compact>
      <p class="lede">
        {coffeeTitle(get('coffee', get('beans', props.beansId)?.coffeeId))} is on your shelf. What next?
      </p>
      <Show when={hasMethods()}>
        <button type="button" class="btn primary block lg" onClick={() => brew()}>
          <Icon name="cup" size={20} /> Start a brew
        </button>
      </Show>
      <button
        type="button"
        class={['btn', 'block', 'lg', { primary: !hasMethods() }]}
        onClick={() => openForm('method', { onSaved: (m) => brew(m.id) })}
      >
        <Icon name="plus" size={20} /> Add a new method
      </button>
      <button type="button" class="btn text block" onClick={() => props.close()}>
        Not now
      </button>
    </Sheet>
  );
}

registerForm('beans', (props) => {
  const rec = () => get('beans', props.id);
  const { d, set, dirty } = useDraft<Fields<Beans>>(() => {
    const b = rec();
    return b
      ? clone(b)
      : { coffeeId: props.preset?.coffeeId ?? '', roastDate: '', purchaseDate: '', qty: 0, qtyUnit: prefs().bag };
  });
  // What's left is derived; correcting it records how much went unlogged.
  const logged = () => (props.id ? brewed(props.id) : 0);
  const left = () => Math.max(0, d.qty - logged() - (d.usedElsewhere ?? 0));
  const setLeft = (v: number | null) =>
    set((x) => {
      const gone = v === null ? 0 : x.qty - logged() - Math.max(0, v);
      // Rounding in the field's unit shouldn't leave a stray fraction of a gram: an amount too
      // small to show in that unit (ounces round more coarsely than grams) counts as none.
      x.usedElsewhere = round(toDisplay('bag', gone, x.qtyUnit), x.qtyUnit) === 0 ? 0 : gone;
    });
  const onSave = () => {
    const saved = props.id ? save(clone(d) as Beans) : create('beans', clone(d));
    props.close();
    if (props.onSaved) props.onSaved(saved);
    else if (!props.id) openSheet((close) => <AfterBeans beansId={saved.id} close={close} />);
  };
  return (
    <Sheet title={props.id ? 'Beans' : 'New beans'} onSave={onSave} canSave={!!d.coffeeId && d.qty > 0} dirty={dirty()}>
      <TrashedNotice rec={rec()} />
      <Show when={rec()}>
        {(b) => (
          <div class="card stock">
            <div class="stock-line">
              <strong>{fmt('bag', remaining(b()), b().qtyUnit)}</strong>
              <span class="muted">of {fmt('bag', b().qty, b().qtyUnit)} left</span>
              <Show when={isLow(b())}>
                <span class="badge warn">Low</span>
              </Show>
              <Show when={daysSinceRoast(b()) !== null}>
                <span class="muted push">Day {daysSinceRoast(b())}</span>
              </Show>
            </div>
            <Meter value={remaining(b())} max={b().qty} low={isLow(b())} />
            <Show when={dosesLeft(b()) !== null}>
              <span class="muted stock-doses">
                {dosesLeft(b()) === 1 ? '1 dose' : `${dosesLeft(b())} doses`} left at {fmt('dose', nextDose(b())!)} each
              </span>
            </Show>
            <button
              type="button"
              class="btn primary block"
              onClick={() => {
                props.close();
                openForm('brew', { preset: { beansId: b().id } });
              }}
            >
              <Icon name="cup" size={18} /> Brew with these beans
            </button>
          </div>
        )}
      </Show>
      <RefField kind="coffee" label="Coffee" value={d.coffeeId} onChange={(id) => set((x) => void (x.coffeeId = id))} />
      <div class="grid2">
        <TextField label="Roast date" type="date" value={d.roastDate} onInput={(v) => set((x) => void (x.roastDate = v))} />
        <TextField
          label="Purchase date"
          type="date"
          value={d.purchaseDate}
          onInput={(v) => set((x) => void (x.purchaseDate = v))}
        />
      </div>
      <div class="grid2 end">
        <NumField
          label="Bag weight"
          kind="bag"
          unit={d.qtyUnit}
          value={d.qty || null}
          onChange={(v) => set((x) => void (x.qty = v ?? 0))}
        />
        <Choice
          value={d.qtyUnit}
          options={[
            { value: 'g', label: 'g' },
            { value: 'oz', label: 'oz' },
          ]}
          onChange={(v) => v && set((x) => void (x.qtyUnit = v))}
        />
      </div>
      <Show when={d.qty > 0}>
        <NumField
          label="Left in the bag"
          kind="bag"
          unit={d.qtyUnit}
          value={left()}
          onChange={setLeft}
          hint="Counts down as you brew. If some went unlogged, type what's really left."
        />
      </Show>
      <Show when={props.id}>
        <RecordActions id={props.id!} name="Beans" close={props.close} />
      </Show>
    </Sheet>
  );
});

// ---------- Equipment ----------

export const equipmentTypes: { value: EquipmentType; label: string; plural: string }[] = [
  { value: 'brewer', label: 'Brewer', plural: 'Brewers' },
  { value: 'grinder', label: 'Grinder', plural: 'Grinders' },
  { value: 'kettle', label: 'Kettle', plural: 'Kettles' },
  { value: 'scale', label: 'Scale', plural: 'Scales' },
];

const typeLabel = (t: EquipmentType) => equipmentTypes.find((x) => x.value === t)!.label;

registerForm('equipment', (props) => {
  const rec = () => get('equipment', props.id);
  const { d, set, dirty } = useDraft<Fields<Equipment>>(() => {
    const e = rec();
    return e
      ? clone(e)
      : {
          type: props.preset?.type ?? 'brewer',
          make: '',
          model: '',
          purchaseDate: '',
          filterTypes: [],
          maxCapacity: null,
          grindMin: null,
          grindMax: null,
        };
  });
  // The type is fixed once saved, and when a picker asked for a specific one.
  const typeLocked = () => !!props.id || !!props.preset?.lockType;
  const onSave = () => {
    const saved = props.id ? save(clone(d) as Equipment) : create('equipment', clone(d));
    props.onSaved?.(saved);
    props.close();
  };
  return (
    <Sheet
      title={props.id ? typeLabel(d.type) : `New ${typeLocked() ? typeLabel(d.type).toLowerCase() : 'equipment'}`}
      onSave={onSave}
      canSave={!!(d.make.trim() || d.model.trim())}
      dirty={dirty()}
    >
      <TrashedNotice rec={rec()} />
      <Show when={!typeLocked()}>
        <Choice label="Type" value={d.type} options={equipmentTypes} onChange={(v) => v && set((x) => void (x.type = v))} />
      </Show>
      <div class="grid2">
        <TextField label="Make" autofocus={!props.id} value={d.make} onInput={(v) => set((x) => void (x.make = v))} />
        <TextField label="Model" value={d.model} onInput={(v) => set((x) => void (x.model = v))} />
      </div>
      <TextField
        label="Purchase date"
        type="date"
        value={d.purchaseDate}
        onInput={(v) => set((x) => void (x.purchaseDate = v))}
      />
      <Show when={d.type === 'brewer' || d.type === 'kettle'}>
        <NumField
          label="Max capacity"
          kind={d.type === 'kettle' ? 'kettle' : 'brewer'}
          hint={
            d.type === 'brewer'
              ? "You'll be warned before a brew needs more water than this holds."
              : "You'll be warned before a brew needs more water than this can pour."
          }
          value={d.maxCapacity}
          onChange={(v) => set((x) => void (x.maxCapacity = v))}
        />
      </Show>
      <Show when={d.type === 'grinder'}>
        <div class="grid2">
          <NumField label="Finest setting" value={d.grindMin} onChange={(v) => set((x) => void (x.grindMin = v))} />
          <NumField label="Coarsest setting" value={d.grindMax} onChange={(v) => set((x) => void (x.grindMax = v))} />
        </div>
      </Show>
      <Show when={d.type === 'brewer'}>
        <ListInput
          label="Filter types"
          placeholder="Paper"
          hint="The filters you use with this brewer. You pick one of them in each method."
          items={d.filterTypes}
          onAdd={(item) => set((x) => void x.filterTypes.push(item))}
          onRemove={(item) => set((x) => pull(x.filterTypes, item))}
        />
      </Show>
      <Show when={props.id}>
        <RecordActions id={props.id!} name={typeLabel(d.type)} close={props.close} />
      </Show>
    </Sheet>
  );
});

// ---------- Tags ----------

const kindOptions = (Object.keys(tagKinds) as TagKind[]).map((k) => ({ value: k, label: tagKinds[k].title }));

registerForm('tag', (props) => {
  const rec = () => get('tag', props.id);
  const { d, set, dirty } = useDraft<Fields<Tag>>(() => {
    const t = rec();
    return t ? clone(t) : { kind: props.preset?.kind ?? 'tasting', name: '' };
  });
  const kindLocked = () => !!props.id || !!props.preset?.kind;
  const duplicate = () =>
    tagsOf(d.kind).some((t) => t.id !== props.id && t.name.toLowerCase() === d.name.trim().toLowerCase());
  const onSave = () => {
    const fields = { ...clone(d), name: d.name.trim() };
    const saved = props.id ? save(fields as Tag) : create('tag', fields);
    props.onSaved?.(saved);
    props.close();
  };
  const usage = () => {
    const t = rec();
    if (!t) return '';
    const n = tagUsage(t);
    const noun = t.kind === 'tasting' ? (n === 1 ? 'coffee' : 'coffees') : n === 1 ? 'review' : 'reviews';
    return n ? `Used on ${n} ${noun}. Deleting it removes it from ${n === 1 ? 'that one' : 'all of them'}.` : 'Not used yet.';
  };
  return (
    <Sheet
      title={props.id ? tagKinds[d.kind].one.replace(/^./, (c) => c.toUpperCase()) : `New ${kindLocked() ? tagKinds[d.kind].one : 'tag'}`}
      onSave={onSave}
      canSave={!!d.name.trim() && !duplicate()}
      dirty={dirty()}
    >
      <TrashedNotice rec={rec()} />
      <Show when={!kindLocked()}>
        <Choice
          label="Kind"
          value={d.kind}
          options={kindOptions}
          hint={`${tagKinds[d.kind].where}.`}
          onChange={(v) => v && set((x) => void (x.kind = v))}
        />
      </Show>
      <TextField
        label="Name"
        autofocus={!props.id}
        value={d.name}
        hint={duplicate() ? `There's already a ${tagKinds[d.kind].one} with this name.` : usage()}
        onInput={(v) => set((x) => void (x.name = v))}
      />
      <Show when={props.id}>
        <RecordActions id={props.id!} name={tagKinds[d.kind].one.replace(/^./, (c) => c.toUpperCase())} close={props.close} />
      </Show>
    </Sheet>
  );
});

export function TagList(props: { kind: TagKind }) {
  return (
    <Show
      when={tagsOf(props.kind).length}
      fallback={
        <Empty
          icon="tag"
          title={`No ${tagKinds[props.kind].title.toLowerCase()} yet`}
          text={`${tagKinds[props.kind].where}. Add them here, or as you type in the form.`}
        />
      }
    >
      <Rows>
        <For each={tagsOf(props.kind)}>
          {(t) => (
            <Row
              icon="tag"
              tone={props.kind}
              title={t.name}
              sub={tagUsage(t) ? `Used ${tagUsage(t)}×` : 'Not used yet'}
              onClick={() => openForm('tag', { id: t.id })}
            />
          )}
        </For>
      </Rows>
    </Show>
  );
}

/** Rename or delete the tags of one kind, without leaving the form you're in. */
export function openTagManager(kind: TagKind) {
  openSheet(() => (
    <Sheet title={tagKinds[kind].title} compact>
      <p class="lede">{tagKinds[kind].where}. Tap one to rename or delete it.</p>
      <TagList kind={kind} />
      <button type="button" class="btn block" onClick={() => openForm('tag', { preset: { kind } })}>
        <Icon name="plus" size={18} /> New {tagKinds[kind].one}
      </button>
    </Sheet>
  ));
}
