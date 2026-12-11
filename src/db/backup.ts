// Backup files: export everything, then merge a file into this device or replace everything with it.
// Until there's a sync server this is also how data moves between app instances.
import { load, type Snapshot, snapshot, unversioned, upgradeRevisions } from './store';
import type { AnyRec, Revision, Table } from './types';
import { uuidv7 } from './uuid';

/**
 * `{ "bhinzi": 2, "exportedAt": ms, "records": [...], "revisions": [...] }` — plain rows, as stored.
 * Version 1 files (revisions held the state before a change) are upgraded on the way in.
 */
export interface Backup extends Snapshot {
  bhinzi: 2;
  exportedAt: number | null;
}

const tables: Table[] = ['roaster', 'coffee', 'tag', 'beans', 'equipment', 'method', 'dialin', 'brew', 'review', 'prefs'];

export function exportBackup(now = Date.now()): { name: string; text: string; count: number } {
  const data = snapshot();
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const backup: Backup = { bhinzi: 2, exportedAt: now, ...data };
  return { name: `bhinzi-backup-${stamp}.json`, text: JSON.stringify(backup), count: data.records.length };
}

/** Throws if the text isn't a backup file. `revisions` and `exportedAt` are optional in a file. */
export function parseBackup(text: string): Backup {
  const bad = () => new Error('Not a Bhinzi backup');
  let file: Partial<Backup>;
  try {
    file = JSON.parse(text);
  } catch {
    throw bad();
  }
  const { records, revisions = [] } = file ?? {};
  if (![1, 2].includes(file?.bhinzi as number) || !Array.isArray(records) || !Array.isArray(revisions)) throw bad();
  // `deletedAt` must be there: a record without one would be neither live nor properly in the Trash.
  const okRecord = (r: AnyRec) =>
    r &&
    typeof r.id === 'string' &&
    tables.includes(r.table) &&
    typeof r.createdAt === 'number' &&
    typeof r.updatedAt === 'number' &&
    (r.deletedAt === null || typeof r.deletedAt === 'number');
  const okRevision = (r: Revision) => r && typeof r.id === 'string' && typeof r.recordId === 'string';
  if (!records.every(okRecord) || !revisions.every(okRevision)) throw bad();
  const upgraded = upgradeRevisions(records, revisions);
  if (!upgraded.every((r) => r.state && r.state.id === r.recordId)) throw bad();
  // Tags keep no history; older files may still carry revisions for them.
  const tagless = upgraded.filter((r) => !unversioned(r.table));
  return { bhinzi: 2, exportedAt: typeof file.exportedAt === 'number' ? file.exportedAt : null, records, revisions: tagless };
}

// A hand-written file can leave a field out; that mustn't stop the file being read.
const lower = (s: string | undefined) => String(s ?? '').trim().toLowerCase();

/** Shared things are matched by what they are, so two devices' "Cinnamon" stay one tag. */
function naturalKey(r: AnyRec): string | null {
  if (r.deletedAt !== null) return null;
  if (r.table === 'tag') return `tag|${r.kind}|${lower(r.name)}`;
  if (r.table === 'roaster') return `roaster|${lower(r.name)}`;
  if (r.table === 'equipment') return `equipment|${r.type}|${lower(r.make)}|${lower(r.model)}`;
  return null;
}

/** Swap every id in `ids` wherever it's used as a reference (a row's own `id` is left alone). */
function relink<T>(v: T, ids: Map<string, string>): T {
  if (!ids.size) return v;
  if (typeof v === 'string') return (ids.get(v) ?? v) as T;
  if (Array.isArray(v)) return v.map((x) => relink(x, ids)) as T;
  if (typeof v === 'object' && v !== null)
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' ? x : relink(x, ids)])) as T;
  return v;
}

export interface MergePlan {
  /** Not on this device yet. */
  added: number;
  /** On both; the file has a newer snapshot, which becomes the current one here. */
  updated: number;
  /** On both; this device's newest snapshot is newer and stays current. */
  kept: number;
  /** Identical on both. */
  same: number;
  /** A tag, roaster or piece of equipment that's already here under another id. */
  reused: number;
  /** What `load` will write. */
  write: Snapshot;
}

