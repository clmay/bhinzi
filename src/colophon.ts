// Who and what this is made with: the text of colophon/index.html, written out when the app is built.
import { TILES } from './art';
import facts from './data/facts.json';
import packages from './data/packages.json';
import silhouettes from './data/silhouettes.json';
import sources from './data/sources.json';
import { plural } from './model';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const out = (href: string, text: string) => `<a href="${esc(href)}" target="_blank" rel="noreferrer">${esc(text)}</a>`;

interface Package {
  name: string;
  licence: string;
  by?: string;
  ships?: boolean;
}
const all = packages as Package[];
const shipped = all.filter((p) => p.ships);
const tools = all.filter((p) => !p.ships);

/** Tidy up credits that hold a whole sentence. */
const person = (by: string) => (by === '[unknown]' || by === 'Unknown' ? 'an unnamed artist' : by.replace(/_/g, ' '));
const artists = Object.entries(
  silhouettes.reduce<Record<string, { species: string; id: string }[]>>((out, s) => ((out[person(s.by)] ??= []).push(s), out), {}),
).sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b));

const site = (url: string) => new URL(url).hostname.replace(/^www\./, '');
const readings = [...new Map(facts.map((f) => [site(f.src), new URL(f.src).origin])).entries()].sort(([a], [b]) => a.localeCompare(b));

/** A long list, folded away until it's wanted. Each line is a name, and maybe something about it. */
const fold = (label: string, lines: string[][]) => `<details>
        <summary>${label} <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.500l6 6 6-6" /></svg></summary>
        <ul class="credits">
${lines.map(([name, more]) => `          <li><span>${name}</span>${more ? `<small>${more}</small>` : ''}</li>`).join('\n')}
        </ul>
      </details>`;
const named = (list: Package[]) => list.map((p) => [out(`https://www.npmjs.com/package/${p.name}`, p.name), esc([p.by, p.licence].filter(Boolean).join(', '))]);
const sites = (list: { name: string; url: string; n: number }[]) => list.map((s) => [out(s.url, s.name), plural(s.n, 'model')]);

/** `base`: where the app is served from. */
export const colophon = (base: string) => `
  <div class="colophon-lead">
    <p>
      <em>Bhinzi</em> is Shona for “beans”, including coffee beans!
    </p>
    <p>This app is built on top of many others’ good work. Thank you.</p>
  </div>
  <span class="weave" style="${esc(`mask: ${TILES[0]}; -webkit-mask: ${TILES[0]}`)}" aria-hidden="true"></span>

  <section>
    <h2>Lettering</h2>
    <p>
      Everything is set in ${out('https://github.com/ateliertriay/bricolage', 'Bricolage Grotesque')}, by Mathieu Triay and the Bricolage
      Grotesque Project Authors, under the SIL Open Font License 1.1. Packaged by ${out('https://fontsource.org', 'Fontsource')}.
    </p>
  </section>

  <section>
    <h2>Animals</h2>
    <p>
      All ${silhouettes.length} silhouettes come from ${out('https://www.phylopic.org', 'PhyloPic')}, where artists and scientists give them to
      everyone. These are in the public domain, or were put there by the people who drew them.
    </p>
    ${fold(plural(artists.length, 'artist'), artists.map(([by, drawn]) => [esc(by), drawn.map((s) => out(`https://www.phylopic.org/images/${s.id}`, s.species)).join(', ')]))}
  </section>

  <section>
    <h2>Patterns and landscapes</h2>
    <p>
      The borders and weaves borrow the grids, chevrons, and steps of Zimbabwean, southern, and eastern African textiles, pottery, and walls, Great
      Zimbabwe’s among them. They, the trees, the mountains, and the icons are drawn with code for Bhinzi.
    </p>
  </section>

  <section>
    <h2>Things to read while you wait</h2>
    <p>The animal facts were checked against published sources.</p>
    ${fold(plural(readings.length, 'source'), readings.map(([name, url]) => [out(url, name)]))}
  </section>

  <section>
    <h2>Equipment</h2>
    <p>
      Suggested grind settings come from the makers’ own charts, and from people who chart many grinders at once, above all
      ${out('https://brewmark.io', 'BrewMark')} and ${out('https://coffeechronicler.com', 'The Coffee Chronicler')}.
    </p>
    ${fold(`${plural(sources.settings.length, 'source')} for grind settings`, sites(sources.settings))}
    <p>
      Sizes and ranges of brewers, grinders, and kettles come from makers, sellers, manuals, and reviews, with many of the grinders’ from
      ${out('https://honestcoffeeguide.com', 'Honest Coffee Guide')}.
    </p>
    ${fold(`${plural(sources.sizes.length, 'source')} for sizes and ranges`, sites(sources.sizes))}
    <p>Figures can change, so if the maker’s instructions say something else, follow those.</p>
    <p>
      Product and company names may be trademarks or registered trademarks of their owners. Bhinzi uses them only to identify the products, and isn’t
      affiliated with, sponsored by, or endorsed by any of those owners.
    </p>
  </section>

  <section>
    <h2>Ideas</h2>
    <p>
      ${out('https://www.briendieterle.com', 'Brien Dieterle')}, the maker of the excellent app
      ${out('https://apps.apple.com/us/app/focalpaint/id1532688085', 'FocalPaint')}, for suggesting the hippo facts, a sun that knows the time, and water
      that sloshes.
    </p>
  </section>

  <section>
    <h2>Open source, inside the app</h2>
    <p>
      Built with ${out('https://www.solidjs.com', 'SolidJS')}, by Ryan Carniato and contributors. The full licences are
      ${out(`${base}licences.txt`, 'here')}.
    </p>
    ${fold(plural(shipped.length, 'package'), named(shipped))}
  </section>

  <section>
    <h2>Open source, in the workshop</h2>
    <p>
      Written in ${out('https://www.typescriptlang.org', 'TypeScript')}, put together by ${out('https://vite.dev', 'Vite')}, and tested
      with ${out('https://vitest.dev', 'Vitest')} and ${out('https://playwright.dev', 'Playwright')}.
    </p>
    ${fold(plural(tools.length, 'package'), named(tools))}
  </section>
`;
