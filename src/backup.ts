// Backup files, and the way in for data from prototype 1.
import { adoptGrinds, current, keepsakes, put, undoable } from './db';
import { brewingOf, inTweaks, upgrade } from './upgrade';
import { type Hue, HUES, isHue } from './colour';
import { ageOn, BREWS, coffeeKey, isoDay, type Axis, type Base, type Params, type Phase, type Rec, type Seed, type Settings, scaleSteps, tagged, type Step, type Tweaks } from './model';

/**
 * Raise this when a backup gains something that an older app would drop or change without a word: a field, or a new
 * choice for one. Older apps then say to update first. Every number up to this one must go on being read.
 */
const FORMAT = 6;

export function exportText(now = Date.now()) {
  // A brew in progress belongs to this device, not to the backup.
  const records = keepsakes().map((r) => (r.type === 'settings' ? { ...r, live: null, dials: {}, before: null } : r));
  const time = new Date(now).toTimeString().slice(0, 8).replaceAll(':', '');
  return { name: `bhinzi-${isoDay(now)}-${time}.json`, text: JSON.stringify({ bhinzi: FORMAT, exportedAt: now, records }) };
}

type Raw = Record<string, any>;
const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const words = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x).map((x) => str(x, 80)) : []);
const axis = (v: unknown): Axis => (v === -1 || v === 0 || v === 1 ? v : null);
const hue = (v: unknown): Hue => (isHue(v) ? v : HUES[0]);
const okId = (v: unknown): v is string => typeof v === 'string' && v.length < 100 && !!v && !(v in Object.prototype);

const params = (v: Raw = {}): Params => ({
  dose: num(v?.dose) ?? 15,
  water: num(v?.water) ?? 250,
  temp: num(v?.temp),
  grind: num(v?.grind),
  nudge: Number.isInteger(v?.nudge) ? Math.max(-9, Math.min(9, v.nudge)) : 0,
});

const step = (s: Raw): Step => ({ ...(okId(s?.id) ? { id: s.id } : {}), name: str(s?.name, 80), to: num(s?.to), secs: num(s?.secs), note: str(s?.note, 500), ...(typeof s?.elsewhere === 'boolean' && { elsewhere: s.elsewhere }) });

const tweaks = (v: Raw): Tweaks => {
  const { dose, temp, grind } = v;
  const pours = v.pours && typeof v.pours === 'object' ? Object.entries(v.pours).filter(([id, n]) => okId(id) && num(n)) : [];
  return {
    ...(num(dose) ? { dose } : {}),
    ...(num(temp) === null ? {} : { temp }),
    ...(num(grind) === null ? {} : { grind }),
    ...(v.nudge && params(v).nudge ? { nudge: params(v).nudge } : {}),
    ...(pours.length ? { pours: Object.fromEntries(pours) as Tweaks['pours'] } : {}),
  };
};
const isObject = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
/** What a cup was brewed with, from before it was kept as tweaks. `inTweaks` takes it from there, so it mustn't be lost here. */
const whole = (s: Raw) => ({ params: params(s?.params), ...(Array.isArray(s?.steps) && s.steps.length ? { steps: s.steps.map(step) } : {}) });

