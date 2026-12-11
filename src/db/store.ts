import { createStore, flush } from 'solid-js';
import { memoryPersistence, type Persistence } from './idb';
import type { AnyRec, Base, RecOf, Revision, Table } from './types';
import { uuidv7 } from './uuid';

// The UI reads and writes only this local database. Every change also appends
// a revision (a snapshot of the record after the change); undo and rollback are
// themselves new changes, so history is never rewritten and a future sync layer
// can ship records and revisions as plain rows.

interface State {
  ready: boolean;
  records: Record<string, AnyRec>;
  revisions: Revision[];
}

// Reactive mirror, read by the UI.
const [state, setState] = createStore<State>({ ready: false, records: {}, revisions: [] });
// Plain source of truth for write logic. Solid stages store writes, so a write
// must never depend on reading the mirror back.
const raw = new Map<string, AnyRec>();
/** Each record's newest revision: the one the next change is made on top of. */
const heads = new Map<string, string>();
function findHeads(revisions: Revision[]) {
  heads.clear();
  for (const r of revisions) if (r.id > (heads.get(r.recordId) ?? '')) heads.set(r.recordId, r.id);
}
let persistence: Persistence = memoryPersistence();

/** A tag is only a name that exists or doesn't, so tags keep no history: no revisions, no undo. */
export const unversioned = (table: Table) => table === 'tag';

/**
 * Deep, plain copy. Reads through store proxies at any depth, so inside a
 * computation it also subscribes to every value it copies.
 */
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export const dbReady = () => state.ready;

export async function initDb(p: Persistence) {
  persistence = p;
  const data = await p.load();
  raw.clear();
  for (const r of data.records) raw.set(r.id, r);
  const old = new Set(data.revisions.filter((r) => 'prev' in r).map((r) => r.id));
  const kept = upgradeRevisions(data.records, data.revisions).sort((a, b) => (a.id < b.id ? -1 : 1));
  // Revisions stored for tags before tags stopped keeping history.
  for (const r of kept) if (unversioned(r.table)) p.del('revisions', r.id);
  const revisions = kept.filter((r) => !unversioned(r.table));
  if (old.size) {
    // Store the upgraded rows, and drop the ones that couldn't be upgraded so they aren't retried on every start.
    const upgraded = revisions.filter((r) => old.has(r.id));
    if (upgraded.length) await p.batch({ clear: false, records: [], revisions: upgraded });
    for (const r of upgraded) old.delete(r.id);
    for (const id of old) p.del('revisions', id);
  }
  findHeads(revisions);
  setState((s) => {
    s.records = Object.fromEntries(data.records.map((r) => [r.id, clone(r)]));
    s.revisions = revisions;
    s.ready = true;
  });
}

/**
 * Revisions used to hold the record as it was *before* a change. Rewrites those as snapshots
 * of the record after the change, each pointing at the one before it. Anything else passes through.
 */
export function upgradeRevisions(records: AnyRec[], revisions: Revision[]): Revision[] {
  type Old = Omit<Revision, 'parent' | 'state'> & { prev: AnyRec | null };
  const isOld = (r: Old | Revision): r is Old => 'prev' in r;
  if (!revisions.some(isOld)) return revisions;
  const current = new Map(records.map((r) => [r.id, r]));
  const lines = new Map<string, (Old | Revision)[]>();
  for (const r of revisions as (Old | Revision)[]) lines.set(r.recordId, [...(lines.get(r.recordId) ?? []), r]);
  const out: Revision[] = [];
  for (const line of lines.values()) {
    line.sort((a, b) => (a.id < b.id ? -1 : 1));
    line.forEach((row, i) => {
      // Rows already in the new shape hold their own snapshot: never rebuild it.
      if (!isOld(row)) return void out.push(row);
      const { prev: _prev, ...r } = row;
      const next = line[i + 1];
      // What this change left behind is what the next one started from; for the newest, the record as it is now.
      const state = next ? (isOld(next) ? (next.prev ?? current.get(r.recordId)) : undefined) : current.get(r.recordId);
      if (state) out.push({ ...r, parent: line[i - 1]?.id ?? null, state });
    });
  }
  return out;
}

export function get<T extends Table>(table: T, id: string | null | undefined): RecOf<T> | undefined {
  const r = id ? state.records[id] : undefined;
  return r && r.table === table ? (r as RecOf<T>) : undefined;
}

/** Live (not deleted) records of a table, newest first. */
export function all<T extends Table>(table: T): RecOf<T>[] {
  return (Object.values(state.records) as AnyRec[])
    .filter((r) => r.table === table && r.deletedAt === null)
    .sort((a, b) => (a.id < b.id ? 1 : -1)) as RecOf<T>[];
}

