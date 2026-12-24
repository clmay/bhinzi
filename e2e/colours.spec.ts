import { HUES } from '../src/model';
import { expect, test, withSample } from './app';

test('words can be read on every bag colour, and on the panes that lie on them', async ({ page }) => {
  await withSample(page);
  const low = await page.evaluate((hues) => {
    const light = ([r, g, b]: number[]) => {
      const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const el = document.body.appendChild(document.createElement('div'));
    const seen = new Set<string>();
    const out = hues.flatMap((hue) => {
      el.dataset.hue = hue;
      const get = (name: string) => getComputedStyle(el).getPropertyValue(name).trim();
      seen.add(get('--a') + get('--b'));
      const words = light(rgb(get('--on')));
      const pane = parseFloat(get('--pane') || '34%') / 100;
      return ['--a', '--m', '--b'].flatMap((stop) => {
        const plain = rgb(get(stop));
        return [plain, plain.map((v) => v + (255 - v) * pane)].flatMap((under) => {
          const [hi, lo] = [words, light(under)].sort((a, b) => b - a);
          const ratio = (hi + 0.05) / (lo + 0.05);
          return ratio < 4.5 ? [`${hue} ${stop} ${ratio.toFixed(2)}`] : [];
        });
      });
    });
    return seen.size === hues.length ? out : [...out, 'two are the same'];
  }, [...HUES]);
  expect(low).toEqual([]);
});
