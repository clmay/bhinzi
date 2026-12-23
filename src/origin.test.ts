import { expect, test } from 'vitest';
import coffees from './data/coffees.json';
import facts from './data/facts.json';
import { COUNTRIES, factsFor, sceneFor } from './origin';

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
