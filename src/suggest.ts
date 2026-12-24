// What to offer in a text field: what's been used before, then what most people would type. Anything else can be added.
import { az, fits, fold } from './catalog';
import type { Offer } from './ui';

const list = (s: string) => s.split(',').map((x) => x.trim());

export const ROASTERS = list(`
  49th Parallel, Allpress Espresso, April Coffee, Assembly Coffee, Atomic Coffee Roasters, Backyard Beans, Bird Rock Coffee Roasters,
  Black & White Coffee Roasters, Blue Bottle Coffee, Blueprint Coffee, Brandywine Coffee Roasters, Broadsheet Coffee Roasters,
  Camber Coffee, Caravan Coffee Roasters, Case Coffee Roasters, Cat & Cloud Coffee, Coava Coffee Roasters, Coffee Collective,
  Colonna Coffee, Conduit Coffee, Counter Culture Coffee, Cuvée Coffee, Dak Coffee Roasters, Detour Coffee, Dragonfly Coffee Roasters,
  Drop Coffee, Dune Coffee Roasters, Equator Coffees, Equiano Coffee, Extracto Coffee Roasters, Farmers Union, Flower Child Coffee,
  Friedhats, Fuglen Coffee Roasters, Gardelli Specialty Coffees, George Howell Coffee, Gimme! Coffee, Go Get Em Tiger, Good Coffee,
  Greater Goods Coffee, Halfwit Coffee Roasters, Has Bean, Hatch Coffee Roasters, Heart Coffee Roasters, Huckleberry Roasters, Hydrangea Coffee Roasters,
  Intelligentsia Coffee, Irving Farm, Joe Coffee, Kaffa, Kuma Coffee, La Cabra, La Colombe, Lüna Coffee, Madcap Coffee, Manhattan Coffee Roasters,
  Market Lane Coffee, Merit Coffee, Methodical Coffee, Metric Coffee, Monmouth Coffee, Monogram Coffee, Nossa Familia Coffee, Olympia Coffee,
  Onibus Coffee, Onyx Coffee Lab, Origin Coffee Roasters, Ozone Coffee Roasters, Panther Coffee, Parlor Coffee, Partners Coffee, Passenger Coffee,
  Passion House Coffee Roasters, Peet’s Coffee, People Possession, Perc Coffee, Phil & Sebastian, Pilot Coffee Roasters, Populace Coffee,
  Portland Coffee Roasters, Prodigal Coffee, Proud Mary Coffee, Proof Coffee Roasters, Push x Pull, Red Rooster Coffee, Regalia Coffee, Ritual Coffee Roasters,
  Rogue Wave Coffee, Roseline Coffee, Rosso Coffee Roasters, Round Hill Roastery, Ruby Coffee Roasters, S&W Craft Roasting, Sey Coffee,
  Sightglass Coffee, Single O, Small Batch Coffee, Spyhouse Coffee, Square Mile Coffee Roasters, Starbucks, Stumptown Coffee Roasters, Sterling Coffee Roasters,
  Subtext Coffee Roasters, Sweet Bloom Coffee Roasters, Tandem Coffee Roasters, Temple Coffee Roasters, The Barn, Tim Wendelboe, Tony’s Coffee, Toby’s Estate,
  Traffic Coffee, Transcend Coffee, Variety Coffee Roasters, Verve Coffee Roasters, Victrola Coffee Roasters, Wandering Goat, Water Avenue Coffee,
  Wonderstate Coffee, Workshop Coffee, Wrecking Ball Coffee Roasters`);

export const PROCESSES = list(`
  Washed, Natural, Honey, White honey, Yellow honey, Red honey, Black honey, Pulped natural, Wet hulled, Semi-washed, Double washed,
  Anaerobic, Anaerobic natural, Anaerobic washed, Anaerobic honey, Carbonic maceration, Co-fermented, Lactic, Thermal shock, Extended fermentation,
  Barrel aged, Monsooned, Washed and natural, Blend, Swiss Water decaf, Mountain Water decaf, Sugar cane decaf, CO₂ decaf, Decaf`);

export const NOTES = list(`
  almond, apple, apricot, baker's chocolate, banana, bergamot, berry, black cherry, black tea, blackberry, blackcurrant, blood orange, blueberry,
  bourbon, brown butter, brown sugar, butterscotch, cacao nibs, candied orange, cane sugar, cantaloupe, caramel, cardamom, carob, cashew, cedar, cherry,
  chocolate, cinnamon, citrus, clove, cocoa, coconut, cola, cranberry, cream, dark chocolate, date, dried apricot, dried cherry, dried fruit, earl grey,
  earthy, fig, floral, fruity, ginger, graham cracker, grape, grapefruit, green apple, green tea, guava, hazelnut, herbal, hibiscus, honey, honeydew,
  honeysuckle, jasmine, juicy, key lime, kiwi, lavender, lemon, lemongrass, lime, lychee, macadamia, malt, mandarin, mango, maple syrup, marmalade,
  marshmallow, marzipan, melon, milk chocolate, molasses, nectarine, nougat, nutmeg, nutty, oolong, orange, orange blossom, papaya, passion fruit, peach,
  peanut, pear, pecan, pineapple, pink lemonade, pistachio, plum, pomegranate, praline, prune, raisin, raspberry, red apple, red fruit, red grape,
  red wine, rhubarb, rose, rum, silky, smoky, smooth, spice, stone fruit, strawberry, sugar cane, sweet, tamarind, tangerine, tobacco, toffee, tomato,
  tropical fruit, vanilla, walnut, watermelon, white chocolate, white grape, winey`);

export const FILTERS = ['Paper', 'Metal', 'Cloth'];

export const STEPS = list('Bloom, Pour, First pour, Second pour, Third pour, Steep, Stir, Swirl, Flip, Press, Drain, Release, Settle, Wait, Top up');

/** 0 = begins with it, 1 = a word of it does, 2 = somewhere inside, 3 = with a slip or two; null = no. */
function rank(typed: string, x: string): number | null {
  const name = fold(x);
  if (name.startsWith(typed)) return 0;
  if (` ${name}`.includes(` ${typed}`)) return 1;
  if (typed.length > 2 && name.includes(typed)) return 2;
  return typed.split(' ').every((w) => fits(w, name.split(' '))) ? 3 : null;
}

/** Nothing typed: all of it, the user's own first. Otherwise the best fits, the user's own first among equals, then by name. */
export function suggest(typed: string, all: string[], used: string[] = []): Offer[] {
  const key = fold(typed);
  if (typed.trim() && !key) return [];
  const mine = new Set(used.map(fold));
  return [...used.filter((x, i) => used.findIndex((y) => fold(y) === fold(x)) === i), ...all.filter((x) => !mine.has(fold(x)))]
    .map((x) => ({ x, r: key ? rank(key, x) : 0, own: mine.has(fold(x)) }))
    .filter((o) => o.r !== null)
    .sort((a, b) => a.r! - b.r! || Number(b.own) - Number(a.own) || az(a.x, b.x))
    .map(({ x, own }) => ({ value: x, name: x, beside: own ? 'Used before' : '' }));
}
