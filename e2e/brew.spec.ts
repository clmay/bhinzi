import type { Locator, Page } from '@playwright/test';
import { expect, sheet, tab, test, withAeroPress, withSample } from './app';

test('from nothing to a rated cup in the journal, still there after a reload', async ({ page }) => {
  await withAeroPress(page);
  await expect(page.getByRole('button', { name: /^Method AeroPress Original, inverted/ })).toBeVisible();
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await expect(page.getByRole('checkbox', { name: /^Stand the press upside down/ })).toBeVisible();
  await page.getByRole('button', { name: 'All set' }).click();
  await page.getByRole('button', { name: 'Start the clock' }).click();
  for (const step of ['Bloom', 'Steep', 'Flip']) {
    await expect(page.getByRole('status').filter({ hasText: step })).toBeAttached();
    // A tap straight after a change is taken for a slip.
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /^(Done|Finish)/ }).click();
  await sheet(page).getByRole('button', { name: /^4/ }).click();
  await sheet(page).getByRole('button', { name: /^(Save|Done|Close)$/ }).click();
  await tab(page, 'Journal');
  await expect(page.getByRole('main').getByRole('img', { name: '4 out of 5' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('main').getByRole('img', { name: '4 out of 5' })).toBeVisible();
});

test('a brew survives a reload, and Back asks before leaving it', async ({ page }) => {
  await withAeroPress(page);
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await page.getByRole('button', { name: 'All set' }).click();
  await page.getByRole('button', { name: 'Start the clock' }).click();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  await page.goBack();
  await sheet(page).getByRole('button', { name: 'Keep brewing' }).click();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
});

test('a step can wait for a tap, and take water from somewhere other than the kettle', async ({ page }) => {
  await withAeroPress(page);
  await page.getByRole('button', { name: 'Edit steps' }).click();
  const steps = sheet(page).getByRole('listitem');
  const time = steps.first().getByLabel('Time');
  await time.fill('');
  await time.press('Enter');
  await expect(time).toHaveAttribute('placeholder', 'Until I tap');
  await steps.nth(1).getByRole('checkbox', { name: 'This water isn’t from the kettle' }).check();
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await expect(page.getByRole('checkbox', { name: /^Set the kettle.*40 g/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /^Have 160 g of other water ready/ })).toBeVisible();
  await page.getByRole('button', { name: 'All set' }).click();
  await page.getByRole('button', { name: 'Start the clock' }).click();
  // No time, so no clock, and the time at the top holds still.
  await page.waitForTimeout(1500);
  await expect(page.locator('.live-count time').first()).toHaveText('0:00');
  await expect(page.getByRole('timer')).toHaveCount(0);
  // The next one has a time, and a clock.
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('timer')).toHaveCount(1);
  await expect(page.locator('.live-count time').first()).toHaveText(/0:0[1-9]/);
});

test('a top-up is a step like any other', async ({ page }) => {
  await withAeroPress(page);
  await page.getByRole('button', { name: 'Edit steps' }).click();
  await sheet(page).getByRole('button', { name: 'Add a step' }).click();
  const top = sheet(page).getByRole('listitem').last();
  await top.getByRole('combobox').fill('Top up');
  await top.getByLabel('Pour').fill('50');
  const time = top.getByLabel('Time');
  await expect(time).toHaveAttribute('placeholder', 'Until I tap');
  await time.fill('0:20');
  await time.press('Enter');
  await expect(time).toHaveValue('0:20');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Top up' })).toContainText('0:20');
});

test('Back closes a sheet and leaves the page where it was', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Beans');
  await page.getByRole('button', { name: /Tanzania Aviv Estate/ }).click();
  await expect(sheet(page)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Beans' })).toBeVisible();
});

