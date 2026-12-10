import { createStore, flush } from 'solid-js';
import { memoryPersistence, type Persistence } from './idb';
import type { AnyRec, Base, RecOf, Revision, Table } from './types';
import { uuidv7 } from './uuid';

// The UI reads and writes only this local database. Every change also appends
// a revision (the record's previous state); undo and rollback are themselves
// new changes, so history is never rewritten and a future sync layer can ship
// records and revisions as plain rows.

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
let persistence: Persistence = memoryPersistence();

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
  const revisions = data.revisions.sort((a, b) => (a.id < b.id ? -1 : 1));
  setState((s) => {
    s.records = Object.fromEntries(data.records.map((r) => [r.id, clone(r)]));
    s.revisions = revisions;
    s.ready = true;
  });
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
  const rev: Revision = { id: uuidv7(now), recordId: rec.id, table: rec.table, kind, undoes, prev, at: now };
  raw.set(rec.id, rec);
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

/** The record as it was right after a revision was made. */
export function stateAfter(rev: Revision): AnyRec | undefined {
  const revs = revisionsOf(rev.recordId);
  const next = revs[revs.findIndex((r) => r.id === rev.id) + 1];
  return next ? (next.prev ?? undefined) : state.records[rev.recordId];
}

/** The newest change that hasn't been undone yet (creation can't be undone). */
function undoTarget(id: string): Revision | undefined {
  const revs = revisionsOf(id);
  const undone = new Set(revs.map((r) => r.undoes));
  return revs.findLast((r) => r.kind !== 'undo' && !undone.has(r.id) && r.prev !== null);
}

export const canUndo = (id: string) => !!undoTarget(id);

export function undo(id: string) {
  const t = undoTarget(id);
  if (t?.prev) write(clone(t.prev), 'undo', t.id);
}

/** Restore the record to how it was right after change `revId`. */
export function rollback(id: string, revId: string) {
  const rev = revisionsOf(id).find((r) => r.id === revId);
  const target = rev && stateAfter(rev);
  if (target) write(clone(target), 'rollback');
}

/** Tests only. */
export function resetDb() {
  persistence = memoryPersistence();
  raw.clear();
  flush(() =>
    setState((s) => {
      s.ready = true;
      s.records = {};
      s.revisions = [];
    }),
  );
}
