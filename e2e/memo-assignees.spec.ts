import { expect, test as base } from './fixtures';
import { apiAs } from './support/api';
import {
  assigneeRow,
  assigneeUsernames,
  card,
  gotoMemos,
  leaveButton,
  NO_ACCESS,
  openMemoPage,
  removeButton,
} from './support/memos';
import { userLabel, type RegisteredUser } from './support/users';
import type { Memo } from '../src/api/types';

const TITLE = 'Trip plan';

type Shared = {
  memo: Memo;
  /** The author. */
  alice: RegisteredUser;
  bob: RegisteredUser;
  carol: RegisteredUser;
  dave: RegisteredUser;
};

/** Alice's memo, which she assigned to Bob as ADMIN, then Carol as MOD, then Dave as USER. */
const test = base.extend<{ shared: Shared }>({
  shared: async ({ request, createUser }, use) => {
    const [alice, bob, carol, dave] = await Promise.all(
      ['alice', 'bob', 'carol', 'dave'].map((key) => createUser(key)),
    );
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: TITLE, content: 'Who can see this?' });
    await api.assign(memo, bob, 'ADMIN');
    await api.assign(memo, carol, 'MOD');
    await api.assign(memo, dave, 'USER');
    await use({ memo, alice, bob, carol, dave });
  },
});

// These two only look at the shared memo, so each covers every viewer with one setup.
test('the Shared with list shows everyone, oldest first, with roles and who assigned them', async ({
  shared: { memo, alice, bob, carol, dave },
  pageFor,
}) => {
  await test.step('the author', async () => {
    const page = await pageFor(alice, 'alice');
    const list = await openMemoPage(page, memo.uuid);

    await expect(page.getByRole('region', { name: 'Shared with' })).toBeVisible();
    expect(await assigneeUsernames(list)).toEqual(
      [alice, bob, carol, dave].map((user) => user.username),
    );
    const own = assigneeRow(list, alice);
    await expect(own.getByText('Author', { exact: true })).toBeVisible();
    await expect(own.getByText('ADMIN', { exact: true })).toBeVisible();
    await expect(own.getByText(/Assigned by/)).toHaveCount(0);
    for (const [user, role] of [
      [bob, 'ADMIN'],
      [carol, 'MOD'],
      [dave, 'USER'],
    ] as const) {
      await expect(assigneeRow(list, user).getByText(role, { exact: true })).toBeVisible();
      await expect(assigneeRow(list, user).getByText(/^Assigned by you on /)).toBeVisible();
    }
  });

  await test.step('an assignee, who sees who assigned them', async () => {
    const page = await pageFor(dave, 'dave');
    const list = await openMemoPage(page, memo.uuid);

    await expect(list.getByRole('listitem')).toHaveCount(4);
    await expect(
      assigneeRow(list, dave).getByText(`Assigned by ${userLabel(alice)} on`),
    ).toBeVisible();
  });
});

test('Remove and Leave buttons follow the viewer’s role', async ({ shared, pageFor }) => {
  // Nobody may remove the author. ADMINs may remove anyone else, MODs only USERs, and
  // everyone but the author may leave.
  const cases = [
    { viewer: 'alice', role: 'the author', removable: ['bob', 'carol', 'dave'], leave: false },
    { viewer: 'bob', role: 'an ADMIN', removable: ['carol', 'dave'], leave: true },
    { viewer: 'carol', role: 'a MOD', removable: ['dave'], leave: true },
    { viewer: 'dave', role: 'a USER', removable: [], leave: true },
  ] as const;

  for (const { viewer, role, removable, leave } of cases) {
    await test.step(`${role} may remove ${removable.join(', ') || 'nobody'}${leave ? ' and leave' : ', and not leave'}`, async () => {
      const page = await pageFor(shared[viewer], viewer);
      await openMemoPage(page, shared.memo.uuid);

      for (const other of ['alice', 'bob', 'carol', 'dave'] as const) {
        if (other === viewer) continue;
        await expect(
          removeButton(page, shared[other]),
          `Remove on ${other}, seen by ${viewer}`,
        ).toHaveCount((removable as readonly string[]).includes(other) ? 1 : 0);
      }
      await expect(leaveButton(page), `Leave, seen by ${viewer}`).toHaveCount(leave ? 1 : 0);
    });
  }
});

test.describe('removing and leaving', () => {
  test('Cancel in the remove dialog keeps the assignee', async ({
    shared: { memo, carol, dave },
    pageFor,
  }) => {
    const page = await pageFor(carol);
    await openMemoPage(page, memo.uuid);

    await removeButton(page, dave).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: `Remove ${userLabel(dave)}?` })).toBeVisible();
    await expect(
      dialog.getByText(`${userLabel(dave)} will lose access to “${TITLE}”.`),
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(removeButton(page, dave)).toBeVisible();
  });

  test('a MOD removes a USER, who then loses the memo', async ({
    shared: { memo, carol, dave },
    errors,
    pageFor,
  }) => {
    // Dave opens the memo's address at the end.
    errors.allow(new RegExp(`^\\[dave\\] GET /memos/${memo.uuid} -> 403$`));
    const page = await pageFor(carol, 'carol');
    const list = await openMemoPage(page, memo.uuid);

    await removeButton(page, dave).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();

    await expect(page.getByText(`Removed ${userLabel(dave)}`)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(assigneeRow(list, dave)).toHaveCount(0);
    await expect(list.getByRole('listitem')).toHaveCount(3);

    const davePage = await pageFor(dave, 'dave');
    await gotoMemos(davePage);
    await expect(davePage.getByText('No memos yet')).toBeVisible();
    await davePage.goto(`/memos/${memo.uuid}`);
    await expect(davePage.getByText(NO_ACCESS)).toBeVisible();
  });

  test('an ADMIN removes a MOD', async ({ shared: { memo, bob, carol }, pageFor }) => {
    const page = await pageFor(bob);
    const list = await openMemoPage(page, memo.uuid);

    await removeButton(page, carol).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();

    await expect(page.getByText(`Removed ${userLabel(carol)}`)).toBeVisible();
    await expect(assigneeRow(list, carol)).toHaveCount(0);
  });

  test('an ADMIN who leaves loses the memo, and the author no longer lists them', async ({
    shared: { memo, alice, bob, carol, dave },
    pageFor,
  }) => {
    const page = await pageFor(bob, 'bob');
    await openMemoPage(page, memo.uuid);

    await leaveButton(page).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: `Leave “${TITLE}”?` })).toBeVisible();
    await dialog.getByRole('button', { name: 'Leave' }).click();

    await expect(page.getByText(`You left “${TITLE}”`)).toBeVisible();
    await expect(page).toHaveURL(/\/memos$/);
    await expect(page.getByText('No memos yet')).toBeVisible();
    await expect(card(page, TITLE)).toHaveCount(0);

    const alicePage = await pageFor(alice, 'alice');
    const list = await openMemoPage(alicePage, memo.uuid);
    expect(await assigneeUsernames(list)).toEqual(
      [alice, carol, dave].map((user) => user.username),
    );
    await expect(leaveButton(alicePage)).toHaveCount(0);
  });
});
