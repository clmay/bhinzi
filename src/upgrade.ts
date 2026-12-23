// Tags weren't always lower case. Prototype 2 kept a brewer's size on the recipe and knew nothing of grinders. Bring its records up to date.
import { type Brewing, tagged } from './model';

type Raw = Record<string, any>;

export const brewingOf = (name: string): Brewing => {
  const n = name.toLowerCase();
  if (/aero\s*press/.test(n)) return 'aeropress';
  if (/espresso|portafilter/.test(n)) return 'espresso';
  if (/moka|bialetti|stovetop/.test(n)) return 'moka';
  if (/clever|switch|release/.test(n)) return 'release';
  if (/french|cafeti|plunger|chambord/.test(n)) return 'french';
  if (/v60|chemex|kalita|wave|origami|pour|drip|melitta|stagg/.test(n)) return 'pourover';
  return 'other';
};

/** Returns the records that changed or were made. */
export function upgrade(rows: Raw[]): Raw[] {
  const out: Raw[] = [];
  const made = new Map<string, Raw>();
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue;
    if (r.type === 'bag' && Array.isArray(r.notes) && String(tagged(r.notes)) !== String(r.notes)) out.push({ ...r, notes: tagged(r.notes) });
    else if (r.type === 'recipe' && r.brewerId === undefined) {
      const { holds, ...rest } = r;
      let brewerId: string | null = null;
      if (typeof holds === 'number' && holds > 0) {
        const brewing = brewingOf(String(r.name));
        const name = brewing === 'aeropress' ? 'AeroPress' : String(r.name);
        const key = `${name}|${holds}`;
        const gear = made.get(key) ?? {
          id: `${r.id}-brewer`, type: 'gear', kind: 'brewer', name, brewing, holds, createdAt: r.createdAt, updatedAt: r.updatedAt, deletedAt: r.deletedAt ?? null,
          filters: r.filter ? [r.filter] : [], min: null, max: null, step: 1, finer: 'low', start: {},
        };
        // Shared by a recipe that's still here, so it stays too.
        if (r.deletedAt == null) gear.deletedAt = null;
        made.set(key, gear);
        brewerId = gear.id;
      }
      out.push({ ...rest, brewerId, grinderId: null });
    } else if (r.type === 'cup' && r.grinderId === undefined) out.push({ ...r, grinderId: null, fine: -1 });
  }
  return [...made.values(), ...out];
}
