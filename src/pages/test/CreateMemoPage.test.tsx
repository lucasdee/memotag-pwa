import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { errorResponse, api, mockApi, seedMemo, TEST_PASSWORD } from '../../test/handlers';
import { expireSession } from '../../api/session';
import { readMemoDraft, saveMemoDraft, type CopyState } from '../../utils/memoDrafts';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';
import { stubScreenWidth } from '../../test/matchMedia';
import type { MemoCreateRequest } from '../../api/types';

// jsdom can't type into Milkdown; the markdown tests cover the real editor.
vi.mock('../../components/markdown/MarkdownEditor', () => import('../../test/MarkdownEditorStub'));

// Some tests stub matchMedia to render the app bar of a phone.
afterEach(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  mockApi.session = true;
});

const renderCreate = async (state?: unknown) => {
  const result = renderWithProviders(<AppRoutes />, { route: { pathname: '/memos/new', state } });
  await screen.findByRole('heading', { name: 'New memo' });
  return result;
};

type User = Awaited<ReturnType<typeof renderCreate>>['user'];

const fill = async (user: User, title: string, content: string, tags: string[] = []) => {
  if (title) await user.type(screen.getByLabelText('Title'), title);
  if (content) await user.type(screen.getByLabelText('Content'), content);
  for (const tag of tags) {
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), `${tag}{Enter}`);
  }
};

const submit = (user: User) => user.click(screen.getByRole('button', { name: 'Create memo' }));

/** Records the bodies posted to /memos/create; the default handler still answers. */
const captureCreate = () => {
  const bodies: MemoCreateRequest[] = [];
  server.use(
    http.post(api('/memos/create'), async ({ request }) => {
      bodies.push((await request.clone().json()) as MemoCreateRequest);
      return undefined;
    }),
  );
  return bodies;
};