export function deleted(): AnyRec[] {
  return (Object.values(state.records) as AnyRec[])
    .filter((r) => r.deletedAt !== null)
    .sort((a, b) => b.deletedAt! - a.deletedAt!);
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * Write `next` into a store draft leaf by leaf, so the record keeps its
 * identity and only the values that actually changed notify their readers.
 */
function merge(target: any, next: any) {
  if (Array.isArray(target)) {
    if (target.length > next.length) target.splice(next.length);
  } else {
    for (const key of Object.keys(target)) if (!(key in next)) delete target[key];
  }
  for (const key of Object.keys(next)) {
    const a = target[key];
    const b = next[key];
    if (isObject(a) && isObject(b) && Array.isArray(a) === Array.isArray(b)) merge(a, b);
    else if (a !== b) target[key] = b;
  }
}

const same = (a: AnyRec, b: AnyRec) =>
  JSON.stringify({ ...a, updatedAt: 0 }) === JSON.stringify({ ...b, updatedAt: 0 });

function write(next: AnyRec, kind: Revision['kind'] = 'edit', undoes: string | null = null): AnyRec {
  const now = Date.now();
  const prev = raw.get(next.id) ?? null;
  const rec: AnyRec = { ...clone(next), updatedAt: now };
  if (prev && same(prev, rec)) return prev;
  if (unversioned(rec.table)) {
    raw.set(rec.id, rec);
    flush(() =>
      setState((s) => {
        if (s.records[rec.id]) merge(s.records[rec.id], clone(rec));
        else s.records[rec.id] = clone(rec);
      }),
    );
    persistence.put('records', rec);
    return rec;
  }
  const rev: Revision = {
    id: uuidv7(now),
    recordId: rec.id,
    table: rec.table,
    kind,
    parent: heads.get(rec.id) ?? null,
    undoes,
    state: clone(rec),
    at: now,
  };
  raw.set(rec.id, rec);
  heads.set(rec.id, rev.id);
  // flush: callers (event handlers) see the change as soon as this returns.
  flush(() =>
    setState((s) => {
      if (s.records[rec.id]) merge(s.records[rec.id], clone(rec));
      else s.records[rec.id] = clone(rec);
      s.revisions.push(rev);
    }),
  );
  persistence.put('records', rec);
  persistence.put('revisions', rev);
  return rec;
}

export function create<T extends Table>(
  table: T,
  fields: Omit<RecOf<T>, keyof Base>,
  id: string = uuidv7(),
): RecOf<T> {
  const now = Date.now();
  const rec = { ...clone(fields), id, table, createdAt: now, updatedAt: now, deletedAt: null };
  return write(rec as unknown as AnyRec) as RecOf<T>;
}

/** Save a whole record (e.g. a form draft). */
export function save<T extends AnyRec>(rec: T): T {
  return write(rec) as T;
}

export function update<T extends AnyRec>(rec: T, patch: Partial<T>): T {
  const current = raw.get(rec.id) ?? clone(rec);
  return write({ ...current, ...clone(patch) } as AnyRec) as T;
}

export function softDelete(id: string) {
  const r = raw.get(id);
  if (r && r.deletedAt === null) write({ ...r, deletedAt: Date.now() });
}

export function restore(id: string) {
  const r = raw.get(id);
  if (r && r.deletedAt !== null) write({ ...r, deletedAt: null });
}

/** Permanently delete a record and its history. */
export function purge(id: string) {
  const revs = state.revisions.filter((r) => r.recordId === id).map((r) => r.id);
  raw.delete(id);
  heads.delete(id);
  flush(() =>
    setState((s) => {
      delete s.records[id];
      s.revisions = s.revisions.filter((r) => r.recordId !== id);
    }),
  );
  persistence.del('records', id);
  for (const r of revs) persistence.del('revisions', r);
}

/** Oldest first. */
export function revisionsOf(id: string): Revision[] {
  return state.revisions.filter((r) => r.recordId === id);
}

/** The record as it was right before a revision's change (undefined for its creation). */
export function stateBefore(rev: Revision): AnyRec | undefined {
  return rev.parent ? state.revisions.find((r) => r.id === rev.parent)?.state : undefined;
}

/** The newest change that hasn't been undone yet (creation can't be undone). */
function undoTarget(id: string): Revision | undefined {
  const revs = revisionsOf(id);
  const undone = new Set(revs.map((r) => r.undoes));
  return revs.findLast((r) => r.kind !== 'undo' && !undone.has(r.id) && !!stateBefore(r));
}

export const canUndo = (id: string) => !!undoTarget(id);

export function undo(id: string) {
  const t = undoTarget(id);
  const before = t && stateBefore(t);
  if (before) write(clone(before), 'undo', t.id);
}

/** Make the record what it was in snapshot `revId` again. */
export function rollback(id: string, revId: string) {
  const rev = revisionsOf(id).find((r) => r.id === revId);
  if (rev) write(clone(rev.state), 'rollback');
}

// ---------- Backup: export, merge, replace ----------

export interface Snapshot {
  records: AnyRec[];
  revisions: Revision[];
}

/** Everything stored, Trash and history included. */
export const snapshot = (): Snapshot => ({ records: [...raw.values()].map(clone), revisions: clone(state.revisions) });

/**
 * Put rows in as they are: no new revisions, timestamps untouched. With `replace` they become
 * the whole database; otherwise records are added or overwritten by id and revisions are added.
 */
export async function load(data: Snapshot, replace: boolean) {
  const records = clone(data.records);
  const revisions = clone(data.revisions).filter((r) => !unversioned(r.table));
  // Stored first: if that fails, what's on screen still matches what's on disk.
  await persistence.batch({ clear: replace, records, revisions });
  if (replace) raw.clear();
  for (const r of records) raw.set(r.id, r);
  flush(() =>
    setState((s) => {
      if (replace) {
        s.records = Object.fromEntries(records.map((r) => [r.id, clone(r)]));
        s.revisions = [];
      } else {
        for (const r of records) {
          if (s.records[r.id]) merge(s.records[r.id], clone(r));
          else s.records[r.id] = clone(r);
        }
      }
      // By id, so loading the same rows twice doesn't list a snapshot twice.
      const byId = new Map<string, Revision>();
      for (const r of [...s.revisions, ...revisions]) if (!byId.has(r.id)) byId.set(r.id, r);
      s.revisions = [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
    }),
  );
  findHeads(state.revisions);
}

/** Tests only. */
export function resetDb() {
  persistence = memoryPersistence();
  raw.clear();
  heads.clear();
  flush(() =>
    setState((s) => {
      s.ready = true;
      s.records = {};
      s.revisions = [];
    }),
  );
}
