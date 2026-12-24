// The whole database: plain records, mirrored in memory for the UI, kept in IndexedDB.
import { createSignal, createStore, flush } from 'solid-js';
import type { Bag, Cup, Gear, GearKind, Rec, Recipe, Settings } from './model';
import { ageOn, fineOf } from './model';
import { inTweaks, upgrade } from './upgrade';

export interface Disk {
  load(): Promise<Rec[]>;
  put(rec: Rec): void;
  del(id: string): void;
}

const noDisk: Disk = { load: async () => [], put() {}, del() {} };
let disk = noDisk;

const [state, setState] = createStore<{ ready: boolean; error: string; recs: Record<string, Rec> }>({ ready: false, error: '', recs: {} });
/** Source of truth for writes: a store reads back its old value until it is flushed. */
const raw = new Map<string, Rec>();

export const dbReady = () => state.ready;
export const dbError = () => state.error;

/** A deep, plain copy. Read inside a computation, it subscribes to all it copies. */
export const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

const DEFAULTS: Settings = {
  id: 'settings',
  type: 'settings',
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
  temp: 'C',
  bagUnit: 'g',
  spoon: null,
  sound: true,
  facts: true,
  bagId: null,
  recipeId: null,
  grinderId: null,
  kettleId: null,
  lowBy: 'cups',
  lowCups: 3,
  lowWeight: null,
  before: null,
  dials: {},
  live: null,
};

const localDefaults = (): Settings => {
  const us = typeof navigator !== 'undefined' && /-(US|LR|BS|BZ|KY|PW)$/i.test(navigator.language);
  return us ? { ...DEFAULTS, temp: 'F', bagUnit: 'oz' } : DEFAULTS;
};

export async function startDb(open: () => Promise<Disk>) {
  try {
    disk = await open();
    const old = Date.now() - 30 * 86_400_000;
    for (const r of await disk.load()) raw.set(r.id, r);
    for (const bring of [upgrade, inTweaks])
      for (const r of bring([...raw.values()]) as Rec[]) {
        raw.set(r.id, r);
        disk.put(r);
      }
    for (const r of [...raw.values()]) if (r.deletedAt !== null && r.deletedAt < old) drop(r.id);
    mirror((s) => {
      s.recs = Object.fromEntries([...raw].map(([id, r]) => [id, plain(r)]));
      s.ready = true;
    });
    cupList = null;
    flush(() => setCupTick((n) => n + 1));
  } catch (e) {
    console.error(e);
    setState((s) => void (s.error = e instanceof Error ? e.message : String(e)));
  }
}

// Event handlers see their own changes as soon as a write returns.
const mirror = (fn: (s: typeof state) => void) => flush(() => setState(fn as never));

/** Write only what differs, so a record keeps its identity and only readers of what changed re-run. */
function merge(to: any, from: any) {
  if (Array.isArray(to)) to.length > from.length && to.splice(from.length);
  else for (const k of Object.keys(to)) if (!(k in from)) delete to[k];
  for (const k of Object.keys(from)) {
    const a = to[k];
    const b = from[k];
    const both = a && b && typeof a === 'object' && typeof b === 'object';
    if (both && Array.isArray(a) === Array.isArray(b)) merge(a, b);
    else if (a !== b) to[k] = b;
  }
}

function show(id: string) {
  const r = raw.get(id);
  if (!r || r.type === 'cup' || r.type === 'bag' || r.type === 'recipe' || r.type === 'gear') {
    cupList = null;
    setCupTick((n) => n + 1);
  }
  mirror((s) => {
    if (r && s.recs[id]) merge(s.recs[id], plain(r));
    else if (r) s.recs[id] = plain(r);
    else delete s.recs[id];
  });
}

// ---------- Other tabs ----------

const channel = typeof BroadcastChannel !== 'undefined' && typeof window !== 'undefined' ? new BroadcastChannel('bhinzi4') : undefined;
if (channel)
  channel.onmessage = (e: MessageEvent<{ id: string; rec: Rec | null }>) => {
    const { id, rec } = e.data;
    if (rec) raw.set(id, rec);
    else raw.delete(id);
    show(id);
  };

