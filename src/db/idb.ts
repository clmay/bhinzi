import type { AnyRec, Revision } from './types';

export type StoreName = 'records' | 'revisions';

/** The only thing the app knows about where data lives. Swap for SQLite later. */
export interface Persistence {
  load(): Promise<{ records: AnyRec[]; revisions: Revision[] }>;
  put(store: StoreName, value: AnyRec | Revision): void;
  del(store: StoreName, id: string): void;
  /** Write many rows in one transaction; with `clear`, they replace everything stored. */
  batch(data: { clear: boolean; records: AnyRec[]; revisions: Revision[] }): Promise<void>;
}

export const memoryPersistence = (): Persistence => ({
  load: async () => ({ records: [], revisions: [] }),
  put: () => {},
  del: () => {},
  batch: async () => {},
});

const req = <T>(r: IDBRequest<T>) =>
  new Promise<T>((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

export async function idbPersistence(name = 'bhinzi'): Promise<Persistence> {
  const open = indexedDB.open(name, 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore('records', { keyPath: 'id' });
    open.result.createObjectStore('revisions', { keyPath: 'id' });
  };
  const db = await req(open);
  // Ask the browser not to evict our data.
  navigator.storage?.persist?.().catch(() => {});
  // IndexedDB commits asynchronously, so a write made just before the page is
  // closed or reloaded can be lost. Each write is therefore first journalled
  // synchronously in localStorage and removed once IndexedDB has committed it;
  // whatever is still journalled at startup is replayed.
  const WAL = `${name}:wal:`;
  const journal = (store: StoreName, id: string, value: string, run: (s: IDBObjectStore) => void) => {
    const key = `${WAL}${store}:${id}`;
    try {
      localStorage.setItem(key, value);
    } catch {
      /* journal unavailable or full: IndexedDB alone still works */
    }
    const t = db.transaction(store, 'readwrite');
    run(t.objectStore(store));
    t.oncomplete = () => {
      if (localStorage.getItem(key) === value) localStorage.removeItem(key);
    };
    t.onerror = () => console.error('persist failed', t.error);
  };
  const replay = async () => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(WAL));
    if (!keys.length) return;
    const t = db.transaction(['records', 'revisions'], 'readwrite');
    for (const key of keys) {
      const [store, id] = key.slice(WAL.length).split(':') as [StoreName, string];
      const value = localStorage.getItem(key);
      if (value === null || value === '') t.objectStore(store).delete(id);
      else t.objectStore(store).put(JSON.parse(value));
    }
    await new Promise<void>((res, rej) => {
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
    });
    for (const key of keys) localStorage.removeItem(key);
  };
  return {
    async load() {
      await replay();
      const t = db.transaction(['records', 'revisions']);
      const [records, revisions] = await Promise.all([
        req(t.objectStore('records').getAll()),
        req(t.objectStore('revisions').getAll()),
      ]);
      return { records, revisions };
    },
    put: (store, value) => journal(store, value.id, JSON.stringify(value), (s) => s.put(value)),
    del: (store, id) => journal(store, id, '', (s) => s.delete(id)),
    batch({ clear, records, revisions }) {
      // Writes still journalled belong to the data being replaced; they must not be replayed over it.
      if (clear) for (const k of Object.keys(localStorage)) if (k.startsWith(WAL)) localStorage.removeItem(k);
      const t = db.transaction(['records', 'revisions'], 'readwrite');
      const rec = t.objectStore('records');
      const rev = t.objectStore('revisions');
      if (clear) {
        rec.clear();
        rev.clear();
      }
      for (const r of records) rec.put(r);
      for (const r of revisions) rev.put(r);
      return new Promise<void>((res, rej) => {
        t.oncomplete = () => res();
        t.onerror = t.onabort = () => rej(t.error);
      });
    },
  };
}