test('two methods for one AeroPress are told apart everywhere, and neither is topped up', async ({ page }) => {
  await withAeroPress(page);
  const main = page.getByRole('main');
  await expect(main.getByText('AeroPress Original, inverted')).toBeVisible();
  await page.getByRole('button', { name: /^Method / }).click();
  await sheet(page).getByRole('button', { name: 'Add a method', exact: true }).click();
  await sheet(page, 'Add a method').getByRole('button', { name: /AeroPress/ }).click();
  await sheet(page).getByRole('button', { name: /^Upright/ }).click();
  await expect(main.getByText('AeroPress Original, upright')).toBeVisible();
  // Which way up is the method's own business.
  await expect(main.getByRole('button', { name: /^(Upright|Inverted)$/ })).toHaveCount(0);

  await page.getByRole('button', { name: /^Method / }).click();
  for (const way of ['inverted', 'upright']) await expect(sheet(page).getByText(`AeroPress Original, ${way}`)).toBeVisible();
  // A new one is upright or inverted, and that's all there is to choose.
  await sheet(page).getByRole('button', { name: 'Add a method', exact: true }).click();
  await sheet(page, 'Add a method').getByRole('button', { name: /AeroPress/ }).click();
  await expect(sheet(page).locator('.pick strong')).toHaveText(['Upright', 'Inverted']);
  await expect(sheet(page).getByText(/top/i)).toHaveCount(0);
  await sheet(page).getByRole('button', { name: /^Inverted/ }).click();
  await expect(main.getByText('AeroPress Original, inverted 2')).toBeVisible();

  // Turned over, ready-made steps are the ones for that way up, and the name follows.
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^AeroPress Original, inverted 2/ }).click();
  await expect(sheet(page).getByLabel('Step 3 name')).toHaveValue('Flip');
  await sheet(page).getByRole('button', { name: 'Upright', exact: true }).click();
  await expect(sheet(page).getByLabel('Step 3 name')).toHaveValue('Press');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^AeroPress Original 2, upright/ })).toBeVisible();
});

test('the grinder and kettle are added, changed, and edited from the card', async ({ page }) => {
  await withAeroPress(page);
  const main = page.getByRole('main');
  for (const [kind, first, second] of [['grinder', 'My Mill', 'Other Mill'], ['kettle', 'My Kettle', 'Other Kettle']]) {
    const Kind = kind[0].toUpperCase() + kind.slice(1);
    const add = async (name: string) => {
      await sheet(page, `Which ${kind}?`).getByRole('combobox').fill(name);
      await sheet(page).getByRole('option', { name: `Add “${name}”` }).click();
      await sheet(page, `Add a ${kind}`).getByRole('button', { name: `Add ${kind}` }).click();
      await expect(main.getByRole('button', { name: `${Kind} ${name}. Change` })).toBeVisible();
    };
    // With none yet, straight to the search; after that, a choice.
    await main.getByRole('button', { name: `Add a ${kind}` }).click();
    await add(first);
    await main.getByRole('button', { name: `${Kind} ${first}. Change` }).click();
    await sheet(page, `Which ${kind}?`).getByRole('button', { name: `Add a ${kind}` }).click();
    await add(second);

    await main.getByRole('button', { name: `${Kind} ${second}. Change` }).click();
    await sheet(page).getByRole('button', { name: first, exact: false }).first().click();
    await expect(main.getByRole('button', { name: `${Kind} ${first}. Change` })).toBeVisible();

    await main.getByRole('button', { name: `${Kind} ${first}. Change` }).click();
    await sheet(page).getByRole('button', { name: `Edit ${first}` }).click();
    await sheet(page).getByLabel('Name').fill(`${first} 2`);
    await sheet(page).getByRole('button', { name: 'Save' }).click();
    await expect(sheet(page, `Which ${kind}?`).getByText(`${first} 2`)).toBeVisible();
    await sheet(page).getByRole('button', { name: 'Close' }).click();
    await expect(main.getByRole('button', { name: `${Kind} ${first} 2. Change` })).toBeVisible();
  }
});

test('a machine that heats its own water asks for no kettle', async ({ page }) => {
  await withSample(page);
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: /^Kettle / })).toBeVisible();
  await main.getByRole('button', { name: /^Method / }).click();
  await sheet(page).getByRole('button', { name: /Bambino|Gaggia|espresso/i }).first().click();
  await expect(main.getByRole('button', { name: /^Grinder / })).toBeVisible();
  await expect(main.getByRole('button', { name: /^Kettle / })).toHaveCount(0);
});