// ---------- Reading ----------

const list = <T extends Rec>(type: T['type']) =>
  Object.values(state.recs).filter((r) => r.type === type && r.deletedAt === null) as T[];

export const settings = (): Settings => {
  const s = state.recs.settings as Settings | undefined;
  if (!s) return localDefaults();
  // "Never" used to be kept as 0 cups.
  return { ...DEFAULTS, ...s, ...(s.lowBy === undefined && s.lowCups === 0 ? { lowBy: 'never', lowCups: 3 } : {}) };
};
export const bags = () => list<Bag>('bag').sort((a, b) => b.createdAt - a.createdAt);
export const recipes = () => list<Recipe>('recipe').sort((a, b) => a.createdAt - b.createdAt);
/**
 * A cup as it reads today: its beans and brewer are looked up, so a corrected name, roaster, or roast date shows
 * everywhere at once. What was brewed stays as recorded, and so do the names once the beans are gone for good.
 */
function upToDate(c: Cup): Cup {
  const b = raw.get(c.bagId ?? '');
  const g = raw.get(c.brewerId ?? '');
  return {
    ...c,
    ...(b?.type === 'bag' ? { coffee: b.name, roaster: b.roaster, hue: b.hue, day: ageOn(b.roasted, c.at) } : {}),
    ...(g?.type === 'gear' ? { method: g.name } : {}),
    ...(raw.get(c.recipeId)?.deletedAt === null ? {} : { recipeId: '' }),
  };
}

/** Before beans or a brewer go for good, their cups note down what they were called. */
function noteDown(id: string) {
  const type = raw.get(id)?.type;
  if (type !== 'bag' && type !== 'recipe' && type !== 'gear') return;
  for (const c of [...raw.values()]) {
    if (c.type !== 'cup' || (c.bagId !== id && c.recipeId !== id && c.brewerId !== id)) continue;
    const now = upToDate(c);
    if (JSON.stringify(now) !== JSON.stringify(c)) put(now, false);
  }
}

/** The bag a cup came from, even one in Recently deleted. */
export const bagOf = (c: Cup): Bag | undefined => {
  const b = c.bagId ? state.recs[c.bagId] : undefined;
  return b?.type === 'bag' ? b : undefined;
};

/** Cups pile up and are mostly added up, so they're read as one list that changes, not thousands of fields that might. */
let cupList: Cup[] | null = null;
const [cupTick, setCupTick] = createSignal(0);
export const cups = (): Cup[] => {
  cupTick();
  return (cupList ??= ([...raw.values()].filter((r) => r.type === 'cup' && r.deletedAt === null) as Cup[]).map(upToDate).sort((a, b) => b.at - a.at));
};
export const gear = (kind?: GearKind) =>
  list<Gear>('gear')
    .filter((g) => !kind || g.kind === kind)
    .sort((a, b) => a.createdAt - b.createdAt);
/** To choose from: names begin with the make. */
export const gearByName = (kind: GearKind) => gear(kind).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
export const trash = () =>
  Object.values(state.recs)
    .filter((r) => r.deletedAt !== null)
    .sort((a, b) => b.deletedAt! - a.deletedAt!);
/** What a backup holds: all but the trash. Cups say what their beans were called, in case those stay behind. */
export const keepsakes = (): Rec[] => [...raw.values()].filter((r) => r.deletedAt === null).map((r) => plain(r.type === 'cup' ? upToDate(r) : r));

export function find<T extends Bag | Recipe | Cup | Gear>(type: T['type'], id: string | null | undefined): T | undefined {
  const r = id ? state.recs[id] : undefined;
  if (!r || r.type !== type || r.deletedAt !== null) return undefined;
  if (r.type !== 'cup') return r as T;
  cupTick();
  return upToDate(plain(r)) as T;
}

