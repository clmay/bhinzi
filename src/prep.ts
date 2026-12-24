// What to do before the clock starts: slow things first, so nothing waits on the kettle.
import { type Brewing, fromKettle, grams, poured, stepName, waterOf, type Params, type Step } from './model';

export interface Task {
  id: string;
  what: string;
  detail: string;
}

export function prepFor(a: {
  params: Params;
  steps: Step[];
  brewing: Brewing;
  inverted?: boolean;
  filter: string;
  /** Already in words, in the user's units. */
  temp: string;
  grind: string;
  coffee?: string;
  grinder?: string;
  kettle?: string;
}): Task[] {
  const { params: p, brewing: b } = a;
  const water = grams(waterOf(a.steps));
  const paper = a.filter.toLowerCase() === 'paper';
  const out: Task[] = [];
  const add = (id: string, what: string, detail = '') => out.push({ id, what, detail });

  if (b === 'espresso') add('machine', 'Switch the machine on', 'Portafilter in, so it heats up too');
  else if (b === 'drip') add('tank', `Fill the tank to ${water}`, 'Fresh, cold water');
  else {
    const hot = grams(fromKettle(a.steps));
    const more = paper && b !== 'moka' ? `${hot}, and some to rinse the filter` : `At least ${hot}`;
    if (fromKettle(a.steps)) add('kettle', p.temp === null ? 'Heat the water' : `Set the kettle to ${a.temp}`, [a.kettle, more].filter(Boolean).join(' · '));
    a.steps.forEach((s, i) => {
      const some = poured(a.steps, i) ?? 0;
      if (s.elsewhere && some > 0) add(`other-${i}`, `Have ${grams(some)} of other water ready`, `For ${stepName(s, i)}, not from the kettle`);
    });
  }

  add('weigh', `Weigh ${grams(p.dose)} of coffee`, a.coffee);
  add('grind', p.grind === null ? `Grind it ${a.grind.toLowerCase()}` : `Set the grinder to ${a.grind}`, a.grinder);

  if (b === 'pourover' || b === 'release') {
    if (paper) add('filter', 'Rinse the filter', 'It warms the brewer too. Tip the water out');
    else add('filter', a.filter ? `Put the ${a.filter.toLowerCase()} filter in` : 'Set up the brewer');
  } else if (b === 'aeropress') {
    add('filter', paper ? 'Rinse the filter in its cap' : a.filter ? `Put the ${a.filter.toLowerCase()} filter in its cap` : 'Put the filter in its cap');
    if (a.inverted) add('brewer', 'Stand it upside down', 'Plunger in just far enough to seal');
    else add('brewer', 'Cap on, over a sturdy cup');
  } else if (b === 'french') add('brewer', 'Warm the press', 'Swirl some hot water round it, then tip it out');
  else if (b === 'drip') add('filter', a.filter ? `Put the ${a.filter.toLowerCase()} filter in` : 'Put the filter in', 'Coffee in, shaken level');
  else if (b === 'espresso') add('puck', 'Fill the basket and tamp', 'Level, and all the way round');
  // Recipes from before this list had filling the base as their first step.
  else if (b === 'moka' && !/^fill/i.test(a.steps[0]?.name ?? '')) add('base', `Fill the base with ${water}`, 'Up to just under the valve');

  if (b === 'drip') add('go', 'Switch it on', 'It does the rest');
  else if (b === 'moka') add('basket', 'Fill the basket', 'Level it, but don’t press it down');
  else if (b === 'espresso') add('scale', 'Cup on the scale, set to zero');
  else add('scale', 'Coffee in, on the scale, set to zero');
  return out;
}
