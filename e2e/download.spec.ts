import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { openMemoPage } from './support/memos';

/** Downloads the open memo or list in the format, and gives the file's name and text. */
const download = async (page: Page, format: string) => {
  await page.getByRole('button', { name: 'Download' }).click();
  const started = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: format }).click();
  const file = await started;
  await expect(page.getByRole('menu')).toHaveCount(0);
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') };
};

test('a USER downloads a shared memo as markdown, in either format', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  const bob = await createUser('bob');
  const api = await apiAs(request, alice);
  const plan = await api.createMemo({
    title: 'Plan: A/B',
    content: '- Zażółć\n- **Eggs**',
    tags: ['home', 'urgent'],
  });
  await api.assign(plan, bob, 'USER');
  const page = await pageFor(bob);
  await openMemoPage(page, plan.uuid);

  // The browser replaces what a file's name can't have.
  expect(await download(page, 'Title as a heading')).toEqual({
    name: 'Plan_ A_B.md',
    text: '# Plan: A/B\n\n- Zażółć\n- **Eggs**\n',
  });
  expect(await download(page, 'Title and tags as front matter')).toEqual({
    name: 'Plan_ A_B.md',
    text: '---\ntitle: "Plan: A/B"\ntags: ["home","urgent"]\n---\n\n- Zażółć\n- **Eggs**\n',
  });
});

test('a shopping list downloads with its description and its items as shown', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  const api = await apiAs(request, alice);
  const list = await api.createList({ title: 'Groceries', description: 'For Saturday' });
  await api.addItem(list, { name: 'Milk', quantity: 2, unit: 'L', unitPriceMinor: 399 });
  await api.addItem(list, { name: 'Bin bags', variant: '60 l' });
  const page = await pageFor(alice);
  await page.goto(`/shopping-lists/${list.uuid}`);
  const milk = page.getByRole('checkbox', { name: 'Milk' });
  await milk.click();
  await expect(milk).toBeChecked();

  // As the app writes prices in the browser's language, but with plain spaces.
  const price = (major: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: list.currency })
      .format(major)
      .replace(/\s/g, ' ');
  expect(await download(page, 'Title as a heading')).toEqual({
    name: 'Groceries.md',
    text: [
      '# Groceries',
      '',
      'For Saturday',
      '',
      '## No category',
      '',
      '- [ ] Bin bags · 60 l',
      `- [x] Milk (2 l · ${price(3.99)}/l · ${price(7.98)})`,
      '',
    ].join('\n'),
  });
});
