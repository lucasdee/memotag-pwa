import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { AppRoutes } from '../../App';
import { mockApi, TEST_PASSWORD } from '../../test/handlers';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';
import { readMemoDraft, saveMemoDraft } from '../../utils/memoDrafts';
import type { MemoValues } from '../../utils/validation';

// jsdom can't type into Milkdown; the markdown tests cover the real editor.
vi.mock('../../components/markdown/MarkdownEditor', () => import('../../test/MarkdownEditorStub'));

const ADDED = 'Shared text added at the end of your unsaved memo';

/** The cache the service worker keeps a share in, which jsdom doesn't have. */
const stubCaches = (open: () => Promise<unknown>) => {
  const remove = vi.fn(async () => true);
  vi.stubGlobal('caches', { open, delete: remove });
  return { remove };
};

/** Opens the page the service worker redirects to, with a share kept for it (or none). */
const share = (fields: Record<string, string> | null) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields ?? {})) form.set(name, value);
  const kept = fields ? { formData: async () => form } : undefined;
  const { remove } = stubCaches(async () => ({ match: async () => kept }));
  return { ...open(), remove };
};

const open = () =>
  renderWithProviders(
    // As in development, where effects run twice.
    <StrictMode>
      <AppRoutes />
    </StrictMode>,
    { route: '/share-target' },
  );

const formOpen = () => screen.findByRole('heading', { name: 'New memo' });

const keepDraft = (values: MemoValues) =>
  saveMemoDraft(mockApi.user.uuid, null, {
    values,
    base: { title: '', content: '', tags: [] },
    savedAt: '2026-02-01T10:00:00.000Z',
  });

const PAGE = { title: 'A page', text: 'https://example.com/a' };
const PAGE_LINK = '[A page](https://example.com/a)';

beforeEach(() => {
  mockApi.session = true;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ShareTargetPage', () => {
  it('opens a new memo with what was shared, unsaved until it is created', async () => {
    const { user, remove } = share(PAGE);
    await formOpen();

    expect(currentLocation()).toHaveTextContent(/^\/memos\/new$/);
    expect(screen.getByLabelText('Title')).toHaveValue('A page');
    expect(screen.getByLabelText('Content')).toHaveValue(PAGE_LINK);
    expect(screen.queryByText(ADDED)).not.toBeInTheDocument();
    expect(readMemoDraft(mockApi.user.uuid, null)?.values.content).toBe(PAGE_LINK);
    // The draft has it now: nothing else of it stays on the device.
    expect(remove).toHaveBeenCalledExactlyOnceWith('share-target');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeVisible();
  });

  it('keeps what was shared while a signed-out visitor logs in', async () => {
    mockApi.session = false;
    const { user, remove } = share(PAGE);

    await user.type(await screen.findByLabelText('Username'), mockApi.user.username);
    await user.type(screen.getByLabelText('Password'), TEST_PASSWORD);
    expect(remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await formOpen();

    expect(screen.getByLabelText('Title')).toHaveValue('A page');
    expect(screen.getByLabelText('Content')).toHaveValue(PAGE_LINK);
  });

  it('adds the share to a kept draft once and says so; discarding leaves the share', async () => {
    keepDraft({ title: 'Links', content: 'https://example.com/first', tags: ['web'] });
    const { user } = share(PAGE);
    await formOpen();

    expect(screen.getByText(ADDED)).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Links');
    expect(screen.getByLabelText('Content')).toHaveValue(
      `https://example.com/first\n\n${PAGE_LINK}`,
    );
    expect(screen.getByText('web')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Discard them' }));
    expect(screen.getByLabelText('Title')).toHaveValue('A page');
    expect(screen.getByLabelText('Content')).toHaveValue(PAGE_LINK);
  });

  it('opens an empty form when nothing was shared', async () => {
    share(null);
    await formOpen();

    expect(screen.getByLabelText('Title')).toHaveValue('');
    expect(screen.getByLabelText('Content')).toHaveValue('');
    expect(readMemoDraft(mockApi.user.uuid, null)).toBeNull();
  });

  it('leaves a kept draft as it is when nothing was shared', async () => {
    keepDraft({ title: 'Links', content: 'First', tags: [] });
    share(null);
    await formOpen();

    expect(screen.getByLabelText('Content')).toHaveValue('First');
    expect(screen.queryByText(ADDED)).not.toBeInTheDocument();
  });

  it('opens an empty form when the browser’s storage is blocked', async () => {
    stubCaches(() => Promise.reject(new DOMException('Blocked', 'SecurityError')));
    open();
    await formOpen();

    expect(screen.getByLabelText('Content')).toHaveValue('');
  });
});
