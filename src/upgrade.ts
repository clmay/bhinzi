// Tags weren't always lower case, and a roast was one of three words. Prototype 2 kept a brewer's size on the recipe and knew nothing of grinders. Bring its records up to date.
import { type Brewing, isInverted, isTopUp, scaleSteps, tagged } from './model';

type Raw = Record<string, any>;

export const brewingOf = (name: string): Brewing => {
  const n = name.toLowerCase();
  if (/aero\s*press/.test(n)) return 'aeropress';
  if (/moccamaster|mr\.? coffee|(drip|coffee) ?(machine|maker)/.test(n)) return 'drip';
  if (/espresso|portafilter/.test(n)) return 'espresso';
  if (/moka|bialetti|stovetop/.test(n)) return 'moka';
  if (/clever|switch|release/.test(n)) return 'release';
  if (/french|cafeti|plunger|chambord/.test(n)) return 'french';
  if (/v60|chemex|kalita|wave|origami|pour|drip|melitta|stagg/.test(n)) return 'pourover';
  return 'other';
};

/** Ready-made recipes that went straight to the full pour: give them a bloom first. Ones the user rewrote stay as they are. */
const PLAIN_POUR = /^(Rinse the filter first\. )?Wet all the coffee(\.|, then set the plunger on top to seal\.)$|^Pour it all in, wetting everything\.$/;
function withBloom(r: Raw): Raw {
  const [first, second] = Array.isArray(r.steps) ? r.steps : [];
  if (first?.name !== 'Pour' || second?.name !== 'Steep' || !PLAIN_POUR.test(first.note ?? '') || !(first.to > 0) || !(r.dose > 0)) return r;
  const to = Math.min(Math.round((r.dose * 3) / 5) * 5, Math.round(first.to / 2));
  const seal = /plunger/.test(first.note) ? 'Then set the plunger on top to seal.' : 'Slow and steady.';
  return { ...r, steps: [{ name: 'Bloom', to, secs: 30, note: 'Wet all the coffee, then swirl.' }, { ...first, note: seal }, ...r.steps.slice(1)] };
}

/** Steps we once gave a time they had no use for: what they said, how long it was, and what they say now. */
const UNTIMED: [name: string, secs: number, was: string[], now: string][] = [
  ['Drain', 50, ['Let it run through.'], 'Let it run through. About 50 seconds is usual.'],
  ['Drain', 60, ['Let it run through.'], 'Let it run through. About a minute is usual.'],
  ['Drain', 75, ['Let it run through.'], 'Let it run through. A little over a minute is usual.'],
  ['Flip', 10, ['Turn it over onto the cup, then let it settle.'], 'Turn it over onto the cup, and let it settle.'],
  ['Flip', 10, ['Then let it settle.'], 'Let it settle.'],
  ['Stir', 30, ['Break the crust and skim the foam.'], 'Break the crust, and skim the foam.'],
  ['Press', 20, ['Press only to the surface, then pour.'], 'Only as far as the surface, then pour.'],
  ['Stir', 15, ['Three gentle stirs.'], 'Three times, gently.'],
  ['Release', 60, ['Set it on the cup and let it drain.'], 'Set it on the cup and let it drain. About a minute is usual.'],
  ['Stop', 15, ['Off the heat as it turns pale. Cool the base under the tap.'], 'Off the heat as it turns pale, and cool the base under the tap.'],
];
/**
 * A recipe, a cup, or a coffee's dial-in, without those times. Only steps still exactly as we wrote them: the new words tell
 * them apart, so a time given to one later stays. A top-up loses its time whoever wrote it.
 */
function untimed(r: Raw): Raw {
  let changed = false;
  const steps = (Array.isArray(r?.steps) ? r.steps : []).map((s: Raw) => {
    if (typeof s?.name === 'string' && isTopUp({ name: s.name }) && s.secs != null) {
      changed = true;
      return { ...s, secs: null };
    }
    const hit = UNTIMED.find(([name, secs, was]) => s?.name === name && s.secs === secs && was.includes(s.note));
    if (!hit) return s;
    changed = true;
    return { ...s, secs: null, note: hit[3] };
  });
  const seeds = Array.isArray(r?.seeds) ? r.seeds.map(untimed) : [];
  const reseed = seeds.some((s: Raw, i: number) => s !== r.seeds[i]);
  return changed || reseed ? { ...r, ...(changed ? { steps } : {}), ...(reseed ? { seeds } : {}) } : r;
}

