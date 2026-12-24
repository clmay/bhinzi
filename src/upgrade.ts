// Tags weren't always lower case, and a roast was one of three words. Prototype 2 kept a brewer's size on the recipe and knew nothing of grinders. Bring its records up to date.
import { type Bag, type Brewing, type Cup, type Gear, isInverted, numbersOf, type Params, type Rec, type Recipe, scaleSteps, type Settings, samePours, startFor, type Step, tagged, type Tweaks, tweaksFrom, withIds } from './model';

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

/** Our old words for a step, and what it says now. With a time: one we once gave it that it had no use for, so that goes too. */
const REWORDED: [name: string, was: string, now: string, secs?: number][] = [
  ['Bloom', 'Wet all the coffee.', 'Wet all the grounds.'],
  ['Bloom', 'Wet all the coffee, then swirl.', 'Wet all the grounds, then swirl.'],
  ['Bloom', 'Wet all the coffee, then stir gently.', 'Wet all the grounds, then stir gently.'],
  ['Bloom', 'Stir to wet all the coffee.', 'Wet all the grounds, then stir.'],
  ['Bloom', 'Valve shut. Wet all the coffee, then swirl.', 'With the valve closed, wet all the grounds, then swirl.'],
  ['First pour', 'Slow circles, from the middle out.', 'Pour in slow circles from the centre outward.'],
  ['First pour', 'Small circles in the middle.', 'Pour in small circles near the centre.'],
  ['Second pour', 'Keep it gentle, then give one last swirl.', 'Pour in slow circles, then swirl once.'],
  ['Second pour', 'Small circles again.', 'Pour in small circles near the centre.'],
  ['Second pour', 'Keep the level steady.', 'Pour steadily, keeping the water level constant.'],
  ['Pour', 'Slow circles.', 'Pour in slow circles.'],
  ['Pour', 'Slow and steady.', 'Pour slowly and steadily.'],
  ['Pour', 'Then screw the cap on.', 'Pour in the water, then screw on the cap and filter.'],
  ['Pour', 'Then set the plunger on top to seal.', 'Pour in the water, then insert the plunger to seal.'],
  ['Drain', 'Let it run through.', 'Let the water drain through, about 50 seconds.', 50],
  ['Drain', 'Let it run through.', 'Let the water drain through, about a minute.', 60],
  ['Drain', 'Let it run through.', 'Let the water drain through, about 75 seconds.', 75],
  ['Drain', 'Let it run through.', 'Let the water drain through.'],
  ['Drain', 'Let it run through. About 50 seconds is usual.', 'Let the water drain through, about 50 seconds.'],
  ['Drain', 'Let it run through. About a minute is usual.', 'Let the water drain through, about a minute.'],
  ['Drain', 'Let it run through. A little over a minute is usual.', 'Let the water drain through, about 75 seconds.'],
  ['Steep', 'Pour it all in and set the plunger on top to seal. Swirl at the end.', 'Pour in the water, then insert the plunger to seal. Swirl just before pressing.'],
  ['Steep', 'Pour it all in and screw the cap on. Swirl at the end.', 'Pour in the water, then screw on the cap and filter. Swirl just before pressing.'],
  ['Steep', 'Pour in smooth, gentle circles. Screw the cap and filter on, then wait.', 'Pour in slow circles, then screw on the cap and filter.'],
  ['Steep', 'Stir once, gently. Screw the cap on.', 'Pour in the water and stir once, then screw on the cap and filter.'],
  ['Steep', 'Pour it all in, then lid on, plunger up.', 'Pour in the water, then put the lid on with the plunger up.'],
  ['Steep', 'Pour it all in, then lid on.', 'Pour in the water, then put the lid on.'],
  ['Steep', 'Pour it all in, then leave it be.', 'Pour in the water, then wait.'],
  ['Steep', 'Leave it be. Swirl at the end.', 'Wait, then swirl just before pressing.'],
  ['Steep', 'Lid on.', 'Put the lid on.'],
  ['Steep', 'Lid on, plunger up.', 'Put the lid on with the plunger up.'],
  ['Stir', 'Break the crust and skim the foam.', 'Stir the crust, then skim off the foam.', 30],
  ['Stir', 'Break the crust and skim the foam.', 'Stir the crust, then skim off the foam.'],
  ['Stir', 'Break the crust, and skim the foam.', 'Stir the crust, then skim off the foam.'],
  ['Stir', 'Three gentle stirs.', 'Stir gently three times.', 15],
  ['Stir', 'Three gentle stirs.', 'Stir gently three times.'],
  ['Stir', 'Three times, gently.', 'Stir gently three times.'],
  ['Settle', 'Let the grounds sink.', 'Wait for the grounds to sink.'],
  ['Flip', 'Turn it over onto the cup, then let it settle.', 'Take the press off the scale, hold the cup against the cap, and turn both over. Let it settle.'],
  ['Press', 'Slow and steady. Stop at the hiss.', 'Take the cup and press off the scale, then press slowly and steadily. Stop when you hear a hiss.'],
  ['Press', 'Press gently. Stop at the hiss.', 'Press gently. Stop when you hear a hiss.'],
  ['Press', 'Flip onto the cup and press gently. Stop at the hiss.', 'Turn the press over onto the cup, then press slowly. Stop when you hear a hiss.'],
  ['Press', 'Press only to the surface, then pour.', 'Lower the plunger to the surface of the coffee, then pour.', 20],
  ['Press', 'Press only to the surface, then pour.', 'Lower the plunger to the surface of the coffee, then pour.'],
  ['Press', 'Only as far as the surface, then pour.', 'Lower the plunger to the surface of the coffee, then pour.'],
  ['Top up', 'Add water to the cup to bring it to full.', 'Add water to the cup.'],
  ['Top up', 'Add water to the cup until it’s full.', 'Add water to the cup.'],
  ['Release', 'Set it on the cup and let it drain.', 'Open the valve over the cup and let the coffee drain, about a minute.', 60],
  ['Release', 'Set it on the cup and let it drain.', 'Open the valve over the cup and let the coffee drain.'],
  ['Release', 'Set it on the cup and let it drain. About a minute is usual.', 'Open the valve over the cup and let the coffee drain, about a minute.'],
  ['Brew', 'The machine does the rest.', 'Wait for the machine to finish.'],
  ['Brew', 'Medium-low heat, lid open. Wait for a steady, honey-coloured stream.', 'Heat on medium-low with the lid open until the coffee flows steadily.'],
  ['Stop', 'Off the heat as it turns pale. Cool the base under the tap.', 'When the stream turns pale, take the pot off the heat and cool the base under the tap.', 15],
  ['Stop', 'Off the heat as it turns pale. Cool the base under the tap.', 'When the stream turns pale, take the pot off the heat and cool the base under the tap.'],
  ['Stop', 'Off the heat as it turns pale, and cool the base under the tap.', 'When the stream turns pale, take the pot off the heat and cool the base under the tap.'],
  ['Shot', 'Start the pump and the clock together. Stop when the scale gets there.', 'Start the pump and the timer together. Stop at the target weight.'],
  // The scale is only for pouring on.
  ['Flip', 'Hold the cup against the cap and turn both over, then let it settle.', 'Take the press off the scale, hold the cup against the cap, and turn both over. Let it settle.'],
  ['Press', 'Press slowly and steadily. Stop when you hear a hiss.', 'Take the cup and press off the scale, then press slowly and steadily. Stop when you hear a hiss.'],
  // Clearer about what "it" was.
  ['Press', 'Press slowly and steadily. Stop when it hisses.', 'Take the cup and press off the scale, then press slowly and steadily. Stop when you hear a hiss.'],
  ['Press', 'Press gently. Stop when it hisses.', 'Press gently. Stop when you hear a hiss.'],
  ['Press', 'Turn it over onto the cup, then press slowly. Stop when it hisses.', 'Turn the press over onto the cup, then press slowly. Stop when you hear a hiss.'],
  ['Release', 'Open the valve over the cup and let it drain, about a minute.', 'Open the valve over the cup and let the coffee drain, about a minute.'],
  ['Release', 'Open the valve over the cup and let it drain.', 'Open the valve over the cup and let the coffee drain.'],
  ['Stop', 'When the stream turns pale, take it off the heat and cool the base under the tap.', 'When the stream turns pale, take the pot off the heat and cool the base under the tap.'],
];
/**
 * Settling after a flip is a wait, and a drain is part of how long a brew takes, but for a while we took their times away.
 * These are the words we left them with, and what they say with a time again.
 */
