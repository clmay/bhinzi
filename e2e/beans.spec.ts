import type { Locator, Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { expect, sheet, tab, test, withAeroPress, withSample } from './app';
import { SCREENS } from './screens';

test('an origin is found by its old name or its new one, from the keyboard alone', async ({ page }) => {
  await withAeroPress(page);
  await tab(page, 'Beans');
  await page.getByRole('main').getByRole('button', { name: /^Add/ }).first().click();
  const beans = sheet(page, 'Add beans');
  await beans.getByLabel('Name', { exact: true }).fill('Tangara');
  const origin = beans.getByRole('combobox', { name: 'Origin' });
  await origin.pressSequentially('kayanza');
  await expect(beans.getByRole('option').first()).toHaveText(/Kayanza\s*Burundi, now in Butanyerera/);
  await origin.press('ArrowDown');
  await origin.press('Enter');
  await expect(origin).toHaveValue('Kayanza, Burundi');
  await origin.fill('Nowhere Hills');
  await origin.press('Tab');
  await expect(beans.getByText('Add the country', { exact: true })).toBeVisible();
  await origin.fill('Tangara, Burundi');
  await origin.press('Tab');
  await expect(beans.getByText('Add the country', { exact: true })).toHaveCount(0);
  await beans.getByRole('button', { name: '12 oz' }).click();
  await beans.getByRole('button', { name: /^Add/ }).last().click();
  await page.reload();
  await tab(page, 'Beans');
  await expect(page.getByRole('main').getByRole('button', { name: /Tangara, Burundi/ })).toBeVisible();
});

test('everything comes back from a backup', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Journal');
  const cups = await page.getByRole('main').getByText(/cups in 30 days/).textContent();
  await tab(page, 'Settings');
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Back up' }).click();
  const file = await (await saving).path();
  const { records } = JSON.parse(await readFile(file, 'utf8'));
  expect(records.length).toBeGreaterThan(30);

  await page.getByRole('button', { name: 'Erase everything' }).click();
  await sheet(page).getByRole('button', { name: /^Erase/ }).click();
  await expect(page.getByRole('heading', { name: 'How do you brew?' })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: await readFile(file) });
  await expect(page.getByRole('status').filter({ hasText: /^Brought in \d+ bags, \d+ methods, \d+ cups, and \d+ pieces of gear/ })).toBeVisible();
  await tab(page, 'Journal');
  await expect(page.getByText(cups!)).toBeVisible();
});

test('a file that isn’t a backup changes nothing', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Settings');
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"bhinzi": nope') });
  await expect(page.getByRole('status').filter({ hasText: /\w/ })).toBeVisible();
  await tab(page, 'Beans');
  await expect(page.getByRole('button', { name: /Tanzania Aviv Estate/ })).toBeVisible();
});

test('a backup from a newer app says to update, and changes nothing', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Settings');
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"bhinzi":999,"records":[]}') });
  await expect(page.getByRole('status').filter({ hasText: 'newer Bhinzi' })).toBeVisible();
});

