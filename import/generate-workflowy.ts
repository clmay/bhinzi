// Builds the WorkFlowy import file. Run: node import/generate-workflowy.ts import/workflowy-2026-12.json
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import type { AnyRec, Base, Coffee, Beans, DialIn, Equipment, Method, Roaster, Step, Tag, Values } from '../src/db/types.ts';

// Ids are built from a fixed time so they never change; `updatedAt` is when the file was generated,
// so a regenerated file is the newer copy when merged.
const NOW = Date.UTC(2026, 11, 10, 12);
const GENERATED = Date.now();
let n = 0;
/** Deterministic UUIDv7; later calls sort newer. */
function id(key: string, seq = n++): string {
  const ms = NOW + seq;
  const h = createHash('sha256').update(key).digest('hex');
  const t = ms.toString(16).padStart(12, '0');
  return `${t.slice(0, 8)}-${t.slice(8)}-7${h.slice(0, 3)}-8${h.slice(3, 6)}-${h.slice(6, 18)}`;
}
const records: AnyRec[] = [];
function add<T extends AnyRec>(key: string, fields: Omit<T, keyof Base | 'table'> & { table: T['table'] }, seq?: number): string {
  const rid = id(key, seq);
  records.push({ ...fields, id: rid, createdAt: NOW, updatedAt: GENERATED, deletedAt: null } as unknown as AnyRec);
  return rid;
}
const F = (f: number) => ((f - 32) * 5) / 9;
const OZ = 28.349523125;

const tag = (name: string) => add<Tag>(`tag:${name}`, { table: 'tag', kind: 'tasting', name });
const brownButter = tag('Brown butter');
const carob = tag('Carob');
const cinnamon = tag('Cinnamon');
const peach = tag('Peach');
const butterscotch = tag('Butterscotch');
const fullBody = tag('Full body');

const equiano = add<Roaster>('roaster', { table: 'roaster', name: 'Equiano Coffee', website: '', location: '' });

const gear = { purchaseDate: '', filterTypes: [], maxCapacity: null, grindMin: null, grindMax: null };
const encore = add<Equipment>('encore', { ...gear, table: 'equipment', type: 'grinder', make: 'Baratza', model: 'Encore', grindMin: 0, grindMax: 40 });
const aeropress = add<Equipment>('aeropress', { ...gear, table: 'equipment', type: 'brewer', make: 'AeroPress', model: 'Original', filterTypes: ['Metal', 'Paper'], maxCapacity: 296 });
// Added after the first version of this file: a fixed sequence number keeps every other id as it was.
const kettle = add<Equipment>('kettle', { ...gear, table: 'equipment', type: 'kettle', make: 'OXO', model: 'Brew Adjustable Temperature Pour-Over', maxCapacity: 1000 }, 20);

// Older coffee first so the newer one lists first.
const oaxaca = add<Coffee>('oaxaca', {
  table: 'coffee', roasterId: equiano, origin: 'Oaxaca', estate: 'Finca Arabia', process: 'Washed', roastLevel: 'medium',
  tagIds: [brownButter, cinnamon, carob], url: '',
});
const tanzania = add<Coffee>('tanzania', {
  table: 'coffee', roasterId: equiano, origin: 'Tanzania', estate: 'Aviv Estate', process: 'Wet hulled', roastLevel: 'medium',
  tagIds: [peach, cinnamon, butterscotch, fullBody], url: '',
});

add<Beans>('tanzania-bag', { table: 'beans', coffeeId: tanzania, roastDate: '2026-12-03', purchaseDate: '2026-12-05', qty: 12 * OZ, qtyUnit: 'oz' });

const step = (name: string, instructions: string, kettle = true, postBrew = false): Step => ({ name, instructions, kettle, postBrew });