const TIMED: Record<string, [now: string, secs: number]> = {
  'Flip: Hold the cup against the cap and turn both over.': ['Take the press off the scale, hold the cup against the cap, and turn both over. Let it settle.', 10],
  'Flip: Turn it over onto the cup, and let it settle.': ['Take the press off the scale, hold the cup against the cap, and turn both over. Let it settle.', 10],
  'Flip: Let it settle.': ['Then let it settle.', 10],
  'Drain: Let the water drain through, about 50 seconds.': ['Let the water drain through.', 50],
  'Drain: Let the water drain through, about a minute.': ['Let the water drain through.', 60],
  'Drain: Let the water drain through, about 75 seconds.': ['Let the water drain through.', 75],
  'Release: Open the valve over the cup and let the coffee drain, about a minute.': ['Open the valve over the cup and let the coffee drain.', 60],
};
const timed = (s: Raw): Raw => {
  const key = `${s.name}: ${text(s.note)}`;
  if (s.secs !== null || !Object.hasOwn(TIMED, key)) return s;
  const [note, secs] = TIMED[key];
  return { ...s, note, secs };
};

/**
 * A recipe, a cup, or a coffee's dial-in, with its steps as we'd write them today. The user's own words stay. Once a step has
 * the new words it's left alone, so a time given back to it stays too.
 */
