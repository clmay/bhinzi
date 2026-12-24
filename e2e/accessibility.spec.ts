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
      // The same thing looks the same wherever it is. README.md has the rules.
      const odd = await page.evaluate(() => {
        const out: string[] = [];
        const seen = <T extends Element>(css: string) => [...document.querySelectorAll<T & HTMLElement>(css)].filter((x) => x.checkVisibility() && !x.closest('[inert]'));
        const say = (x: Element, why: string) => out.push(`${why}: ${x.className} ${x.textContent}`);
        for (const x of seen('button.row, button.pick')) if (!x.querySelector('svg:last-child, .beans')) say(x, 'a row to tap has nothing at its end');
        for (const x of seen('.btn')) if (getComputedStyle(x).justifyContent !== 'center') say(x, 'its words are off centre');
        for (const x of seen('.btn:not(.start, .page-head *)')) if (getComputedStyle(x).fontSize !== '17px') say(x, 'its words are another size');
        for (const x of seen('select')) if (getComputedStyle(x).appearance !== 'none') say(x, 'the browser’s own menu arrow');
        for (const x of seen('label > .switch')) if (x.nextSibling) say(x.parentElement!, 'a switch before its words');
        for (const x of seen('.section-head .text-btn')) if (x.textContent?.trim().startsWith('Add') && !x.querySelector('svg')) say(x, 'adding without a plus');
        return out;
      });
      if (!name.startsWith('website') && !name.startsWith('colophon')) expect(odd).toEqual([]);
      // Colours are only right once nothing is fading.
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity || Number(a.effect?.getTiming().duration) < 1));
      // Even the briefest fade shows its first colour until the next frame is drawn.
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.help}\n${v.nodes.map((n) => `  ${n.target.join(' ')}  ${n.any[0]?.message ?? ''}`).join('\n')}`)).toEqual([]);
    });
