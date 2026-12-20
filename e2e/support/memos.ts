import { expect, type Locator, type Page } from '@playwright/test';
import type { Role } from '../../src/api/types';
import { userLabel, type TestUser } from './users';

/** What a memo's page says for a memo that doesn't exist or isn't shared with the user. */
export const NO_ACCESS = 'This memo doesn’t exist, or you don’t have access to it.';

/** A memo's card on the memos page. Cards are named by their title (aria-labelledby). */
export const card = (page: Page, title: string) => page.getByRole('article', { name: title });

/** The tags on a memo's card, for `toHaveText([...])`. */
export const cardTags = (page: Page, title: string) =>
  card(page, title).getByRole('list', { name: 'Tags' }).getByRole('listitem');

/**
 * Opens the memos page and waits until the list has loaded and every card's content is
 * formatted. Milkdown replaces the plain text once it has loaded, which changes the content's
 * height and moves the buttons under it: a click pressed before that and released after lands
 * on the card, and Playwright, which checks only where the press lands, takes it as done.
 */
export const gotoMemos = async (page: Page) => {
  await page.goto('/memos');
  await expect(page.getByRole('heading', { name: 'My memos' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Loading memos' })).toHaveCount(0);
  await expect(page.getByRole('article').filter({ hasNot: memoContent(page) })).toHaveCount(0);
};

/** Types a tag into the memo form's tag field and adds it with Enter. */
export const addTag = async (page: Page, tag: string) => {
  await page.getByRole('combobox', { name: 'Tags' }).fill(tag);
  await page.keyboard.press('Enter');
};

/** The memo form's markdown editor (Milkdown), a textbox named Content. */
export const contentEditor = (page: Page) => page.getByRole('textbox', { name: 'Content' });

/**
 * Replaces the content in the memo form's editor by typing `text`. Each `\n` presses
 * Enter, which starts a new paragraph, as in any rich-text editor.
 */
export const typeContent = async (page: Page, text: string) => {
  await contentEditor(page).click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  for (const [index, line] of text.split('\n').entries()) {
    if (index > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(line);
  }
};

/**
 * Switches the memo form's content editor to formatted text (Milkdown) or markdown
 * source (CodeMirror), and waits until that editor is ready. The choice is remembered in
 * localStorage, which each test's fresh browser context starts without.
 */
export const setEditorMode = async (page: Page, mode: 'Formatted' | 'Markdown') => {
  await page
    .getByRole('group', { name: 'Editor mode' })
    .getByRole('button', { name: mode })
    .click();
  await expect(contentEditor(page)).toHaveClass(mode === 'Markdown' ? /cm-content/ : /ProseMirror/);
};

/** The lines of the markdown source editor, for `toHaveText([...])`. */
export const sourceLines = (page: Page) => contentEditor(page).locator('.cm-line');

/** The numbers in the markdown source editor's gutter, for `toHaveText([...])`. */
export const sourceLineNumbers = (page: Page) =>
  page.locator('.cm-lineNumbers .cm-gutterElement').filter({ visible: true });

/** A memo's content as Milkdown renders it, on its card or its page. */
export const memoContent = (scope: Page | Locator) => scope.locator('.ProseMirror');

/** Waits until no dialog is open. */
export const expectNoDialog = (page: Page) => expect(page.getByRole('dialog')).toHaveCount(0);

/** Opens the assign dialog of a memo on the memos page, which must be open. */
export const openAssignDialog = async (page: Page, memoTitle: string) => {
  await card(page, memoTitle).getByRole('button', { name: 'Assign' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
};

/** The roles the open assign dialog offers. Closes the list again. */
export const offeredRoles = async (page: Page) => {
  await page.getByRole('dialog').getByRole('combobox', { name: 'Role' }).click();
  const roles = await page.getByRole('option').allTextContents();
  await page.keyboard.press('Escape');
  return roles;
};

/**
 * In the assign dialog of a memo: searches for the user (by `search`, their username unless
 * given), picks them, chooses the role and submits. Doesn't wait for the result.
 */
export const assignIn = async (
  page: Page,
  memoTitle: string,
  target: TestUser,
  role: Role,
  search = target.username,
) => {
  const dialog = await openAssignDialog(page, memoTitle);
  await dialog.getByRole('combobox', { name: 'User' }).fill(search);
  await page.getByRole('option', { name: userLabel(target) }).click();
  if (role !== 'USER') {
    await dialog.getByRole('combobox', { name: 'Role' }).click();
    await page.getByRole('option', { name: role, exact: true }).click();
  }
  await dialog.getByRole('button', { name: 'Assign' }).click();
};

/** The message the memos page shows after assigning. */
export const assignedNotice = (page: Page, target: TestUser, role: Role) =>
  page.getByText(`Assigned to ${userLabel(target)} as ${role}`);

/** Opens a memo's editor from its card on the memos page, which must be open. */
export const openEditor = async (page: Page, memoTitle: string) => {
  await card(page, memoTitle).getByRole('link', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Edit memo' })).toBeVisible();
};

/** A line of a memo's details, "Created … by …" or "Modified … by …", ending with `who`. */
const detailsLine = (scope: Page | Locator, start: string, who: TestUser | 'You') => {
  const label = who === 'You' ? who : userLabel(who);
  // Anchored, so the label isn't found in the "Shared with" list's "Assigned by …".
  return scope.getByText(new RegExp(`^${start} .+ by ${label.replace(/[()]/g, '\\$&')}$`));
};

/** The line saying when a memo was created, and by whom: `'You'` or another user. */
export const createdBy = (scope: Page | Locator, who: TestUser | 'You') =>
  detailsLine(scope, 'Created', who);

/** The line saying when a memo was last edited, and by whom: `'You'` or another user. */
export const updatedBy = (scope: Page | Locator, who: TestUser | 'You') =>
  detailsLine(scope, 'Modified', who);

/**
 * Opens a memo's page and waits until its "Shared with" list has loaded, which it has once
 * the signed-in user's own row (with the "You" chip) is there, and the content above the list
 * is formatted, so the list stays where it is (see `gotoMemos`). Returns the list.
 */
export const openMemoPage = async (page: Page, memoUuid: string) => {
  await page.goto(`/memos/${memoUuid}`);
  const list = page.getByRole('list', { name: 'Assignees' });
  await expect(list.getByText('You', { exact: true })).toBeVisible();
  await expect(memoContent(page)).toBeAttached();
  return list;
};

/** A user's row on the "Shared with" list, found by their exact label, not "Assigned by …". */
export const assigneeRow = (list: Locator, user: TestUser) =>
  list
    .getByRole('listitem')
    .filter({ has: list.page().getByText(userLabel(user), { exact: true }) });

/** The usernames on the "Shared with" list, in order: each row's first "(@…)". */
export const assigneeUsernames = async (list: Locator) =>
  (await list.getByRole('listitem').allTextContents()).map(
    (text) => text.match(/\(@([^)]+)\)/)?.[1],
  );

/** The Remove button of a user's row. */
export const removeButton = (page: Page, user: TestUser) =>
  page.getByRole('button', { name: `Remove ${userLabel(user)}` });

/** The Leave button on the signed-in user's own row. */
export const leaveButton = (page: Page) => page.getByRole('button', { name: 'Leave', exact: true });
