import type { Page } from '@playwright/test';
import { expect, sheet, tab, test, withSample } from './app';

/** Everything that's kept, as the browser holds it. */
const kept = (page: Page) =>
  page.evaluate(async () => {
    const out: string[] = [];
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((yes, no) => {
        const r = indexedDB.open(name!);
        r.onsuccess = () => yes(r.result);
        r.onerror = () => no(r.error!);
      });
      for (const store of db.objectStoreNames)
        out.push(
          await new Promise<string>((yes) => {
            const r = db.transaction(store).objectStore(store).getAll();
            r.onsuccess = () => yes(JSON.stringify(r.result));
          }),
        );
      db.close();
    }
    return out.join('\n');
  });

const type = (label: string | RegExp, text: string) => async (page: Page) => {
  await sheet(page).getByLabel(label, { exact: true }).first().fill(text);
};

/** Each edit screen: how to get there, and a change to make. */
const EDITORS: Record<string, { open: (page: Page) => Promise<void>; change: (page: Page) => Promise<void> }> = {
  'a bag': {
    open: async (page) => {
      await tab(page, 'Beans');
      await page.getByRole('button', { name: /Tanzania Aviv Estate/ }).click();
    },
    change: type('Name', 'Renamed'),
  },
  'new beans': {
    open: async (page) => {
      await tab(page, 'Beans');
      await page.getByRole('button', { name: 'Add', exact: true }).click();
    },
    change: type('Name', 'Renamed'),
  },
  'a cup': {
    open: async (page) => {
      await tab(page, 'Journal');
      await page.locator('main .row').first().click();
    },
    change: type('Notes', 'Renamed'),
  },
  'a recipe': {
    open: async (page) => {
      await tab(page, 'Settings');
      await page.locator('section', { has: page.getByRole('heading', { name: 'Methods' }) }).locator('.row').first().click();
    },
    change: type('Name', 'Renamed'),
  },
  gear: {
    open: async (page) => {
      await tab(page, 'Settings');
      await page.locator('section', { has: page.getByRole('heading', { name: 'Your gear' }) }).locator('.row').first().click();
    },
    change: type('Name', 'Renamed'),
  },
  'the next cup': {
    open: async (page) => {
      await page.getByRole('button', { name: /^Water, / }).click();
    },
    // Left half-typed: it counts all the same.
    change: type('Coffee', '13.5'),
  },
};