/** A record as it is right now, detached from the UI. For event handlers. */
export const current = <T extends Rec>(id: string): T | undefined => {
  const r = raw.get(id);
  return r && (plain(r) as T);
};

// ---------- Writing ----------

/** While set, notes what each record was before it was touched. */
let before: Map<string, Rec | null> | null = null;

export function put(rec: Rec, touch = true) {
  const next = plain(touch ? { ...rec, updatedAt: Date.now() } : rec);
  if (before && !before.has(rec.id)) before.set(rec.id, raw.get(rec.id) ?? null);
  raw.set(rec.id, next);
  show(rec.id);
  disk.put(next);
  channel?.postMessage({ id: rec.id, rec: next });
}

function drop(id: string) {
  noteDown(id);
  if (before && !before.has(id)) before.set(id, raw.get(id) ?? null);
  raw.delete(id);
  show(id);
  disk.del(id);
  channel?.postMessage({ id, rec: null });
}

export function patch<T extends Rec>(id: string, change: Partial<T>) {
  const r = raw.get(id);
  if (r) put({ ...r, ...change } as Rec);
}

export const patchSettings = (change: Partial<Settings>) =>
  put({ ...((raw.get('settings') as Settings | undefined) ?? localDefaults()), ...change });

export const remove = (id: string) => patch(id, { deletedAt: Date.now() });
export const restore = (id: string) => patch(id, { deletedAt: null });

/** Run changes and hand back a way to undo them all. */
export function undoable(fn: () => void): () => void {
  const outer = before;
  const mine: Map<string, Rec | null> = (before = new Map());
  try {
    fn();
  } finally {
    before = outer;
  }
  // Settings hold unrelated choices: take back only the ones this changed.
  const was = mine.get('settings') as Settings | null | undefined;
  const is = raw.get('settings') as Settings | undefined;
  const changed = was && is ? (Object.keys(was) as (keyof Settings)[]).filter((k) => k !== 'updatedAt' && JSON.stringify(was[k]) !== JSON.stringify(is[k])) : [];
  return () => {
    for (const [id, was] of mine) {
      if (id === 'settings' && was) patchSettings(Object.fromEntries(changed.map((k) => [k, (was as Settings)[k]])));
      else if (was) put(was);
      else drop(id);
    }
  };
}

/** Delete these for good, if they're in the trash. */
export function purge(ids: string[]) {
  for (const id of ids) if (raw.get(id)?.deletedAt) drop(id);
}

/** Clear away the sample data, and only that. */
export function eraseSample() {
  const all = [...raw.values()];
  // Gear that something real relies on has become real itself.
  const needed = new Set(all.flatMap((r) => (r.sample ? [] : r.type === 'recipe' ? [r.brewerId, r.grinderId] : r.type === 'cup' ? [r.grinderId, r.brewerId] : [])));
  for (const r of all) {
    if (!r.sample) continue;
    if (r.type === 'gear' && needed.has(r.id)) put({ ...r, sample: undefined });
    else drop(r.id);
  }
  const back = settings().before;
  patchSettings({ ...back, before: null, dials: {} });
}

/** Settings noted before there was a grinder to go with them belong to the only one there is. */
export function adoptGrinds() {
  const mine = [...raw.values()].filter((r) => r.type === 'gear' && r.kind === 'grinder' && r.deletedAt === null && !r.sample) as Gear[];
  if (mine.length !== 1) return;
  const [g] = mine;
  for (const r of [...raw.values()]) {
    if (r.sample) continue;
    if (r.type === 'recipe' && r.grinderId === null && r.grind !== null) put({ ...r, grinderId: g.id });
    if (r.type === 'cup' && r.grinderId === null && r.params.grind !== null) put({ ...r, grinderId: g.id, fine: fineOf(g) });
  }
}
/** Nothing set up yet, or nothing left: the welcome page shows. */
export const isNew = () => state.ready && !settings().live && !recipes().length && !bags().length && !cups().length && !settings().welcomed;
export const hasSample = () => Object.values(state.recs).some((r) => r.sample);