/**
 * Work out what merging a backup would do, without doing it.
 *
 * History is a set of snapshots, so merging is a union: every snapshot the file has and this
 * device doesn't is added, and each record becomes its newest snapshot, whichever side made it.
 * Nothing is removed or rewritten, and merging the same file twice, or two files in either
 * order, ends in the same place.
 */
export function planMerge(backup: Backup): MergePlan {
  const here = snapshot();
  const local = new Map(here.records.map((r) => [r.id, r]));
  const localRevs = new Set(here.revisions.map((r) => r.id));
  const newest = (revs: Revision[]) => {
    const heads = new Map<string, Revision>();
    for (const r of revs) if (r.id > (heads.get(r.recordId)?.id ?? '')) heads.set(r.recordId, r);
    return heads;
  };
  const localHeads = newest(here.revisions);
  const fileHeads = newest(backup.revisions);

  const byKey = new Map<string, string>();
  for (const r of here.records) {
    const k = naturalKey(r);
    if (k) byKey.set(k, r.id);
  }
  const ids = new Map<string, string>();
  for (const r of backup.records) {
    const match = byKey.get(naturalKey(r) ?? '');
    if (match && match !== r.id && !local.has(r.id)) ids.set(r.id, match);
  }

  const plan: MergePlan = { added: 0, updated: 0, kept: 0, same: 0, reused: ids.size, write: { records: [], revisions: [] } };
  const take = (r: AnyRec) => plan.write.records.push(relink(r, ids));
  for (const r of backup.records) {
    if (ids.has(r.id)) continue;
    const mine = local.get(r.id);
    if (unversioned(r.table)) {
      // Tags have no versions to compare: one that's already here stays as it is, a new one is added.
      if (mine) plan.same++;
      else {
        plan.added++;
        take(r);
      }
      continue;
    }
    const theirs = fileHeads.get(r.id);
    if (!theirs) {
      // A hand-written file has no history. Its record counts as one change made now: a creation,
      // or an edit on top of what's here if the file's copy is the more recent.
      if (mine && r.updatedAt <= mine.updatedAt) {
        if (r.updatedAt < mine.updatedAt) plan.kept++;
        else plan.same++;
        continue;
      }
      const parent = localHeads.get(r.id)?.id ?? null;
      plan.write.revisions.push({ id: uuidv7(), recordId: r.id, table: r.table, kind: 'edit', parent, undoes: null, state: relink(r, ids), at: r.updatedAt });
      take(r);
      if (mine) plan.updated++;
      else plan.added++;
      continue;
    }
    const head = localHeads.get(r.id)?.id ?? '';
    if (!mine) plan.added++;
    else if (theirs.id === head) plan.same++;
    else if (theirs.id > head) plan.updated++;
    else plan.kept++;
    if (!mine || theirs.id > head) take(theirs.state);
  }
  // Every snapshot we don't have, whichever copy ends up current.
  const inFile = new Set(backup.records.map((r) => r.id));
  for (const rev of backup.revisions)
    if (!localRevs.has(rev.id) && inFile.has(rev.recordId) && !ids.has(rev.recordId)) plan.write.revisions.push(relink(rev, ids));
  return plan;
}

export const mergeBackup = (plan: MergePlan) => load(plan.write, false);

/**
 * Make this device an exact copy of the backup. A record the file gives no history for (a
 * hand-written file) gets its creation snapshot, so the first change made to it here can be undone.
 */
export function replaceWithBackup(backup: Backup) {
  const hasHistory = new Set(backup.revisions.map((r) => r.recordId));
  const created: Revision[] = backup.records
    .filter((r) => !hasHistory.has(r.id) && !unversioned(r.table))
    .map((r) => ({ id: uuidv7(), recordId: r.id, table: r.table, kind: 'edit', parent: null, undoes: null, state: r, at: r.updatedAt }));
  return load({ records: backup.records, revisions: [...backup.revisions, ...created] }, true);
}
