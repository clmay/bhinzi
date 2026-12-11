import { beforeEach, describe, expect, it } from 'vitest';
import workflowyFile from '../import/workflowy-2026-12.json?raw';
import { exportBackup, mergeBackup, parseBackup, planMerge, replaceWithBackup } from './db/backup';
import { all, canUndo, create, get, initDb, purge, resetDb, restore, revisionsOf, rollback, softDelete, snapshot, undo, update, upgradeRevisions } from './db/store';
import type { Step, Values } from './db/types';
import { uuidv7 } from './db/uuid';
import {
  adjustDialIn,
  applyOverrides,
  brewWater,
  currentDialIn,
  diffValues,
  dosesLeft,
  estYield,
  finalRatio,
  fmtRatio,
  isLow,
  kettleWater,
  nextDose,
  pickStage,
  prefs,
  remaining,
  scaleValues,
  setPrefs,
  topUp,
  warnings,
} from './domain';

// AeroPress inverted, from the plan: Bloom → Steep → Press → Dilute.
const steps: Step[] = [
  { name: 'Bloom', instructions: 'stir', kettle: true, postBrew: false },
  { name: 'Steep', instructions: 'stir, attach cap', kettle: true, postBrew: false },
  { name: 'Press', instructions: 'flip', kettle: false, postBrew: false },
  { name: 'Dilute', instructions: '', kettle: true, postBrew: true },
];
const values: Values = {
  dose: 18,
  temp: 93,
  grind: 14,
  filter: 'Paper',
  steps: [
    { water: 40, duration: 30 },
    { water: 120, duration: 60 },
    { water: null, duration: 30 },
    { water: 120, duration: null },
  ],
};

beforeEach(resetDb);

