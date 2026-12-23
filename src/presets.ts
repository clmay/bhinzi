// Ready-made recipes, so nobody has to write one to make a cup.
import type { Recipe, Step } from './model';

type Fields = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

const step = (name: string, to: number | null, secs: number | null, note = '', cup = false): Step => ({ name, to, secs, note, cup });

const make = (r: Omit<Fields, 'type' | 'tunedAt' | 'seeds' | 'grind'>): Fields => ({ ...r, type: 'recipe', grind: null, tunedAt: 0, seeds: [] });

export const PRESETS: { blurb: string; recipe: Fields }[] = [
  {
    blurb: 'Clean and bright',
    recipe: make({
      name: 'V60',
      filter: 'Paper',
      holds: 600,
      dose: 15,
      temp: 94,
      grindWord: 'Medium-fine',
      steps: [
        step('Bloom', 45, 45, 'Rinse the filter first. Wet all the coffee, then swirl.'),
        step('First pour', 150, 45, 'Slow circles, from the middle out.'),
        step('Second pour', 250, 40, 'Keep it gentle, then give one last swirl.'),
        step('Drain', null, 50, 'Let it run through.'),
      ],
    }),
  },
  {
    blurb: 'Quick and forgiving',
    recipe: make({
      name: 'AeroPress',
      filter: 'Paper',
      holds: 240,
      dose: 14,
      temp: 90,
      grindWord: 'Medium-fine',
      steps: [
        step('Pour', 200, 20, 'Wet all the coffee, then set the plunger on top to seal.'),
        step('Steep', null, 90, 'Leave it be. Swirl at the end.'),
        step('Press', null, 30, 'Slow and steady. Stop at the hiss.'),
      ],
    }),
  },
  {
    blurb: 'Fuller, topped up in the cup',
    recipe: make({
      name: 'AeroPress inverted',
      filter: 'Metal',
      holds: 230,
      dose: 17,
      temp: 91,
      grindWord: 'Medium-fine',
      steps: [
        step('Bloom', 40, 30, 'Stir to wet all the coffee.'),
        step('Steep', 160, 60, 'Stir once, gently. Screw the cap on.'),
        step('Press', null, 30, 'Flip onto the cup and press gently. Stop at the hiss.'),
        step('Top up', 280, null, 'Add water to the cup.', true),
      ],
    }),
  },
  {
    blurb: 'Rich, and hands-off',
    recipe: make({
      name: 'French press',
      filter: '',
      holds: 1000,
      dose: 30,
      temp: 95,
      grindWord: 'Medium-coarse',
      steps: [
        step('Pour', 500, 30, 'Pour it all in, wetting everything.'),
        step('Steep', null, 210, 'Lid on, plunger up.'),
        step('Stir', null, 30, 'Break the crust and skim the foam.'),
        step('Settle', null, 150, 'Let the grounds sink.'),
        step('Press', null, 20, 'Press only to the surface, then pour.'),
      ],
    }),
  },
  {
    blurb: 'Crisp, for two',
    recipe: make({
      name: 'Chemex',
      filter: 'Paper',
      holds: 900,
      dose: 30,
      temp: 94,
      grindWord: 'Medium-coarse',
      steps: [
        step('Bloom', 80, 45, 'Rinse the filter first. Wet all the coffee.'),
        step('First pour', 280, 60, 'Slow circles, from the middle out.'),
        step('Second pour', 500, 60, 'Keep the level steady.'),
        step('Drain', null, 75, 'Let it run through.'),
      ],
    }),
  },
  {
    blurb: 'Sweet and even',
    recipe: make({
      name: 'Kalita Wave',
      filter: 'Paper',
      holds: 450,
      dose: 20,
      temp: 94,
      grindWord: 'Medium',
      steps: [
        step('Bloom', 60, 40, 'Wet all the coffee.'),
        step('First pour', 180, 40, 'Small circles in the middle.'),
        step('Second pour', 320, 40, 'Small circles again.'),
        step('Drain', null, 60, 'Let it run through.'),
      ],
    }),
  },
  {
    blurb: 'Steep, then release',
    recipe: make({
      name: 'Clever Dripper',
      filter: 'Paper',
      holds: 480,
      dose: 18,
      temp: 95,
      grindWord: 'Medium',
      steps: [
        step('Pour', 300, 30, 'Rinse the filter first. Wet all the coffee.'),
        step('Steep', null, 105, 'Lid on.'),
        step('Stir', null, 15, 'Three gentle stirs.'),
        step('Release', null, 60, 'Set it on the cup and let it drain.'),
      ],
    }),
  },
];

export const blank = (): Fields =>
  make({ name: '', filter: '', holds: null, dose: 15, temp: 94, grindWord: 'Medium', steps: [step('Pour', 250, 60), step('Drain', null, 60)] });
