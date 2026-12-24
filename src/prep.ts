// What to do before the clock starts: slow things first, so nothing waits on the kettle.
import { type Brewing, coffeeText, fromKettle, grams, needs, poured, stepName, waterOf, type Params, type Step } from './model';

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
  /** Grams in a tablespoon, if that's how the coffee is measured. */
  spoon?: number | null;
  grinder?: string;
  kettle?: string;
}): Task[] {
  const { params: p, brewing: b } = a;
  const water = grams(waterOf(a.steps));
  const paper = a.filter.toLowerCase() === 'paper';
  /** The grounds keep some of the water, so filling the cup takes more than the numbers differ by. */
  const topUp = needs(a.steps) < waterOf(a.steps);
  const out: Task[] = [];
  const add = (id: string, what: string, detail = '') => out.push({ id, what, detail });

  if (b === 'espresso') add('machine', 'Switch the machine on', 'Leave the portafilter in to heat up');
  else if (b === 'drip') add('tank', `Fill the tank to ${water}`, 'Fresh, cold water');
  else {
    const hot = grams(fromKettle(a.steps));
    const more = paper && b !== 'moka' ? `${hot}, and some to rinse the filter` : `At least ${hot}`;
    if (fromKettle(a.steps)) add('kettle', p.temp === null ? 'Heat the water' : `Set the kettle to ${a.temp}`, [a.kettle, more].filter(Boolean).join(' · '));
    a.steps.forEach((s, i) => {
      const some = poured(a.steps, i) ?? 0;
      if (s.elsewhere && some > 0) add(`other-${i}`, `Have ${topUp && i === a.steps.length - 1 ? 'at least ' : ''}${grams(some)} of other water ready`, `For ${stepName(s, i)}, not from the kettle`);
    });
  }

  add('weigh', `${a.spoon ? 'Measure' : 'Weigh'} ${coffeeText(p.dose, a.spoon)} of coffee`, a.coffee);
  add('grind', p.grind === null ? `Grind the coffee ${a.grind.toLowerCase()}` : `Set the grinder to ${a.grind}`, a.grinder);

  if (b === 'pourover' || b === 'release') {
    if (paper) add('filter', 'Rinse the filter', 'Then tip the water out');
    else add('filter', a.filter ? `Put the ${a.filter.toLowerCase()} filter in` : 'Set up the brewer');
  } else if (b === 'aeropress') {
    add('filter', paper ? 'Rinse the filter in the cap' : a.filter ? `Put the ${a.filter.toLowerCase()} filter in the cap` : 'Put the filter in the cap');
    if (a.inverted) add('brewer', 'Stand the press upside down', 'With the plunger in just far enough to seal');
    else add('brewer', 'Screw on the cap and stand the press on a sturdy cup');
  } else if (b === 'french') add('brewer', 'Warm the press', 'Swirl hot water around inside, then tip the water out');
  else if (b === 'drip') add('filter', a.filter ? `Put the ${a.filter.toLowerCase()} filter in` : 'Put the filter in', 'Add the coffee and shake the basket level');
  else if (b === 'espresso') add('puck', 'Fill the basket and tamp', 'Press the coffee level');
  else if (b === 'moka') add('base', `Fill the base with ${water}`, 'Up to just under the valve');

  if (b === 'drip') add('go', 'Switch the machine on');
  else if (b === 'moka') add('basket', 'Fill the basket', 'Level the coffee, but don’t press down');
  else if (b === 'espresso') add('scale', 'Put the cup on the scale and zero the scale');
  else add('scale', `Add the coffee, put the ${b === 'french' || a.inverted ? 'press' : b === 'aeropress' ? 'cup and press' : b === 'pourover' ? 'cup and brewer' : 'brewer'} on the scale, and zero the scale`);
  return out;
}
