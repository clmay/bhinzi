// Who and what this is made with.
import { For, type ParentProps } from 'solid-js';
import facts from '../data/facts.json';
import packages from '../data/packages.json';
import silhouettes from '../data/silhouettes.json';
import sources from '../data/sources.json';
import { Icon } from '../icons';
import { plural } from '../model';
import { Weave } from '../scene';

const Out = (props: { href: string; children: string }) => (
  <a href={props.href} target="_blank" rel="noreferrer">
    {props.children}
  </a>
);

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

/** A long list, folded away until it's wanted. */
const Fold = (props: ParentProps<{ label: string }>) => (
  <details>
    <summary>
      {props.label} <Icon name="down" size={18} />
    </summary>
    {props.children}
  </details>
);

const Packages = (props: { list: Package[] }) => (
  <ul class="credits">
    <For each={props.list}>
      {(p) => (
        <li>
          <Out href={`https://www.npmjs.com/package/${p.name}`}>{p.name}</Out>
          <small>{[p.by, p.licence].filter(Boolean).join(', ')}</small>
        </li>
      )}
    </For>
  </ul>
);

const Sites = (props: { list: { name: string; url: string; n: number }[] }) => (
  <ul class="credits">
    <For each={props.list}>
      {(s) => (
        <li>
          <Out href={s.url}>{s.name}</Out>
          <small>{plural(s.n, 'model')}</small>
        </li>
      )}
    </For>
  </ul>
);

export const Colophon = () => (
  <div class="colophon">
    <div class="colophon-lead">
      <p>
        <em>Bhinzi</em> is Shona for “beans”, including coffee beans!
      </p>
      <p>This app is built on top of many others’ good work. Thank you.</p>
    </div>
    <Weave n={0} />

    <section>
      <h3>Lettering</h3>
      <p>
        Everything is set in <Out href="https://github.com/ateliertriay/bricolage">Bricolage Grotesque</Out>, by Mathieu Triay and the Bricolage
        Grotesque Project Authors, under the SIL Open Font License 1.1. Packaged by <Out href="https://fontsource.org">Fontsource</Out>.
      </p>
    </section>

    <section>
      <h3>Animals</h3>
      <p>
        All {silhouettes.length} silhouettes come from <Out href="https://www.phylopic.org">PhyloPic</Out>, where artists and scientists give them to
        everyone. These are in the public domain, or were put there by the people who drew them.
      </p>
      <Fold label={plural(artists.length, 'artist')}>
        <ul class="credits">
          <For each={artists}>
            {([by, drawn]) => (
              <li>
                <span>{by}</span>
                <small>
                  <For each={drawn}>
                    {(s, i) => (
                      <>
                        {i() ? ', ' : ''}
                        <Out href={`https://www.phylopic.org/images/${s.id}`}>{s.species}</Out>
                      </>
                    )}
                  </For>
                </small>
              </li>
            )}
          </For>
        </ul>
      </Fold>
    </section>

    <section>
      <h3>Patterns and landscapes</h3>
      <p>
        The borders and weaves borrow the grids, chevrons, and steps of Zimbabwean, southern, and eastern African textiles, pottery, and walls, Great
        Zimbabwe’s among them. They, the trees, the mountains, and the icons are drawn with code for Bhinzi.
      </p>
    </section>

    <section>
      <h3>Things to read while you wait</h3>
      <p>The animal facts were checked against published sources.</p>
      <Fold label={plural(readings.length, 'source')}>
        <ul class="credits">
          <For each={readings}>
            {([name, url]) => (
              <li>
                <Out href={url}>{name}</Out>
              </li>
            )}
          </For>
        </ul>
      </Fold>
    </section>

    <section>
      <h3>Equipment</h3>
      <p>
        Suggested grind settings come from the makers’ own charts, and from people who chart many grinders at once, above all{' '}
        <Out href="https://brewmark.io">BrewMark</Out> and <Out href="https://coffeechronicler.com">The Coffee Chronicler</Out>.
      </p>
      <Fold label={`${plural(sources.settings.length, 'source')} for grind settings`}>
        <Sites list={sources.settings} />
      </Fold>
      <p>
        Sizes and ranges of brewers, grinders, and kettles come from makers, sellers, manuals, and reviews, with many of the grinders’ from{' '}
        <Out href="https://honestcoffeeguide.com">Honest Coffee Guide</Out>.
      </p>
      <Fold label={`${plural(sources.sizes.length, 'source')} for sizes and ranges`}>
        <Sites list={sources.sizes} />
      </Fold>
      <p>Figures can change, so if the maker’s instructions say something else, follow those.</p>
      <p>
        Product and company names may be trademarks or registered trademarks of their owners. Bhinzi uses them only to identify the products, and isn’t
        affiliated with, sponsored by, or endorsed by any of those owners.
      </p>
    </section>

    <section>
      <h3>Ideas</h3>
      <p>
        <Out href="https://www.briendieterle.com">Brien Dieterle</Out>, the maker of the excellent app{' '}
        <Out href="https://apps.apple.com/us/app/focalpaint/id1532688085">FocalPaint</Out>, for the hippo facts, a sun that knows the time, and water
        that sloshes.
      </p>
    </section>

    <section>
      <h3>Open source, inside the app</h3>
      <p>
        Built with <Out href="https://www.solidjs.com">SolidJS</Out>, by Ryan Carniato and contributors. The full licences are{' '}
        <a href={`${import.meta.env.BASE_URL}licences.txt`} target="_blank" rel="noreferrer">
          here
        </a>
        .
      </p>
      <Fold label={plural(shipped.length, 'package')}>
        <Packages list={shipped} />
      </Fold>
    </section>

    <section>
      <h3>Open source, in the workshop</h3>
      <p>
        Written in <Out href="https://www.typescriptlang.org">TypeScript</Out>, put together by <Out href="https://vite.dev">Vite</Out>, and tested
        with <Out href="https://vitest.dev">Vitest</Out> and <Out href="https://playwright.dev">Playwright</Out>.
      </p>
      <Fold label={plural(tools.length, 'package')}>
        <Packages list={tools} />
      </Fold>
    </section>
  </div>
);
