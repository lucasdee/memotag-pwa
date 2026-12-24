import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { API_URL, apiAs } from './support/api';
import {
  card,
  createdBy,
  cardTags,
  contentEditor,
  gotoMemos,
  memoContent,
  openMemoPage,
  typeContent,
} from './support/memos';

const PHONE = { width: 360, height: 740 };

/**
 * Checks a memo's actions, named in order, fit in `container`: each label on one line (all as
 * tall as one), none past its edges, and none overlapping the next. Squeezed into one row, a
 * long label such as "Make a copy" breaks over several lines instead.
 */
const expectActionsFit = async (container: Locator, names: string[]) => {
  const outer = (await container.boundingBox())!;
  const boxes = [];
  for (const name of names) {
    const control = container
      .getByRole('link', { name, exact: true })
      .or(container.getByRole('button', { name, exact: true }));
    boxes.push((await control.boundingBox())!);
  }
  for (const [index, box] of boxes.entries()) {
    expect(box.height).toBeCloseTo(boxes[0].height, 0);
    expect(box.x).toBeGreaterThanOrEqual(outer.x);
    expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width);
    const next = boxes[index + 1];
    if (next && next.y === box.y) expect(box.x + box.width).toBeLessThanOrEqual(next.x);
  }
};

/** Checks the new-memo form holds a copy of the Groceries memo the tests share. */
const expectCopyOfGroceries = async (page: Page) => {
  await expect(page.getByRole('heading', { name: 'New memo' })).toBeVisible();
  await expect(page.getByLabel('Title')).toHaveValue('Groceries (copy)');
  await expect(contentEditor(page)).toHaveText('Milk');
  await expect(page.getByRole('button', { name: 'home' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'urgent' })).toBeVisible();
};

test.describe('making a copy of a memo', () => {
  test('a USER copies a shared memo from its card, and becomes the copy’s author', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const api = await apiAs(request, alice);
    const groceries = await api.createMemo({
      title: 'Groceries',
      content: 'Milk',
      tags: ['home', 'urgent'],
    });
    await api.assign(groceries, bob, 'USER');
    const page = await pageFor(bob);
    await gotoMemos(page);

    await card(page, 'Groceries').getByRole('link', { name: 'Make a copy' }).click();
    await expectCopyOfGroceries(page);
    const created = page.waitForRequest(`${API_URL}/memos/create`);
    await page.getByRole('button', { name: 'Create memo' }).click();

    expect((await created).postDataJSON()).toEqual({
      title: 'Groceries (copy)',
      content: 'Milk',
      tags: ['home', 'urgent'],
    });
    await expect(page.getByText('Created “Groceries (copy)”')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Groceries (copy)', level: 1 })).toBeVisible();
    await expect(createdBy(page, 'You')).toBeVisible();
    await expect(memoContent(page)).toHaveText('Milk');

    // The form left the history: Back returns to the list, not to a filled copy form.
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'My memos' })).toBeVisible();
    await expect(cardTags(page, 'Groceries (copy)')).toHaveText(['home', 'urgent']);
  });

  test('all of a memo’s actions fit on a phone, on its card and its page', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const groceries = await (
      await apiAs(request, alice)
    ).createMemo({ title: 'Groceries', content: 'Milk' });
    const page = await pageFor(alice);
    await page.setViewportSize(PHONE);

    await gotoMemos(page);
    const memoCard = card(page, 'Groceries');
    await expect(memoCard.getByRole('link', { name: 'Make a copy' })).toBeVisible();
    await expectActionsFit(memoCard, ['Edit', 'Make a copy', 'Assign', 'Delete']);

    await openMemoPage(page, groceries.uuid);
    await expect(page.getByRole('button', { name: 'Delete' })).toBeVisible();
    await expectActionsFit(page.getByRole('main'), [
      'Edit',
      'Make a copy',
      'Download',
      'Assign',
      'Delete',
    ]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
  });

  test('a copy made from the memo’s page counts as unsaved, also across a reload', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const groceries = await (
      await apiAs(request, alice)
    ).createMemo({ title: 'Groceries', content: 'Milk', tags: ['home', 'urgent'] });
    const page = await pageFor(alice);
    await openMemoPage(page, groceries.uuid);

    await page.getByRole('link', { name: 'Make a copy' }).click();
    await expectCopyOfGroceries(page);

    // Untouched, the copy is still unsaved: leaving asks.
    await page.getByRole('link', { name: 'Cancel' }).click();
    const dialog = page.getByRole('dialog', { name: 'Discard unsaved changes?' });
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(dialog).toHaveCount(0);

    await typeContent(page, 'Milk and eggs');
    // The browser still asks first, in case storage was unavailable; leave anyway.
    page.once('dialog', (browserDialog) => void browserDialog.accept());
    await page.reload();
    await expect(page.getByText('Restored changes you hadn’t saved')).toBeVisible();
    await expect(contentEditor(page)).toHaveText('Milk and eggs');

    // Discarding the restored changes goes back to the copy.
    await page.getByRole('button', { name: 'Discard them' }).click();
    await expectCopyOfGroceries(page);
  });
});
