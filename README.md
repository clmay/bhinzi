# Bhinzi

Brew better coffee, one cup at a time. The app opens on your next cup with the numbers already right; press Start and it
guides the brew by itself.

SolidJS 2 and TypeScript. An installable web app: works offline, keeps everything on the device, no server.

```sh
npm install
npm run dev          # http://localhost:1430
npm test
npm run build
```

| File | Holds |
| --- | --- |
| `src/model.ts` | Every rule: freshness, stock, scaling, dialling in, the brew clock. No UI. |
| `src/db.ts` | Three kinds of record (bags, recipes, cups) plus settings, in memory and in IndexedDB |
| `src/backup.ts` | Backup files, and importing data from prototype 1 |
| `src/next.ts` | The next cup: which beans, which recipe, which numbers |
| `src/nav.ts` | Tabs, sheets and the Back button |
| `src/keep.ts` | Whether this device will keep the data, and installing |
| `src/art.ts`, `src/scene.tsx` | The patterns: motif borders and weaves |
| `src/pages/` | The screens |

Pushing `prototype-2` publishes it at https://www.clm.dev/bhinzi/prototype-2/, beside the other prototypes.
