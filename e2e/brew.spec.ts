import { expect, sheet, tab, test, withAeroPress, withSample } from './app';

test('from nothing to a rated cup in the journal, still there after a reload', async ({ page }) => {
  await withAeroPress(page);
  await expect(page.getByRole('button', { name: 'Inverted', exact: true })).toHaveAttribute('aria-pressed', 'true');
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
  await page.getByRole('button', { name: /^Water, 200 g/ }).click();
  const steps = sheet(page, 'Dial in').getByRole('listitem');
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
  // No time, so no clock. Only how long the brew has been going, at the top.
  await expect(page.locator('.live-count time').first()).toHaveText(/0:0[1-9]/);
  await expect(page.getByRole('timer')).toHaveCount(0);
  // The next one has a time, and a clock.
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('timer')).toHaveCount(1);
});

test('a top-up is a step like any other', async ({ page }) => {
  await withAeroPress(page);
  await page.getByRole('button', { name: /^Water, 200 g/ }).click();
  await sheet(page).getByRole('button', { name: 'Add a step' }).click();
  const top = sheet(page, 'Dial in').getByRole('listitem').last();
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
  await page.getByRole('button', { name: 'Upright', exact: true }).click();
  await expect(main.getByText('AeroPress Original, upright')).toBeVisible();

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

test('the dial-in starts from other numbers for the same brewer, and keeps them only on Save', async ({ page }) => {
  await withAeroPress(page);
  await tab(page, 'Settings');
  const now = Date.now();
  const base = { createdAt: now, updatedAt: now, deletedAt: null };
  const brewer = (id: string, name: string, brewing: string) => ({ ...base, id, type: 'gear', kind: 'brewer', name, brewing, holds: 400, filters: [], min: null, max: null, step: 1, finer: 'low', start: {} });
  const recipe = (id: string, name: string, brewerId: string, dose: number) => ({ ...base, id, type: 'recipe', name, brewerId, grinderId: null, dose, temp: 93, grind: null, grindWord: 'Medium', filter: '', steps: [{ name: 'Pour', to: dose * 16, secs: 60, note: '' }], seeds: [] });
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

  // A first cup, so the card's own words lead there.
  await main.getByRole('button', { name: 'Customize' }).click();
  const dial = sheet(page, 'Dial in');
  const startFrom = async (name: string) => {
    await dial.getByRole('button', { name: 'Start from another coffee or method' }).click();
    // Nothing from the other brewers, nor a coffee only brewed on one of them.
    await expect(sheet(page, 'Start from').locator('.pick strong')).toHaveText(['Cone', 'Cone, slowly', 'Kenya']);
    await pick(name);
    await expect(page.getByRole('dialog')).toHaveCount(1);
  };
  await startFrom('Cone, slowly');
  await expect(dial.getByLabel('Coffee')).toHaveValue('20');
  // Thought better of it: nothing has changed.
  await dial.getByRole('button', { name: 'Cancel' }).click();
  await sheet(page, 'Unsaved changes').getByRole('button', { name: /Discard|Don’t save/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(method).toHaveAccessibleName('Method Cone. Change');

  await main.getByRole('button', { name: 'Customize' }).click();
  await startFrom('Kenya');
  await expect(dial.getByLabel('Coffee')).toHaveValue('17');
  await dial.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(main.getByRole('button', { name: /^Coffee, 17 g/ })).toBeVisible();

  await main.getByRole('button', { name: /^Coffee, / }).click();
  await startFrom('Cone, slowly');
  await dial.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(method).toHaveAccessibleName('Method Cone, slowly. Change');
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
  await page.getByRole('button', { name: /^Hario V60 02.*250 g/ }).click();
  await sheet(page).getByRole('button', { name: /^Brewer / }).click();
  await sheet(page, 'Which brewer?').getByRole('button', { name: /^Bodum/ }).click();
  await expect(sheet(page).getByRole('button', { name: /^Brewer Bodum/ })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('whatever the brewer, the dial-in only offers what goes with it', async ({ page }) => {
  await withSample(page);
  const main = page.getByRole('main');
  const method = main.getByRole('button', { name: /^Method / });
  // Both ways up, so one brewer has two methods.
  await method.click();
  await sheet(page).getByRole('button', { name: /^AeroPress/ }).first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await main.getByRole('button', { name: 'Inverted', exact: true }).click();
  await method.click();
  const names = await sheet(page).locator('.pick strong').allTextContents();
  expect(names.length).toBeGreaterThan(4);
  const brewerOf = (name: string) => name.replace(/, (upright|inverted)$/, '');
  for (const name of names) {
    await sheet(page, 'Which method?').locator('.pick-main').filter({ has: page.getByText(name, { exact: true }) }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await main.getByRole('button', { name: /^Coffee, / }).click();
    await sheet(page, 'Dial in').getByRole('button', { name: 'Start from another coffee or method' }).click();
    const rows = sheet(page, 'Start from').locator('.pick:has(.way) strong');
    await expect(rows).toHaveText(names.filter((n) => brewerOf(n) === brewerOf(name)));
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await method.click();
  }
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
  await expect(dial.getByText(/^The grind is an estimate for the Mill/)).toBeVisible();
  await dial.getByLabel('Grind').fill('17');
  await dial.getByLabel('Grind').press('Enter');
  await expect(dial.getByText(/^The grind is an estimate/)).toHaveCount(0);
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
  await expect(offer).toContainText('These beans are now fading. Your numbers are from when they were at their peak.');
  await expect(offer).toContainText('Grind finer, 20 → 19');
  await expect(offer).toContainText('A rule of thumb');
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
