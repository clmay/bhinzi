// How to install this app from the browser it's open in. Wording checked against vendors' own help pages on
// 22 December 2026; notes and sources are in .claude/install-research.md.

export type Browser = 'safari' | 'chrome' | 'firefox' | 'edge' | 'brave' | 'duckduckgo' | 'samsung' | 'opera' | 'inapp';
export type System = 'iphone' | 'ipad' | 'android' | 'mac' | 'windows' | 'linux';

export interface Here {
  system: System;
  browser: Browser;
  /** Safari's own version, which follows the system's. */
  version: number;
}

export function whereAmI(ua: string, touchPoints: number, brave: boolean): Here {
  const system: System = /iPhone|iPod/.test(ua)
    ? 'iphone'
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)
      ? 'ipad'
      : /Android/.test(ua)
        ? 'android'
        : /Macintosh/.test(ua)
          ? 'mac'
          : /Windows/.test(ua)
            ? 'windows'
            : 'linux';
  // In this order: nearly everything also claims to be Chrome or Safari.
  const browser: Browser = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|GSA\/|; wv\)/.test(ua)
    ? 'inapp'
    : /Ddg\/|DuckDuckGo\//.test(ua)
      ? 'duckduckgo'
      : brave || /Brave/.test(ua)
        ? 'brave'
        : /EdgiOS\/|EdgA\/|Edg\//.test(ua)
          ? 'edge'
          : /SamsungBrowser\//.test(ua)
            ? 'samsung'
            : /OPR\/|OPT\//.test(ua)
              ? 'opera'
              : /FxiOS\/|Firefox\//.test(ua)
                ? 'firefox'
                : /CriOS\/|Chrome\//.test(ua)
                  ? 'chrome'
                  : 'safari';
  return { system, browser, version: Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0) };
}

export interface Guide {
  /** Words in **stars** are what's written on the screen. */
  steps: string[];
  /** The installed app starts empty, with a store of its own. Otherwise it shares this browser's. */
  ownStore: boolean;
  /** This browser can't do it; `steps` say what to do instead. */
  cant?: string;
}

const NAMES: Record<Browser, string> = {
  safari: 'Safari', chrome: 'Chrome', firefox: 'Firefox', edge: 'Edge', brave: 'Brave', duckduckgo: 'DuckDuckGo', samsung: 'Samsung Internet', opera: 'Opera', inapp: 'this app',
};
export const nameOf = (b: Browser) => NAMES[b];

const ADD = 'Tap **Add to Home Screen**, then **Add**.';
const MORE_LIST = 'If you don’t see it, scroll down or tap **View More**.';

/** What a person can pick from, when we guessed wrong. */
export const browsersOn = (s: System): Browser[] =>
  s === 'iphone' || s === 'ipad'
    ? ['safari', 'chrome', 'firefox', 'edge', 'duckduckgo', 'brave']
    : s === 'android'
      ? ['chrome', 'firefox', 'samsung', 'edge', 'brave', 'opera', 'duckduckgo']
      : s === 'mac'
        ? ['safari', 'chrome', 'edge', 'firefox', 'brave']
        : ['chrome', 'edge', 'firefox', 'brave'];

export function guideFor({ system, browser, version }: Here): Guide {
  if (system === 'iphone' || system === 'ipad') {
    const own = (...steps: string[]): Guide => ({ steps, ownStore: true });
    if (browser === 'inapp' || browser === 'brave')
      return { ...own('Copy this page’s address.', 'Open **Safari** and paste it there.', 'Come back to this guide in Safari.'), cant: browser === 'brave' ? 'Brave can’t add apps on this device.' : 'You’re inside another app’s browser, which can’t add apps.' };
    if (browser === 'chrome') return own('Tap **Share**, at the right of the address bar.', `${ADD} ${MORE_LIST}`);
    if (browser !== 'safari') return own(`Open ${NAMES[browser]}’s menu and tap **Share**.`, `${ADD} ${MORE_LIST}`);
    if (system === 'ipad') return own('Tap **Share**, in the bar at the top.', `${ADD} ${MORE_LIST}`);
    if (version >= 27) return own('Tap **Share** if you can see it. If not, tap the button with three lines, left of the address, then **Share**.', `${ADD} ${MORE_LIST}`);
    if (version === 26) return own('Tap **Share** if you can see it. If not, tap the three dots, right of the address, then **Share**.', `${ADD} ${MORE_LIST}`);
    return own('Tap **Share**, in the bar at the bottom.', `${ADD} If you don’t see it, scroll down.`);
  }
  const shared = (...steps: string[]): Guide => ({ steps, ownStore: false });
  if (system === 'android') {
    switch (browser) {
      case 'inapp':
        return { ...shared('Copy this page’s address.', 'Open **Chrome** or **Firefox** and paste it there.', 'Come back to this guide there.'), cant: 'You’re inside another app’s browser, which can’t add apps.' };
      case 'duckduckgo':
        return { ...shared('Copy this page’s address.', 'Open **Chrome** and paste it there.', 'Come back to this guide in Chrome.'), cant: 'DuckDuckGo can only add a bookmark, and its Fire button would clear your coffee.' };
      case 'firefox':
        return shared('Open the menu, the three dots.', 'Tap **Add app to Home screen**. Some versions say **Install**.', 'Confirm.');
      case 'samsung':
        return shared('Open the menu, at the bottom right.', 'Tap **Add page to**, then **Home screen**.', 'Tap **Add**.');
      case 'edge':
        return shared('Open the menu, at the bottom.', 'Tap **Add to phone**.', 'If it asks, choose **Install**.');
      case 'opera':
        return shared('Open the menu, at the right of the address bar.', 'Tap **Add to**, then **Home screen**.', 'Tap **Add**.');
      default:
        return shared('Open the menu, the three dots.', 'Tap **Install and create shortcut**. It may say **Add to Home screen**.', 'Tap **Install**.');
    }
  }
  if (browser === 'safari') return { steps: ['In the menu bar, choose **File**, then **Add to Dock**.', 'Click **Add**.'], ownStore: true };
  if (browser === 'firefox')
    return system === 'windows'
      ? shared('Click **Add tab to taskbar**, in the address bar.', 'Accept what Windows asks.')
      : { ...shared('Bookmark this page, and open it in an ordinary window.', `Or open it in **${system === 'mac' ? 'Safari' : 'Chrome'}** and install it from there.`), cant: `Firefox can’t install apps on ${system === 'mac' ? 'a Mac' : 'Linux'}.` };
  if (browser === 'edge') return shared('Click **App available**, in the address bar.', 'Click **Install**.');
  if (browser === 'brave') return shared('Open the menu, the three lines.', 'Choose **Save and Share**, then **Install**.');
  return shared('Click the **Install** icon, at the right of the address bar.', 'If it isn’t there: the three dots, **Cast, save, and share**, then **Install**.');
}
