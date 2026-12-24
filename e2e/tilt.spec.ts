import { askFirst, expect, test } from './app';
import { SCREENS } from './screens';

test('the water goes wherever down is', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bhinzi:tilt', 'yes'));
  // Some browsers have no sensor to ask, or ask for one in their own way.
  await page.addInitScript(() => {
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (D) D.requestPermission = () => Promise.resolve('granted');
  });
  await SCREENS.brewing(page);
  /** Which edges of the screen are under water, a little in from each. */
  const wet = () =>
    page.evaluate(() => {
      const fill = document.querySelector<HTMLElement>('.live-fill')!;
      const [w, h] = [fill.clientWidth, fill.clientHeight];
      // A plain line when it's still, and any shape at all when it isn't.
      const clip = fill.style.clipPath;
      const shape = new Path2D(/path\(.*?["'](.*)["']\)/.exec(clip)?.[1] ?? `M${clip.replace(/polygon\(|\)|px/g, '').replaceAll(',', 'L')}Z`);
      const pen = document.createElement('canvas').getContext('2d')!;
      const inside = (x: number, y: number) => pen.isPointInPath(shape, x, y);
      return Object.entries({ top: [w / 2, 2], right: [w - 2, h / 2], bottom: [w / 2, h - 2], left: [2, h / 2] })
        .filter(([, [x, y]]) => inside(x, y))
        .map(([side]) => side)
        .join();
    });
  await expect.poll(wet).toBe('bottom');
  for (const [beta, gamma, side] of [[0, 88, 'right'], [-88, 0, 'top'], [0, -88, 'left'], [88, 0, 'bottom']] as const) {
    await page.evaluate(([b, g]) => {
      const e = new Event('deviceorientation');
      Object.assign(e, { beta: b, gamma: g });
      window.dispatchEvent(e);
    }, [beta, gamma]);
    await expect.poll(wet, { timeout: 8000 }).toBe(side);
  }
});

test('shaken, the water splashes, and then lies still', async ({ page }) => {
  test.slow();
  // The size of a phone, whatever the browser.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('bhinzi:tilt', 'yes');
    for (const D of [window.DeviceOrientationEvent, window.DeviceMotionEvent] as unknown as ({ requestPermission?: () => Promise<string> } | undefined)[]) if (D) D.requestPermission = () => Promise.resolve('granted');
  });
  await SCREENS.brewing(page);
  const clip = () => page.evaluate(() => document.querySelector<HTMLElement>('.live-fill')!.style.clipPath);
  await expect.poll(clip).toMatch(/^polygon/);
  // Phones disagree on which way is plus: this one says up, as Android does.
  await page.evaluate(() => {
    // By the clock, so a fast screen isn't shaken faster, but never far in one frame: a slow machine might only draw a few in a second.
    let n = 0;
    let last = performance.now();
    const shake = () => {
      const now = performance.now();
      n += Math.min(1, (now - last) / 16.7);
      last = now;
      const shaking = n > 5 && !document.body.dataset.enough;
      const e = new Event('devicemotion');
      Object.assign(e, { accelerationIncludingGravity: { x: shaking ? Math.sin(n * 0.4) * 18 : 0, y: 9.81, z: 0 } });
      window.dispatchEvent(e);
      requestAnimationFrame(shake);
    };
    shake();
  });
  // More than one piece: the water, and what has come off it.
  await expect.poll(async () => ((await clip()).match(/M/g) ?? []).length, { intervals: [50], timeout: 15_000 }).toBeGreaterThan(3);
  await page.evaluate(() => (document.body.dataset.enough = 'yes'));
  await expect.poll(clip, { timeout: 30_000 }).toMatch(/^polygon/);
});

for (const [says, kept] of [['granted', 'yes'], ['denied', 'no']])
  test(`asked to let the water move, and ${says}`, async ({ page }) => {
    await askFirst(page, says);
    await SCREENS['get ready'](page);
    const ask = page.getByRole('button', { name: /^Let the water move/ });
    await ask.click();
    // Answered either way, it isn't asked again.
    await expect(ask).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('bhinzi:tilt'))).toBe(kept);
    await expect(page.getByRole('button', { name: 'All set' })).toBeVisible();
  });