const ROASTS: Record<string, number> = { light: 0, medium: 5, dark: 10 };

/** Returns the records that changed or were made. */
export function upgrade(rows: Raw[]): Raw[] {
  const out: Raw[] = [];
  const made = new Map<string, Raw>();
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue;
    if (r.type === 'bag') {
      const now = {
        ...r,
        origin: r.origin ?? '',
        notes: Array.isArray(r.notes) ? tagged(r.notes.filter((n) => typeof n === 'string')) : [],
        roast: typeof r.roast === 'number' ? r.roast : (ROASTS[r.roast] ?? null),
      };
      if (r.origin === undefined || r.roast !== now.roast || String(now.notes) !== String(r.notes)) out.push(now);
    } else if (r.type === 'recipe' && r.brewerId === undefined) {
      const { holds, ...rest } = r;
      let brewerId: string | null = null;
      if (typeof holds === 'number' && holds > 0) {
        const brewing = brewingOf(String(r.name));
        const name = brewing === 'aeropress' ? 'AeroPress' : String(r.name);
        const key = `${name}|${holds}`;
        const gear = made.get(key) ?? {
          id: `${r.id}-brewer`, type: 'gear', kind: 'brewer', name, brewing, holds, createdAt: r.createdAt, updatedAt: r.updatedAt, deletedAt: r.deletedAt ?? null,
          filters: r.filter ? [r.filter] : [], min: null, max: null, step: 1, finer: 'low', start: {},
        };
        // Shared by a recipe that's still here, so it stays too.
        if (r.deletedAt == null) gear.deletedAt = null;
        made.set(key, gear);
        brewerId = gear.id;
      }
      out.push(withBloom({ ...rest, brewerId, grinderId: null }));
    } else if (r.type === 'recipe' && withBloom(r) !== r) out.push(withBloom(r));
  }
  // Cups used to name their recipe; now they name the brewer.
  const latest = new Map([...rows, ...made.values(), ...out].map((r) => [r?.id, r]));
  for (const c of rows) {
    if (c?.type !== 'cup' || (c.grinderId !== undefined && c.brewerId !== undefined)) continue;
    const { recipe, ...rest } = c;
    const r = latest.get(c.recipeId);
    const g = latest.get(r?.brewerId);
    out.push({
      ...rest,
      ...(c.grinderId === undefined ? { grinderId: null, fine: -1 } : {}),
      ...(c.brewerId === undefined ? { brewerId: g?.id ?? null, method: g?.name ?? recipe ?? '', ...(r && isInverted({ name: String(r.name), inverted: r.inverted }) ? { inverted: true } : {}) } : {}),
    });
  }
  // Cups and dial-ins used to take their pours from the recipe as it stood. They get their own copy, so editing it can't reach them.
  const all = new Map([...latest, ...out.map((r) => [r.id, r] as const)]);
  const poursOf = (r: Raw | undefined, water: unknown) =>
    Array.isArray(r?.steps) && r.steps.length && typeof water === 'number' && water > 0 ? { steps: scaleSteps(r.steps, water) } : null;
  const own = new Map(out.map((r) => [r.id, r]));
  for (const r of all.values()) {
    if (r?.type === 'cup' && !r.steps) {
      const its = poursOf(all.get(r.recipeId), r.params?.water);
      if (its) own.set(r.id, { ...r, ...its });
    } else if (r?.type === 'recipe' && Array.isArray(r.seeds) && r.seeds.some((s: Raw) => s && !s.steps && poursOf(r, s.params?.water)))
      own.set(r.id, { ...r, seeds: r.seeds.map((s: Raw) => (s && !s.steps ? { ...s, ...poursOf(r, s.params?.water) } : s)) });
  }
  for (const [id, r] of new Map([...all, ...own])) {
    if (r?.type !== 'recipe' && r?.type !== 'cup') continue;
    const now = untimed(r);
    if (now !== r) own.set(id, now);
  }
  return [...made.values(), ...own.values()];
}
