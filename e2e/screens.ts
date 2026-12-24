import type { Page } from '@playwright/test';
import { askFirst, expect, sheet, tab, withSample } from './app';

const open = (name: RegExp) => async (page: Page) => {
  await page.getByRole('main').getByRole('button', { name }).first().click();
  await expect(sheet(page)).toBeVisible();
};
const on = (t: 'Beans' | 'Journal' | 'Settings', then?: (page: Page) => Promise<void>) => async (page: Page) => {
  await withSample(page);
  await tab(page, t);
  await then?.(page);
};
const brewing = async (page: Page) => {
  await withSample(page);
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await expect(page.getByRole('heading', { name: 'Get ready' })).toBeVisible();
};

/** Every screen worth looking at, and how to get there. */
export const SCREENS: Record<string, (page: Page) => Promise<void>> = {
  welcome: async (page) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'How do you brew?' })).toBeVisible();
  },
  brew: withSample,
  beans: on('Beans'),
  journal: on('Journal'),
  settings: on('Settings'),
  'a bag': on('Beans', open(/Tanzania Aviv Estate/)),
  'new beans': on('Beans', async (page) => {
    await open(/^Add/)(page);
    await sheet(page).getByText('More about it').click();
    await sheet(page).getByRole('combobox', { name: 'Origin' }).pressSequentially('butany');
    await expect(sheet(page).getByRole('option').first()).toBeVisible();
  }),
  suggestions: on('Beans', async (page) => {
    await open(/^Add/)(page);
    await sheet(page).getByRole('combobox', { name: 'Roaster' }).click();
    await expect(sheet(page).getByRole('option').first()).toBeVisible();
  }),
  colour: on('Beans', async (page) => {
    await open(/Tanzania Aviv Estate/)(page);
    await sheet(page).getByRole('button', { name: 'Change the colour' }).click();
    await expect(sheet(page, 'Colour')).toBeVisible();
  }),
  'unsaved changes': on('Beans', async (page) => {
    await open(/Tanzania Aviv Estate/)(page);
    await sheet(page).getByRole('combobox', { name: 'Name' }).fill('Something else');
    await sheet(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(sheet(page, 'Unsaved changes')).toBeVisible();
  }),
  'picking beans': on('Beans', async (page) => {
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.locator('.card.bag').first().click();
  }),
  'picking cups': on('Journal', async (page) => {
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.locator('.row').first().click();
  }),
  'picking gear': on('Settings', async (page) => {
    await page.getByRole('button', { name: 'Select', exact: true }).first().click();
    await page.locator('.row').first().click();
  }),
  'picking from the deleted': on('Journal', async (page) => {
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.getByRole('group', { name: 'Selected' }).getByRole('button', { name: 'Delete' }).click();
    await tab(page, 'Settings');
    await page.getByRole('button', { name: 'Recently deleted' }).click();
    await sheet(page).getByRole('button', { name: 'Select', exact: true }).click();
    await sheet(page).locator('.row').first().click();
  }),
  'a cup': on('Journal', open(/out of 5/)),
  'a recipe': on('Settings', open(/AeroPress Original.*2:30/)),
  'some gear': on('Settings', open(/Baratza Encore/)),
  'dial in': async (page) => {
    await withSample(page);
    await open(/^Water, /)(page);
  },
  'which dial-in': async (page) => {
    await withSample(page);
    await open(/^Dial-in /)(page);
  },
  'which method': async (page) => {
    await withSample(page);
    await open(/^Method /)(page);
  },
  'gear search': async (page) => {
    await page.goto('./?empty');
    await page.getByRole('button', { name: /^AeroPress/ }).click();
    await expect(sheet(page).getByRole('option').first()).toBeVisible();
  },
  'get ready': brewing,
  'get ready, with the water to ask about': async (page) => {
    await askFirst(page);
    await brewing(page);
    await expect(page.getByRole('button', { name: /^Let the water move/ })).toBeVisible();
  },
  brewing: async (page) => {
    await brewing(page);
    await page.getByRole('button', { name: 'All set' }).click();
    await page.getByRole('button', { name: 'Start the clock' }).click();
    await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  },
  website: async (page) => {
    await page.goto('http://localhost:4200/');
    await expect(page.getByRole('link', { name: 'Use on the web' }).first()).toBeVisible();
  },
  'website menu': async (page) => {
    await page.goto('http://localhost:4200/');
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Feedback' })).toBeVisible();
  },
  colophon: async (page) => {
    await page.goto('./colophon/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  },
};