/** New beans and a pour-over with two methods, next to a coffee brewed on it and one brewed on something else. */
async function withTwoMethods(page: Page) {
  await withAeroPress(page);
  await tab(page, 'Settings');
  const now = Date.now();
  const base = { createdAt: now, updatedAt: now, deletedAt: null };
  const brewer = (id: string, name: string, brewing: string) => ({ ...base, id, type: 'gear', kind: 'brewer', name, brewing, holds: 400, filters: [], min: null, max: null, step: 1, finer: 'low', start: {} });
  const recipe = (id: string, name: string, brewerId: string, dose: number) => ({ ...base, id, type: 'recipe', name, brewerId, grinderId: null, dose, temp: 93, grind: null, grindWord: 'Medium', filter: '', steps: [{ name: name === 'Cone' ? 'Pour' : 'Slow pour', to: dose * 16, secs: 60, note: '' }], seeds: [] });
  const bag = (id: string, name: string) => ({ ...base, id, type: 'bag', name, roaster: '', size: 340, gone: 0, notes: [], hue: 'cobalt', finishedAt: null });
  const cup = (id: string, bagId: string, coffee: string, recipeId: string, brewerId: string, method: string, dose: number) => ({ ...base, id, type: 'cup', at: now - 1000, bagId, coffee, recipeId, brewerId, method, params: { dose, water: dose * 16, temp: 93, grind: null, nudge: 0 }, steps: [{ name: 'Pour', to: dose * 16, secs: 60, note: '' }] });
  const records = [
    brewer('g-cone', 'Cone', 'pourover'), brewer('g-press', 'Press', 'french'),
    recipe('r-cone', 'Cone', 'g-cone', 15), recipe('r-slow', 'Cone, slowly', 'g-cone', 20), recipe('r-press', 'Press', 'g-press', 30),
    bag('b-old', 'Tanzania'), bag('b-kenya', 'Kenya'), bag('b-new', 'Brand New'),
    cup('c1', 'b-old', 'Tanzania', 'r-press', 'g-press', 'Press', 31), cup('c2', 'b-kenya', 'Kenya', 'r-cone', 'g-cone', 'Cone', 17),
  ];
  await page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ bhinzi: 5, exportedAt: now, records })) });
  await expect(page.getByRole('status').filter({ hasText: /^Brought in/ })).toBeVisible();
  await tab(page, 'Brew');
  const main = page.getByRole('main');
  const pick = async (name: string) => {
    await sheet(page).locator('.pick-main').filter({ has: page.getByText(name, { exact: true }) }).click();
  };
  const method = main.getByRole('button', { name: /^Method / });
  await main.getByRole('button', { name: 'Beans', exact: true }).click();
  await pick('Brand New');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await method.click();
  // The card's list is only about what to brew with.
  await expect(sheet(page).getByText('Kenya')).toHaveCount(0);
  await pick('Cone');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const dialIn = main.getByRole('button', { name: /^Dial-in / });
  const choose = async (from: Locator, name: string) => {
    await from.click();
    await pick(name);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  return { main, method, dialIn, pick, choose };
}

test('the method and the dial-in are chosen apart, and neither changes the other', async ({ page }) => {
  const { main, method, dialIn, pick, choose } = await withTwoMethods(page);
  const amounts = () => main.locator('.number').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')));
  const steps = main.locator('.plan li:not(.total) strong');
  await expect(dialIn).toHaveAccessibleName('Dial-in Method defaults. Change');
  await dialIn.click();
  // Nothing from the other brewers, nor a coffee only brewed on one of them, nor any method.
  await expect(sheet(page, 'Dial-in').locator('.pick strong')).toHaveText(['Method defaults', 'Kenya']);
  await pick('Kenya');
  await expect(dialIn).toHaveAccessibleName('Dial-in Kenya. Change');
  await expect(method).toHaveAccessibleName('Method Cone. Change');
  await expect(main.getByRole('button', { name: /^Coffee, 17 g/ })).toBeVisible();

  // Another method: other steps, the same numbers.
  const was = await amounts();
  await expect(steps).toHaveText(['Pour']);
  await choose(method, 'Cone, slowly');
  await expect(steps).toHaveText(['Slow pour']);
  expect(await amounts()).toEqual(was);
  await expect(dialIn).toHaveAccessibleName('Dial-in Kenya. Change');

  // Another dial-in: other numbers, the same steps. The defaults are whichever method's is in use.
  await choose(dialIn, 'Method defaults');
  await expect(main.getByRole('button', { name: /^Coffee, 20 g/ })).toBeVisible();
  await expect(steps).toHaveText(['Slow pour']);
  await choose(method, 'Cone');
  await expect(main.getByRole('button', { name: /^Coffee, 15 g/ })).toBeVisible();
});

