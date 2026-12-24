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
      const points = [...fill.style.clipPath.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])]);
      const [w, h] = [fill.clientWidth, fill.clientHeight];
      const inside = (x: number, y: number) =>
        points.reduce((yes, [ax, ay], i) => {
          const [bx, by] = points[(i + 1) % points.length];
          return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !yes : yes;
        }, false);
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