function reworded(r: Raw): Raw {
  let changed = false;
  const steps = (Array.isArray(r?.steps) ? r.steps : []).map((s: Raw) => {
    if (typeof s?.name !== 'string') return s;
    const hit = REWORDED.find(([name, was, , secs]) => s.name === name && s.note === was && (secs === undefined || secs === s.secs));
    const now = timed(hit ? { ...s, note: hit[2], ...(hit[3] ? { secs: null } : {}) } : s);
    if (now !== s) changed = true;
    return now;
  });
  const seeds = Array.isArray(r?.seeds) ? r.seeds.map(reworded) : [];
  const reseed = seeds.some((s: Raw, i: number) => s !== r.seeds[i]);
  return changed || reseed ? { ...r, ...(changed ? { steps } : {}), ...(reseed ? { seeds } : {}) } : r;
}

/** A damaged file can have anything where words should be, even something that can't be turned into words. */
const text = (v: unknown) => (typeof v === 'string' ? v : '');

const ROASTS: Record<string, number> = { light: 0, medium: 5, dark: 10 };

/** Returns the records that changed or were made. */
export function upgrade(rows: Raw[]): Raw[] {
  const out: Raw[] = [];
  const made = new Map<string, Raw>();
  for (const r of rows) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string') continue;
    if (r.type === 'bag') {
      const now = {
        ...r,
        origin: r.origin ?? '',
        notes: Array.isArray(r.notes) ? tagged(r.notes.filter((n) => typeof n === 'string')) : [],
        roast: typeof r.roast === 'number' ? r.roast : (ROASTS[text(r.roast)] ?? null),
      };
      if (r.origin === undefined || r.roast !== now.roast || JSON.stringify(now.notes) !== JSON.stringify(r.notes)) out.push(now);
    } else if (r.type === 'recipe' && r.brewerId === undefined) {
      const { holds, ...rest } = r;
      let brewerId: string | null = null;
      if (typeof holds === 'number' && holds > 0) {
        const brewing = brewingOf(text(r.name));
        const name = brewing === 'aeropress' ? 'AeroPress' : text(r.name);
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
      ...(c.brewerId === undefined ? { brewerId: g?.id ?? null, method: g?.name ?? recipe ?? '', ...(r && isInverted({ name: text(r.name), inverted: r.inverted }) ? { inverted: true } : {}) } : {}),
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
    const now = reworded(r);
    if (now !== r) own.set(id, now);
  }
  return [...made.values(), ...own.values()];
}

/**
 * A coffee's numbers used to be kept whole, apart from the method's. Now only what differs from the method is kept, so each
 * step has an id, and cups, numbers from prototype 1, and changes not brewed yet say how they differ from the method as it is
 * now. What a cup was brewed with stays as it is. Takes whole records, and returns the ones that changed.
 */
export function inTweaks(records: Rec[]): Rec[] {
  const all = new Map<string, Rec>(records.map((r) => [r.id, r]));
  const out = new Map<string, Rec>();
  const keep = (r: Rec) => void (all.set(r.id, r), out.set(r.id, r));
  const get = <T extends Rec>(type: T['type'], id: string | null | undefined) => {
    const r = id ? all.get(id) : undefined;
    return r?.type === type ? (r as T) : undefined;
  };
  /** A cup's steps go by the ids of the method's, where they're the same ones. */
  const known = (steps: Step[], r: Recipe | null | undefined): Step[] => {
    const ids = new Map((r && samePours(steps, r.steps))?.map(([i, n]) => [i, r!.steps[n].id]));
    return steps.map((s, i) => ({ ...s, id: s.id ?? ids.get(i) ?? `was${i}` }));
  };
  const own = (r: Recipe, grinderId: string | null) => numbersOf(r, get<Gear>('gear', grinderId) ?? null, get<Gear>('gear', r.brewerId)?.brewing).params;
  const recipes = () => [...all.values()].filter((r) => r.type === 'recipe' && r.deletedAt === null) as Recipe[];

  for (const r of records) {
    if (r.type !== 'recipe') continue;
    const steps = withIds(r.steps);
    const was = r.seeds as (Recipe['seeds'][number] & { params?: Params; steps?: Recipe['steps'] })[];
    if (steps === r.steps && !was.some((s) => s.params)) continue;
    const now = { ...r, steps };
    keep({ ...now, seeds: was.map(({ params, steps: its, ...s }) => (params ? { ...s, tweaks: tweaksFrom(params, its, now, own(now, now.grinderId)) } : s)) });
  }

  for (const c of records) {
    if (c.type !== 'cup' || (c.tweaks as Tweaks | undefined)) continue;
    // Its numbers counted for every method of the brewer. If its own is gone, they're the one's that took its place.
    const mine = get<Recipe>('recipe', c.recipeId);
    const r = mine?.deletedAt === null ? mine : (recipes().find((x) => !!c.brewerId && x.brewerId === c.brewerId && isInverted(x) === !!c.inverted) ?? mine);
    keep({
      ...c,
      ...(r ? { recipeId: r.id } : {}),
      ...(c.steps ? { steps: known(c.steps, r) } : {}),
      tweaks: r ? tweaksFrom(c.params, c.steps, r, own(r, c.grinderId)) : {},
    });
  }

  const s = get<Settings>('settings', 'settings');
  if (!s) return [...out.values()];
  type Old = { params?: Partial<Params>; defaults?: boolean; grinderId: string | null; stage?: Settings['dials'][string]['stage'] };
  const old = Object.entries((s.dials ?? {}) as unknown as Record<string, Old>);
  const dials: Settings['dials'] = {};
  for (const [key, d] of old) {
    if (!d.params) {
      dials[key] = s.dials[key];
      continue;
    }
    // They belonged to a brewer, or to a recipe before that.
    const [bagId, id] = key.split('|');
    const using = get<Recipe>('recipe', s.recipeId);
    const r = get<Recipe>('recipe', id) ?? (using?.brewerId === id ? using : recipes().find((x) => x.brewerId === id));
    if (!r) continue;
    const mill = get<Gear>('gear', d.grinderId) ?? null;
    const cups = d.defaults ? [] : ([...all.values()].filter((x) => x.type === 'cup' && x.deletedAt === null) as Cup[]);
    const from = startFor(get<Bag>('bag', bagId) ?? null, d.defaults ? { ...r, seeds: [] } : r, cups, Date.now(), mill, get<Gear>('gear', r.brewerId)?.brewing);
    const params = { ...from.params, ...d.params };
    dials[`${bagId}|${r.id}`] = { tweaks: tweaksFrom(params, scaleSteps(from.steps, params.water), r, own(r, d.grinderId)), grinderId: d.grinderId, ...(d.stage ? { stage: d.stage } : {}) };
  }
  const live = s.live && !(s.live.tweaks as Tweaks | undefined) ? s.live : null;
  const its = live && get<Recipe>('recipe', live.recipeId);
  if (live || old.some(([, d]) => d.params))
    keep({ ...s, dials, live: live ? { ...live, steps: known(live.steps, its), tweaks: its ? tweaksFrom(live.params, live.steps, its, own(its, s.grinderId)) : {} } : s.live });
  return [...out.values()];
}
