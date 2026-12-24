import { expect, tab, test, withSample } from './app';

test('goes with the device until a look is chosen, and then keeps to it', async ({ page }) => {
  const shows = (dark: boolean) => expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--page'))).toBe(dark ? '#2c1a10' : '#f0dfc6');
  const bar = page.locator('meta[name=theme-color]');
  await page.emulateMedia({ colorScheme: 'light' });
  await withSample(page);
  await shows(false);
  await page.emulateMedia({ colorScheme: 'dark' });
  await shows(true);
  await expect(bar).toHaveAttribute('content', '#2c1a10');

  await tab(page, 'Settings');
  const look = page.getByRole('group', { name: 'Look' }).getByRole('button');
  await expect(look).toHaveText(['Automatic', 'Dark roast', 'Latte']);
  await expect(look.first()).toHaveAttribute('aria-pressed', 'true');
  await look.last().click();
  await page.reload();
  await shows(false);
  await expect(bar).toHaveAttribute('content', '#f0dfc6');
});