export function eraseAll() {
  for (const id of [...raw.keys()]) drop(id);
}

let last = 0;
/** Fields every new record starts with. Ids sort by time. */
export function fresh() {
  const now = Date.now();
  last = Math.max(now, last + 1);
  const hex = last.toString(16).padStart(12, '0');
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('');
  const id = `${hex.slice(0, 8)}-${hex.slice(8)}-7${rand.slice(0, 3)}-8${rand.slice(3, 6)}-${rand.slice(6, 18)}`;
  return { id, createdAt: last, updatedAt: last, deletedAt: null };
}

// ---------- IndexedDB ----------

const wait = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

/** The first time the app opens, it takes a copy of what prototype 3 kept in this browser. That one is left as it was. */
async function moveIn(name: string, db: IDBDatabase) {
  const flag = `${name}:moved-in`;
  try {
    if (localStorage.getItem(flag)) return;
    localStorage.setItem(flag, '1');
    const names = (await indexedDB.databases?.())?.map((d) => d.name) ?? [];
    if (!names.includes('bhinzi3') || (await wait(db.transaction('records').objectStore('records').count()))) return;
    const old = await wait(indexedDB.open('bhinzi3'));
    const rows = (await wait(old.transaction('records').objectStore('records').getAll())) as Rec[];
    old.close();
    const t = db.transaction('records', 'readwrite');
    // A brew that's running over there stays over there.
    for (const r of rows) t.objectStore('records').put(r.type === 'settings' ? { ...r, live: null } : r);
    await new Promise<void>((ok, no) => {
      t.oncomplete = () => ok();
      t.onabort = () => no(t.error);
    });
  } catch (e) {
    console.warn('Nothing brought over from prototype 3', e);
  }
}

/** The name goes back to the fourth prototype, whose data this is. */
export async function openDisk(name = 'bhinzi4'): Promise<Disk> {
  const connect = () => {
    const open = indexedDB.open(name, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('records', { keyPath: 'id' });
    return wait(open);
  };
  let db = await connect();
  await moveIn(name, db);
  // IndexedDB commits a moment later, so a write made just before the app closes could be lost.
  // Each is noted in localStorage first, crossed off once committed, and replayed at the next start.
  const PRE = `${name}:pending:`;
  const write = (id: string, rec: Rec | null) => {
    const key = PRE + id;
    const value = rec ? JSON.stringify(rec) : '';
    try {
      localStorage.setItem(key, value);
    } catch {
      /* full or blocked: IndexedDB alone still works */
    }
    const commit = () => {
      const t = db.transaction('records', 'readwrite');
      if (rec) t.objectStore('records').put(rec);
      else t.objectStore('records').delete(id);
      t.oncomplete = () => {
        if (localStorage.getItem(key) === value) localStorage.removeItem(key);
      };
      t.onabort = () => console.error('Could not save', t.error);
    };
    try {
      commit();
    } catch {
      // Phones can drop the connection while the app is in the background. The note above is safe meanwhile.
      connect()
        .then((again) => {
          db = again;
          commit();
        })
        .catch((e) => console.error('Could not save', e));
    }
  };
  return {
    async load() {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith(PRE));
      if (keys.length) {
        const t = db.transaction('records', 'readwrite');
        for (const k of keys) {
          const v = localStorage.getItem(k);
          if (v) t.objectStore('records').put(JSON.parse(v));
          else t.objectStore('records').delete(k.slice(PRE.length));
        }
        await new Promise<void>((ok, no) => {
          t.oncomplete = () => ok();
          t.onabort = () => no(t.error);
        });
        for (const k of keys) localStorage.removeItem(k);
      }
      return wait(db.transaction('records').objectStore('records').getAll()) as Promise<Rec[]>;
    },
    put: (rec) => write(rec.id, rec),
    del: (id) => write(id, null),
  };
}
