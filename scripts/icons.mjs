// Makes the app's PNG icons from public/icon.svg. Run it after changing that: npm run icons
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const PUBLIC = new URL('../public/', import.meta.url).pathname;
const svg = await readFile(`${PUBLIC}icon.svg`, 'utf8');
// iPhones round the corners themselves.
const square = svg.replace('rx="116" ', '');
// Android may cut a circle: the mark keeps to the middle four fifths.
const maskable = square.replace('<g id="mark">', '<g id="mark" transform="translate(256 256) scale(.88) translate(-256 -252)">');

const browser = await chromium.launch();
try {
  for (const [name, size, drawing] of [['icon-192', 192, svg], ['icon-512', 512, svg], ['icon-apple', 180, square], ['icon-maskable', 512, maskable]]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>body{margin:0}svg{display:block}body>svg{width:${size}px;height:${size}px}</style>${drawing}`);
    await page.screenshot({ path: `${PUBLIC}${name}.png`, omitBackground: true });
  }
} finally {
  await browser.close();
}