test('a bag wears the colours it’s given, by hand, by key, or from a photo', async ({ page }) => {
  await SCREENS.colour(page);
  const picker = sheet(page, 'Colour');
  const card = picker.locator('.banner');
  await picker.getByRole('button', { name: 'Cobalt' }).click();
  await expect(card).toHaveAttribute('data-hue', 'cobalt');
  await picker.getByRole('button', { name: 'Two' }).click();
  await expect(picker.getByRole('button', { name: /^Colour \d/ })).toHaveCount(2);

  const dot = picker.getByRole('button', { name: /^Colour 1/ });
  const was = await card.getAttribute('data-hue');
  await dot.press('ArrowRight');
  await expect(card).not.toHaveAttribute('data-hue', was!);
  // It lies on top of the first, which is nearly the same blue.
  const top = picker.getByRole('button', { name: /^Colour 2/ });
  await top.scrollIntoViewIfNeeded();
  const at = (await top.boundingBox())!;
  await page.mouse.move(at.x + 22, at.y + 22);
  await page.mouse.down();
  await page.mouse.move(at.x - 80, at.y - 60, { steps: 5 });
  await page.mouse.up();
  await expect(top).toHaveAccessibleName(/Hue (1\d\d|2[0-3]\d) /);

  // A green picture.
  const png = await page.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 60, height: 60 });
    const x = c.getContext('2d')!;
    x.fillStyle = '#7cc46a';
    x.fillRect(0, 0, 60, 60);
    return c.toDataURL('image/png').split(',')[1];
  });
  await picker.locator('input[type=file]').setInputFiles({ name: 'bag.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(card).toHaveAttribute('data-hue', /^mix:\d+;1[34]\d,\d+$/);
  const chosen = (await card.getAttribute('data-hue'))!;
  await picker.getByRole('button', { name: 'Use this colour' }).click();
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: /Tanzania Aviv Estate/ })).toHaveAttribute('data-hue', chosen);
});

test('every field with usual answers offers them, and takes a new one', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Beans');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const beans = sheet(page);
  const options = beans.getByRole('option');
  const field = (name: string) => beans.getByRole('combobox', { name, exact: true });

  // A tap shows what there is, the user's own first. Slips are forgiven.
  await field('Roaster').click();
  await expect(options.first()).toHaveText(/Equiano Coffee\s*Used before/);
  await field('Roaster').fill('stumptwon');
  await options.filter({ hasText: 'Stumptown' }).click();
  await expect(field('Roaster')).toHaveValue('Stumptown Coffee Roasters');
  await field('Roaster').fill('My Garage');
  await options.filter({ hasText: 'Add “My Garage”' }).click();
  await expect(field('Roaster')).toHaveValue('My Garage');
  await expect(options).toHaveCount(0);

  await beans.getByText('More about it').click();
  await field('Process').fill('carb');
  await field('Process').press('ArrowDown');
  await field('Process').press('Enter');
  await expect(field('Process')).toHaveValue('Carbonic maceration');

  // Several tasting notes in a row, one of them new, and one left half-typed.
  await field('Tasting notes').fill('jasm');
  await options.filter({ hasText: /^jasmine$/ }).click();
  await field('Tasting notes').fill('burnt toast');
  await field('Tasting notes').press('Enter');
  await field('Tasting notes').fill('plum');
  await field('Tasting notes').press('Escape');
  await field('Process').click();
  await expect(options.first()).toBeVisible();
  await field('Process').press('Escape');
  for (const note of ['jasmine', 'burnt toast', 'plum']) await expect(beans.getByRole('button', { name: `Remove ${note}` })).toBeVisible();
  await expect(field('Tasting notes')).toHaveValue('');

  // A coffee brings the rest with it.
  await field('Name').fill('Tanzania');
  await options.filter({ hasText: 'bought before' }).first().click();
  await expect(field('Name')).toHaveValue('Tanzania Aviv Estate');
  await expect(field('Roaster')).toHaveValue('Equiano Coffee');
});

test('what’s left can be weighed in grams, whatever the bag is in', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Settings');
  await page.getByRole('group', { name: 'Bag weight' }).getByRole('button', { name: 'Ounces' }).click();
  await tab(page, 'Beans');
  const open = () => page.getByRole('main').locator('button', { has: page.locator('.meter') }).first().click();
  await open();
  const left = sheet(page).getByLabel('Left in the bag');
  const unit = (name: string) => sheet(page).getByRole('group', { name: 'Weighed in' }).getByRole('button', { name, exact: true });
  await expect(unit('oz')).toHaveAttribute('aria-pressed', 'true');
  // The number first and then its unit: it's the number that was on the scale, not to be converted.
  await left.fill('35');
  await unit('g').click();
  await expect(left).toHaveValue('35');
  await expect(sheet(page).getByText(/^That’s 1.2 oz\./)).toBeVisible();
  // With nothing newly typed, it's the same beans in the other unit.
  await unit('oz').click();
  await expect(left).toHaveValue('1.2');
  await unit('g').click();
  await expect(left).toHaveValue('35');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('main').getByText(/^1.2 oz of/)).toBeVisible();
  // Grams again next time.
  await page.reload();
  await open();
  await expect(left).toHaveValue('35');
});