/** Rebuild a record field by field, so a damaged or hostile file can only ever yield whole records. */
export function clean(r: Raw): Rec | null {
  if (!r || typeof r !== 'object' || !okId(r.id) || (r.id === 'settings') !== (r.type === 'settings')) return null;
  const base: Base = { id: r.id, createdAt: num(r.createdAt) ?? 0, updatedAt: Math.min(Date.now(), num(r.updatedAt) ?? 0), deletedAt: num(r.deletedAt), ...(r.sample === true ? { sample: true } : {}) };
  switch (r.type) {
    case 'bag':
      return {
        ...base,
        type: 'bag',
        name: str(r.name, 200) || 'Coffee',
        roaster: str(r.roaster, 200),
        origin: str(r.origin, 200),
        roasted: /^\d{4}-\d\d-\d\d$/.test(r.roasted) ? r.roasted : '',
        size: num(r.size),
        price: num(r.price),
        gone: typeof r.gone === 'number' && Number.isFinite(r.gone) ? r.gone : 0,
        ...(Array.isArray(r.fixes) ? { fixes: r.fixes.filter((x: Raw) => Number.isFinite(x?.at) && Number.isFinite(x?.by)).map((x: Raw) => ({ at: x.at, by: x.by })) } : {}),
        roast: Number.isInteger(r.roast) && r.roast >= 0 && r.roast <= 10 ? r.roast : null,
        process: str(r.process, 200),
        notes: tagged(words(r.notes)),
        link: str(r.link),
        hue: hue(r.hue),
        finishedAt: num(r.finishedAt),
      };
    case 'recipe': {
      const steps = Array.isArray(r.steps) ? r.steps.map(step) : [];
      if (!steps.length) return null;
      return {
        ...base,
        type: 'recipe',
        name: str(r.name, 200) || 'Method',
        filter: str(r.filter, 80),
        brewerId: okId(r.brewerId) ? r.brewerId : null,
        ...(typeof r.inverted === 'boolean' ? { inverted: r.inverted } : {}),
        dose: num(r.dose) || 15,
        temp: num(r.temp),
        grind: num(r.grind),
        grinderId: okId(r.grinderId) ? r.grinderId : null,
        grindWord: str(r.grindWord, 80),
        steps,
        seeds: (Array.isArray(r.seeds) ? r.seeds : []).map(
          (s: Raw) => ({
            coffee: str(s?.coffee, 400),
            phase: ['Resting', 'Peak', 'Fading', 'Stale'].includes(s?.phase) ? s.phase : null,
            at: num(s?.at) ?? 0,
            ...(isObject(s?.tweaks) ? { tweaks: tweaks(s.tweaks) } : whole(s)),
          }),
        ) as Seed[],
      };
    }
    case 'cup':
      return {
        ...base,
        type: 'cup',
        bagId: okId(r.bagId) ? r.bagId : null,
        coffee: str(r.coffee, 200),
        roaster: str(r.roaster, 200),
        hue: hue(r.hue),
        recipeId: str(r.recipeId, 100),
        brewerId: okId(r.brewerId) ? r.brewerId : null,
        method: str(r.method, 200),
        ...(r.inverted === true ? { inverted: true } : {}),
        at: num(r.at) ?? base.createdAt,
        day: num(r.day),
        ...whole(r),
        // Without them, `inTweaks` works them out.
        ...(isObject(r.tweaks) ? { tweaks: tweaks(r.tweaks) } : ({} as { tweaks: Tweaks })),
        grindWord: str(r.grindWord, 80),
        grinderId: okId(r.grinderId) ? r.grinderId : null,
        fine: typeof r.fine === 'number' && Number.isFinite(r.fine) && r.fine ? r.fine : -1,
        ...(num(r.spoon) ? { spoon: r.spoon } : {}),
        secs: num(r.secs),
        ...(r.espresso === true ? { espresso: true } : {}),
        tossed: r.tossed === true,
        rating: Math.min(5, Math.round(num(r.rating) ?? 0)),
        taste: axis(r.taste),
        body: axis(r.body),
        adjust: r.adjust !== false,
        note: str(r.note, 10_000),
      };
    case 'gear': {
      if (!['brewer', 'grinder', 'kettle'].includes(r.kind)) return null;
      const min = num(r.min);
      const max = num(r.max);
      const ranged = min !== null && max !== null && max > min;
      return {
        ...base,
        type: 'gear',
        kind: r.kind,
        name: str(r.name, 200) || 'My gear',
        brewing: BREWS.includes(r.brewing) ? r.brewing : 'other',
        ...(typeof r.inverted === 'boolean' ? { inverted: r.inverted } : {}),
        holds: num(r.holds) || null,
        filters: words(r.filters),
        min: ranged ? min : null,
        max: ranged ? max : null,
        step: num(r.step) || 1,
        finer: r.finer === 'high' ? 'high' : 'low',
        start: Object.fromEntries(BREWS.flatMap((b) => (num(r.start?.[b]) === null ? [] : [[b, r.start[b]]]))),
      };
    }
    case 'settings':
      return {
        ...base,
        id: 'settings',
        type: 'settings',
        temp: r.temp === 'F' ? 'F' : 'C',
        bagUnit: r.bagUnit === 'oz' ? 'oz' : 'g',
        spoon: num(r.spoon) || null,
        sound: r.sound !== false,
        facts: r.facts !== false,
        bagId: okId(r.bagId) ? r.bagId : null,
        recipeId: okId(r.recipeId) ? r.recipeId : null,
        grinderId: okId(r.grinderId) ? r.grinderId : null,
        kettleId: okId(r.kettleId) ? r.kettleId : null,
        lowBy: ['never', 'cups', 'weight'].includes(r.lowBy) ? r.lowBy : r.lowCups === 0 ? 'never' : 'cups',
        lowCups: num(r.lowCups) || 3,
        lowWeight: num(r.lowWeight),
        welcomed: r.welcomed === true,
        sampled: r.sampled === true,
        dials: {},
        live: null,
      } satisfies Settings;
    default:
      return null;
  }
}

