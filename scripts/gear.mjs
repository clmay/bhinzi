// Turns catalogue/*.json (with the page each figure came from) into the lean files the app ships in src/data.
// Refuses anything that would mislead: run it after every change to the catalogue.
import fs from 'node:fs';

const BREWS = ['pourover', 'aeropress', 'french', 'release', 'moka'];
const read = (k) => JSON.parse(fs.readFileSync(`catalogue/${k}.json`, 'utf8'));
const bad = [];
const check = (ok, r, why) => ok || bad.push(`${r.make} ${r.model}: ${why}`);
const seen = new Set();
const write = (k, rows) => {
  for (const r of rows) {
    const id = `${k} ${r.make} ${r.model}`.toLowerCase();
    check(!seen.has(id), r, 'listed twice');
    seen.add(id);
    check(r.src || (r.holds ?? r.max) == null, r, 'a figure without a source');
  }
  // Dials marked in thirds are written down as 0.33; keep the real third, or 1 + 6 steps is 2.98.
  const lean = rows.map(({ src, startSrc, note, ...r }) => (r.step === 0.33 ? { ...r, step: 1 / 3 } : r));
  fs.mkdirSync('src/data', { recursive: true });
  fs.writeFileSync(`src/data/${k}.json`, `[\n${lean.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
  console.log(k, rows.length);
};

const brewers = read('brewers');
for (const r of brewers) {
  check(BREWS.includes(r.cat), r, `unknown way of brewing ${r.cat}`);
  check(r.holds == null || (r.holds >= 30 && r.holds <= 3000), r, `holds ${r.holds}`);
}
const grinders = read('grinders');
for (const r of grinders) {
  if (r.min == null || r.max == null) continue;
  check(r.max > r.min && r.step > 0 && r.step < r.max - r.min, r, 'range');
  for (const [k, v] of Object.entries(r.start ?? {})) check(BREWS.includes(k) && v >= r.min && v <= r.max, r, `start ${k} ${v}`);
}
const kettles = read('kettles');
for (const r of kettles) check(r.holds == null || (r.holds >= 300 && r.holds <= 3000), r, `holds ${r.holds}`);

if (bad.length) {
  console.error(bad.join('\n'));
  process.exit(1);
}
write('brewers', brewers);
write('grinders', grinders);
write('kettles', kettles);