test('the chart holds a bag that was marked empty, then found to have more', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Settings');
  const now = Date.now();
  const hour = 3_600_000;
  const base = { updatedAt: now, deletedAt: null };
  const records = [
    // Empty from the start; 15 g turned up; and then that was brewed.
    { ...base, id: 'bag-x', type: 'bag', createdAt: now - 16 * hour, name: 'Last Scoop', size: 340, gone: 325, fixes: [{ at: now - 6 * hour, by: -15 }], hue: 'cobalt', finishedAt: null },
    { ...base, id: 'cup-x', type: 'cup', createdAt: now - 6 * hour + 1000, at: now - 6 * hour + 1000, bagId: 'bag-x', coffee: 'Last Scoop', params: { dose: 15, water: 240, temp: 93, grind: 14, nudge: 0 }, steps: [] },
  ];
  await page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ bhinzi: 5, exportedAt: now, records })) });
  await expect(page.getByRole('status').filter({ hasText: /^Brought in/ })).toBeVisible();
  await tab(page, 'Beans');
  await page.getByRole('main').getByRole('button', { name: /Last Scoop/ }).click();
  const chart = sheet(page).getByRole('img', { name: /^From .* in 1 cup$/ });
  await expect(chart).toHaveAttribute('aria-label', 'From 0.5 oz to 0 oz in 1 cup');
  const { top, bottom, room } = await chart.evaluate((svg: SVGSVGElement) => {
    const line = svg.querySelector<SVGPathElement>('.over')!.getBBox();
    return { top: line.y, bottom: line.y + line.height, room: svg.viewBox.baseVal.height };
  });
  expect(top).toBeGreaterThanOrEqual(0);
  expect(bottom).toBeLessThanOrEqual(room);
  expect(bottom - top).toBeGreaterThan(room * 0.8);
  // It was there from the start, so the line starts at the top and only goes down.
  const heights = await chart.locator('.over').evaluate((p) => [...p.getAttribute('d')!.matchAll(/(?:M0 |V)([-\d.]+)/g)].map((m) => Number(m[1])));
  expect(heights).toEqual([...heights].sort((x, y) => x - y));
  expect(heights[0]).toBe(top);
});

test('coffee is measured in tablespoons everywhere once that’s chosen, and prices are in the local money', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await withSample(page);
  await tab(page, 'Settings');
  await page.getByRole('group', { name: 'Measure coffee in' }).getByRole('button', { name: 'Tablespoons' }).click();
  await expect(page.getByLabel('Grams in a tablespoon')).toHaveValue('5');
  await tab(page, 'Brew');
  await page.getByRole('button', { name: /^Coffee, .* tbsp. Change/ }).click();
  const dose = sheet(page, 'Next cup').getByLabel('Coffee', { exact: true });
  await dose.fill('3 1/2');
  await dose.press('Enter');
  await expect(dose).toHaveValue('3½');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Coffee, 3½ tbsp. Change' })).toBeVisible();
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await expect(page.getByRole('checkbox', { name: /^Measure 3½ tbsp of coffee/ })).toBeVisible();
  await page.goBack();
  await tab(page, 'Journal');
  await page.getByRole('main').getByRole('button', { name: /out of 5/ }).first().click();
  await expect(sheet(page).locator('.numbers')).toContainText('tbsp');
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Weighed again, it's the same coffee.
  await tab(page, 'Settings');
  await page.getByRole('group', { name: 'Measure coffee in' }).getByRole('button', { name: 'Grams' }).click();
  await tab(page, 'Brew');
  await expect(page.getByRole('button', { name: 'Coffee, 17.5 g. Change' })).toBeVisible();

  await tab(page, 'Beans');
  await page.getByRole('button', { name: /Tanzania Aviv Estate/ }).click();
  const price = sheet(page).locator('.number').filter({ has: page.getByLabel('Price') });
  await expect(price).toContainText('$');
});

