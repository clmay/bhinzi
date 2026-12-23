import { expect, test } from 'vitest';
import { type Browser, browsersOn, guideFor, type System, whereAmI } from './install';

const UA = {
  iphone27: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15',
  chromeIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/159.0.0.0 Mobile/15E148 Safari/604.1',
  firefoxIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/162.0 Mobile/15E148 Safari/605.1.15',
  firefoxAndroid: 'Mozilla/5.0 (Android 16; Mobile; rv:162.0) Gecko/162.0 Firefox/162.0',
  samsung: 'Mozilla/5.0 (Linux; Android 16; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36',
  edgeWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0.0',
  chromeMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
};

test('telling browsers and systems apart', () => {
  const at = (ua: string, touch = 0, brave = false) => {
    const { system, browser } = whereAmI(ua, touch, brave);
    return `${system} ${browser}`;
  };
  expect(at(UA.iphone27, 5)).toBe('iphone safari');
  expect(whereAmI(UA.iphone27, 5, false).version).toBe(27);
  expect(at(UA.ipad, 5)).toBe('ipad safari');
  expect(at(UA.ipad, 0)).toBe('mac safari');
  expect(at(UA.chromeIos, 5)).toBe('iphone chrome');
  expect(at(UA.firefoxIos, 5)).toBe('iphone firefox');
  expect(at(UA.firefoxAndroid, 5)).toBe('android firefox');
  expect(at(UA.samsung, 5)).toBe('android samsung');
  expect(at(UA.edgeWin)).toBe('windows edge');
  expect(at(UA.instagram, 5)).toBe('iphone inapp');
  expect(at(UA.chromeMac)).toBe('mac chrome');
  expect(at(UA.chromeMac, 0, true)).toBe('mac brave');
});

test('every browser on every system gets a short guide', () => {
  for (const system of ['iphone', 'ipad', 'android', 'mac', 'windows', 'linux'] as System[])
    for (const browser of [...browsersOn(system), 'inapp'] as Browser[])
      for (const version of [18, 26, 27]) {
        const g = guideFor({ system, browser, version });
        expect(g.steps.length, `${system} ${browser}`).toBeGreaterThan(0);
        expect(g.steps.length, `${system} ${browser}`).toBeLessThanOrEqual(3);
        for (const s of g.steps) expect(s.split('**').length % 2, s).toBe(1);
      }
});

test('only Apple’s installed apps start with a store of their own', () => {
  expect(guideFor({ system: 'iphone', browser: 'firefox', version: 0 }).ownStore).toBe(true);
  expect(guideFor({ system: 'mac', browser: 'safari', version: 27 }).ownStore).toBe(true);
  expect(guideFor({ system: 'android', browser: 'firefox', version: 0 }).ownStore).toBe(false);
  expect(guideFor({ system: 'mac', browser: 'chrome', version: 0 }).ownStore).toBe(false);
});