describe('uuidv7', () => {
  it('is time-ordered and unique', () => {
    const ids = Array.from({ length: 5000 }, () => uuidv7());
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(ids);
    expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('scaling', () => {
  it('bigger batch scales coffee and all water, not times', () => {
    const v = scaleValues(values, 27, 'batch');
    expect(v.dose).toBe(27);
    expect(v.steps.map((s) => s.water)).toEqual([60, 180, null, 180]);
    expect(v.steps.map((s) => s.duration)).toEqual([30, 60, 30, null]);
  });
  it('stronger scales only coffee', () => {
    const v = scaleValues(values, 27, 'strength');
    expect(v.dose).toBe(27);
    expect(v.steps).toEqual(values.steps);
  });
});

describe('capacity', () => {
  it('ignores everything after the brewer is emptied', () => {
    expect(brewWater(steps, values)).toBe(160);
    expect(kettleWater(steps, values)).toBe(160);
  });
  it('warns about brewer, kettle and grind range', () => {
    const eq = (over: object) =>
      create('equipment', {
        type: 'brewer',
        make: '',
        model: '',
        purchaseDate: '',
        filterTypes: [],
        maxCapacity: null,
        grindMin: null,
        grindMax: null,
        ...over,
      });
    const gear = {
      brewer: eq({ maxCapacity: 150 }),
      kettle: eq({ type: 'kettle', maxCapacity: 100 }),
      grinder: eq({ type: 'grinder', grindMin: 0, grindMax: 10 }),
    };
    expect(warnings(steps, values, gear)).toHaveLength(3);
    expect(warnings(steps, { ...values, grind: 5 }, { brewer: eq({ maxCapacity: 250 }) })).toHaveLength(0);
  });
});

describe('freshness stages', () => {
  const stages = [
    { name: 'Degassing', fromDay: 2, toDay: 4, overrides: {} },
    { name: 'Peak', fromDay: 5, toDay: 21, overrides: {} },
    { name: 'Stale', fromDay: 36, toDay: null, overrides: {} },
  ];
  it('picks by days since roast', () => {
    expect(pickStage(stages, 1)).toBe(null);
    expect(pickStage(stages, 4)).toBe(0);
    expect(pickStage(stages, 21)).toBe(1);
    expect(pickStage(stages, 30)).toBe(null);
    expect(pickStage(stages, 400)).toBe(2);
    expect(pickStage(stages, null)).toBe(null);
  });
  it('stores only the values that differ', () => {
    const changed = structuredClone(values);
    changed.grind = 12;
    changed.steps[1].duration = 90;
    const o = diffValues(values, changed);
    expect(o).toEqual({ grind: 12, steps: { 1: { duration: 90 } } });
    expect(applyOverrides(values, o)).toEqual(changed);
    expect(diffValues(values, values)).toEqual({});
  });
});

describe('records', () => {
  const roaster = () => create('roaster', { name: 'A', website: '', location: '' });

  it('undo walks back through history; rollback restores a chosen change', () => {
    const r = roaster();
    update(get('roaster', r.id)!, { name: 'B' });
    update(get('roaster', r.id)!, { name: 'C' });
    const afterB = revisionsOf(r.id)[1];
    update(get('roaster', r.id)!, { name: 'D' });

    undo(r.id);
    expect(get('roaster', r.id)!.name).toBe('C');
    undo(r.id);
    expect(get('roaster', r.id)!.name).toBe('B');
    undo(r.id);
    expect(get('roaster', r.id)!.name).toBe('A');
    expect(canUndo(r.id)).toBe(false);

    rollback(r.id, afterB.id);
    expect(get('roaster', r.id)!.name).toBe('B');
    // History is append-only: 1 create + 3 edits + 3 undos + 1 rollback.
    expect(revisionsOf(r.id)).toHaveLength(8);
    undo(r.id);
    expect(get('roaster', r.id)!.name).toBe('A');
  });

  it('ignores saves that change nothing', () => {
    const r = roaster();
    update(get('roaster', r.id)!, { name: 'A' });
    expect(revisionsOf(r.id)).toHaveLength(1);
  });

  it('soft-deletes, restores and purges', () => {
    const r = roaster();
    softDelete(r.id);
    expect(all('roaster')).toHaveLength(0);
    restore(r.id);
    expect(all('roaster')).toHaveLength(1);
    purge(r.id);
    expect(get('roaster', r.id)).toBeUndefined();
    expect(revisionsOf(r.id)).toHaveLength(0);
  });
});

describe('beans and dial-ins', () => {
  it('subtracts brewed doses, but not a retained one', () => {
    const b = create('beans', { coffeeId: 'c', roastDate: '', purchaseDate: '', qty: 340, qtyUnit: 'g' });
    const brew = (status: 'completed' | 'discarded', doseOutcome: 'retained' | 'discarded' | null) =>
      create('brew', {
        beansId: b.id,
        methodId: 'm',
        dialInId: 'd',
        stageIndex: null,
        scaleMode: null,
        steps,
        planned: values,
        status,
        doseOutcome,
        startedAt: 0,
        endedAt: 0,
        actualDose: 18,
        actual: [],
      });
    brew('completed', null);
    brew('discarded', 'discarded');
    brew('discarded', 'retained');
    expect(remaining(b)).toBe(340 - 36);
  });

  it('an adjustment makes a new version and leaves the old one alone', () => {
    const d1 = create('dialin', {
      methodId: 'm',
      coffeeId: 'c',
      version: 1,
      values,
      stages: [{ name: 'Peak', fromDay: 5, toDay: 21, overrides: {} }],
    });
    const d2 = adjustDialIn(d1, null, { ...values, grind: 13 });
    expect(d2.version).toBe(2);
    expect(get('dialin', d1.id)!.values.grind).toBe(14);
    const d3 = adjustDialIn(d2, 0, { ...values, grind: 13, temp: 90 });
    expect(d3.values.grind).toBe(13);
    expect(d3.stages[0].overrides).toEqual({ temp: 90 });
    expect(currentDialIn('m', 'c')!.id).toBe(d3.id);
  });
});

describe('reactive mirror', () => {
  it('follows nested changes made by a save', () => {
    const d = create('dialin', { methodId: 'm', coffeeId: 'c', version: 1, values, stages: [] });
    const stage = { name: 'Peak', fromDay: 5, toDay: 21, overrides: { temp: 90 } };
    update(get('dialin', d.id)!, { stages: [stage] });
    expect(get('dialin', d.id)!.stages).toEqual([stage]);
    update(get('dialin', d.id)!, { stages: [{ ...stage, overrides: {} }, stage] });
    expect(get('dialin', d.id)!.stages).toHaveLength(2);
    expect(get('dialin', d.id)!.stages[0].overrides).toEqual({});
    update(get('dialin', d.id)!, { stages: [] });
    expect(get('dialin', d.id)!.stages).toEqual([]);
    // History keeps the earlier states intact.
    expect(revisionsOf(d.id).map((r) => (r.state as typeof d).stages.length)).toEqual([0, 1, 2, 0]);
  });
});

describe('backup', () => {
  const workflowy = () => workflowyFile;

  it('merges a hand-written file once, reusing tags that already exist', async () => {
    resetDb();
    const mine = create('tag', { kind: 'tasting', name: 'cinnamon' });
    const plan = planMerge(parseBackup(workflowy()));
    expect([plan.added, plan.reused]).toEqual([17, 1]); // 18 records, minus the Cinnamon that's already here
    await mergeBackup(plan);
    expect(all('tag').filter((t) => t.name.toLowerCase() === 'cinnamon')).toHaveLength(1);
    expect(all('coffee').every((c) => c.tagIds.includes(mine.id))).toBe(true);
    for (const d of all('dialin')) {
      const m = get('method', d.methodId)!;
      expect(get('coffee', d.coffeeId)).toBeTruthy();
      expect(d.values.steps).toHaveLength(m.steps.length);
      expect(get('equipment', m.brewerId)?.filterTypes).toContain(d.values.filter);
      expect(revisionsOf(d.id)).toHaveLength(1); // "Created"
    }
    const again = planMerge(parseBackup(workflowy()));
    expect([again.added, again.updated, again.write.revisions.length]).toEqual([0, 0, 0]);
    expect(() => parseBackup('{"records":[]}')).toThrow();
    expect(() => parseBackup('nope')).toThrow();
  });

  it('replaces everything with an exact copy, history and Trash included', async () => {
    resetDb();
    const r = create('roaster', { name: 'Onyx', website: '', location: '' });
    update(r, { location: 'Arkansas' });
    const gone = create('roaster', { name: 'Gone', website: '', location: '' });
    softDelete(gone.id);
    const before = snapshot();
    const { text, name } = exportBackup(Date.UTC(2026, 11, 10));
    expect(name).toMatch(/^bhinzi-backup-2026-12-\d\d-\d{4}\.json$/);

    resetDb();
    create('roaster', { name: 'Only here', website: '', location: '' });
    await replaceWithBackup(parseBackup(text));
    expect(snapshot()).toEqual(before);
    expect(all('roaster').map((x) => x.name)).toEqual(['Onyx']);
    expect(canUndo(r.id)).toBe(true);
    undo(r.id);
    expect(get('roaster', r.id)?.location).toBe('');
  });

  it('merge keeps whichever copy changed last, and both histories', async () => {
    resetDb();
    const a = create('roaster', { name: 'A', website: '', location: '' });
    const b = create('roaster', { name: 'B', website: '', location: '' });
    const base = exportBackup().text;
    // The other device edits A...
    await new Promise((r) => setTimeout(r, 2));
    update(a, { name: 'A from file' });
    const file = exportBackup().text;
    // ...while this one, starting from the same data, edits B later and adds C.
    resetDb();
    await replaceWithBackup(parseBackup(base));
    await new Promise((r) => setTimeout(r, 2));
    update(get('roaster', b.id)!, { name: 'B from here' });
    create('roaster', { name: 'C', website: '', location: '' });

    const plan = planMerge(parseBackup(file));
    expect([plan.added, plan.updated, plan.kept, plan.same]).toEqual([0, 1, 1, 0]);
    await mergeBackup(plan);
    expect(all('roaster').map((x) => x.name).sort()).toEqual(['A from file', 'B from here', 'C']);
    expect(revisionsOf(a.id)).toHaveLength(2);
    expect(revisionsOf(b.id)).toHaveLength(2);
  });

  it('when both sides changed a record, both versions are kept in order and the later one is current', async () => {
    resetDb();
    const a = create('roaster', { name: 'A', website: '', location: '' });
    const base = exportBackup().text;
    await new Promise((r) => setTimeout(r, 2));
    update(a, { location: 'set here, earlier' });
    const mine = exportBackup().text;
    // The other device, from the same starting point, renames A later.
    resetDb();
    await replaceWithBackup(parseBackup(base));
    await new Promise((r) => setTimeout(r, 2));
    update(get('roaster', a.id)!, { name: 'renamed there, later' });
    const theirs = exportBackup().text;

    const history = () => revisionsOf(a.id).map((r) => { const s = r.state as typeof a; return `${s.name}|${s.location}`; });
    const expected = ['A|', 'A|set here, earlier', 'renamed there, later|'];
    // Either device merging the other's file ends up the same.
    for (const [start, file] of [[mine, theirs], [theirs, mine]]) {
      resetDb();
      await replaceWithBackup(parseBackup(start));
      await mergeBackup(planMerge(parseBackup(file)));
      expect(history()).toEqual(expected);
      expect(get('roaster', a.id)).toMatchObject({ name: 'renamed there, later', location: '' });
      // Both edits were made on top of the same snapshot.
      const [created, here, there] = revisionsOf(a.id);
      expect([here.parent, there.parent]).toEqual([created.id, created.id]);
    }
    // The earlier version is one tap away, and the next change builds on the current one.
    rollback(a.id, revisionsOf(a.id)[1].id);
    expect(get('roaster', a.id)).toMatchObject({ name: 'A', location: 'set here, earlier' });
    expect(revisionsOf(a.id)[3].parent).toBe(revisionsOf(a.id)[2].id);
    undo(a.id);
    expect(get('roaster', a.id)).toMatchObject({ name: 'renamed there, later', location: '' });
  });

  it('reads a version 1 backup, whose revisions held the state before each change', async () => {
    resetDb();
    const base = { table: 'roaster', website: '', location: '', createdAt: 1, deletedAt: null };
    const now = { ...base, id: 'r', name: 'C', updatedAt: 3 };
    const old = (id: string, prev: unknown, at: number) => ({ id, recordId: 'r', table: 'roaster', kind: 'edit', undoes: null, prev, at });
    const file = { bhinzi: 1, records: [now], revisions: [old('1', null, 1), old('2', { ...now, name: 'A', updatedAt: 1 }, 2), old('3', { ...now, name: 'B', updatedAt: 2 }, 3)] };
    await replaceWithBackup(parseBackup(JSON.stringify(file)));
    expect(revisionsOf('r').map((r) => [(r.state as { name: string }).name, r.parent])).toEqual([['A', null], ['B', '1'], ['C', '2']]);
    undo('r');
    expect(get('roaster', 'r')?.name).toBe('B');
  });

  it('upgrades only the revisions still in the old shape, leaving snapshots as they are', () => {
    const rec = (name: string) => ({ table: 'roaster', website: '', location: '', createdAt: 1, updatedAt: 1, deletedAt: null, id: 'r', name });
    const row = { recordId: 'r', table: 'roaster', kind: 'edit', undoes: null, at: 1 };
    const mixed = [{ ...row, id: '1', parent: null, state: rec('A') }, { ...row, id: '2', parent: '1', state: rec('B') }, { ...row, id: '3', prev: rec('B') }];
    const out = upgradeRevisions([rec('C')] as never, mixed as never);
    expect(out.map((r) => [(r.state as { name: string }).name, r.parent])).toEqual([['A', null], ['B', '1'], ['C', '2']]);
  });

  it('replacing with a file that has no history still lets the first change be undone', async () => {
    resetDb();
    await replaceWithBackup(parseBackup(workflowy()));
    const r = all('roaster')[0];
    expect(revisionsOf(r.id)).toHaveLength(1);
    update(r, { location: 'Asheville' });
    expect(canUndo(r.id)).toBe(true);
    undo(r.id);
    expect(get('roaster', r.id)?.location).toBe('');
  });
});

describe('prefs', () => {
  it('keeps the units chosen before each quantity had its own', () => {
    resetDb();
    create('prefs', { weight: 'oz', volume: 'floz', temp: 'C', lowStock: null, lowStockUnit: 'g' } as never, 'prefs');
    expect(prefs()).toMatchObject({ bag: 'oz', dose: 'g', water: 'g', kettle: 'floz', brewer: 'floz', temp: 'C' });
    setPrefs({ bag: 'g' });
    expect(prefs().bag).toBe('g');
  });
});

describe('beans left', () => {
  it('takes off logged brews and the unlogged amount', () => {
    resetDb();
    const b = create('beans', { coffeeId: '', roastDate: '', purchaseDate: '', qty: 340, qtyUnit: 'g' });
    expect(remaining(b)).toBe(340);
    const fixed = update(b, { usedElsewhere: 51 });
    expect(remaining(fixed)).toBe(289);
  });
});

describe('top-up after the brew', () => {
  // WorkFlowy, Tanzania: 17 g, 160 g of brew water, "Dilute: cold water to 280g".
  const v: Values = { ...values, dose: 17, steps: [{ water: 40, duration: 30 }, { water: 120, duration: 60 }, { water: null, duration: 30 }, { water: 280, duration: null }] };

  it('works out the water to add from the estimated yield', () => {
    expect(estYield(steps, v)).toBe(126); // "Est. yield: ~126g"
    expect(topUp(steps, v, 3)).toBe(154);
    expect(topUp(steps, v, 1)).toBeNull();
    expect(fmtRatio(brewWater(steps, v) / v.dose)).toBe('1:9.4'); // "Est. brew ratio"
    expect(fmtRatio(finalRatio(steps, v))).toBe('1:18.5'); // "Est. final ratio"
  });

  it('follows the dose: the Fading and Stale stages', () => {
    expect([topUp(steps, { ...v, dose: 18 }, 3), fmtRatio(finalRatio(steps, { ...v, dose: 18 }))]).toEqual([156, '1:17.6']);
    expect([topUp(steps, { ...v, dose: 19 }, 3), fmtRatio(finalRatio(steps, { ...v, dose: 19 }))]).toEqual([158, '1:16.7']);
  });
});

describe('low stock', () => {
  it('warns by weight, or by doses left at the dose of the method last brewed', () => {
    resetDb();
    const bag = create('beans', { coffeeId: 'c', roastDate: '', purchaseDate: '', qty: 100, qtyUnit: 'g' });
    setPrefs({ lowStock: 120 });
    expect(isLow(bag)).toBe(true);

    // By doses: nothing to go on until the coffee has a dial-in.
    setPrefs({ lowStockBy: 'doses', lowStockDoses: 3 });
    expect([nextDose(bag), isLow(bag)]).toEqual([null, false]);
    create('dialin', { methodId: 'big', coffeeId: 'c', version: 1, values: { ...values, dose: 40 }, stages: [] });
    expect([dosesLeft(bag), isLow(bag)]).toEqual([2, true]);

    // A brew with another method switches the dose to that method's dial-in.
    create('dialin', { methodId: 'small', coffeeId: 'c', version: 1, values: { ...values, dose: 20 }, stages: [] });
    create('brew', {
      beansId: bag.id, methodId: 'small', dialInId: '', stageIndex: null, scaleMode: null, steps, planned: values,
      status: 'completed', doseOutcome: null, startedAt: 0, endedAt: 0, actualDose: 20, actual: [],
    });
    expect([nextDose(bag), dosesLeft(bag), isLow(bag)]).toEqual([20, 4, false]);
  });
});

describe('tags keep no history', () => {
  it('records no revisions, so there is nothing to undo', () => {
    resetDb();
    const t = create('tag', { kind: 'tasting', name: 'Peach' });
    update(t, { name: 'Apricot' });
    softDelete(t.id);
    restore(t.id);
    expect(get('tag', t.id)?.name).toBe('Apricot');
    expect(revisionsOf(t.id)).toEqual([]);
    expect(canUndo(t.id)).toBe(false);
    expect(snapshot().revisions).toEqual([]);
  });

  it('merge adds the tags that are new and leaves the ones already here alone', async () => {
    resetDb();
    const mine = create('tag', { kind: 'tasting', name: 'Peach' });
    const file = { bhinzi: 2, records: [{ ...mine, name: 'Renamed in the file', updatedAt: mine.updatedAt + 1000 }, { ...mine, id: 'new', name: 'Honey' }], revisions: [] };
    const plan = planMerge(parseBackup(JSON.stringify(file)));
    expect([plan.added, plan.updated, plan.same, plan.write.revisions.length]).toEqual([1, 0, 1, 0]);
    await mergeBackup(plan);
    expect(all('tag').map((x) => x.name).sort()).toEqual(['Honey', 'Peach']);
  });

  it('drops tag revisions left in an older backup or database', async () => {
    resetDb();
    const tag = { table: 'tag', kind: 'tasting', name: 'Peach', id: 't', createdAt: 1, updatedAt: 1, deletedAt: null };
    const rev = { id: '1', recordId: 't', table: 'tag', kind: 'edit', parent: null, undoes: null, state: tag, at: 1 };
    await replaceWithBackup(parseBackup(JSON.stringify({ bhinzi: 2, records: [tag], revisions: [rev] })));
    expect([all('tag').length, revisionsOf('t').length]).toEqual([1, 0]);

    const deleted: string[] = [];
    await initDb({ load: async () => ({ records: [tag], revisions: [rev] }) as never, put: () => {}, del: (_s, id) => void deleted.push(id), batch: async () => {} });
    expect([revisionsOf('t').length, deleted]).toEqual([0, ['1']]);
    resetDb();
  });
});
