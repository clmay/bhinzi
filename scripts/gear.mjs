// Turns catalogue/*.json (with the page each figure came from) into the lean files the app ships in src/data.
// Refuses anything that would mislead: run it after every change to the catalogue.
import fs from 'node:fs';

const BREWS = ['drip', 'espresso', 'pourover', 'aeropress', 'french', 'release', 'moka'];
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

// Espresso makers are listed apart: what counts is the coffee their basket takes, not water.
const brewers = [...read('brewers'), ...read('drip'), ...read('espresso').map(({ basket, ...r }) => ({ ...r, holds: basket }))];
for (const r of brewers) {
  check(BREWS.includes(r.cat), r, `unknown way of brewing ${r.cat}`);
  const [least, most] = r.cat === 'espresso' ? [7, 25] : [30, 3000];
  check(r.holds == null || (r.holds >= least && r.holds <= most), r, `holds ${r.holds}`);
}
const shots = new Map(read('espresso-starts').map((r) => [`${r.make} ${r.model}`, r.espresso]));
const grinders = read('grinders').map((r) => (shots.has(`${r.make} ${r.model}`) ? { ...r, start: { ...r.start, espresso: shots.get(`${r.make} ${r.model}`) } } : r));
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

// ---------- Who to thank ----------

// Shops' and makers' files often sit on somebody else's server: credit whoever put them there.
const SERVERS = /(^|\.)(shopify\.com|strikinglycdn\.com|salsify\.com|scene7\.com|avbportal\.com|webfronts\.com)$/;
const SAME = { 'thdstatic.com': 'homedepot.com' };
/** "assets.breville.com" is Breville's, and "hario.co.uk" is a name of its own. */
const siteOf = (host) => {
  const parts = host.split('.');
  const name = parts.slice(/^(co|com|org|net)$/.test(parts.at(-2)) && parts.at(-1).length === 2 ? -3 : -2).join('.');
  return SAME[name] ?? name;
};
const urls = (x) => JSON.stringify(x ?? '').match(/https?:\/\/[^"\s\\]+/g) ?? [];
const thank = (rows, from) => {
  const sites = new Map();
  for (const r of rows) {
    for (const url of new Set(urls(from(r)))) {
      const host = new URL(url).hostname;
      const name = SERVERS.test(host) ? r.make : siteOf(host);
      const s = sites.get(name) ?? { name, url, for: new Set() };
      sites.set(name, { ...s, for: s.for.add(`${r.make} ${r.model}`) });
    }
  }
  return [...sites.values()].map((s) => ({ name: s.name, url: s.url, n: s.for.size })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
};
const sources = {
  settings: thank([...read('grinders-start-sources'), ...read('espresso-starts')], (r) => r.sources ?? r.src),
  sizes: thank([...['brewers', 'drip', 'espresso', 'kettles', 'grinders'].flatMap(read)], (r) => r.src),
};
fs.writeFileSync('src/data/sources.json', `${JSON.stringify(sources, null, 1)}\n`);
console.log('sources', sources.settings.length, sources.sizes.length);
