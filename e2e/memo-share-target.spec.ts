import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { fillLoginForm, fillRegisterForm } from './support/auth';
import { contentEditor, memoContent } from './support/memos';

/**
 * Keeps a share where the service worker does, and opens the page it redirects to. The dev
 * server has no service worker: share-target-worker.spec.ts covers the way there.
 */
const openShare = async (page: Page, shared: Record<string, string>) => {
  // The app's origin without the app, whose session refresh the next page load would cut off.
  await page.goto('/logo.svg');
  await page.evaluate(async (fields) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    await (await caches.open('share-target')).put('/share-target', new Response(form));
  }, shared);
  await page.goto('/share-target');
};

const contentLink = (page: Page, name: string) =>
  contentEditor(page).getByRole('link', { name, exact: true });

test.describe('sharing into the app', () => {
  test('a signed-out user logs in and saves what was shared', async ({ createUser, pageFor }) => {
    const alice = await createUser('alice');
    const page = await pageFor(null);

    await openShare(page, {
      title: '[Recipes] Pancakes',
      text: 'Milk\nEggs\n\nhttps://example.com/pancakes_(thin)',
    });
    await fillLoginForm(page, alice.username, alice.password);
    await expect(page.getByRole('heading', { name: 'New memo' })).toBeVisible();
    await expect(page.getByLabel('Title')).toHaveValue('[Recipes] Pancakes');
    await expect(contentEditor(page)).toContainText('Milk');
    await page.getByRole('button', { name: 'Create memo' }).click();

    await expect(page.getByRole('heading', { name: '[Recipes] Pancakes', level: 1 })).toBeVisible();
    const link = memoContent(page).getByRole('link', { name: '[Recipes] Pancakes' });
    await expect(link).toHaveAttribute('href', 'https://example.com/pancakes_(thin)');
    // Milk and Eggs on lines of their own, not run together into one.
    await expect(memoContent(page).locator('br')).toHaveCount(1);

    // Neither the share's address nor the filled form is left in the history.
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'New memo' })).toBeHidden();
    expect(new URL(page.url()).pathname).not.toMatch(/share-target|new/);
  });

  test('a visitor without an account registers and gets what was shared', async ({
    newUser,
    pageFor,
  }) => {
    const page = await pageFor(null);

    await openShare(page, { title: 'Pancakes', text: 'Milk and eggs' });
    await page.getByRole('link', { name: 'Register' }).click();
    // The login form has a Username field too: fill in the register form, once it is there.
    await expect(page.getByRole('heading', { name: 'Register' })).toBeVisible();
    await fillRegisterForm(page, newUser('alice'));

    await expect(page.getByRole('heading', { name: 'New memo' })).toBeVisible();
    await expect(page.getByLabel('Title')).toHaveValue('Pancakes');
    await expect(contentEditor(page)).toContainText('Milk and eggs');
    await page.getByRole('button', { name: 'Create memo' }).click();
    await expect(page.getByRole('heading', { name: 'Pancakes', level: 1 })).toBeVisible();

    // Back leaves the app: a login page left in the history would open an empty form again.
    await page.goBack();
    await expect(page).toHaveURL(/\/logo\.svg$/);
  });

  test('a second share joins the first one’s unsaved memo', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));

    await openShare(page, { title: 'First page', text: 'https://example.com/first' });
    await expect(contentLink(page, 'First page')).toBeVisible();
    await openShare(page, { title: 'Second page', text: 'https://example.com/second' });

    await expect(page.getByText('Shared text added at the end of your unsaved memo')).toBeVisible();
    await expect(page.getByLabel('Title')).toHaveValue('First page');
    await expect(contentLink(page, 'First page')).toHaveCount(1);
    await expect(contentLink(page, 'Second page')).toHaveCount(1);

    await page.getByRole('button', { name: 'Discard them' }).click();
    await expect(page.getByLabel('Title')).toHaveValue('Second page');
    await expect(contentLink(page, 'Second page')).toHaveCount(1);
    await expect(contentLink(page, 'First page')).toHaveCount(0);
  });
});
