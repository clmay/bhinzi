// Where a coffee grew, as its owner wrote it, and which country's wildlife that brings to the brew screen.
// Only ever read from the Origin field: a coffee's name says nothing reliable about where it's from.

import { fits, slips } from './catalog';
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
  /** A province with others inside it, which says less than they do. */
  wide?: boolean;
}

const split = (names: string) => names.split(',').map((n) => n.trim()).filter(Boolean);
/** "Butanyerera: Kayanza, Ngozi; Gitega: Mwaro" as names and what's listed for each. */
const pairs = (text = '') =>
  text.split(';').filter(Boolean).map((p) => {
    const [name, listed] = p.split(':');
    return { name: name.trim(), listed: split(listed) };
  });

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
  for (const { name, scene, aka = '', regions = '', except = {}, within } of PLACES) {
    for (const { name: wide } of pairs(within)) {
      const other = Object.entries(except).find(([, some]) => split(some).includes(wide));
      add(wide, { country: name, scene: other ? (other[0] as SceneId) : scene, whole: false, wide: true });
    }
    add([name, aka].filter(Boolean).join(), { country: name, scene, whole: true });
    if (regions) add(regions, { country: name, scene, whole: false });
    for (const [other, some] of Object.entries(except)) add(some, { country: name, scene: other as SceneId, whole: false });
  }
  return [...all].sort((a, b) => b[0].length - a[0].length);
})();

/** The places named in an origin. */
function named(origin: string): Meaning[][] {
  let text = fold(origin);
  const found: Meaning[][] = [];
  for (const [name, meanings] of NAMES) {
    if (!text.includes(name)) continue;
    found.push(meanings);
    text = text.replaceAll(name, ' | ');
  }
  return found;
}

/** Whether naming the country would say where this is: we don't know the place, or can't tell which one is meant. */
export function lacksCountry(origin: string): boolean {
  if (!fold(origin).trim()) return false;
  const found = named(origin);
  if (found.some((ms) => ms.some((m) => m.whole))) return false;
  return !found.length || (sceneFor(origin) === 'farm' && found.some((ms) => ms.length > 1));
}

/**
 * The scene for an origin. Names shared by several countries (Santa Bárbara, La Libertad) are settled by the rest of
 * what's written. Nothing written, somewhere unknown, or places that don't look alike: a coffee farm that could be anywhere.
 */
export function sceneFor(origin: string): SceneId {
  const found = named(origin);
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
    // A place says more than its province does, and a province more than its country.
    const regions = here.filter((m) => !m.whole);
    const local = regions.filter((m) => !m.wide);
    for (const m of [local, regions, here].find((ms) => ms.length)!) scenes.add(m.scene);
  }
  return scenes.size === 1 ? [...scenes][0] : 'farm';
}

// ---------- Offered while an origin is typed ----------

export interface Place {
  /** What choosing it writes: "Guji, Ethiopia". */
  value: string;
  name: string;
  /** The country, for a region. For a country found by another of its names, that name. */
  beside: string;
  /** What has become of it, where the map has changed: "now in Butanyerera". */
  note?: string;
}
interface Entry {
  name: string;
  /** Empty for a country itself. */
  country: string;
  /** Every way to spell it, folded, the usual one first. */
  spelt: { name: string; key: string }[];
  /** The country's own names, folded, which narrow a region down. With them, where the region is now, and what it was called. */
  land: string;
  note?: string;
  /** Better-known places are listed earlier. */
  nth: number;
}

const initials = (key: string) => key.split(' ').map((w) => w[0]).join('');
/** "Harrar" and "Harar", but not "Chiang Rai" and "Chiang Mai", nor "Gedeo" and "Gedeb". */
function sameName(a: string, b: string): boolean {
  const [x, y] = [a, b].map((s) => s.replaceAll(' ', ''));
  if (x === y) return true;
  const bones = (s: string) => s.replace(/[aeiouyh ]/g, '').replace(/(.)\1+/g, '$1');
  const alike = a.split(' ').length === b.split(' ').length ? initials(a) === initials(b) : x[0] === y[0];
  return Math.min(x.length, y.length) > 3 && alike && bones(x) === bones(y) && slips(x, y) < 3;
}

