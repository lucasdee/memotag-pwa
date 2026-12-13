import { expect, test } from './fixtures';
import { API_URL, apiAs } from './support/api';
import { card, contentEditor, gotoMemos, memoContent, openEditor } from './support/memos';

test.describe('markdown content', () => {
  test('the toolbar and markdown shortcuts format a memo, which is saved as markdown', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));

    await page.goto('/memos/new');
    await page.getByLabel('Title').fill('Weekend');
    await contentEditor(page).click();
    await page.keyboard.type('# Plan');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- milk');
    await page.keyboard.press('Enter');
    await page.keyboard.type('eggs');
    // Enter in an empty list item ends the list.
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('urgent');
    await page.keyboard.press('Shift+Home');
    await page.getByRole('button', { name: 'Bold' }).click();

    const created = page.waitForRequest(`${API_URL}/memos/create`);
    await page.getByRole('button', { name: 'Create memo' }).click();
    expect((await created).postDataJSON().content).toBe('# Plan\n\n* milk\n* eggs\n\n**urgent**');

    // Creating a memo opens it; the editor showed the same content until then.
    await expect(page.getByRole('heading', { name: 'Weekend', level: 1 })).toBeVisible();
    const content = memoContent(page);
    await expect(content.locator('h1')).toHaveText('Plan');
    await expect(content.locator('li')).toHaveText(['milk', 'eggs']);
    await expect(content.locator('strong')).toHaveText('urgent');

    await gotoMemos(page);
    await openEditor(page, 'Weekend');
    await expect(contentEditor(page).locator('h1')).toHaveText('Plan');
    await expect(contentEditor(page).locator('strong')).toHaveText('urgent');
  });

  test('a memo saved without touching its content keeps its markdown as it was', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const markdown = 'Milk\n*  eggs*\n';
    const memo = await (
      await apiAs(request, alice)
    ).createMemo({ title: 'Shop', content: markdown });
    const page = await pageFor(alice);

    await gotoMemos(page);
    await openEditor(page, 'Shop');
    await expect(contentEditor(page)).toContainText('Milk');
    await page.getByLabel('Title').fill('Shopping');
    const updated = page.waitForRequest(`${API_URL}/memos/${memo.uuid}`);
    await page.getByRole('button', { name: 'Save changes' }).click();

    // The form trims the content, like the title.
    expect((await updated).postDataJSON().content).toBe(markdown.trim());
  });

  test('other people’s markdown can’t run scripts, and links open in a new tab', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({
      title: 'Links',
      content:
        '[bad](javascript:alert(1)) <img src=x onerror=alert(1)> [docs](https://example.com)',
    });
    await api.assign(memo, bob, 'USER');
    const page = await pageFor(bob, 'bob');

    await gotoMemos(page);
    const content = memoContent(card(page, 'Links'));
    await expect(content.getByRole('link', { name: 'docs' })).toHaveAttribute(
      'href',
      'https://example.com',
    );
    await expect(content.getByRole('link', { name: 'docs' })).toHaveAttribute('target', '_blank');
    await expect(content.locator('a', { hasText: 'bad' })).toHaveAttribute('href', '');
    await expect(content).toContainText('<img src=x onerror=alert(1)>');
    await expect(content.locator('img:not(.ProseMirror-separator)')).toHaveCount(0);
  });

  test('a long memo is cut short on its card and shown in full on its page', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const lines = Array.from({ length: 30 }, (_, index) => `Line ${index + 1}`);
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: 'Long', content: lines.join('\n\n') });
    await api.assign(memo, bob, 'USER');
    const page = await pageFor(alice, 'alice');

    await gotoMemos(page);
    const memoCard = card(page, 'Long');
    await expect(memoCard.locator('[data-overflowing="true"]')).toBeVisible();
    expect((await memoContent(memoCard).locator('..').boundingBox())?.height).toBeGreaterThan(
      (await memoCard.locator('[data-overflowing]').boundingBox())!.height,
    );

    await openEditor(page, 'Long');
    await expect(contentEditor(page).locator('p')).toHaveCount(30);
    await expect(page.locator('[data-overflowing]')).toHaveCount(0);

    // A USER reads it all on the memo's page, from the card's Read more.
    const bobPage = await pageFor(bob, 'bob');
    await gotoMemos(bobPage);
    await card(bobPage, 'Long').getByRole('link', { name: 'Read more: Long' }).click();
    await expect(bobPage).toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await expect(memoContent(bobPage).locator('p')).toHaveCount(30);
    await expect(memoContent(bobPage).getByText('Line 30')).toBeVisible();
    await expect(bobPage.locator('[data-overflowing]')).toHaveCount(0);
  });
});