test('a dial-in changed by hand is kept once saved, whichever method it’s brewed with', async ({ page }) => {
  const { main, method, dialIn, choose } = await withTwoMethods(page);
  await main.getByRole('button', { name: /^Water, / }).click();
  const sheetOf = sheet(page, 'Dial in');
  await expect(sheetOf.getByRole('listitem')).toHaveCount(0);
  await sheetOf.getByLabel('Water').fill('300');
  await sheetOf.getByLabel('Water').press('Enter');
  await sheetOf.getByRole('button', { name: 'Cancel' }).click();
  await sheet(page, 'Unsaved changes').getByRole('button', { name: /Discard|Don’t save/ }).click();
  await expect(main.getByRole('button', { name: /^Water, 240 g/ })).toBeVisible();
  await main.getByRole('button', { name: /^Water, / }).click();
  await sheetOf.getByLabel('Water').fill('300');
  await sheetOf.getByLabel('Water').press('Enter');
  await sheetOf.getByRole('button', { name: 'Save' }).click();
  await expect(dialIn).toHaveAccessibleName('Dial-in Custom. Change');
  await expect(main.locator('.plan li').first()).toContainText('to 300 g');
  await choose(method, 'Cone, slowly');
  await expect(main.locator('.plan li').first()).toContainText('to 300 g');

  // Once brewed, it starts from there, and the defaults are still to be had.
  await main.getByRole('region', { name: 'Your next cup' }).getByRole('button', { name: /Log the cup/ }).click();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(dialIn).toHaveAccessibleName('Dial-in Last cup. Change');
  await choose(dialIn, 'Method defaults');
  await expect(main.getByRole('button', { name: /^Coffee, 20 g/ })).toBeVisible();
  await choose(dialIn, 'Last cup');
  await expect(main.getByRole('button', { name: /^Water, 300 g/ })).toBeVisible();
});

test('beans and brewers are picked from the same lists wherever they’re asked for', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Journal');
  await page.getByRole('main').getByRole('button', { name: /Hario V60/ }).first().click();
  const cup = sheet(page);
  await cup.getByText('Correct the numbers').click();
  await cup.getByRole('button', { name: /^Brewer Hario V60 02/ }).click();
  await sheet(page, 'Which brewer?').getByRole('button', { name: /^AeroPress Original, inverted/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(cup.getByRole('button', { name: 'Brewer AeroPress Original, inverted. Change' })).toBeVisible();
  await cup.getByRole('button', { name: /^Beans / }).click();
  await sheet(page, 'Which beans?').getByRole('button', { name: /^Kenya Mito/ }).click();
  await expect(cup.getByRole('button', { name: 'Beans Kenya Mito. Change' })).toBeVisible();
  await cup.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('button', { name: /Kenya Mito.*AeroPress Original, inverted/ })).toBeVisible();

  // A method's brewer, the same way. A machine that heats its own water still shows the temperature it was given.
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Hario V60 02.*steps/ }).click();
  await sheet(page).getByRole('button', { name: /^Brewer / }).click();
  await sheet(page, 'Which brewer?').getByRole('button', { name: /^Bodum/ }).click();
  await expect(sheet(page).getByRole('button', { name: /^Brewer Bodum/ })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('an upright method and an inverted one share the coffee’s numbers', async ({ page }) => {
  await withSample(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Method / }).click();
  await sheet(page).getByRole('button', { name: /^AeroPress/ }).first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await main.getByRole('button', { name: /^Coffee, / }).click();
  await sheet(page, 'Dial in').getByLabel('Coffee').fill('13');
  await sheet(page, 'Dial in').getByLabel('Coffee').press('Enter');
  await sheet(page, 'Dial in').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const amounts = () => main.locator('.number').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')));
  const was = await amounts();
  const method = main.getByRole('button', { name: /^Method / });
  await method.click();
  await sheet(page).getByRole('button', { name: 'Add a method', exact: true }).click();
  await sheet(page, 'Add a method').getByRole('button', { name: /^AeroPress/ }).click();
  await sheet(page).getByRole('button', { name: /^Inverted/ }).click();
  await expect(method).toHaveAccessibleName(/, inverted/);
  expect(await amounts()).toEqual(was);
  await method.click();
  await sheet(page).getByRole('button', { name: /^AeroPress.*upright/ }).first().click();
  await expect(method).toHaveAccessibleName(/, upright/);
  expect(await amounts()).toEqual(was);
});