for (const [name, { open, change }] of Object.entries(EDITORS)) {
  test(`${name}: nothing is kept until it's saved`, async ({ page }) => {
    await withSample(page);
    await open(page);
    const editor = sheet(page);
    const question = sheet(page, 'Unsaved changes');
    const before = await kept(page);
    await change(page);

    // Every way out asks, and staying keeps what was typed.
    for (const out of [
      () => editor.getByRole('button', { name: 'Cancel' }).click(),
      () => page.keyboard.press('Escape'),
      () => page.goBack(),
      () => page.mouse.click(3, 3),
    ]) {
      await out();
      await expect(question).toBeVisible();
      await question.getByRole('button', { name: 'Keep editing' }).click();
      await expect(question).toBeHidden();
      await expect(editor.getByRole('button', { name: 'Cancel' })).toBeVisible();
    }
    expect(await kept(page)).toBe(before);

    await editor.getByRole('button', { name: 'Cancel' }).click();
    await question.getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await kept(page)).toBe(before);

    // Without a change there's nothing to ask.
    await open(page);
    await sheet(page).getByRole('button', { name: /^(Close|Cancel)$/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await kept(page)).toBe(before);

    // Saved, from the question and from the screen itself.
    await open(page);
    await change(page);
    await page.goBack();
    await question.getByRole('button', { name: /^(Save|Add beans)$/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => kept(page)).toMatch(/Renamed|"dose":13\.5/);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => kept(page)).not.toMatch(/Renamed|"dials":\{"[^}]*"dose":13\.5/);
    await open(page);
    await change(page);
    await sheet(page).getByRole('button', { name: /^(Save|Add beans)$/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => kept(page)).toMatch(/Renamed|"dose":13\.5/);
  });
}

test('a recipe being written, or copied, is not there until it’s added', async ({ page }) => {
  await withSample(page);
  const before = await kept(page);
  await EDITORS['a recipe'].open(page);
  await sheet(page).getByRole('button', { name: 'Duplicate' }).click();
  await expect(sheet(page).getByRole('button', { name: 'Add method' })).toBeEnabled();
  expect(await kept(page)).toBe(before);
  await sheet(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await kept(page)).toBe(before);
});

test('a colour that’s picked but not used changes nothing, and neither does one used on a bag that isn’t saved', async ({ page }) => {
  await withSample(page);
  await EDITORS['a bag'].open(page);
  const before = await kept(page);
  const bag = sheet(page, 'Tanzania Aviv Estate');
  const hue = (await bag.locator('.banner').getAttribute('data-hue'))!;
  await bag.getByRole('button', { name: 'Change the colour' }).click();
  await sheet(page, 'Colour').getByRole('button', { name: 'Cobalt' }).click();
  await sheet(page, 'Colour').getByRole('button', { name: 'Use this colour' }).click();
  await expect(bag.locator('.banner')).toHaveAttribute('data-hue', 'cobalt');
  expect(await kept(page)).toBe(before);
  // Leaving by another door asks as well.
  await bag.getByRole('button', { name: 'Brew this next' }).click();
  await sheet(page, 'Unsaved changes').getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.getByRole('button', { name: 'Start brewing' })).toBeVisible();
  await EDITORS['a bag'].open(page);
  await expect(bag.locator('.banner')).toHaveAttribute('data-hue', hue);
});

test('Enter is done with a field and never saves, whatever the screen', async ({ page }) => {
  await withSample(page);
  for (const editor of ['new beans', 'a bag', 'a recipe', 'gear']) {
    await EDITORS[editor].open(page);
    const before = await kept(page);
    const name = sheet(page).getByRole(editor.includes('ba') || editor.includes('beans') ? 'combobox' : 'textbox', { name: 'Name', exact: true });
    await name.fill('Renamed');
    await name.press('Enter');
    await expect(name).not.toBeFocused();
    await expect(sheet(page).getByRole('button', { name: /^(Save|Add beans)$/ })).toBeEnabled();
    expect(await kept(page), editor).toBe(before);
    await sheet(page).getByRole('button', { name: 'Cancel' }).click();
    await sheet(page, 'Unsaved changes').getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('whatever is added says so, and can be taken back', async ({ page }) => {
  await withSample(page);
  await tab(page, 'Settings');
  const before = await kept(page);
  const add = (section: string) => page.locator('section', { has: page.getByRole('heading', { name: section }) }).getByRole('button', { name: 'Add' }).click();
  const undo = async (name: string) => {
    await expect(page.getByText(`${name} added`)).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(async () => (await kept(page)).includes(`"name":"${name}"`)).toBe(before.includes(`"name":"${name}"`));
  };
  for (const [kind, name] of [['Brewer', 'My Dripper'], ['Grinder', 'My Mill'], ['Kettle', 'My Kettle']]) {
    await add('Your gear');
    await sheet(page).getByRole('button', { name: kind }).click();
    if (kind === 'Brewer') await sheet(page).getByRole('button', { name: /^Pour-over/ }).click();
    await sheet(page).getByRole('combobox').fill(name);
    await sheet(page).getByRole('option', { name: `Add “${name}”` }).click();
    await sheet(page).getByRole('button', { name: `Add ${kind.toLowerCase()}` }).click();
    await undo(name);
  }
  await add('Methods');
  await sheet(page).getByRole('button', { name: /^Hario V60/ }).click();
  await sheet(page).getByRole('button', { name: /^Gentle pulses/ }).click();
  await undo('Hario V60 02, gentle pulses');
});
