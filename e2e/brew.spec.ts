import { expect, sheet, tab, test, withAeroPress, withSample } from './app';

test('from nothing to a rated cup in the journal, still there after a reload', async ({ page }) => {
  await withAeroPress(page);
  await expect(page.getByRole('button', { name: 'Inverted' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await expect(page.getByRole('checkbox', { name: /^Stand the press upside down/ })).toBeVisible();
  await page.getByRole('button', { name: 'All set' }).click();
  await page.getByRole('button', { name: 'Start the clock' }).click();
  for (const step of ['Bloom', 'Steep', 'Flip', 'Press']) {
    await expect(page.getByRole('status').filter({ hasText: step })).toBeAttached();
    // A tap straight after a change is taken for a slip.
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /^(Done|Finish)/ }).click();
  await sheet(page).getByRole('button', { name: /^4/ }).click();
  await sheet(page).getByRole('button', { name: /^(Save|Done|Close)$/ }).click();
  await tab(page, 'Journal');
  await expect(page.getByRole('main').getByRole('img', { name: '4 out of 5' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('main').getByRole('img', { name: '4 out of 5' })).toBeVisible();
});

test('a brew survives a reload, and Back asks before leaving it', async ({ page }) => {
  await withAeroPress(page);
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await page.getByRole('button', { name: 'All set' }).click();
  await page.getByRole('button', { name: 'Start the clock' }).click();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  await page.goBack();
  await sheet(page).getByRole('button', { name: 'Keep brewing' }).click();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
});

test('a step can wait for a tap, and take water from somewhere other than the kettle', async ({ page }) => {
  await withAeroPress(page);
  await page.getByRole('button', { name: /^Water, 200 g/ }).click();
  const steps = sheet(page, 'Dial in').getByRole('listitem');
  const time = steps.first().getByLabel('Time');
  await time.fill('');
  await time.press('Enter');
  await expect(time).toHaveAttribute('placeholder', 'Until I tap');
  await steps.last().getByRole('checkbox', { name: 'This water isn’t from the kettle' }).check();
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await expect(page.getByRole('checkbox', { name: /^Set the kettle.*145 g/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /^Have 55 g of other water ready/ })).toBeVisible();
  await page.getByRole('button', { name: 'All set' }).click();
  await page.getByRole('button', { name: 'Start the clock' }).click();
  // Counts up from nothing, with no time to run out.
  await expect(page.getByRole('timer').or(page.locator('.live')).first()).toContainText(/0\s*:\s*0\s*[1-3]/);
});

test('Back closes a sheet and leaves the page where it was', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Beans');
  await page.getByRole('button', { name: /Tanzania Aviv Estate/ }).click();
  await expect(sheet(page)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Beans' })).toBeVisible();
});