test('adding gear from Settings leaves the next cup alone, and from the card it’s put to use', async ({ page }) => {
  await withSample(page);
  const main = page.getByRole('main');
  const setup = () => main.locator('.setup .tool').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')));
  const was = await setup();
  const add = async (kind: string, typed: string) => {
    await sheet(page).getByRole('combobox').fill(typed);
    await sheet(page).getByRole('option').last().click();
    await sheet(page).getByRole('button', { name: `Add ${kind}` }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: `${typed} added` })).toBeVisible();
  };
  await tab(page, 'Settings');
  for (const [kind, name] of [['Grinder', 'Old Mill'], ['Kettle', 'Tin Kettle'], ['Brewer', 'Test Dripper']]) {
    await main.getByRole('button', { name: 'Add' }).first().click();
    await sheet(page, 'Add gear').getByRole('button', { name: kind }).click();
    if (kind === 'Brewer') await sheet(page).getByRole('button', { name: /^Pour-over/ }).click();
    await add(kind.toLowerCase(), name);
  }
  await tab(page, 'Brew');
  expect(await setup()).toEqual(was);
  await main.getByRole('button', { name: /^Method / }).click();
  await sheet(page).getByRole('button', { name: 'Add a brewer' }).click();
  await sheet(page).getByRole('button', { name: /^Pour-over/ }).click();
  await add('brewer', 'Second Dripper');
  await expect(main.getByRole('button', { name: /^Method Second Dripper/ })).toBeVisible();
});

test('a grind that was worked out says so, until it’s changed', async ({ page }) => {
  await page.goto('./');
  const now = Date.now();
  const base = { createdAt: now, updatedAt: now, deletedAt: null };
  const gear = { ...base, type: 'gear', holds: null, filters: [], min: null, max: null, step: 1, finer: 'low', start: {} };
  const records = [
    { ...gear, id: 'gg', kind: 'grinder', name: 'Mill', brewing: 'other', min: 1, max: 40, start: { espresso: 5, pourover: 15 } },
    { ...gear, id: 'gb', kind: 'brewer', name: 'Clever', brewing: 'release' },
    { ...base, id: 'r', type: 'recipe', name: 'Clever', brewerId: 'gb', grinderId: null, dose: 15, temp: 93, grind: null, grindWord: 'Medium', filter: 'Paper', steps: [{ name: 'My own word', to: 250, secs: 60, note: '' }], seeds: [] },
  ];
  await page.locator('input[type=file]').first().setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ bhinzi: 5, exportedAt: now, records })) });
  await page.getByRole('button', { name: 'Grind, est., 15. Change' }).click();
  const dial = sheet(page, 'Dial in');
  await expect(dial.getByLabel('Grind, est.')).toBeVisible();
  await dial.getByLabel('Grind').fill('17');
  await dial.getByLabel('Grind').press('Enter');
  await expect(dial.getByLabel('Grind, est.')).toHaveCount(0);
  await dial.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Grind, 17. Change' })).toBeVisible();
  // A step goes by its own name.
  await page.getByRole('button', { name: 'Start brewing' }).click();
  await page.getByRole('button', { name: 'All set' }).click();
  await expect(page.getByText('First, my own word to').first()).toBeVisible();
});

