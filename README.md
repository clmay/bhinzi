# Bhinzi

Brew better coffee, one cup at a time. The app opens on your next cup with the numbers already right; press Start and it
guides the brew by itself.

SolidJS 2 and TypeScript, offline-first, one build for the web (installable) and a thin Tauri 2 shell.

```sh
npm install
npm run dev          # web, http://localhost:1430
npm run tauri dev    # desktop app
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
| `src/pages/` | The screens |
