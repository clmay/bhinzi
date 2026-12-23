// Where a coffee grew, as its owner wrote it, and which country's wildlife that brings to the brew screen.
// Only ever read from the Origin field: a coffee's name says nothing reliable about where it's from.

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

export type SceneId = 'savanna' | 'highlands' | 'cloudforest' | 'andes' | 'cerrado' | 'rainforest' | 'asia' | 'newguinea';

/** Country, scene, and regions people write instead of the country. */
const PLACES: [string, SceneId, string[]?][] = [
  ['Bolivia', 'andes', ['Caranavi']],
  ['Brazil', 'cerrado', ['Minas Gerais', 'Cerrado', 'Mogiana', 'Bahia', 'Espírito Santo']],
  ['Burundi', 'savanna'],
  ['China', 'asia', ['Yunnan']],
  ['Colombia', 'andes', ['Huila', 'Nariño', 'Tolima', 'Antioquia', 'Risaralda', 'Cauca', 'Quindío']],
  ['Costa Rica', 'cloudforest', ['Tarrazú']],
  ['DR Congo', 'savanna', ['Kivu']],
  ['Dominican Republic', 'savanna'],
  ['Ecuador', 'andes', ['Loja']],
  ['El Salvador', 'cloudforest'],
  ['Ethiopia', 'highlands', ['Guji', 'Sidamo', 'Sidama', 'Yirgacheffe', 'Harrar', 'Limu', 'Jimma', 'Kochere', 'Shakiso']],
  ['Guatemala', 'cloudforest', ['Antigua', 'Huehuetenango', 'Atitlán', 'Cobán']],
  ['Haiti', 'savanna'],
  ['Hawaii', 'savanna', ['Kona']],
  ['Honduras', 'cloudforest'],
  ['India', 'asia', ['Karnataka', 'Kerala']],
  ['Indonesia', 'rainforest', ['Sumatra', 'Java', 'Sulawesi', 'Aceh', 'Flores', 'Bali']],
  ['Jamaica', 'savanna'],
  ['Kenya', 'savanna', ['Nyeri', 'Kirinyaga', 'Kiambu']],
  ['Laos', 'asia'],
  ['Malawi', 'savanna'],
  ['Mexico', 'cloudforest', ['Oaxaca', 'Chiapas', 'Veracruz']],
  ['Myanmar', 'asia'],
  ['Nicaragua', 'cloudforest'],
  ['Panama', 'cloudforest', ['Boquete']],
  ['Papua New Guinea', 'newguinea'],
  ['Peru', 'andes', ['Cajamarca']],
  ['Rwanda', 'savanna'],
  ['Tanzania', 'savanna', ['Kilimanjaro', 'Mbeya']],
  ['Thailand', 'asia'],
  ['Timor-Leste', 'savanna'],
  ['Uganda', 'savanna'],
  ['Venezuela', 'andes'],
  ['Vietnam', 'asia', ['Đắk Lắk']],
  ['Yemen', 'savanna'],
  ['Zambia', 'savanna'],
  ['Zimbabwe', 'savanna', ['Honde Valley', 'Chipinge']],
];

/** Offered while the field is typed in. */
export const COUNTRIES = PLACES.map((p) => p[0]);

const fold = (s: string) => ` ${s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]+/g, ' ').trim()} `;

/** The scene for an origin. Nothing written, somewhere unknown, or a blend of countries: the savanna. */
export function sceneFor(origin: string): SceneId {
  const text = fold(origin);
  const hits = PLACES.filter(([country, , regions = []]) => [country, ...regions].some((n) => text.includes(fold(n))));
  // A country by name beats a region that happens to share a word with another.
  const named = hits.filter(([country]) => text.includes(fold(country)));
  const from = named.length ? named : hits;
  return from.length === 1 ? from[0][1] : 'savanna';
}
