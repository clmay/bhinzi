// Techniques that work, one or more for each way of brewing. Filter coffee is 1 to 16 or so, at 95 °C (AeroPress 92).
// A new recipe is one of these, sized to the brewer. Where the coffee steeps, all the water goes in at once, so pouring and
// waiting are one step with one time; only a pour-over's pours are timed one by one. A step has a time only if the clock
// is what ends it, or sets its pace: one that's over when it's done, like a flip or a top-up, waits for a tap.
import { type Brewing, type Gear, needs, type Recipe, resize, scaleSteps, type Step, waterOf } from './model';

export type NewRecipe = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

const step = (name: string, to: number | null, secs: number | null, note = ''): Step => ({ name, to, secs, note });

export interface Technique {
  brewing: Brewing;
  how: string;
  blurb: string;
  filter: string;
  dose: number;
  /** null = the machine decides. */
  temp: number | null;
  grindWord: string;
  steps: Step[];
  inverted?: boolean;
}

export const TECHNIQUES: Technique[] = [
  {
    brewing: 'pourover',
    how: 'Three pours',
    blurb: 'Clean and bright',
    filter: 'Paper',
    dose: 15,
    temp: 95,
    grindWord: 'Medium-fine',
    steps: [
      step('Bloom', 45, 45, 'Wet all the coffee, then swirl.'),
      step('First pour', 150, 45, 'Slow circles, from the middle out.'),
      step('Second pour', 250, 40, 'Keep it gentle, then give one last swirl.'),
      step('Drain', null, null, 'Let it run through. About 50 seconds is usual.'),
    ],
  },
  {
    brewing: 'pourover',
    how: 'Gentle pulses',
    blurb: 'Sweet and even, good for flat beds',
    filter: 'Paper',
    dose: 20,
    temp: 95,
    grindWord: 'Medium',
    steps: [
      step('Bloom', 60, 40, 'Wet all the coffee.'),
      step('First pour', 190, 40, 'Small circles in the middle.'),
      step('Second pour', 330, 40, 'Small circles again.'),
      step('Drain', null, null, 'Let it run through. About a minute is usual.'),
    ],
  },
  {
    brewing: 'pourover',
    how: 'Big batch',
    blurb: 'Crisp, for two or more',
    filter: 'Paper',
    dose: 30,
    temp: 95,
    grindWord: 'Medium-coarse',
    steps: [
      step('Bloom', 80, 45, 'Wet all the coffee.'),
      step('First pour', 280, 60, 'Slow circles, from the middle out.'),
      step('Second pour', 500, 60, 'Keep the level steady.'),
      step('Drain', null, null, 'Let it run through. A little over a minute is usual.'),
    ],
  },
  {
    brewing: 'aeropress',
    how: 'Upright',
    blurb: 'Quick and forgiving',
    filter: 'Paper',
    dose: 12.5,
    temp: 92,
    grindWord: 'Medium-fine',
    steps: [
      step('Bloom', 40, 30, 'Wet all the coffee, then swirl.'),
      step('Steep', 200, 90, 'Pour it all in and set the plunger on top to seal. Swirl at the end.'),
      step('Press', null, 30, 'Slow and steady. Stop at the hiss.'),
    ],
  },
  {
    brewing: 'aeropress',
    how: 'Inverted',
    inverted: true,
    blurb: 'No drips while it steeps, topped up in the cup',
    filter: 'Paper',
    dose: 12.5,
    temp: 92,
    grindWord: 'Medium-fine',
    steps: [
      step('Bloom', 30, 30, 'Wet all the coffee, then swirl.'),
      step('Steep', 145, 50, 'Pour in smooth, gentle circles. Screw the cap and filter on, then wait.'),
      step('Flip', null, null, 'Turn it over onto the cup, and let it settle.'),
      step('Press', null, 20, 'Press gently. Stop at the hiss.'),
      step('Top up', 200, null, 'Add water to the cup until it’s full.'),
    ],
  },
  {
    brewing: 'aeropress',
    how: 'Topped up',
    inverted: true,
    blurb: 'Brewed strong, then watered down for a bigger cup',
    filter: 'Paper',
    dose: 17,
    temp: 92,
    grindWord: 'Medium-fine',
    steps: [
      step('Bloom', 40, 30, 'Stir to wet all the coffee.'),
      step('Steep', 160, 60, 'Stir once, gently. Screw the cap on.'),
      step('Press', null, 30, 'Flip onto the cup and press gently. Stop at the hiss.'),
      step('Top up', 280, null, 'Add water to the cup.'),
    ],
  },
  {
    brewing: 'drip',
    how: 'A good pot',
    blurb: 'Let the machine do the work',
    filter: 'Paper',
    dose: 45,
    temp: null,
    grindWord: 'Medium',
    steps: [step('Brew', 750, null, 'The machine does the rest.')],
  },
  {
    brewing: 'espresso',
    how: 'Classic',
    blurb: 'Twice as much out as in',
    filter: '',
    dose: 18,
    temp: 93,
    grindWord: 'Very fine',
    steps: [step('Shot', 36, 28, 'Start the pump and the clock together. Stop when the scale gets there.')],
  },
  {
    brewing: 'espresso',
    how: 'Long and light',
    blurb: 'Three times out, for lighter roasts',
    filter: '',
    dose: 18,
    temp: 94,
    grindWord: 'Very fine',
    steps: [step('Shot', 54, 30, 'Start the pump and the clock together. Stop when the scale gets there.')],
  },
  {
    brewing: 'french',
    how: 'Unhurried',
    blurb: 'Rich, with little grit',
    filter: 'Metal',
    dose: 30,
    temp: 95,
    grindWord: 'Medium-coarse',
    steps: [
      step('Bloom', 90, 30, 'Wet all the coffee, then stir gently.'),
      step('Steep', 500, 210, 'Pour it all in, then lid on, plunger up.'),
      step('Stir', null, null, 'Break the crust, and skim the foam.'),
      step('Settle', null, 300, 'Let the grounds sink.'),
      step('Press', null, null, 'Only as far as the surface, then pour.'),
    ],
  },
  {
    brewing: 'release',
    how: 'Steep and release',
    blurb: 'Full, but clean',
    filter: 'Paper',
    dose: 18,
    temp: 95,
    grindWord: 'Medium',
    steps: [
      step('Bloom', 55, 30, 'Valve shut. Wet all the coffee, then swirl.'),
      step('Steep', 300, 120, 'Pour it all in, then lid on.'),
      step('Stir', null, null, 'Three times, gently.'),
      step('Release', null, null, 'Set it on the cup and let it drain. About a minute is usual.'),
    ],
  },
  {
    brewing: 'moka',
    how: 'Stovetop',
    blurb: 'Short and strong',
    filter: '',
    dose: 15,
    temp: 95,
    grindWord: 'Fine',
    steps: [
      step('Brew', 150, null, 'Medium-low heat, lid open. Wait for a steady, honey-coloured stream.'),
      step('Stop', null, null, 'Off the heat as it turns pale, and cool the base under the tap.'),
    ],
  },
  {
    brewing: 'other',
    how: 'Pour and wait',
    blurb: 'A plain start to build on',
    filter: '',
    dose: 15,
    temp: 95,
    grindWord: 'Medium',
    steps: [step('Bloom', 45, 30, 'Wet all the coffee.'), step('Steep', 250, 165, 'Pour it all in, then leave it be.')],
  },
];

