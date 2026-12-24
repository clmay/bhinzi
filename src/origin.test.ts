import { expect, test } from 'vitest';
import coffees from './data/coffees.json';
import facts from './data/facts.json';
import { COUNTRIES, factsFor, lacksCountry, sceneFor, searchPlaces } from './origin';
import { PLACES } from './places';

test('a scene comes from the origin that was written, however it was written', () => {
  expect(['Ethiopia', 'guji, ethiopia', 'Yirgacheffe', 'Nariño, Colombia', 'narino', 'OAXACA', 'Sumatra', 'Papua New Guinea', 'Costa Rica', 'Brazil'].map(sceneFor)).toEqual([
    'highlands', 'highlands', 'highlands', 'andes', 'andes', 'cloudforest', 'indonesia', 'newguinea', 'cloudforest', 'cerrado',
  ]);
});

test('nothing, nowhere known, or several countries means a farm that could be anywhere', () => {
  expect(['', '   ', 'Somewhere nice', 'Goat in the Headlights', 'Ethiopia, Colombia', 'India, Brazil, Ethiopia'].map(sceneFor)).toEqual(Array(6).fill('farm'));
});

test('a word inside another word is not a place', () => {
  expect(sceneFor('Javanese style')).toBe('farm');
  expect(sceneFor('Peruse')).toBe('farm');
});

const all = (scene: string, ...origins: string[]) => {
  for (const o of origins) expect(sceneFor(o), o).toBe(scene);
};

test('regions and localities are enough on their own', () => {
  all('highlands', 'Shakiso', 'Harar', 'Harrar', 'Bench Maji', 'Gedeb', 'Limmu');
  all('hawaii', 'Kona', 'Maui', "Hawai'i", 'Hawaiʻi', 'Kaʻū', "Ka'u", 'Kau', 'Kauaʻi');
  all('caribbean', 'Blue Mountain', 'Puerto Rico', 'Yauco', 'Sierra Maestra', 'Jarabacoa', 'Cuba', 'Haïti');
  all('cloudforest', 'Marcala', 'Jinotega', 'Apaneca', 'Chiriquí', 'Huehuetenango', 'Tarrazú');
  all('andes', 'Chanchamayo', 'Cusco', 'Cuzco', 'Pitalito', 'Sierra Nevada de Santa Marta', 'Vilcabamba');
  all('cerrado', 'Sul de Minas', 'Chapada Diamantina', 'Caparaó');
  all('asia', 'Coorg', 'Chiang Mai', 'Burma', 'Nepal', 'Taiwan', "Pu'er", 'Da Lat', 'Đà Lạt');
  all('indonesia', 'Gayo', 'Mandheling', 'Sumatra Lintong', 'West Java');
  all('newguinea', 'Eastern Highlands', 'PNG', 'Wahgi Valley', 'Australia');
  all('arabia', 'Haraaz', "Sana'a", 'Mocha', 'Yemen');
  all('madagascar', 'Madagascar', 'Comoros');
});

test('one country can look like more than one place', () => {
  all('congo', 'DR Congo', 'DRC', 'Democratic Republic of the Congo', 'Lake Kivu', 'Côte d’Ivoire', 'Ivory Coast', 'Cameroon', 'Guinea');
  all('congo', 'Nyamasheke, Rwanda', 'Rwenzori, Uganda', 'Kayanza');
  all('savanna', 'Huye, Rwanda', 'Rwanda', 'Mount Elgon, Uganda', 'Ngozi');
  all('wallacea', 'Toraja, Sulawesi, Indonesia', 'Bali', 'Flores, Indonesia', 'East Timor', 'Philippines');
  all('newguinea', 'Wamena, Papua, Indonesia');
});

test('a name several countries share is settled by the rest, and a country inside a longer name is not that country', () => {
  all('cloudforest', 'Santa Bárbara, Honduras', 'Santa Barbara, Marcala', 'Flores, Guatemala', 'La Libertad, El Salvador', 'Guatemala, Honduras', 'San Marcos');
  all('andes', 'Santa Bárbara, Antioquia', 'La Libertad, Peru', 'La Unión, Nariño');
  all('farm', 'Santa Barbara, California', 'Fiji', 'Canary Islands');
  all('caribbean', 'Dominican Republic', 'Dominica', 'Trinidad de Cuba');
  all('newguinea', 'Papua New Guinea');
  all('farm', 'Santa Bárbara', 'La Paz');
});

test('every country has a scene, and every scene has things to read', () => {
  const scenes = new Set(COUNTRIES.map(sceneFor));
  expect(scenes.size).toBe(15);
  for (const s of scenes) expect(facts.filter((f) => f.in.includes(s)).length, s).toBeGreaterThanOrEqual(20);
  for (const f of facts) expect(f.text.length, f.text).toBeLessThanOrEqual(110);
});

test('a brew reads every fact once before any comes round again, in an order of its own', () => {
  for (const s of new Set(COUNTRIES.map(sceneFor))) {
    const all = facts.filter((f) => f.in.includes(s)).map((f) => f.text);
    const one = factsFor(facts, s, 0xabc123);
    expect([...one].sort()).toEqual([...all].sort());
    expect(factsFor(facts, s, 0xabc123)).toEqual(one);
    expect(factsFor(facts, s, 0xabc124)).not.toEqual(one);
  }
});

test('every fact is said once and has a source', () => {
  expect(new Set(facts.map((f) => f.text)).size).toBe(facts.length);
  for (const f of facts) expect(f.src, f.text).toMatch(/^https:/);
});

