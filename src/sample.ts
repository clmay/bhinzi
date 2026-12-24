// Something to play with: a shelf of real coffees from roasters in Eugene, Oregon, and two weeks of made-up cups, dated back from today and brewed
// with whatever the user owns. Marked, so all of it can be taken away again. The gear catalogue is not part of this.
import { PRESETS } from './colour';
import coffees from './data/coffees.json';
import type { Coffee } from './catalog';
import { bags, cups, fresh, gear, patchSettings, put, recipes, settings } from './db';
import { ageOn, type Bag, baseParams, type Cup, fineOf, type Gear, isoDay, onDial, numbersOf, type Recipe, scaleSteps, startOn, timeOf, tweaksFrom } from './model';
import { recipeFor, usualFor } from './presets';

const DAY = 86_400_000;

/** `?empty` in the address starts without any of it. */
export const wanted = () => !new URLSearchParams(location.search).has('empty') && !bags().length && !cups().length && !settings().sampled;

export function loadSample(now = Date.now()) {
  let seed = 11;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = (daysAgo: number) => ({ ...fresh(), createdAt: Math.round(now - daysAgo * DAY), sample: true as const });
  const add = <T extends Bag | Cup | Gear | Recipe>(r: T): T => (put(r), r);
  const before = (({ bagId, recipeId, grinderId, kettleId }) => ({ bagId, recipeId, grinderId, kettleId }))(settings());

  // Their own gear if they have any; otherwise a kitchen to borrow.
  const make = (kind: Gear['kind'], name: string, x: Partial<Gear>): Gear =>
    add({ ...base(60), type: 'gear', kind, name, brewing: 'other', holds: null, filters: [], min: null, max: null, step: 1, finer: 'low', start: {}, ...x });
  const own = gear().length > 0;
  let mill = gear('grinder').find((g) => g.id === settings().grinderId) ?? gear('grinder')[0] ?? null;
  if (!own) {
    mill = make('grinder', 'Baratza Encore ESP', { min: 1, max: 40, start: { pourover: 25, aeropress: 22, french: 32, release: 28, moka: 20, espresso: 15 } });
    make('kettle', 'Fellow Stagg EKG', { holds: 900 });
  }
  if (!recipes().length) {
    const mine = gear('brewer');
    const brewers = mine.length
      ? mine
      : [
          make('brewer', 'Hario V60 02', { brewing: 'pourover', holds: 480, filters: ['Paper', 'Metal', 'Cloth'] }),
          make('brewer', 'AeroPress Original', { brewing: 'aeropress', holds: 296, filters: ['Paper', 'Metal'] }),
          make('brewer', 'Gaggia Classic Pro', { brewing: 'espresso', holds: 14 }),
          make('brewer', 'Bodum Chambord 1 L (8 cup)', { brewing: 'french', holds: 1000, filters: ['Metal'] }),
        ];
    for (const g of brewers) add({ ...recipeFor(g, usualFor(g), mill?.id ?? null), ...base(60) });
  }
  const ways = recipes().map((r) => ({ r, g: gear('brewer').find((g) => g.id === r.brewerId) }));

  /** `turns`: how often it comes up while it's open; `left`: cups that remain, whatever was drunk. */
  const shelf: { name: string; roasted: number; size: number; turns: number; left?: number; gone?: number; done?: number }[] = [
    { name: 'Tanzania Aviv Estate', roasted: 17, size: 340, turns: 4 },
    { name: 'Yukro #6, Ethiopia', roasted: 15, size: 340, turns: 4, left: 2 },
    { name: 'Espresso Chupacabra', roasted: 12, size: 340, turns: 3 },
    { name: 'Ethiopia Guji', roasted: 10, size: 340, turns: 2 },
    { name: 'Frutado, Brazil', roasted: 27, size: 340, turns: 1, gone: 120 },
    { name: 'Sumatra Aceh', roasted: 41, size: 340, turns: 1, left: 0.6 },
    { name: 'Sugar Cane Decaf, Colombia', roasted: 20, size: 907, turns: 2 },
    { name: 'Kenya Mito', roasted: 2, size: 340, turns: 0 },
    { name: 'Clodhopper Espresso Blend', roasted: 8, size: 907, turns: 0 },
    { name: 'Mexico Oaxaca Finca Arabia, washed', roasted: 36, size: 340, turns: 3, done: 6 },
    { name: 'La Minita, Costa Rica', roasted: 50, size: 340, turns: 0, done: 15 },
  ];
  const stock = shelf.map((s, i) => {
    const c = (coffees as Coffee[]).find((x) => x.name === s.name)!;
    const bag: Bag = {
      ...base(Math.max(1, s.roasted - 3)), type: 'bag', ...c, notes: [...c.notes], roasted: isoDay(now - s.roasted * DAY), size: s.size, gone: s.gone ?? 0,
      hue: PRESETS[i % PRESETS.length].hue, finishedAt: s.done ? Math.round(now - s.done * DAY) : null,
    };
    return { s, bag, used: 0, dose: 17 };
  });

  const notes = ['Sweet, like ripe peach', 'A little thin at the end', 'Best yet', 'Rushed the first pour', 'Lovely as it cooled', 'Good with milk', 'Shared with a friend'];
  const made: Cup[] = [];
  for (let day = 14; day >= 0; day--) {
    for (const hour of roll() < 0.6 ? [7, 14] : [7]) {
      const when = new Date(now - day * DAY);
      when.setHours(hour, Math.floor(8 + roll() * 45), 0, 0);
      const at = when.getTime();
      if (at > now - 20 * 60_000) continue;
      const open = stock.filter((x) => x.s.turns && at > x.bag.createdAt && (!x.s.done || day > x.s.done));
      if (!open.length) continue;
      const lot = open.flatMap((x) => Array.from({ length: x.s.turns }, () => x));
      const pick = lot[Math.floor(roll() * lot.length)];
      // The first way of brewing comes up most; espresso blends go to the machine if there is one.
      const machine = /espresso/i.test(pick.bag.name) ? ways.find((w) => w.g?.brewing === 'espresso') : undefined;
      const { r, g } = machine ?? ways[roll() < 0.45 ? 0 : Math.floor(roll() * ways.length)];
      const early = day > 9;
      const start = startOn(mill, g?.brewing ?? 'other', r.grindWord)?.at;
      const params = { ...baseParams(r), grind: mill && start !== undefined ? onDial(mill, start - (early ? 2 * fineOf(mill) : 0)) : null };
      const shot = g?.brewing === 'espresso';
      const aim = timeOf(r.steps);
      pick.used += params.dose;
      pick.dose = params.dose;
      made.push({
        ...fresh(), createdAt: at, sample: true, type: 'cup', bagId: pick.bag.id, coffee: pick.bag.name, roaster: pick.bag.roaster, hue: pick.bag.hue, recipeId: r.id, brewerId: g?.id ?? null, method: g?.name ?? '', at,
        day: ageOn(pick.bag.roasted, at), params, steps: scaleSteps(r.steps, params.water), tweaks: tweaksFrom(params, r.steps, r, numbersOf(r, mill, g?.brewing).params), grindWord: r.grindWord, grinderId: mill?.id ?? null, fine: fineOf(mill),
        secs: Math.max(15, Math.round(aim + (roll() - 0.4) * (shot ? 5 : 24))), ...(shot ? { espresso: true } : {}), tossed: day === 8 && hour === 14,
        rating: early ? 2 + Math.round(roll()) : 4 + Math.round(roll() * 0.7), taste: early ? -1 : 0, body: roll() > 0.88 ? -1 : 0, adjust: early, note: roll() > 0.62 ? notes[Math.floor(roll() * notes.length)] : '',
      });
    }
  }
  for (const { s, bag, used, dose } of stock) add(s.left === undefined ? bag : { ...bag, gone: Math.max(0, s.size - used - s.left * dose) });
  made.forEach(add);
  patchSettings({ sampled: true, before, bagId: stock[0].bag.id, recipeId: before.recipeId ?? ways[0].r.id, grinderId: mill?.id ?? before.grinderId });
}
