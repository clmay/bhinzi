import { expect, tab, test, withSample } from './app';

test('opens and works with no connection', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only cut the connection under a service worker in Chromium');
  await withSample(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start brewing' })).toBeVisible();
  await tab(page, 'Beans');
  await expect(page.getByRole('button', { name: /Tanzania Aviv Estate/ })).toBeVisible();
  // Its drawings were never asked for before the connection went.
  await tab(page, 'Brew');
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await expect(page.getByRole('heading', { name: 'Get ready' })).toBeVisible();
  await expect(page.locator('main.live svg').first()).toBeAttached();
});