test('every coffee we know of either says where it grew, in words that are understood, or says nothing', () => {
  for (const c of coffees) if (c.origin) expect(COUNTRIES.some((n) => c.origin.includes(n)), c.name).toBe(true);
});

const offered = (typed: string, used?: string[]) => searchPlaces(typed, used).map((p) => p.value);

test('places are offered as they are typed', () => {
  expect(offered('guj')[0]).toBe('Guji, Ethiopia');
  expect(offered('eth').slice(0, 2)).toEqual(['Ethiopia', 'Oromia, Ethiopia']);
  expect(offered('guji eth')[0]).toBe('Guji, Ethiopia');
  expect(offered("ka'u")[0]).toBe('Kaʻū, Hawaii');
  expect(offered('narino')).toContain('Nariño, Colombia');
  expect(offered('bolivar')).toEqual(expect.arrayContaining(['Bolívar, Colombia', 'Bolívar, Ecuador']));
  expect(offered('gu').slice(0, 4)).toEqual(['Guadeloupe', 'Guam', 'Guatemala', 'Guinea']);
  // Another name for the country, and why it was found.
  expect(searchPlaces('burma')[0]).toEqual({ value: 'Myanmar', name: 'Myanmar', beside: 'Burma' });
  expect(offered('Goat in the Headlights')).toEqual([]);
});

test('spellings are one place, written the way it was typed, and slips are forgiven', () => {
  expect(offered('harar').filter((v) => /^Harr?[ae]r,/.test(v))).toEqual(['Harar, Ethiopia']);
  expect(offered('harrar')[0]).toBe('Harrar, Ethiopia');
  expect(offered('chiang')).toEqual(['Chiang Rai, Thailand', 'Chiang Mai, Thailand']);
  expect(offered('gede')).toEqual(expect.arrayContaining(['Gedeo, Ethiopia', 'Gedeb, Ethiopia']));
  expect(offered('yergacheffe')[0]).toBe('Yirgacheffe, Ethiopia');
});

test('origins used before come first, once, and a blend keeps what it has', () => {
  expect(offered('gu', ['Guji, Ethiopia', 'Kona, Hawaii']).filter((v) => v === 'Guji, Ethiopia')).toHaveLength(1);
  expect(offered('gu', ['Guji, Ethiopia'])[0]).toBe('Guji, Ethiopia');
  expect(offered('', ['Kona, Hawaii'])).toEqual(['Kona, Hawaii']);
  expect(offered('Brazil + guj')[0]).toBe('Brazil + Guji, Ethiopia');
});

test('whatever is offered brings a scene of its own country', () => {
  const every = [...'abcdefghijklmnopqrstuvwxyz'].flatMap((c) => searchPlaces(c, [], 1e4));
  const farms = new Set(COUNTRIES.filter((c) => sceneFor(c) === 'farm'));
  for (const p of every) expect(sceneFor(p.value) === 'farm', p.value).toBe(farms.has(p.value) || farms.has(p.beside));
});

test('names the map has left behind are still found, and say what became of them', () => {
  const first = (typed: string) => searchPlaces(typed)[0];
  expect(first('orissa')).toEqual({ value: 'Orissa, India', name: 'Orissa', beside: 'India', note: 'now Odisha' });
  expect(offered('orissa')).toContain('Odisha, India');
  expect(first('odisha').note).toBeUndefined();
  expect(first('kayanza')).toEqual({ value: 'Kayanza, Burundi', name: 'Kayanza', beside: 'Burundi', note: 'now in Butanyerera' });
  expect(first('snnpr').note).toBe('now South Ethiopia, Central Ethiopia, South West Ethiopia, and Sidama');
  // The new province, then the places in it.
  expect(offered('butanyerera')[0]).toBe('Butanyerera, Burundi');
  expect(offered('butanyerera')).toEqual(expect.arrayContaining(['Tangara, Burundi', 'Ngozi, Burundi', 'Kayanza, Burundi']));
  expect(offered('tangara butanyerera')).toEqual(['Tangara, Burundi']);
});

test('a place in a redrawn province keeps its own scene', () => {
  all('savanna', 'Tangara, Butanyerera, Burundi', 'Tangara, Butanyerera', 'Butanyerera', 'Buhumuza', 'Burunga');
  all('congo', 'Kayanza, Butanyerera, Burundi', 'Kayanza, Butanyerera');
  all('newguinea', 'Wamena, Highland Papua, Indonesia', 'Central Papua');
});

test('every name said to have changed is a place that can be found', () => {
  for (const { name, aka = '', regions = '', except = {}, within = '', renamed = '' } of PLACES) {
    const known = new Set([aka, regions, ...Object.values(except)].join().split(',').map((n) => n.trim()));
    for (const n of `${within};${renamed}`.split(/[:;,]/)) if (n.trim()) expect(known.has(n.trim()), `${n.trim()}, ${name}`).toBe(true);
  }
});

test('the country is asked for only where it would help', () => {
  expect(['Goat in the Headlights', 'Santa Bárbara', 'La Paz'].map(lacksCountry)).toEqual([true, true, true]);
  expect(['', ' ', 'Guji', 'Azores', 'Nowhere, Kenya', 'Ethiopia, Colombia', 'Santa Bárbara, Honduras', 'Guji + Huila'].map(lacksCountry)).toEqual(Array(8).fill(false));
});
