import { expect, test } from './fixtures';
import { API_URL, apiAs } from './support/api';
import {
  contentEditor,
  gotoMemos,
  memoContent,
  openEditor,
  setEditorMode,
  sourceLineNumbers,
  sourceLines,
} from './support/memos';

test.describe('markdown source editor', () => {
  test('a memo written as markdown source is saved as typed, and the mode is remembered', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));

    await page.goto('/memos/new');
    await page.getByLabel('Title').fill('Weekend');
    await setEditorMode(page, 'Markdown');
    await contentEditor(page).click();
    await page.keyboard.type('# Plan');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- milk');
    await expect(sourceLineNumbers(page)).toHaveText(['1', '2', '3']);

    const created = page.waitForRequest(`${API_URL}/memos/create`);
    await page.getByRole('button', { name: 'Create memo' }).click();
    expect((await created).postDataJSON().content).toBe('# Plan\n\n- milk');

    // Creating a memo opens it; the editor showed the same content until then.
    await expect(page.getByRole('heading', { name: 'Weekend', level: 1 })).toBeVisible();
    const content = memoContent(page);
    await expect(content.locator('h1')).toHaveText('Plan');
    await expect(content.locator('li')).toHaveText('milk');

    await gotoMemos(page);
    await openEditor(page, 'Weekend');
    await expect(page.getByRole('button', { name: 'Markdown' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(sourceLines(page)).toHaveText(['# Plan', '', '- milk']);
    await expect(sourceLineNumbers(page)).toHaveText(['1', '2', '3']);
  });

  test('switching modes alone leaves the markdown as it was', async ({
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
    await setEditorMode(page, 'Markdown');
    await expect(sourceLines(page)).toHaveText(['Milk', '*  eggs*', '']);
    await setEditorMode(page, 'Formatted');
    await setEditorMode(page, 'Markdown');
    await page.getByLabel('Title').fill('Shopping');
    const updated = page.waitForRequest(`${API_URL}/memos/${memo.uuid}`);
    await page.getByRole('button', { name: 'Save changes' }).click();

    // The form trims the content, like the title.
    expect((await updated).postDataJSON().content).toBe(markdown.trim());
  });

  test('formatting shows up as markdown in the source, which can be edited on', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));

    await page.goto('/memos/new');
    await page.getByLabel('Title').fill('Shop');
    await contentEditor(page).click();
    await page.keyboard.type('milk');
    await page.keyboard.press('Shift+Home');
    await page.getByRole('button', { name: 'Bold' }).click();

    await setEditorMode(page, 'Markdown');
    await expect(sourceLines(page)).toHaveText(['**milk**', '']);
    await contentEditor(page).click();
    await page.keyboard.press('ControlOrMeta+Home');
    await page.keyboard.press('End');
    await page.keyboard.type(' and eggs');

    const created = page.waitForRequest(`${API_URL}/memos/create`);
    await page.getByRole('button', { name: 'Create memo' }).click();
    expect((await created).postDataJSON().content).toBe('**milk** and eggs');
  });
});
