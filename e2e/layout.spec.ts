import { expect, sheet, test, withAeroPress } from './app';
import { SCREENS } from './screens';

for (const [name, visit] of Object.entries(SCREENS))
  test(`${name} fits a narrow phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await visit(page);
    const wide = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('dialog[open], dialog[open] *, main')].filter((el) => {
        const { overflowX } = getComputedStyle(el);
        return el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && (el === document.documentElement || overflowX === 'auto' || el.matches('dialog'));
      }).map((el) => `${el.tagName}.${el.className} ${el.scrollWidth} > ${el.clientWidth}`));
    expect(wide).toEqual([]);
  });

test('“Until I tap” fits its field', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await SCREENS['a recipe'](page);
  const time = sheet(page).getByRole('listitem').first().getByLabel('Time');
  await time.fill('');
  await time.press('Enter');
  const { text, room } = await time.evaluate((el: HTMLInputElement) => {
    const box = getComputedStyle(el);
    const words = getComputedStyle(el, '::placeholder');
    const span = Object.assign(document.createElement('span'), { textContent: el.placeholder });
    Object.assign(span.style, { font: words.font, letterSpacing: words.letterSpacing, position: 'absolute', whiteSpace: 'nowrap' });
    document.body.append(span);
    const text = span.getBoundingClientRect().width;
    span.remove();
    return { text, room: el.getBoundingClientRect().width - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight) };
  });
  expect(text).toBeLessThanOrEqual(room);
});

test('names on the Brew card keep to one line, however long', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await SCREENS.brew(page);
  const card = page.getByRole('region', { name: 'Your next cup' });
  await card.getByRole('button', { name: /^Kettle / }).click();
  await sheet(page).getByRole('button', { name: 'Add a kettle' }).click();
  const name = 'A kettle with a name that goes on and on';
  await sheet(page).getByRole('combobox').fill(name);
  await sheet(page).getByRole('option', { name: `Add “${name}”` }).click();
  await sheet(page).getByRole('button', { name: 'Add kettle' }).click();
  // Whose numbers these are is always there to see.
  await card.getByRole('button', { name: /^Dial-in / }).click();
  await sheet(page).getByRole('button', { name: /^Mexico Oaxaca/ }).click();
  await expect(card.locator('.dialin small')).toHaveText(/^Mexico Oaxaca/);
  expect(await card.locator('.dialin small').evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(100);
  const kettle = card.getByRole('button', { name: `Kettle ${name}. Change` });
  await expect(kettle).toBeVisible();
  for (const el of [kettle.locator('span'), card.getByRole('heading'), card.locator('.method strong').first(), card.locator('.dialin small')])
    expect(await el.evaluate((e) => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).fontSize))).toBeLessThan(1.6);
  expect(await kettle.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThan(50);
});

test('which way up an AeroPress goes is always in sight on the Brew card', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await withAeroPress(page);
  const way = page.locator('.method strong span').nth(1);
  await expect(way).toHaveText(', inverted');
  const { end, room } = await way.evaluate((e) => ({ end: e.getBoundingClientRect().right, room: e.closest('.method')!.getBoundingClientRect().right }));
  expect(end).toBeLessThanOrEqual(room);
});