/** Records in a backup file. Throws if it isn't one. */
export function readBackup(text: string): Rec[] {
  let file: Raw;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("That file isn’t a Bhinzi backup");
  }
  if (!file || !Array.isArray(file.records) || !Number.isInteger(file.bhinzi) || file.bhinzi < 1) throw new Error("That file isn’t a Bhinzi backup");
  if (file.bhinzi > FORMAT) throw new Error('That backup is from a newer Bhinzi. Close and reopen the app to update it, then try again.');
  const rows = file.bhinzi >= 3 ? file.records : fromPrototype1(file.records);
  // Upgraded rows come later and win over the ones they replace.
  const latest = new Map([...rows, ...upgrade(rows)].filter((r) => r && typeof r === 'object').map((r) => [r.id, r]));
  const whole = [...latest.values()].map(clean).filter((r: Rec | null) => r !== null);
  return [...new Map([...whole, ...inTweaks(whole)].map((r) => [r.id, r])).values()];
}

const KINDS: [Rec['type'], string, string][] = [['bag', 'bag', 'bags'], ['recipe', 'method', 'methods'], ['cup', 'cup', 'cups'], ['gear', 'piece of gear', 'pieces of gear']];
/** "3 bags, 2 recipes, and 1 piece of gear" */
export function tally(records: Rec[]): string {
  const parts = KINDS.flatMap(([type, one, many]) => {
    const n = records.filter((r) => r.type === type).length;
    return n ? [`${n} ${n === 1 ? one : many}`] : [];
  });
  return new Intl.ListFormat('en-US').format(parts);
}

/** Add a backup to what's here. The newer version of a record wins, so nothing recent is lost. */
export function restoreBackup(text: string): { count: number; what: string; undo: () => void } {
  const records = readBackup(text);
  const came: Rec[] = [];
  const undo = undoable(() => {
    for (const r of records) {
      // Backups once held the trash as well.
      if (r.deletedAt !== null) continue;
      const mine = current(r.id);
      // Settings only fill in a new device; they never change one in use.
      if (mine && mine.type !== r.type) continue;
      if (r.type === 'settings' ? mine : mine && mine.updatedAt >= r.updatedAt) continue;
      put(r, false);
      if (r.type !== 'settings') came.push(r);
    }
    adoptGrinds();
  });
  return { count: came.length, what: tally(came), undo };
}

// ---------- Prototype 1 ----------

const PHASE_DAY: [Phase, number][] = [['Peak', 12], ['Resting', 3], ['Fading', 28], ['Stale', 50]];

