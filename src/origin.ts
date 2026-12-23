// Where a coffee grew, as its owner wrote it, and which country's wildlife that brings to the brew screen.
// Only ever read from the Origin field: a coffee's name says nothing reliable about where it's from.

import { PLACES } from './places';

export interface Fact {
  in: string[];
  text: string;
}
/** What there is to read about a place, shuffled the same way each time for the same brew. */
export function factsFor(facts: Fact[], scene: SceneId, seed: number): string[] {
  const out = facts.filter((f) => f.in.includes(scene)).map((f) => f.text);
  let n = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((n / 2 ** 32) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type SceneId =
  | 'farm'
  | 'savanna' | 'congo' | 'highlands' | 'arabia' | 'madagascar'
  | 'cloudforest' | 'caribbean' | 'andes' | 'cerrado'
  | 'indonesia' | 'wallacea' | 'asia' | 'newguinea' | 'hawaii';

/** Offered while the field is typed in. */
export const COUNTRIES = PLACES.map((p) => p.name).sort((a, b) => a.localeCompare(b));

/** Plain lowercase words with a space on either side, so only whole words match. "Kaʻū" and "Ka'u" are one word: "kau". */
const fold = (s: string) =>
  ` ${s.normalize('NFD').replace(/[\u0300-\u036f'\u2018\u2019\u02bb\u02bc`]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]+/g, ' ').trim()} `;

/** One thing a name can mean. */
interface Meaning {
  country: string;
  scene: SceneId;
  /** The name is the country's own, not a region's. */
  whole: boolean;
}

/** Every name, longest first, so "Papua New Guinea" is read before the "Guinea" inside it. */
const NAMES = (() => {
  const all = new Map<string, Meaning[]>();
  const add = (names: string, m: Meaning) => {
    for (const n of names.split(',')) {
      const key = fold(n);
      const known = all.get(key);
      if (!known) all.set(key, [m]);
      else if (!known.some((k) => k.country === m.country)) known.push(m);
    }
  };
  for (const { name, scene, aka = '', regions = '', except = {} } of PLACES) {
    add([name, aka].filter(Boolean).join(), { country: name, scene, whole: true });
    if (regions) add(regions, { country: name, scene, whole: false });
    for (const [other, some] of Object.entries(except)) add(some, { country: name, scene: other as SceneId, whole: false });
  }
  return [...all].sort((a, b) => b[0].length - a[0].length);
})();

/**
 * The scene for an origin. Names shared by several countries (Santa Bárbara, La Libertad) are settled by the rest of
 * what's written. Nothing written, somewhere unknown, or places that don't look alike: a coffee farm that could be anywhere.
 */
export function sceneFor(origin: string): SceneId {
  let text = fold(origin);
  const found: Meaning[][] = [];
  for (const [name, meanings] of NAMES) {
    if (!text.includes(name)) continue;
    found.push(meanings);
    text = text.replaceAll(name, ' | ');
  }
  // A country that's named settles it. Otherwise, the countries that every region written could be in.
  let countries = new Set(found.flatMap((ms) => ms.filter((m) => m.whole).map((m) => m.country)));
  if (!countries.size) {
    const each = found.map((ms) => new Set(ms.map((m) => m.country)));
    countries = each.length ? each.reduce((a, b) => new Set([...a].filter((c) => b.has(c)))) : new Set();
    if (!countries.size) countries = new Set(each.flatMap((s) => [...s]));
  }
  const scenes = new Set<SceneId>();
  for (const c of countries) {
    const here = found.flat().filter((m) => m.country === c);
    // A region says more than its country does.
    const regions = here.filter((m) => !m.whole);
    for (const m of regions.length ? regions : here) scenes.add(m.scene);
  }
  return scenes.size === 1 ? [...scenes][0] : 'farm';
}