describe('CreateMemoPage', () => {
  it('checks the fields before sending anything', async () => {
    const bodies = captureCreate();
    const { user } = await renderCreate();

    await submit(user);

    expect(screen.getByText(/title that is at least 3/)).toBeInTheDocument();
    expect(screen.getByText(/content that is at least 3/)).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('clears a field’s error once it is edited', async () => {
    const { user } = await renderCreate();
    await submit(user);

    await user.type(screen.getByLabelText('Title'), 'P');

    expect(screen.queryByText(/title that is at least 3/)).not.toBeInTheDocument();
    expect(screen.getByText(/content that is at least 3/)).toBeInTheDocument();
  });

  it('creates the memo and opens it with a confirmation', async () => {
    const bodies = captureCreate();
    const { user } = await renderCreate();

    await fill(user, '  Weekend plan ', 'Hike{Enter}Read  ', ['Outdoors', 'fun']);
    await submit(user);

    expect(await screen.findByText('Created “Weekend plan”')).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(/^\/memos\/[\w-]+$/);
    expect(
      await screen.findByRole('heading', { name: 'Weekend plan', level: 1 }),
    ).toBeInTheDocument();
    expect(bodies).toEqual([
      { title: 'Weekend plan', content: 'Hike\nRead', tags: ['outdoors', 'fun'] },
    ]);
  });

  it('suggests tags the user already uses', async () => {
    seedMemo({ tags: ['work'] });
    const { user } = await renderCreate();

    await user.click(screen.getByRole('combobox', { name: 'Tags' }));

    expect(await screen.findByRole('option', { name: 'work' })).toBeInTheDocument();
  });

  it('shows field errors from the API, including invalid tags', async () => {
    server.use(
      http.post(api('/memos/create'), () =>
        errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', {
          'body.title': { message: 'Title from API' },
          'body.tags.$1': { message: 'Tag from API' },
        }),
      ),
    );
    const { user } = await renderCreate();

    await fill(user, 'Plan', 'Things');
    await submit(user);

    expect(await screen.findByText('Title from API')).toBeInTheDocument();
    expect(screen.getByText('Tag from API')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows other errors above the form', async () => {
    server.use(http.post(api('/memos/create'), () => HttpResponse.error()));
    const { user } = await renderCreate();

    await fill(user, 'Plan', 'Things');
    await submit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
    expect(currentLocation()).toHaveTextContent('/memos/new');
  });

  it('goes back to the list on Cancel', async () => {
    const { user } = await renderCreate();

    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(await screen.findByRole('heading', { name: 'My memos' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before discarding what was entered, and keeps it on Keep editing', async () => {
    const bodies = captureCreate();
    const { user } = await renderCreate();

    await fill(user, 'Draft', 'Half a thought');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Title')).toHaveValue('Draft');
    expect(screen.getByLabelText('Content')).toHaveValue('Half a thought');

    await user.click(screen.getByRole('link', { name: 'Memos' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard changes' }),
    );

    expect(await screen.findByRole('heading', { name: 'My memos' })).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('asks before logging out with what was entered', async () => {
    const { user } = await renderCreate();

    await fill(user, 'Draft', '');
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).getByRole(
        'button',
        { name: 'Discard and log out' },
      ),
    );

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(mockApi.session).toBe(false);
  });

  it('asks before logging out from the phone menu with what was entered', async () => {
    stubScreenWidth(360);
    const { user } = await renderCreate();

    await fill(user, 'Draft', '');
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }));
    const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
    expect(mockApi.session).toBe(true);
    await user.click(within(dialog).getByRole('button', { name: 'Discard and log out' }));

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(mockApi.session).toBe(false);
  });

  it('keeps what was entered when the session expires, until logging in again', async () => {
    const { user } = await renderCreate();
    await fill(user, 'Draft', 'Half a thought', ['ideas']);

    act(() => expireSession());
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Username'), 'alice');
    await user.type(screen.getByLabelText('Password'), TEST_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'New memo' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/^Restored changes you hadn’t saved/);
    expect(screen.getByLabelText('Title')).toHaveValue('Draft');
    expect(screen.getByLabelText('Content')).toHaveValue('Half a thought');
    expect(screen.getByText('ideas')).toBeInTheDocument();
  });

  it('keeps what is entered as a draft until the memo is created', async () => {
    const { user } = await renderCreate();

    await fill(user, 'Plan', 'Things');

    expect(readMemoDraft(mockApi.user.uuid, null)?.values).toEqual({
      title: 'Plan',
      content: 'Things',
      tags: [],
    });
    await submit(user);
    await screen.findByText('Created “Plan”');
    expect(readMemoDraft(mockApi.user.uuid, null)).toBeNull();
  });

  it('does not ask after the memo is created', async () => {
    const { user } = await renderCreate();

    await fill(user, 'Plan', 'Things');
    await submit(user);

    expect(await screen.findByText('Created “Plan”')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps asking after a failed create', async () => {
    server.use(http.post(api('/memos/create'), () => HttpResponse.error()));
    const { user } = await renderCreate();

    await fill(user, 'Plan', 'Things');
    await submit(user);
    await screen.findByRole('alert');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeVisible();
    expect(currentLocation()).toHaveTextContent('/memos/new');
  });

  describe('as a copy of another memo', () => {
    const copy: CopyState = {
      copyOf: { title: 'Groceries', content: 'Milk\nEggs', tags: ['home', 'food'] },
    };

    it('starts from the memo’s values, titled as a copy, and creates it', async () => {
      const bodies = captureCreate();
      const { user } = await renderCreate(copy);

      expect(screen.getByLabelText('Title')).toHaveValue('Groceries (copy)');
      expect(screen.getByLabelText('Content')).toHaveValue('Milk\nEggs');
      expect(screen.getByText('home')).toBeInTheDocument();
      expect(screen.getByText('food')).toBeInTheDocument();
      await submit(user);

      expect(await screen.findByText('Created “Groceries (copy)”')).toBeInTheDocument();
      expect(currentLocation()).toHaveTextContent(/^\/memos\/[\w-]+$/);
      expect(bodies).toEqual([
        { title: 'Groceries (copy)', content: 'Milk\nEggs', tags: ['home', 'food'] },
      ]);
    });

    it('counts as unsaved changes: kept as a draft, and leaving asks', async () => {
      const { user } = await renderCreate(copy);

      expect(readMemoDraft(mockApi.user.uuid, null)?.values.title).toBe('Groceries (copy)');
      await user.click(screen.getByRole('link', { name: 'Cancel' }));

      expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeVisible();
    });

    it('shows an earlier draft first, and the copy once that is discarded', async () => {
      const earlier = { title: 'Earlier', content: 'Half a thought', tags: [] };
      saveMemoDraft(mockApi.user.uuid, null, {
        values: earlier,
        base: { title: '', content: '', tags: [] },
        savedAt: '2026-02-01T10:00:00.000Z',
      });
      const { user } = await renderCreate(copy);

      expect(screen.getByLabelText('Title')).toHaveValue('Earlier');
      await user.click(screen.getByRole('button', { name: 'Discard them' }));

      expect(screen.getByLabelText('Title')).toHaveValue('Groceries (copy)');
      expect(screen.getByLabelText('Content')).toHaveValue('Milk\nEggs');
      expect(readMemoDraft(mockApi.user.uuid, null)?.values.title).toBe('Groceries (copy)');
    });

    it('ignores state that is not a memo’s values', async () => {
      await renderCreate({ copyOf: { title: 'Groceries' } });

      expect(screen.getByLabelText('Title')).toHaveValue('');
    });
  });
});
