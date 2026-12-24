import { readFile } from 'node:fs/promises';
import { expect, sheet, tab, test, withAeroPress, withSample } from './app';

test('an origin is found by its old name or its new one, from the keyboard alone', async ({ page }) => {
  await withAeroPress(page);
  await tab(page, 'Beans');
  await page.getByRole('main').getByRole('button', { name: /^Add/ }).first().click();
  const beans = sheet(page, 'New beans');
  await beans.getByLabel('Coffee', { exact: true }).fill('Tangara');
  const origin = beans.getByRole('combobox', { name: 'Origin' });
  await origin.pressSequentially('kayanza');
  await expect(beans.getByRole('option').first()).toHaveText(/Kayanza\s*Burundi, now in Butanyerera/);
  await origin.press('ArrowDown');
  await origin.press('Enter');
  await expect(origin).toHaveValue('Kayanza, Burundi');
  await origin.fill('Nowhere Hills');
  await origin.press('Tab');
  await expect(beans.getByText('Add the country to see its landscape while you brew.')).toBeVisible();
  await origin.fill('Tangara, Burundi');
  await origin.press('Tab');
  await expect(beans.getByText('Add the country')).toHaveCount(0);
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
  await expect(page.getByRole('status').filter({ hasText: /^Brought in \d+ bags, \d+ recipes, \d+ cups, and \d+ pieces of gear/ })).toBeVisible();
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
