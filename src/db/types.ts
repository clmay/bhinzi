// Canonical units in storage: grams (coffee, water), millilitres (capacity),
// °C (temperature), seconds (durations), 'YYYY-MM-DD' (dates), epoch ms (timestamps).

export type Table =
  | 'roaster'
  | 'coffee'
  | 'beans'
  | 'tag'
  | 'equipment'
  | 'method'
  | 'dialin'
  | 'brew'
  | 'review'
  | 'prefs';

export interface Base {
  id: string;
  table: Table;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Roaster extends Base {
  table: 'roaster';
  name: string;
  website: string;
  location: string;
}

export type RoastLevel = '' | 'light' | 'medium' | 'dark';

export interface Coffee extends Base {
  table: 'coffee';
  roasterId: string;
  origin: string;
  estate: string;
  process: string;
  roastLevel: RoastLevel;
  tagIds: string[]; // tasting notes
  url: string;
}

export type TagKind = 'tasting' | 'review';

/**
 * A tag. Tasting notes describe a Coffee; review tags describe a Brew.
 * The two kinds are separate lists and never mix.
 */
export interface Tag extends Base {
  table: 'tag';
  kind: TagKind;
  name: string;
}

export type WeightUnit = 'g' | 'oz';
export type VolumeUnit = 'ml' | 'l' | 'floz';
export type TempUnit = 'C' | 'F';

/** One bag. */
export interface Beans extends Base {
  table: 'beans';
  coffeeId: string;
  roastDate: string;
  purchaseDate: string;
  qty: number; // grams, as bought
  qtyUnit: WeightUnit; // the unit it was entered in
  /** Grams gone without a brew logged here: set by correcting what's left in the bag. */
  usedElsewhere?: number;
}

export type EquipmentType = 'scale' | 'kettle' | 'grinder' | 'brewer';

export interface Equipment extends Base {
  table: 'equipment';
  type: EquipmentType;
  make: string;
  model: string;
  purchaseDate: string;
  filterTypes: string[]; // brewer
  maxCapacity: number | null; // brewer, kettle (ml)
  grindMin: number | null; // grinder
  grindMax: number | null; // grinder
}

/** Technique: the fixed structure of one step. */
export interface Step {
  name: string;
  instructions: string;
  /** Water comes from the kettle (counts toward kettle capacity). */
  kettle: boolean;
  /**
   * Happens after the brewer is emptied (outside totals and capacity warnings). Its water is a
   * top-up: the value is the total to reach in the cup, and the amount to add is worked out
   * from the estimated yield.
   */
  postBrew: boolean;
}

/** Free variables of one step. */
export interface StepValues {
  water: number | null; // grams added in this step; for a post-brew step, the total to reach in the cup
  duration: number | null; // seconds
}

/** Free variables: live in a Method's starting values and in Dial-ins. */
export interface Values {
  dose: number;
  temp: number;
  grind: number | null;
  filter: string;
  steps: StepValues[];
}

export interface Overrides {
  dose?: number;
  temp?: number;
  grind?: number | null;
  filter?: string;
  steps?: Record<number, Partial<StepValues>>;
}

export interface Method extends Base {
  table: 'method';
  name: string;
  kettleId: string;
  grinderId: string;
  brewerId: string;
  steps: Step[];
  values: Values; // starting values
}

export interface Stage {
  name: string;
  fromDay: number;
  toDay: number | null; // null = open-ended
  overrides: Overrides; // only the values that differ
}

/** One version of the values for one Method + one Coffee. */
export interface DialIn extends Base {
  table: 'dialin';
  methodId: string;
  coffeeId: string;
  version: number;
  values: Values;
  stages: Stage[];
}

export type ScaleMode = 'batch' | 'strength';

export interface ActualStep {
  startedAt: number | null;
  endedAt: number | null;
  water: number | null;
}

export interface Brew extends Base {
  table: 'brew';
  beansId: string;
  methodId: string;
  dialInId: string;
  stageIndex: number | null;
  scaleMode: ScaleMode | null;
  /** Snapshot, so later edits never alter history. */
  steps: Step[];
  planned: Values;
  status: 'in_progress' | 'completed' | 'discarded';
  doseOutcome: 'retained' | 'discarded' | null;
  startedAt: number;
  endedAt: number | null;
  actualDose: number;
  actual: ActualStep[];
}

export interface Review extends Base {
  table: 'review';
  brewId: string;
  rating: number; // 0–5
  tagIds: string[]; // review tags
  text: string;
}

export interface Prefs extends Base {
  table: 'prefs';
  // One unit per kind of quantity: a bag can be sold in ounces while doses are weighed in grams.
  bag: WeightUnit; // bag weight, what's left in a bag
  dose: WeightUnit; // coffee dose
  water: WeightUnit; // water added in a step, brew totals
  kettle: VolumeUnit; // kettle capacity
  brewer: VolumeUnit; // brewer capacity
  temp: TempUnit; // water temperature
  /** Which of the two limits below is in force. Missing = 'weight'. */
  lowStockBy?: 'weight' | 'doses';
  lowStock: number | null; // grams
  lowStockUnit: WeightUnit;
  /** Warn when a bag has fewer than this many doses left. */
  lowStockDoses?: number | null;
}

export type AnyRec =
  | Roaster
  | Coffee
  | Tag
  | Beans
  | Equipment
  | Method
  | DialIn
  | Brew
  | Review
  | Prefs;

export type RecOf<T extends Table> = Extract<AnyRec, { table: T }>;

/**
 * One per change, append-only: a snapshot of the whole record as it stood right after the
 * change, and which snapshot the change was made on top of. A record's current state is its
 * newest snapshot. Two devices changing the same record give two snapshots with one parent.
 */
export interface Revision {
  id: string; // UUIDv7: orders revisions by time across devices
  recordId: string;
  table: Table;
  kind: 'edit' | 'undo' | 'rollback';
  /** The revision this change was made on top of; null = the record was created. */
  parent: string | null;
  undoes: string | null;
  state: AnyRec;
  at: number;
}
