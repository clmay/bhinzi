import { expect, sheet, test } from './app';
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
  await SCREENS['dial in'](page);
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
