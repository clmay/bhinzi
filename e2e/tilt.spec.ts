import { expect, test } from './app';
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
    const began = performance.now();
    const shake = () => {
      const t = (performance.now() - began) / 1000;
      const e = new Event('devicemotion');
      Object.assign(e, { accelerationIncludingGravity: { x: t > 0.5 && t < 1.5 ? Math.sin(t * 22) * 16 : 0, y: 9.81, z: 0 } });
      window.dispatchEvent(e);
      if (t < 10) requestAnimationFrame(shake);
    };
    shake();
  });
  // More than one piece: the water, and what has come off it.
  await expect.poll(async () => ((await clip()).match(/M/g) ?? []).length, { intervals: [50] }).toBeGreaterThan(3);
  await expect.poll(clip, { timeout: 9000 }).toMatch(/^polygon/);
});
