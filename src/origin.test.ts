import { expect, test } from 'vitest';
import coffees from './data/coffees.json';
import facts from './data/facts.json';
import { COUNTRIES, sceneFor } from './origin';

test('a scene comes from the origin that was written, however it was written', () => {
  expect(['Ethiopia', 'guji, ethiopia', 'Yirgacheffe', 'Nariño, Colombia', 'narino', 'OAXACA', 'Sumatra', 'Papua New Guinea', 'Costa Rica', 'Brazil'].map(sceneFor)).toEqual([
    'highlands', 'highlands', 'highlands', 'andes', 'andes', 'cloudforest', 'rainforest', 'newguinea', 'cloudforest', 'cerrado',
  ]);
});

test('nothing, nowhere known, or several countries means the savanna', () => {
  expect(['', '   ', 'Somewhere nice', 'Goat in the Headlights', 'Ethiopia, Colombia', 'India, Brazil, Ethiopia'].map(sceneFor)).toEqual(Array(6).fill('savanna'));
});

test('a word inside another word is not a place', () => {
  expect(sceneFor('Javanese style')).toBe('savanna');
  expect(sceneFor('Peruse')).toBe('savanna');
});

test('every country has a scene, and every scene has things to read', () => {
  const scenes = new Set(COUNTRIES.map(sceneFor));
  expect(scenes.size).toBe(8);
  for (const s of scenes) expect(facts.filter((f) => f.in.includes(s)).length, s).toBeGreaterThanOrEqual(3);
  for (const f of facts) expect(f.text.length, f.text).toBeLessThanOrEqual(110);
});

test('every coffee we know of either says where it grew, in words that are understood, or says nothing', () => {
  for (const c of coffees) if (c.origin) expect(COUNTRIES.some((n) => c.origin.includes(n)), c.name).toBe(true);
});
