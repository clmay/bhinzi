import { expect, test } from 'vitest';
import { outline, rolling, standing } from './land';
import { loadScene } from './scenes';
import type { Animal } from './scenes/scene';

const IDS = ['farm', 'savanna', 'congo', 'highlands', 'arabia', 'madagascar', 'cloudforest', 'caribbean', 'andes', 'cerrado', 'indonesia', 'wallacea', 'asia', 'newguinea', 'hawaii'] as const;
const SLOPES = [rolling(400, 330, 14, 4), rolling(400, 486, 13, 1.2), rolling(400, 654, 9, 2)];

/** How far the lowest part of each half of an animal is above the ground: less than nothing is in it. */
function gaps(a: Animal, x: number, h: number, line: (x: number) => number, left: boolean) {
  const at = standing(a, x, h, line, left);
  const points = outline(a.d).map(([px, py]) => {
    const [sx, sy] = [px * at.k * (left ? -1 : 1), py * at.k];
    const X = at.x + sx * Math.cos(at.turn) - sy * Math.sin(at.turn);
    return [sx, line(X) - (at.y + sx * Math.sin(at.turn) + sy * Math.cos(at.turn))];
  });
  const low = Math.max(...outline(a.d).map((p) => p[1]));
  const feet = outline(a.d).filter((p) => p[1] > low - a.h * 0.12).map((p) => p[0] * at.k * (left ? -1 : 1));
  const middle = (Math.min(...feet) + Math.max(...feet)) / 2;
  const least = (side: number[][]) => Math.min(...side.map((p) => p[1]));
  return { behind: least(points.filter((p) => p[0] < middle)), front: least(points.filter((p) => p[0] >= middle)), narrow: Math.max(...feet) - Math.min(...feet) <= a.w * at.k * 0.25, turn: at.turn };
}

test.each(IDS)('%s: everything on land has its feet on the ground, front and back', async (id) => {
  const s = await loadScene(id);
  for (const a of new Set([s.parade.a, ...s.mid.map((i) => i.a), ...s.near.map((i) => i.a)])) {
    for (const line of SLOPES) {
      for (const x of [40, 130, 220, 310, 370]) {
        for (const left of [false, true]) {
          const g = gaps(a, x, 60, line, left);
          const name = `${Object.values(a)[2].slice(0, 12)} at ${x}`;
          const lowest = Math.min(g.behind, g.front);
          expect(lowest, name).toBeLessThan(0);
          // Standing on it, not buried. A long tail may dip further in than its feet.
          expect(lowest, name).toBeGreaterThan(-3 - a.w * 0.6 * 0.05);
          // Both ends are down, but for one drawn with a leg in the air, which leans as far as it may.
          if (!g.narrow && Math.abs(g.turn) < 0.137) expect(Math.max(g.behind, g.front), name).toBeLessThan(0);
          expect(Math.abs(g.turn), name).toBeLessThan(0.15);
        }
      }
    }
  }
});