test('beans that start fading get a suggestion, to be used or not', async ({ page }) => {
  await page.goto('./');
  const now = Date.now();
  const day = (n: number) => new Date(now - n * 86_400_000).toISOString().slice(0, 10);
  const base = { createdAt: now, updatedAt: now, deletedAt: null };
  const gear = { ...base, type: 'gear', holds: null, filters: [], min: null, max: null, step: 1, finer: 'low', start: {} };
  const steps = [{ name: 'Steep', to: 250, secs: 60, note: '' }];
  const records = [
    { ...gear, id: 'gg', kind: 'grinder', name: 'Mill', brewing: 'other', min: 1, max: 40 },
    { ...gear, id: 'gb', kind: 'brewer', name: 'Clever', brewing: 'release' },
    { ...base, id: 'r', type: 'recipe', name: 'Clever', brewerId: 'gb', grinderId: null, dose: 15, temp: 93, grind: null, grindWord: 'Medium', filter: 'Paper', steps, seeds: [] },
    { ...base, id: 'b', type: 'bag', name: 'Guji', roaster: '', origin: '', roasted: day(26), size: 340, gone: 0, roast: null, process: '', notes: [], link: '', hue: 'sunrise', finishedAt: null },
    { ...base, id: 'c', type: 'cup', bagId: 'b', coffee: 'Guji', roaster: '', hue: 'sunrise', recipeId: 'r', brewerId: 'gb', method: 'Clever', at: now - 8 * 86_400_000, day: 18, params: { dose: 15, water: 250, temp: 93, grind: 20, nudge: 0 }, steps, grindWord: 'Medium', grinderId: 'gg', fine: -1, secs: 60, tossed: false, rating: 4, taste: 0, body: 0, adjust: true, note: '' },
  ];
  await page.locator('input[type=file]').first().setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ bhinzi: 5, exportedAt: now, records })) });
  const offer = page.getByRole('group', { name: 'Freshness' });
  const grind = (n: number) => page.getByRole('button', { name: `Grind, ${n}. Change` });
  await expect(offer).toContainText('Peak → Fading');
  await expect(offer).toContainText('Grind finer, 20 → 19');
  await expect(offer).toContainText('Rule of thumb');
  await expect(grind(20)).toBeVisible();
  await offer.getByRole('button', { name: 'Use it' }).click();
  await expect(grind(19)).toBeVisible();
  await expect(offer).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(grind(20)).toBeVisible();
  await offer.getByRole('button', { name: 'Keep mine' }).click();
  await expect(offer).toHaveCount(0);
  // It doesn't ask again.
  await page.reload();
  await expect(grind(20)).toBeVisible();
  await expect(offer).toHaveCount(0);
});

test.describe('on a slow connection', () => {
  // An offline copy would have everything at once.
  test.use({ serviceWorkers: 'block' });
  test('a brew can be left before the things to read are here', async ({ page }) => {
    let arrive = () => {};
    const held = new Promise<void>((done) => (arrive = done));
    await page.route(/\/facts-[^/]*\.js$/, async (route) => {
      await held;
      await route.continue();
    });
    await withSample(page);
    const asked = page.waitForRequest(/\/facts-[^/]*\.js$/);
    await page.getByRole('button', { name: 'Start brewing' }).click();
    await asked;
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Start brewing' })).toBeVisible();
    const here = page.waitForResponse(/\/facts-[^/]*\.js$/);
    arrive();
    await (await here).finished();
    // Long enough for anything that goes wrong with them to be said.
    await page.waitForTimeout(300);
  });
});

test('the coffee’s name on the card opens its bag', async ({ page }) => {
  await withSample(page);
  const name = page.getByRole('region', { name: 'Your next cup' }).getByRole('heading').getByRole('button');
  const coffee = await name.innerText();
  await name.click();
  await expect(sheet(page).getByRole('combobox', { name: 'Name' })).toHaveValue(coffee);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(name).toBeVisible();
});
