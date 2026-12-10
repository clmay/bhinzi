// One way to create or edit any record, from anywhere: openForm(kind, …)
// puts that record's form in a sheet on top of whatever is showing.
import type { JSX } from '@solidjs/web';
import type { AnyRec, EquipmentType, TagKind } from '../db/types';
import { openSheet } from '../ui/overlay';

export interface FormProps<Preset = unknown> {
  /** Edit this record; omit to create one. */
  id?: string;
  /** Starting values for a new record (e.g. the equipment type a picker needs). */
  preset?: Preset;
  /** Called with the saved record, so the opener can select it. */
  onSaved?: (rec: AnyRec) => void;
  close: () => void;
}

export interface Presets {
  roaster: undefined;
  coffee: undefined;
  beans: { coffeeId?: string };
  equipment: { type?: EquipmentType; lockType?: boolean };
  method: { fromId?: string };
  dialin: undefined;
  adjust: { brewId: string };
  tag: { kind?: TagKind };
  brew: { beansId?: string; methodId?: string };
}

export type FormKind = keyof Presets;

const forms: Partial<Record<FormKind, (props: FormProps<any>) => JSX.Element>> = {};

export function registerForm<K extends FormKind>(kind: K, form: (props: FormProps<Presets[K]>) => JSX.Element) {
  forms[kind] = form;
}

export function openForm<K extends FormKind>(
  kind: K,
  opts: { id?: string; preset?: Presets[K]; onSaved?: (rec: AnyRec) => void } = {},
) {
  const Form = forms[kind];
  if (!Form) throw new Error(`No form registered for ${kind}`);
  openSheet((close) => <Form id={opts.id} preset={opts.preset} onSaved={opts.onSaved} close={close} />);
}