/** The technique to begin with for a brewer. */
export const usualFor = (g: Gear): Technique => {
  const name = g.name.toLowerCase();
  const all = TECHNIQUES.filter((t) => t.brewing === g.brewing && (g.brewing !== 'aeropress' || !!t.inverted === !!g.inverted));
  const how = /chemex/.test(name) ? 'Big batch' : /kalita|wave|flat|april|orea|stagg/.test(name) ? 'Gentle pulses' : '';
  return all.find((t) => t.how === how) ?? all[0];
};

/** A recipe for this brewer, no bigger than it can take. A moka pot is always filled. */
export function recipeFor(g: Gear, t: Technique, grinderId: string | null): NewRecipe {
  const total = waterOf(t.steps);
  const through = needs(t.steps);
  let water = total;
  const espresso = g.brewing === 'espresso';
  if (espresso) water = Math.round((total * (g.holds ?? t.dose)) / t.dose);
  else if (g.holds && (through > g.holds || g.brewing === 'moka')) water = Math.floor((total * g.holds) / through / 5) * 5;
  const sized = resize({ dose: t.dose, water: total, temp: t.temp, grind: null, nudge: 0 }, water);
  return {
    type: 'recipe',
    name: g.name,
    filter: g.filters.includes(t.filter) || !g.filters.length ? t.filter : g.filters[0],
    brewerId: g.id,
    ...(g.brewing === 'aeropress' ? { inverted: !!t.inverted } : {}),
    dose: espresso ? (g.holds ?? t.dose) : sized.dose,
    temp: t.temp,
    grind: null,
    grinderId,
    grindWord: t.grindWord,
    steps: scaleSteps(t.steps, water),
    seeds: [],
  };
}
