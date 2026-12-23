// Everything open-source this app is made with, read from what is really installed, for the Colophon.
// Writes src/data/packages.json, and public/licences.txt with the full licence of whatever ends up in the app itself.
import fs from 'node:fs';
import path from 'node:path';

const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')).packages;
/** Code from these is in the files people download; the rest are tools used to build and check them. */
const ships = (name) => /^(solid-js|@solidjs\/(web|signals)|seroval|seroval-plugins|workbox-.*|idb|@fontsource-variable\/.*)$/.test(name) && name !== 'workbox-build';
const seen = new Map();
for (const dir of Object.keys(lock)) {
  if (!dir.startsWith('node_modules/') || !fs.existsSync(`${dir}/package.json`)) continue;
  const p = JSON.parse(fs.readFileSync(`${dir}/package.json`, 'utf8'));
  if (!p.name || seen.has(p.name)) continue;
  const licence = typeof p.license === 'string' ? p.license : (p.license?.type ?? p.licenses?.map((l) => l.type).join(' or '));
  if (!licence) throw new Error(`${p.name} doesn't say what its licence is`);
  const by = (typeof p.author === 'string' ? p.author : (p.author?.name ?? '')).replace(/\s*[<(].*$/, '');
  seen.set(p.name, { name: p.name, licence, ...(by ? { by } : {}), ...(ships(p.name) ? { ships: true } : {}), dir });
}
const all = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync('src/data/packages.json', `[\n${all.map(({ dir, ...p }) => JSON.stringify(p)).join(',\n')}\n]\n`);

const texts = all.filter((p) => p.ships).map((p) => {
  const file = fs.readdirSync(p.dir).find((f) => /^licen[cs]e/i.test(f));
  return `${p.name}\n${'='.repeat(p.name.length)}\n${file ? fs.readFileSync(path.join(p.dir, file), 'utf8').trim() : `Licence: ${p.licence}`}\n`;
});
fs.writeFileSync('public/licences.txt', `Licences of the open-source software and fonts inside Bhinzi\n\n${texts.join('\n\n')}`);
console.log(all.length, 'packages,', texts.length, 'of them in the app:', all.filter((p) => p.ships).map((p) => p.name).join(', '));
