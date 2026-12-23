// A few months of make-believe, dated back from today, for trying everything out. Marked, so it can be taken away again.
import { fresh, patchSettings, put, settings } from './db';
import { ageOn, type Bag, baseParams, coffeeKey, type Cup, fineOf, type Gear, type Hue, isoDay, onDial, type Params, type Recipe } from './model';
import { type NewRecipe, recipeFor, TECHNIQUES } from './presets';

const DAY = 86_400_000;

export function loadSample(now = Date.now()) {
  let seed = 11;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = (daysAgo: number) => ({ ...fresh(), createdAt: now - daysAgo * DAY, sample: true as const });
  const add = <T extends Bag | Cup | Gear | Recipe>(r: T): T => (put(r), r);

  const gear = (kind: Gear['kind'], name: string, x: Partial<Gear>): Gear =>
    add({ ...base(90), type: 'gear', kind, name, brewing: 'other', holds: null, filters: [], min: null, max: null, step: 1, finer: 'low', start: {}, ...x });
  const v60 = gear('brewer', 'Hario V60 02', { brewing: 'pourover', holds: 480, filters: ['Paper', 'Metal', 'Cloth'] });
  const aero = gear('brewer', 'AeroPress Original', { brewing: 'aeropress', holds: 296, filters: ['Paper', 'Metal'] });
  const press = gear('brewer', 'Bodum Chambord 1 L (8 cup)', { brewing: 'french', holds: 1000, filters: ['Metal'] });
  const encore = gear('grinder', 'Baratza Encore', { min: 1, max: 40, start: { pourover: 15, aeropress: 12, french: 28, release: 18, moka: 8 } });

  const kettle = gear('kettle', 'Fellow Stagg EKG', { holds: 900 });

  const recipe = (g: Gear, how: string, name: string): Recipe => {
    const made: NewRecipe = recipeFor(g, TECHNIQUES.find((t) => t.brewing === g.brewing && t.how === how)!, encore.id);
    return add({ ...made, ...base(88), name });
  };
  const pour = recipe(v60, 'Three pours', 'V60');
  const inverted = recipe(aero, 'Inverted', 'AeroPress inverted');
  const morning = recipe(press, 'Unhurried', 'French press for two');

  const bag = (name: string, roaster: string, roasted: number, size: number, hue: Hue, notes: string[], x: Partial<Bag> = {}): Bag =>
    add({ ...base(roasted - 2), type: 'bag', name, roaster, roasted: isoDay(now - roasted * DAY), size, gone: 0, roast: 'medium', process: 'Washed', notes, link: '', hue, finishedAt: null, ...x });

  const notes = ['Sweet, like ripe peach', 'A little thin at the end', 'Best yet', 'Rushed the bloom', 'Lovely as it cooled', 'Good with milk'];
  /** Cups from a bag, evenly spread, the grind creeping towards what suits it. */
  const drink = (b: Bag, r: Recipe, mill: Gear, count: number, from: number, to: number, change: Partial<Params> = {}, best = 4) => {
    const g = r === pour ? v60 : r === inverted ? aero : press;
    const aim = mill.start[g.brewing] ?? 15;
    for (let i = 0; i < count; i++) {
      const at = new Date(now - (from - ((from - to) * i) / Math.max(1, count - 1)) * DAY);
      at.setHours(i % 4 === 3 ? 15 : 7, Math.floor(roll() * 55), 0, 0);
      const t = Math.min(at.getTime(), now - 40 * 60_000);
      const early = i < count * 0.3;
      const grind = onDial(mill, aim + (early ? 2 : 0));
      put({
        ...fresh(), createdAt: t, sample: true, type: 'cup', bagId: b.id, coffee: b.name, roaster: b.roaster, hue: b.hue, recipeId: r.id, recipe: r.name, at: t,
        day: ageOn(b.roasted, t), params: { ...baseParams(r), grind, ...change }, grindWord: r.grindWord, grinderId: mill.id, fine: fineOf(mill),
        secs: Math.round(150 + roll() * 25) + (r === morning ? 290 : 0), tossed: false,
        rating: early ? 3 : Math.min(5, best + (roll() > 0.6 ? 1 : 0)), taste: early ? -1 : 0, body: roll() > 0.85 ? -1 : 0, adjust: early, note: roll() > 0.65 ? notes[Math.floor(roll() * notes.length)] : '',
      } satisfies Cup);
    }
  };

  // Every state a bag can be in.
  const aviv = bag('Tanzania Aviv Estate', 'Equiano Coffee', 16, 340, 'sunrise', ['Peach', 'Cinnamon', 'Butterscotch']);
  drink(aviv, inverted, encore, 8, 13, 1);
  const honde = bag('Honde Valley', 'Vumba Roasters', 21, 250, 'indigo', ['Blackcurrant', 'Cocoa'], { process: 'Washed' });
  drink(honde, pour, encore, 14, 18, 0.2, {}, 4); // about two cups left
  const gedeb = bag('Gedeb Natural', 'Kudu & Co', 29, 250, 'savanna', ['Blueberry', 'Jasmine'], { process: 'Natural', roast: 'light' });
  drink(gedeb, pour, encore, 16, 26, 2); // less than a cup
  bag('Nyeri Peaberry', 'Vumba Roasters', 2, 250, 'clay', ['Grapefruit', 'Brown sugar'], { roast: 'light' }); // resting, unopened
  const huila = bag('Huila Decaf', 'Night Owl', 47, 340, 'caramel', ['Toffee'], { roast: 'dark' });
  drink(huila, morning, encore, 5, 40, 9, {}, 3); // stale
  bag('Kirinyaga AA', 'Kudu & Co', 9, 1000, 'lake', ['Plum', 'Black tea']); // a full kilo
  const oaxaca = bag('Oaxaca Finca Arabia', 'Equiano Coffee', 62, 340, 'dusk', ['Brown butter', 'Cinnamon'], { finishedAt: now - 24 * DAY });
  drink(oaxaca, inverted, encore, 19, 58, 25);

  // The previous bag of a coffee that's open now, so its next cup has something to go by.
  const before = bag('Honde Valley', 'Vumba Roasters', 71, 250, 'indigo', ['Blackcurrant', 'Cocoa'], { finishedAt: now - 38 * DAY });
  drink(before, pour, encore, 15, 66, 39);
  if (coffeeKey(before) !== coffeeKey(honde)) throw new Error('sample coffee names must match');

  const { bagId, recipeId, grinderId, kettleId } = settings();
  patchSettings({ before: { bagId, recipeId, grinderId, kettleId }, bagId: honde.id, recipeId: pour.id, grinderId: encore.id, kettleId: kettle.id, tweaks: null });
}
