// Techniques that work, one or more for each way of brewing. Filter coffee is 1 to 16 or so, at 95 °C (AeroPress 92).
// A new recipe is one of these, sized to the brewer. Where the coffee steeps, all the water goes in at once, so pouring and
// waiting are one step with one time; only a pour-over's pours are timed one by one. A step has a time only if the clock
// is what ends it, or sets its pace: one that's over when it's done, like a flip or a top-up, waits for a tap.
import { type Brewing, type Gear, needs, type Recipe, resize, scaleSteps, type Step, waterOf } from './model';

export type NewRecipe = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

const step = (name: string, to: number | null, secs: number | null, note = ''): Step => ({ name, to, secs, note });
const topUp = (to: number): Step => ({ ...step('Top up', to, null, 'Add water to the cup.'), elsewhere: true });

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
      step('Bloom', 45, 45, 'Wet all the grounds, then swirl.'),
      step('First pour', 150, 45, 'Pour in slow circles from the centre outward.'),
      step('Second pour', 250, 40, 'Pour in slow circles, then swirl once.'),
      step('Drain', null, null, 'Let the water drain through, about 50 seconds.'),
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
      step('Bloom', 60, 40, 'Wet all the grounds.'),
      step('First pour', 190, 40, 'Pour in small circles near the centre.'),
      step('Second pour', 330, 40, 'Pour in small circles near the centre.'),
      step('Drain', null, null, 'Let the water drain through, about a minute.'),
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
      step('Bloom', 80, 45, 'Wet all the grounds.'),
      step('First pour', 280, 60, 'Pour in slow circles from the centre outward.'),
      step('Second pour', 500, 60, 'Pour steadily, keeping the water level constant.'),
      step('Drain', null, null, 'Let the water drain through, about 75 seconds.'),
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
      step('Bloom', 40, 30, 'Wet all the grounds, then swirl.'),
      step('Steep', 200, 90, 'Pour in the water, then insert the plunger to seal. Swirl just before pressing.'),
      step('Press', null, 30, 'Press slowly and steadily. Stop when you hear a hiss.'),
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
      step('Bloom', 30, 30, 'Wet all the grounds, then swirl.'),
      step('Steep', 145, 50, 'Pour in slow circles, then screw on the cap and filter.'),
      step('Flip', null, null, 'Hold the cup against the cap and turn both over.'),
      step('Press', null, 20, 'Press gently. Stop when you hear a hiss.'),
      topUp(200),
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
      step('Bloom', 40, 30, 'Wet all the grounds, then stir.'),
      step('Steep', 160, 60, 'Pour in the water and stir once, then screw on the cap and filter.'),
      step('Press', null, 30, 'Turn the press over onto the cup, then press slowly. Stop when you hear a hiss.'),
      topUp(280),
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
    steps: [step('Brew', 750, null, 'Wait for the machine to finish.')],
  },
  {
    brewing: 'espresso',
    how: 'Classic',
    blurb: 'Twice as much out as in',
    filter: '',
    dose: 18,
    temp: 93,
    grindWord: 'Very fine',
    steps: [step('Shot', 36, 28, 'Start the pump and the timer together. Stop at the target weight.')],
  },
  {
    brewing: 'espresso',
    how: 'Long and light',
    blurb: 'Three times out, for lighter roasts',
    filter: '',
    dose: 18,
    temp: 94,
    grindWord: 'Very fine',
    steps: [step('Shot', 54, 30, 'Start the pump and the timer together. Stop at the target weight.')],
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
      step('Bloom', 90, 30, 'Wet all the grounds, then stir gently.'),
      step('Steep', 500, 210, 'Pour in the water, then put the lid on with the plunger up.'),
      step('Stir', null, null, 'Stir the crust, then skim off the foam.'),
      step('Settle', null, 300, 'Wait for the grounds to sink.'),
      step('Press', null, null, 'Lower the plunger to the surface of the coffee, then pour.'),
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
      step('Bloom', 55, 30, 'With the valve closed, wet all the grounds, then swirl.'),
      step('Steep', 300, 120, 'Pour in the water, then put the lid on.'),
      step('Stir', null, null, 'Stir gently three times.'),
      step('Release', null, null, 'Open the valve over the cup and let the coffee drain, about a minute.'),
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
      step('Brew', 150, null, 'Heat on medium-low with the lid open until the coffee flows steadily.'),
      step('Stop', null, null, 'When the stream turns pale, take the pot off the heat and cool the base under the tap.'),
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
    steps: [step('Bloom', 45, 30, 'Wet all the grounds.'), step('Steep', 250, 165, 'Pour in the water, then wait.')],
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