let entries: Entry[] | undefined;
const placeList = () =>
  (entries ??= PLACES.flatMap(({ name: country, aka = '', regions = '', except = {}, within, renamed }) => {
    const own = [country, ...split(aka)];
    const land = own.map(fold).join('');
    const out: Entry[] = [{ name: country, country: '', spelt: own.map((n) => ({ name: n, key: fold(n).trim() })), land, nth: 0 }];
    for (const written of split([regions, ...Object.values(except)].join())) {
      // "Bolívar Colombia" is only written that way to tell it from the other Bolívar.
      const tail = own.find((n) => written.endsWith(` ${n}`));
      const short = tail ? written.slice(0, -tail.length).trim() : '';
      const name = short && !/^(mount|mt|san|la|north|south|south west|east|west|central)$|\b(de|of|del)$/i.test(short) ? short : written;
      const key = fold(name).trim();
      if (own.some((n) => fold(n).trim() === key)) continue;
      const twin = out.find((e) => e.country && sameName(e.spelt[0].key, key));
      if (twin) twin.spelt.push({ name, key });
      else out.push({ name, country, spelt: [{ name, key }], land, nth: out.length });
    }
    const find = (name: string) => out.find((e) => e.country && e.spelt.some((s) => s.key === fold(name).trim()));
    for (const { name, listed } of pairs(within)) {
      for (const e of listed.map(find)) {
        if (!e || e === find(name)) continue;
        e.note = `now in ${name}`;
        e.land += fold(name);
      }
    }
    for (const { name, listed } of pairs(renamed)) {
      const old = find(name);
      if (old) old.note = `now ${new Intl.ListFormat('en-US').format(listed)}`;
      for (const e of listed.map(find)) if (e) e.land += fold(name);
    }
    return out;
  }));

function look(typed: string, limit: number): Place[] {
  const key = fold(typed).trim();
  const words = key.split(' ').filter(Boolean);
  if (!words.length) return [];
  const rank = (loose: boolean) => {
    const hits: { place: Place; score: number; nth: number }[] = [];
    for (const e of placeList()) {
      const land = e.land.split(' ').filter(Boolean);
      let best = 0;
      let name = e.name;
      for (const s of e.spelt) {
        // The country's name inside a region's, as in "South Ethiopia", is no more than the country's.
        const own = s.key.split(' ').filter((w) => !e.country || !land.includes(w));
        const inName = words.filter((w) => (loose ? fits(w, own) : own.some((o) => o.startsWith(w))));
        const rest = words.filter((w) => !inName.includes(w));
        if (!rest.every((w) => (loose ? fits(w, land) : land.some((l) => l.startsWith(w))))) continue;
        const score = s.key === key ? 6 : s.key.startsWith(key) ? 4 : !rest.length ? 3 : inName.length ? 2 : 1;
        if (score > best) [best, name] = [score, s.name];
      }
      // A country by its usual name comes before anything else that fits as well.
      const place = e.country ? { value: `${name}, ${e.country}`, name, beside: e.country, ...(e.note && { note: e.note }) } : { value: e.name, name: e.name, beside: name === e.name ? '' : name };
      if (best) hits.push({ place, score: best + (place.beside ? 0 : 0.5), nth: e.nth });
    }
    return hits.sort((a, b) => b.score - a.score || a.nth - b.nth || a.place.value.localeCompare(b.place.value));
  };
  const sure = rank(false);
  return (sure.length || key.length < 4 ? sure : rank(true)).slice(0, limit).map((h) => h.place);
}

/**
 * Places that fit what's typed so far, the likeliest first: origins already used, then countries and regions. A blend is
 * looked up one origin at a time: in "Brazil + guj", what comes before the plus is kept.
 */
export function searchPlaces(typed: string, used: string[] = [], limit = 30): Place[] {
  const key = fold(typed).trim();
  if (!key) return used.slice(0, 6).map((value) => ({ value, name: value, beside: '' }));
  let found = look(typed, limit);
  if (!found.length) {
    const cut = /^(.*(?:[,;+&/]|\s(?:and|with)\s)\s*)(.+)$/i.exec(typed);
    if (cut) found = look(cut[2], limit).map((p) => ({ ...p, value: cut[1] + p.value }));
  }
  // Used before: the place itself if it's a known one, else as it was written.
  const mine = used
    .filter((u) => fold(u).includes(` ${key}`))
    .slice(0, 3)
    .map((value) => found.find((p) => fold(p.value) === fold(value)) ?? { value, name: value, beside: '' });
  const seen = new Set(mine.map((m) => fold(m.value)));
  return [...mine, ...found.filter((p) => !seen.has(fold(p.value)))].slice(0, limit);
}