/** Nine linked tables become bags, recipes, and cups. Dial-ins and their freshness stages become seeds. */
export function fromPrototype1(rows: Raw[]): Raw[] {
  const by = new Map(rows.filter((r) => r && typeof r === 'object').map((r) => [r.id, r]));
  const live = (table: string) => [...by.values()].filter((r) => r.table === table && r.deletedAt == null);
  const base = (r: Raw) => ({ id: r.id, createdAt: r.createdAt, updatedAt: r.updatedAt, deletedAt: null });
  const tags = (ids: unknown) => (Array.isArray(ids) ? ids.map((id) => by.get(id)?.name).filter(Boolean) : []);
  const naming = (coffee: Raw | undefined) => ({
    name: [coffee?.origin, coffee?.estate].filter(Boolean).join(' ') || 'Coffee',
    roaster: by.get(coffee?.roasterId)?.name ?? '',
  });

  /** Prototype 1 kept water per step; a scale shows the running total. */
  const steps = (parts: Raw[] = [], values: Raw[] = []): Step[] => {
    let sum = 0;
    return parts.map((p, i) => {
      const water = num(values[i]?.water);
      if (water !== null && !p.postBrew) sum += water;
      return { name: str(p.name), note: str(p.instructions), secs: num(values[i]?.duration), to: water === null ? null : p.postBrew ? water : sum, ...(p.postBrew ? { elsewhere: true } : {}) };
    });
  };
  const paramsOf = (parts: Raw[], v: Raw): Params => ({
    dose: num(v?.dose) ?? 15,
    temp: num(v?.temp),
    grind: num(v?.grind),
    water: steps(parts, v?.steps).reduce((n, s) => s.to ?? n, 0),
    nudge: 0,
  });

  const recipeOf = (m: Raw, v: Raw, its: Step[], seeds: Raw[]) => ({
    ...base(m),
    type: 'recipe',
    name: m.name,
    filter: v?.filter,
    brewerId: by.get(m.brewerId)?.deletedAt == null ? (m.brewerId ?? null) : null,
    grinderId: m.grinderId ?? null,
    dose: v?.dose,
    temp: v?.temp,
    grind: v?.grind,
    grindWord: '',
    steps: its,
    seeds,
  });

  // A coffee with no bag left comes along as a finished one, so it can be bought again.
  const bagRows = [
    ...live('beans'),
    ...live('coffee').filter((c) => !live('beans').some((b) => b.coffeeId === c.id)).map((c) => ({ ...base(c), coffeeId: c.id, finished: true }) as Raw),
  ];
  const bags = bagRows.map((b, i) => {
    const coffee = by.get(b.coffeeId);
    return {
      ...base(b),
      type: 'bag',
      ...naming(coffee),
      origin: coffee?.origin,
      roasted: b.roastDate,
      size: num(b.qty) || null,
      gone: b.usedElsewhere ?? 0,
      roast: coffee?.roastLevel,
      process: coffee?.process,
      notes: tags(coffee?.tagIds),
      link: coffee?.url,
      hue: HUES[i % HUES.length],
      finishedAt: b.finished ? b.updatedAt : null,
    };
  });
  const recipes = live('method').flatMap((m) => {
    const seeds: Raw[] = [];
    const own: Raw[] = [];
    const usual = steps(m.steps, m.values?.steps);
    const coffees = new Set(live('dialin').filter((d) => d.methodId === m.id).map((d) => d.coffeeId));
    for (const coffeeId of coffees) {
      const d = live('dialin').filter((x) => x.methodId === m.id && x.coffeeId === coffeeId).sort((a, b) => b.version - a.version)[0];
      const { name, roaster } = naming(by.get(coffeeId));
      const common = { coffee: coffeeKey({ name, roaster }), at: num(d.updatedAt) ?? 0 };
      const values = paramsOf(m.steps, d.values);
      // Other pours or times than the method's make it a recipe of its own.
      const its = steps(m.steps, d.values?.steps);
      const differs = JSON.stringify(scaleSteps(usual, values.water)) !== JSON.stringify(its);
      const into: Raw[] = differs ? [] : seeds;
      if (differs) own.push({ ...recipeOf(m, d.values, its, into), ...base(d), name: `${m.name}, ${name}` });
      for (const [phase, day] of PHASE_DAY) {
        const stage = (d.stages ?? []).find((s: Raw) => day >= s.fromDay && (s.toDay == null || day <= s.toDay));
        const o = stage?.overrides ?? {};
        into.push({
          ...common,
          phase,
          params: { ...values, dose: o.dose ?? values.dose, temp: o.temp ?? values.temp, grind: o.grind === undefined ? values.grind : o.grind },
        });
      }
    }
    return [recipeOf(m, m.values, usual, seeds), ...own];
  });
  const cups = live('brew')
    .filter((b) => b.status === 'completed' || b.doseOutcome === 'discarded')
    .map((b) => {
      const bag = by.get(b.beansId);
      const { name, roaster } = naming(by.get(bag?.coffeeId));
      const review = live('review').find((r) => r.brewId === b.id);
      return {
        ...base(b),
        type: 'cup',
        bagId: b.beansId,
        coffee: name,
        roaster,
        hue: bags.find((x) => x.id === b.beansId)?.hue,
        recipeId: b.methodId,
        recipe: by.get(b.methodId)?.name,
        at: b.startedAt,
        day: ageOn(bag?.roastDate ?? '', b.startedAt),
        grinderId: by.get(b.methodId)?.grinderId ?? null,
        params: { ...paramsOf(b.steps, b.planned), dose: num(b.actualDose) ?? b.planned?.dose },
        secs: b.endedAt && b.actual?.[0]?.startedAt ? (b.endedAt - b.actual[0].startedAt) / 1000 : null,
        tossed: b.status !== 'completed',
        rating: review?.rating ?? 0,
        adjust: false,
        note: [tags(review?.tagIds).join(', '), review?.text].filter(Boolean).join('. '),
      };
    });
  // It never asked how fine a grinder's steps are; the settings used on it tell.
  const stepOf = (id: string) => {
    const used = live('method').filter((m) => m.grinderId === id).flatMap((m) => [m.values, ...live('dialin').filter((d) => d.methodId === m.id).map((d) => d.values)]).map((v) => num(v?.grind) ?? 0);
    return [1, 0.5].find((step) => used.every((n) => Number.isInteger(n / step))) ?? 0.1;
  };
  const gear = live('equipment')
    .filter((e) => e.type !== 'scale')
    .map((e) => {
      const name = [e.make, e.model].filter(Boolean).join(' ').replace(/^AeroPress Original$/, 'AeroPress');
      return { ...base(e), type: 'gear', kind: e.type, name, brewing: brewingOf(name), holds: num(e.maxCapacity), filters: e.filterTypes, min: num(e.grindMin), max: num(e.grindMax), step: stepOf(e.id), finer: 'low', start: {} };
    });
  return [...bags, ...gear, ...recipes, ...cups];
}

