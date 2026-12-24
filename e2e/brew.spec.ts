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
