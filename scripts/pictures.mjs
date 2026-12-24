// Takes the landing page's pictures from the app itself. Run it after changing anything they show.
// usage: npm run build && npm run pictures
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const PORT = 4398;
const SITE = new URL('../site/', import.meta.url).pathname;
const server = spawn('npx', ['vite', 'preview', '--bypass-lock', '--strictPort', '--port', String(PORT)], { stdio: 'ignore', detached: true });
const home = `http://localhost:${PORT}/`;
for (let i = 0; i < 50 && !(await fetch(home).catch(() => null)); i++) await wait(200);

const browser = await chromium.launch();
/** The app on an evening in the sample data, at the size asked for. */
async function open(width, height, scale) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: 'dark', locale: 'en-US', reducedMotion: 'no-preference' });
  const page = await context.newPage();
  await page.clock.install({ time: new Date('2026-12-22T18:30:00') });
  await page.goto(home);
  await page.getByRole('button', { name: 'Look around with sample data' }).click();
  await page.getByRole('button', { name: 'Start brewing' }).waitFor();
  await page.clock.runFor(8000);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const start = async (page) => {
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await page.locator('.live').waitFor();
  const set = page.getByRole('button', { name: 'All set' });
  if (await set.count()) await set.click();
  await page.locator('.live-buttons .btn').first().click();
  await page.locator('.sunscape').first().waitFor({ state: 'attached' });
};
const save = async (page, name) => {
  // Sheets slide in, and the country and its water fade in, on the browser's own time.
  await wait(1500);
  await page.screenshot({ path: `${SITE}${name}`, type: name.endsWith('.jpg') ? 'jpeg' : 'webp', quality: 85 });
};

/** Only the country, with the water below everyone's feet and the crocodile out in the open. */
async function scene(page, water, croc, eagle) {
  await start(page);
  await page.clock.runFor(4000);
  await page.addStyleTag({
    content: `
      .live-face { display: none !important; }
      .croc { animation: none !important; left: ${croc}% !important; }
      .dry .crossing { animation: none !important; transform: translateX(${eagle}px) !important; }
      /* The nearest bank is under water here, and a tree would stand in the lake. */
      .dry .close { display: none; }`,
  });
  // The water is where the brew has got to, so let it run until it's as high as it should be.
  const level = () => page.evaluate(() => 1 - parseFloat(document.querySelector('.live-fill').style.clipPath.split(',')[48].trim().split(' ')[1]) / innerHeight);
  for (let i = 0; i < 400 && (await level()) < water; i++) {
    await page.clock.runFor(500);
    if (i % 90 === 89) await page.evaluate(() => document.querySelector('.live-buttons .btn')?.click());
  }
}

/** One of the other countries, chosen by the beans. */
const place = (beans, name) => async () => {
  const page = await open(720, 540, 2);
  await page.getByRole('region', { name: 'Your next cup' }).getByRole('button', { name: /^Beans/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: beans }).first().click();
  await page.clock.runFor(1000);
  await scene(page, 0.25, 60, 300);
  await save(page, name);
};
const tab = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click();

const jobs = [
  async () => {
    const page = await open(390, 844, 2);
    await save(page, 'card.webp');
  },
  async () => {
    const page = await open(390, 844, 2);
    await start(page);
    // What drifts by is kept clear of the words.
    await page.addStyleTag({ content: '.croc { animation: none !important; left: 100% !important; } .dry .crossing { animation: none !important; transform: translateX(290px) !important; }' });
    await page.clock.runFor(46_000);
    await page.locator('.live-buttons .btn').first().click();
    await page.clock.runFor(28_000);
    await save(page, 'brew.webp');
  },
  async () => {
    const page = await open(390, 844, 2);
    await tab(page, 'Journal');
    await page.locator('main button.row', { hasText: 'Ethiopia Guji' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Sour' }).click();
    await page.getByRole('dialog').getByText('Next time').waitFor();
    await page.clock.runFor(1000);
    await save(page, 'rate.webp');
  },
  async () => {
    const page = await open(390, 844, 2);
    await tab(page, 'Beans');
    await page.clock.runFor(1000);
    await save(page, 'beans.webp');
  },
  place(/^Ethiopia Guji/, 'place-ethiopia.webp'),
  place(/^Sugar Cane Decaf/, 'place-colombia.webp'),
  place(/^Frutado/, 'place-brazil.webp'),
  async () => {
    const page = await open(390, 844, 2);
    await scene(page, 0.34, 10, -200);
    await save(page, 'scene-phone.webp');
  },
  async () => {
    const page = await open(1120, 700, 2);
    await scene(page, 0.325, 44, 640);
    await save(page, 'scene-wide.webp');
  },
];
try {
  await Promise.all(jobs.map((job) => job()));
  // The picture shown with a link: the top of the page itself, with the new pictures in it.
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 } });
  const font = new URL('../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2', import.meta.url).pathname;
  await context.route('http://site.test/**', (route) => {
    const file = new URL(route.request().url()).pathname.slice(1) || 'index.html';
    return file.startsWith('app/') ? route.abort() : route.fulfill({ path: file === 'bricolage.woff2' ? font : SITE + file });
  });
  const page = await context.newPage();
  await page.goto('http://site.test/');
  await page.evaluate(() => document.fonts.ready);
  await save(page, 'share.jpg');
} finally {
  await browser.close();
  if (server.pid) process.kill(-server.pid);
}