// WorkFlowy called each recipe a "method", but they are all one technique on one set of gear;
// what differed was the numbers. So: one Method, and each recipe is a version of that method's
// dial-in for its coffee. The sequence numbers keep the ids these records had when the file
// modelled them as four methods, so merging over an earlier import updates them in place.
const wasMethod = { ox1: id('ox1', 12), ox2: id('ox2', 14), coarse: id('coarse', 16), fine: id('fine', 18) };
const dialin = (was: keyof typeof wasMethod, seq: number, coffeeId: string, version: number, values: Values, stages: DialIn['stages'] = []) =>
  add<DialIn>(`dialin:${wasMethod[was]}:${coffeeId}`, { table: 'dialin', methodId: wasMethod.fine, coffeeId, version, values, stages }, seq);

// ----- Oaxaca: no freshness stages -----
// A Dilute value is the total to reach in the cup; the app works out the water that takes.
// v1 was drunk undiluted, so its Dilute step has no total.
dialin('ox1', 13, oaxaca, 1, {
  dose: 15, temp: F(198), grind: 12, filter: 'Metal',
  steps: [{ water: 40, duration: 30 }, { water: 200, duration: 90 }, { water: null, duration: 30 }, { water: null, duration: null }],
});
// v2: "to ~12oz" in the cup, which is about 355 g.
dialin('ox2', 15, oaxaca, 2, {
  dose: 24, temp: F(200), grind: 12, filter: 'Metal',
  steps: [{ water: 50, duration: 30 }, { water: 170, duration: 90 }, { water: null, duration: 30 }, { water: 355, duration: null }],
});

// ----- Tanzania -----
type O = DialIn['stages'][number]['overrides'];
const stages = (o: [O, O, O]): DialIn['stages'] => [
  { name: 'Degassing', fromDay: 0, toDay: 4, overrides: o[0] },
  { name: 'Peak', fromDay: 5, toDay: 21, overrides: {} },
  { name: 'Fading', fromDay: 22, toDay: 35, overrides: o[1] },
  { name: 'Stale', fromDay: 36, toDay: null, overrides: o[2] },
];

// Base values are the Peak stage. Every stage dilutes to 280 g in the cup.
// v1, "coarse"
dialin('coarse', 17, tanzania, 1, {
  dose: 17, temp: F(200), grind: 14, filter: 'Metal',
  steps: [{ water: 40, duration: 30 }, { water: 120, duration: 120 }, { water: null, duration: 30 }, { water: 280, duration: null }],
}, stages([
  { steps: { 0: { duration: 45 }, 1: { duration: 105 } } },
  { dose: 18, temp: F(202), steps: { 0: { duration: 20 }, 1: { duration: 130 } } },
  { dose: 19, temp: F(203), grind: 13, steps: { 0: { duration: 15 }, 1: { duration: 150 } } },
]));

// v2, "fine": the current one, and the method's starting values for a new coffee.
const fine: Values = {
  dose: 17, temp: F(195), grind: 12, filter: 'Metal',
  steps: [{ water: 40, duration: 30 }, { water: 120, duration: 60 }, { water: null, duration: 30 }, { water: 280, duration: null }],
};
dialin('fine', 19, tanzania, 2, fine, stages([
  { grind: 11, steps: { 0: { duration: 45 } } },
  { dose: 18, temp: F(198), steps: { 0: { duration: 20 }, 1: { duration: 70 } } },
  { dose: 19, temp: F(200), steps: { 0: { duration: 15 }, 1: { duration: 75 } } },
]));

// Step wording follows the most recent recipe (Tanzania v2).
add<Method>('fine', {
  table: 'method', name: 'AeroPress inverted', kettleId: kettle, grinderId: encore, brewerId: aeropress,
  steps: [
    step('Bloom', 'Stir to wet all grounds'),
    step('Steep', 'Stir once gently, attach filter cap'),
    step('Press', 'Flip, press gently, stop when resistance drops', false),
    step('Dilute', 'Top up with cold water', false, true),
  ],
  values: fine,
}, 18);

writeFileSync(process.argv[2], `${JSON.stringify({ bhinzi: 1, records }, null, 2)}\n`);
console.log(records.length, 'records');
