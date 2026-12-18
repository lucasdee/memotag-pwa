import { expect, test } from './fixtures';
import { API_URL, apiAs } from './support/api';
import {
  addTag,
  assignedNotice,
  assignIn,
  card,
  createdBy,
  cardTags,
  expectNoDialog,
  gotoMemos,
  memoContent,
  offeredRoles,
  openAssignDialog,
  typeContent,
} from './support/memos';
import { userLabel } from './support/users';

test.describe('creating memos', () => {
  test('an empty list invites you to create your first memo', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));

    await page.goto('/settings/profile');
    await page.getByRole('link', { name: 'Memos', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'My memos' })).toBeVisible();
    await expect(page.getByText('No memos yet')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create your first memo' })).toBeVisible();
  });

  test('the form checks title, content and tags before sending', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    let sent = false;
    page.on('request', (request) => {
      if (request.url() === `${API_URL}/memos/create`) sent = true;
    });

    await gotoMemos(page);
    await page.getByRole('link', { name: 'New memo' }).click();
    await expect(page.getByRole('heading', { name: 'New memo' })).toBeVisible();
    await page.getByLabel('Title').fill('ab');
    await addTag(page, 'not valid!');
    await expect(page.getByText(/^Tags may only contain/)).toBeVisible();
    await page.getByRole('button', { name: 'Create memo' }).click();

    await expect(page.getByText(/title that is at least 3/)).toBeVisible();
    await expect(page.getByText(/content that is at least 3/)).toBeVisible();
    expect(sent, 'POST /memos/create was sent').toBe(false);
  });

  test('a new memo is listed as yours with its tags, also after a reload', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));

    await page.goto('/memos/new');
    await page.getByLabel('Title').fill('Groceries');
    await typeContent(page, 'Milk\nEggs\nBread');
    await addTag(page, 'Home');
    await addTag(page, 'food');
    await page.getByRole('button', { name: 'Create memo' }).click();

    await expect(page.getByText('Created “Groceries”')).toBeVisible();
    // Creating a memo opens it.
    await expect(page).toHaveURL(/\/memos\/[\w-]+$/);
    await expect(page.getByRole('heading', { name: 'Groceries', level: 1 })).toBeVisible();
    await gotoMemos(page);
    const groceries = card(page, 'Groceries');
    await expect(createdBy(groceries, 'You')).toBeVisible();
    // The author may do everything with their memo, so their role on it says nothing.
    await expect(groceries.getByText(/^Your role/)).toHaveCount(0);
    // Tags are stored in lower case and listed in order.
    await expect(cardTags(page, 'Groceries')).toHaveText(['food', 'home']);
    await expect(memoContent(groceries).locator('p')).toHaveText(['Milk', 'Eggs', 'Bread']);

    await page.reload();
    await expect(cardTags(page, 'Groceries')).toHaveText(['food', 'home']);
  });

  test('tags you used are suggested, and the newest memo comes first', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    await (
      await apiAs(request, alice)
    ).createMemo({
      title: 'Groceries',
      content: 'Milk',
      tags: ['home'],
    });
    const page = await pageFor(alice);

    await page.goto('/memos/new');
    await page.getByLabel('Title').fill('Trip plan');
    await typeContent(page, 'Plan the trip');
    await page.getByRole('combobox', { name: 'Tags' }).click();
    await expect(page.getByRole('option', { name: 'home' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Create memo' }).click();
    await expect(page.getByText('Created “Trip plan”')).toBeVisible();
    await gotoMemos(page);

    await expect(card(page, 'Trip plan')).toBeVisible();
    await expect(page.getByRole('article').getByRole('heading')).toHaveText([
      'Trip plan',
      'Groceries',
    ]);
  });

  test('the editor changes a memo’s tags', async ({ request, createUser, pageFor }) => {
    const alice = await createUser('alice');
    await (
      await apiAs(request, alice)
    ).createMemo({
      title: 'Groceries',
      content: 'Milk',
      tags: ['food', 'home'],
    });
    const page = await pageFor(alice);

    await gotoMemos(page);
    await card(page, 'Groceries').getByRole('link', { name: 'Edit', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Edit memo' })).toBeVisible();
    await page.getByRole('button', { name: 'food' }).getByTestId('CancelIcon').click();
    await addTag(page, 'Urgent');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText('Saved “Groceries”')).toBeVisible();
    await gotoMemos(page);
    await expect(cardTags(page, 'Groceries')).toHaveText(['home', 'urgent']);
  });
});

test.describe('assigning memos', () => {
  test('the user search never lists yourself', async ({ request, createUser, pageFor }) => {
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createMemo({ title: 'Groceries', content: 'Milk' });
    const page = await pageFor(alice);

    await gotoMemos(page);
    const dialog = await openAssignDialog(page, 'Groceries');
    await dialog.getByRole('combobox', { name: 'User' }).fill(alice.username);

    await expect(page.getByText('No users found')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expectNoDialog(page);
  });

  test('assigning by username, and again, says they are already assigned', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    errors.allow(/POST \/memos\/assign -> 409$/);
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    await (await apiAs(request, alice)).createMemo({ title: 'Groceries', content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);

    await assignIn(page, 'Groceries', bob, 'USER');
    await expect(assignedNotice(page, bob, 'USER')).toBeVisible();
    await expectNoDialog(page);

    await assignIn(page, 'Groceries', bob, 'USER');
    await expect(
      page
        .getByRole('dialog')
        .getByRole('alert')
        .filter({ hasText: `${userLabel(bob)} is already assigned to this memo.` }),
    ).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expectNoDialog(page);
  });

  test('assigning by display name, as MOD', async ({ request, createUser, pageFor }) => {
    const alice = await createUser('alice');
    const carol = await createUser('carol');
    await (await apiAs(request, alice)).createMemo({ title: 'Trip plan', content: 'Plan it' });
    const page = await pageFor(alice, 'alice');
    await gotoMemos(page);

    await assignIn(page, 'Trip plan', carol, 'MOD', carol.displayName!);
    await expect(assignedNotice(page, carol, 'MOD')).toBeVisible();
    await expectNoDialog(page);

    const carolPage = await pageFor(carol, 'carol');
    await gotoMemos(carolPage);
    await expect(card(carolPage, 'Trip plan').getByText('Your role: MOD')).toBeVisible();
  });

  test('an ADMIN can assign every role, a MOD only USER', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const carol = await createUser('carol');
    const api = await apiAs(request, alice);
    await api.assign(
      await api.createMemo({ title: 'Trip plan', content: 'Plan it' }),
      carol,
      'MOD',
    );

    const page = await pageFor(alice, 'alice');
    await gotoMemos(page);
    await openAssignDialog(page, 'Trip plan');
    expect(await offeredRoles(page)).toEqual(['USER', 'MOD', 'ADMIN']);

    const carolPage = await pageFor(carol, 'carol');
    await gotoMemos(carolPage);
    await openAssignDialog(carolPage, 'Trip plan');
    expect(await offeredRoles(carolPage)).toEqual(['USER']);
  });
});

test.describe('roles on a memo', () => {
  test('a USER sees a shared memo read-only, and no other memos', async ({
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
    await api.createMemo({ title: 'Trip plan', content: 'Plan it' });

    const page = await pageFor(bob);
    await gotoMemos(page);

    await expect(card(page, 'Groceries').getByText('Your role: USER')).toBeVisible();
    await expect(card(page, 'Groceries').getByRole('button')).toHaveCount(0);
    await expect(
      card(page, 'Groceries').getByRole('link', { name: 'Edit', exact: true }),
    ).toHaveCount(0);
    await expect(cardTags(page, 'Groceries')).toHaveText(['home', 'urgent']);
    await expect(card(page, 'Trip plan')).toHaveCount(0);
  });

  test('a MOD assigns USERs and edits the memo, which the USER then sees', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const carol = await createUser('carol');
    const api = await apiAs(request, alice);
    await api.assign(
      await api.createMemo({ title: 'Trip plan', content: 'Plan it' }),
      carol,
      'MOD',
    );

    const page = await pageFor(carol, 'carol');
    await gotoMemos(page);
    await expect(card(page, 'Trip plan').getByText('Your role: MOD')).toBeVisible();

    await assignIn(page, 'Trip plan', bob, 'USER');
    await expect(assignedNotice(page, bob, 'USER')).toBeVisible();
    await expectNoDialog(page);

    await card(page, 'Trip plan').getByRole('link', { name: 'Edit', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Edit memo' })).toBeVisible();
    await addTag(page, 'shared');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Saved “Trip plan”')).toBeVisible();
    await gotoMemos(page);
    await expect(cardTags(page, 'Trip plan')).toHaveText(['shared']);

    const bobPage = await pageFor(bob, 'bob');
    await gotoMemos(bobPage);
    await expect(card(bobPage, 'Trip plan').getByText('Your role: USER')).toBeVisible();
    await expect(cardTags(bobPage, 'Trip plan')).toHaveText(['shared']);
    await expect(bobPage.getByRole('article').getByRole('button')).toHaveCount(0);
  });
});

test.describe('searching memos', () => {
  test('by title and by tags, needing all of them or any', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const api = await apiAs(request, alice);
    await api.createMemo({ title: 'Weekly plan', content: 'Plan', tags: ['home', 'work'] });
    await api.createMemo({ title: 'Garden plan', content: 'Plan', tags: ['home'] });
    await api.createMemo({ title: 'Report', content: 'Report', tags: ['work'] });
    const page = await pageFor(alice);
    const listed = page.getByRole('article').getByRole('heading');
    const tags = page.getByRole('combobox', { name: 'Tags' });

    await gotoMemos(page);
    await page.getByRole('combobox', { name: 'Search titles' }).fill('PLAN');

    await expect(listed).toHaveText(['Garden plan', 'Weekly plan']);
    await expect(page.getByRole('option')).toHaveText(['Garden plan', 'Weekly plan']);
    await page.keyboard.press('Escape');

    await page.getByRole('combobox', { name: 'Search titles' }).fill('');
    await page.getByRole('button', { name: 'Filter by tags', exact: true }).click();
    await tags.click();
    await page.getByRole('option', { name: 'home 2 memos' }).click();
    await tags.click();
    await page.getByRole('option', { name: 'work 2 memos' }).click();
    await page.keyboard.press('Escape');
    await expect(listed).toHaveText(['Weekly plan']);

    // click, not check: the radio follows the address, which the router updates a moment later.
    const any = page.getByRole('radio', { name: 'any of these tags' });
    await any.click();
    await expect(any).toBeChecked();
    await expect(listed).toHaveText(['Report', 'Garden plan', 'Weekly plan']);
    await expect(page).toHaveURL(/\/memos\?tag=home&tag=work&match=any$/);
  });

  test('is kept when you come back from a memo', async ({ request, createUser, pageFor }) => {
    const alice = await createUser('alice');
    const api = await apiAs(request, alice);
    await api.createMemo({ title: 'Report', content: 'Numbers' });
    await api.createMemo({ title: 'Groceries', content: 'Milk' });
    const page = await pageFor(alice);
    const listed = page.getByRole('article').getByRole('heading');

    await gotoMemos(page);
    await page.getByRole('combobox', { name: 'Search titles' }).fill('report');
    await expect(listed).toHaveText(['Report']);
    await card(page, 'Report').getByRole('link', { name: 'Report' }).click();
    await expect(page.getByRole('heading', { name: 'Report' })).toBeVisible();
    await page.goBack();

    await expect(page).toHaveURL(/\/memos\?q=report$/);
    await expect(page.getByRole('combobox', { name: 'Search titles' })).toHaveValue('report');
    await expect(listed).toHaveText(['Report']);
  });
});
