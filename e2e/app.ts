import { type Page, test as base, expect } from '@playwright/test';

/** Any error a page throws or logs fails the test, whatever else went right. */
export const test = base.extend<{ quiet: void }>({
  quiet: [
    async ({ page }, use) => {
      const said: string[] = [];
      page.on('pageerror', (e) => said.push(e.message));
      page.on('console', (m) => {
        // Firefox says this of any page that asks which way is up.
        if (/(orientation|motion) sensor is deprecated/.test(m.text())) return;
        // Playwright's own, where a test goes without the offline copy.
        if (m.text() === 'Service Worker registration blocked by Playwright') return;
        if (m.type() === 'error' || m.type() === 'warning') said.push(m.text());
      });
      await use();
      expect(said, 'errors in the page').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const tab = async (page: Page, name: 'Brew' | 'Beans' | 'Journal' | 'Settings') => {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name, exact: true }).click();
};
export const sheet = (page: Page, name?: string | RegExp) => page.getByRole('dialog', name ? { name } : {}).last();

/** A shelf of beans and two weeks of cups. */
export async function withSample(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Look around with sample data' }).click();
  await expect(page.getByRole('button', { name: 'Start brewing' })).toBeVisible();
}

/** Setup from nothing: an inverted AeroPress, and no other gear. */
export async function withAeroPress(page: Page) {
  await page.goto('./?empty');
  await page.getByRole('button', { name: /^AeroPress/ }).click();
  await sheet(page).getByRole('combobox').fill('original');
  await sheet(page).getByRole('option', { name: /AeroPress.*Original/ }).first().click();
  await page.getByRole('button', { name: /^Inverted/ }).click();
  await page.getByRole('button', { name: 'That’s the one' }).click();
  await sheet(page, 'Which grinder?').getByRole('button', { name: 'Skip' }).click();
  await sheet(page, 'Which kettle?').getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: 'Start brewing' })).toBeVisible();
}

/** A device whose sensors have to be asked for, as an iPad's do. `says` is what its owner answers. */
export const askFirst = (page: Page, says = 'granted') =>
  page.addInitScript((says) => {
    const all = window as unknown as Record<string, { requestPermission?: () => Promise<string> } | undefined>;
    for (const name of ['DeviceOrientationEvent', 'DeviceMotionEvent']) {
      all[name] ??= class extends Event {} as never;
      all[name]!.requestPermission = () => Promise.resolve(says);
    }
  }, says);