const picked = (page: Page) => page.getByRole('group', { name: 'Selected' });
// Press and hold, until it's picked.
const hold = async (page: Page, row: Locator) => {
  await row.scrollIntoViewIfNeeded();
  await row.hover();
  await page.mouse.down();
  await expect(picked(page)).toBeVisible();
  await page.mouse.up();
};

test('several can be picked, and deleted together, in every list', async ({ page }) => {
  await withSample(page);
  const main = page.getByRole('main');
  const bar = picked(page);
  const several = async (rows: Locator, what: string) => {
    const before = await rows.count();
    await hold(page, rows.nth(0));
    // Letting go doesn't undo it, nor open it.
    await expect(bar).toContainText('1 selected');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await rows.nth(1).click();
    await expect(bar).toContainText('2 selected');
    await bar.getByRole('button', { name: 'Delete' }).click();
    await expect(bar).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: `2 ${what} deleted` })).toBeVisible();
    await expect(rows).toHaveCount(before - 2);
    return before;
  };

  await tab(page, 'Journal');
  const cups = main.locator('.row');
  const had = await several(cups, 'cups');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(cups).toHaveCount(had);
  // Back leaves the picking, not the page.
  await main.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(bar.getByRole('button', { name: 'Delete' })).toBeDisabled();
  await bar.getByRole('button', { name: 'All', exact: true }).click();
  await expect(bar).toContainText(`${had} selected`);
  await page.goBack();
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Journal' })).toBeVisible();
  await several(cups, 'cups');

  await tab(page, 'Beans');
  await several(main.locator('.card.bag'), 'bags');
  await tab(page, 'Settings');
  await several(main.locator('section').filter({ has: page.getByRole('heading', { name: 'Methods' }) }).locator('.row'), 'methods');
  await several(main.locator('section').filter({ has: page.getByRole('heading', { name: 'Your gear' }) }).locator('.row'), 'pieces of gear');
});

test('several can be put back together, or deleted for good', async ({ page }) => {
  await withSample(page);
  const main = page.getByRole('main');
  const bar = picked(page);
  await tab(page, 'Journal');
  await main.getByRole('button', { name: 'Select', exact: true }).click();
  for (let i = 0; i < 6; i++) await main.locator('.row').nth(i).click();
  await bar.getByRole('button', { name: 'Delete' }).click();
  await tab(page, 'Settings');
  await main.getByRole('button', { name: 'Recently deleted' }).click();
  const trash = sheet(page, 'Recently deleted');
  const rows = trash.locator('.row');
  await expect(rows).toHaveCount(6);
  await hold(page, rows.nth(0).locator('strong'));
  await rows.nth(1).click();
  await bar.getByRole('button', { name: 'Put back' }).click();
  await expect(rows).toHaveCount(4);
  await trash.getByRole('button', { name: 'Select', exact: true }).click();
  await rows.nth(0).click();
  await rows.nth(1).click();
  await bar.getByRole('button', { name: 'Delete for good' }).click();
  // Nothing goes until they're sure.
  await sheet(page, 'Delete these 2 for good?').getByRole('button', { name: 'Cancel' }).click();
  await expect(bar).toContainText('2 selected');
  await bar.getByRole('button', { name: 'Delete for good' }).click();
  await sheet(page, 'Delete these 2 for good?').getByRole('button', { name: 'Delete for good' }).click();
  await expect(rows).toHaveCount(2);
  // Closing the sheet closes it, even while picking.
  await trash.getByRole('button', { name: 'Select', exact: true }).click();
  await trash.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(bar).toHaveCount(0);
});
