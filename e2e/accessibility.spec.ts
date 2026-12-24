import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from './app';
import { SCREENS } from './screens';

// WCAG 2.2 AA, as far as a machine can tell: contrast, names, roles, and the size of what's tapped.
for (const theme of ['dark', 'light'])
  for (const [name, visit] of Object.entries(SCREENS))
    test(`${name}, ${theme}`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('bhinzi:theme', t), theme);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await visit(page);
      // One word for each thing, and proper apostrophes, wherever there's something to read.
      const said = await page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('[aria-label], [placeholder]')].map((x) => `${x.getAttribute('aria-label')} ${x.getAttribute('placeholder')}`)].join('\n'));
      expect(said.match(/.*(\brecipe|\w'\w).*/gi) ?? []).toEqual([]);
      // Colours are only right once nothing is fading.
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity || Number(a.effect?.getTiming().duration) < 1));
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.help}\n${v.nodes.map((n) => `  ${n.target.join(' ')}  ${n.any[0]?.message ?? ''}`).join('\n')}`)).toEqual([]);
    });
