import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { expectWelcome, fillLoginForm } from './support/auth';

/** The rows of a section, each with a title and a detail. */
const rows = (page: Page, section: 'Recent memos' | 'Recent shopping lists') =>
  page.getByRole('region', { name: section }).getByRole('listitem');

test('logging in from the home screen shows it, and so does opening the app signed in', async ({
  page,
  createUser,
}) => {
  const alice = await createUser('alice');
  await page.goto('/');
  await page.getByRole('link', { name: 'Log in' }).click();
  await fillLoginForm(page, alice.username, alice.password);

  await expectWelcome(page, alice);
  await expect(page.getByText('0 memos')).toBeVisible();
  await expect(page.getByText('No memos yet')).toBeVisible();
  await expect(page.getByText('No shopping lists yet')).toBeVisible();

  await page.goto('/');
  await expectWelcome(page, alice);
});

test('the memos and lists changed last come first, and lead to their pages and back', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  const api = await apiAs(request, alice);
  const oldMemo = await api.createMemo({ title: 'Oldest memo', content: 'Milk' });
  for (const n of [2, 3, 4, 5, 6]) await api.createMemo({ title: `Memo ${n}`, content: 'Eggs' });
  const oldList = await api.createList({ title: 'Oldest list' });
  await api.addItem(oldList, { name: 'Milk' });
  await api.addItem(oldList, { name: 'Eggs' });
  await api.createList({ title: 'Newest list' });
  const page = await pageFor(alice);
  await page.goto('/');

  await expect(page.getByText('6 memos')).toBeVisible();
  await expect(page.getByText('2 shopping lists')).toBeVisible();
  await expect(rows(page, 'Recent memos')).toHaveText([
    /^Memo 6/,
    /^Memo 5/,
    /^Memo 4/,
    /^Memo 3/,
    /^Memo 2/,
  ]);
  await expect(rows(page, 'Recent shopping lists')).toHaveText(['Newest list', /^Oldest list/]);

  await test.step('an edited memo moves up', async () => {
    await api.updateMemo(oldMemo, { content: 'Oat milk' });
    await page.reload();
    await expect(rows(page, 'Recent memos')).toHaveText([
      /^Oldest memo/,
      /^Memo 6/,
      /^Memo 5/,
      /^Memo 4/,
      /^Memo 3/,
    ]);
    await rows(page, 'Recent memos').first().getByRole('link').click();
    await expect(page.getByRole('heading', { name: 'Oldest memo', level: 1 })).toBeVisible();
  });

  await test.step('the logo leads back, and checking an item moves its list up', async () => {
    await page.getByRole('banner').getByRole('link', { name: 'Memotag' }).click();
    await rows(page, 'Recent shopping lists').last().getByRole('link').click();
    await page.getByRole('checkbox', { name: 'Milk' }).click();
    await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
    await expectWelcome(page, alice);
    await expect(rows(page, 'Recent shopping lists')).toHaveText([
      'Oldest list1 of 2 checked',
      'Newest list',
    ]);
  });

  await test.step('all of them and new ones are a click away', async () => {
    await page.getByRole('link', { name: 'View all memos' }).click();
    await expect(page.getByRole('heading', { name: 'My memos' })).toBeVisible();
    await page.goBack();
    await page.getByRole('link', { name: 'Create new shopping list' }).click();
    await expect(page).toHaveURL(/\/shopping-lists\/new$/);
    await page.goBack();
    await page.getByRole('link', { name: 'Create new memo' }).click();
    await expect(page).toHaveURL(/\/memos\/new$/);
  });
});

test('fits a phone, with its logo loaded, however long a title is', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  await (await apiAs(request, alice)).createMemo({ title: 'm'.repeat(128), content: 'Milk' });
  const page = await pageFor(alice);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/home');

  await expect(rows(page, 'Recent memos')).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
  await expect
    .poll(() =>
      page
        .getByRole('main')
        .locator('img')
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
});
