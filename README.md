# Bhinzi

Brew better coffee, one cup at a time. The app opens on your next cup with the numbers already right; press Start and it
guides you through the brew, a step at a time.

SolidJS 2 and TypeScript. An installable web app: works offline, keeps everything on the device, no server.

```sh
npm install
npm run dev          # http://localhost:1434
npm test             # the rules, in a second
npm run test:e2e     # the real build, in Chrome's, Safari's, and Firefox's engines. First: npx playwright install
npm run check        # both, with the types, the linter, and a look for unused code
npm run coverage
npm run build
```

| File | Holds |
| --- | --- |
| `src/model.ts` | Every rule: freshness, stock, scaling, dialling in, the brew clock. No UI. |
| `src/db.ts` | Bags, recipes, cups, and gear, plus settings, in memory and in IndexedDB |
| `src/backup.ts` | Backup files, and importing data from prototype 1 |
| `src/prep.ts` | What to lay out before the clock starts |
| `src/next.ts` | The next cup: which beans, which recipe, which numbers |
| `src/nav.ts` | Tabs, sheets, and the Back button |
| `colophon/`, `src/colophon.ts` | The Colophon, a static page written out by the build. The app and the website each serve a copy |
| `src/keep.ts` | Whether this device will keep the data, and installing |
| `catalogue/` | Brewers, grinders, and kettles with the page each figure came from. `npm run gear` checks them and writes `src/data/` |
| `src/world.tsx`, `src/land.ts`, `src/scenes/`, `src/animals/` | The country behind a brew: fourteen places and a farm that could be anywhere, chosen by the bag's Origin field (`src/origin.ts`, with every region it knows in `src/places.ts`) |
| `src/tilt.ts` | Water that stays level when the phone doesn't |
| `src/install.ts` | How to install, per browser |
| `scripts/credits.mjs` | `npm run credits` rebuilds the Colophon's package list and `public/licences.txt`. Run it after changing dependencies |
| `src/sample.ts` | Sample beans and cups, added after setup while this is a prototype. `?empty` in the address starts without them. The coffee names in `src/data/coffees.json`, also offered while a bag's name is typed, are for the prototype only: take them out before shipping |
| `src/art.ts`, `src/scene.tsx` | The patterns: motif borders and weaves |
| `src/pages/` | The screens |
| `e2e/` | Whole journeys through the app, accessibility, narrow phones, and working offline. A new screen goes in `e2e/screens.ts` |

Nothing is published unless every check passes. Pushing `main` publishes the landing page in `site/` at https://www.clm.dev/bhinzi/ and the app at https://www.clm.dev/bhinzi/app/. The prototypes it grew out of are in the history.

Animal silhouettes are from [PhyloPic](https://www.phylopic.org), all CC0 or public domain.
