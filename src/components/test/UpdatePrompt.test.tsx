import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import UpdatePrompt, { UPDATE_CHECK_INTERVAL_MS } from '../UpdatePrompt';
import { registeredOptions, updateServiceWorker, useRegisterSW } from '../../test/pwaRegister';
import { stubScreenWidth } from '../../test/matchMedia';

const INSTALLING = 'A new version of Memotag is being installed…';
const READY = 'A new version of Memotag is ready. Reload to start using it.';

/** The prompt with the app's part: keeping whether a new version is ready. */
const Prompt = () => {
  const [ready, setReady] = useState(false);
  return <UpdatePrompt ready={ready} onReadyChange={setReady} />;
};

/** A service worker whose state the test moves on with `become`. */
const fakeWorker = () => {
  const worker = Object.assign(new EventTarget(), { state: 'installing' });
  const become = (state: string) =>
    act(() => {
      worker.state = state;
      worker.dispatchEvent(new Event('statechange'));
    });
  return { worker: worker as unknown as ServiceWorker, become };
};

/** Resolves the registration, as the browser does once the service worker is registered. */
const register = (installing: ServiceWorker | null = null) => {
  const registration = Object.assign(new EventTarget(), {
    installing,
    update: vi.fn(() => Promise.resolve()),
  }) as unknown as ServiceWorkerRegistration;
  act(() => registeredOptions().onRegisteredSW?.('/sw.js', registration));
  return registration;
};

/** Whether a service worker controls the page: without one, an install is the first. */
const setController = (controlled: boolean) =>
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: Object.assign(new EventTarget(), { controller: controlled ? {} : null }),
  });

/** A new worker takes over the page, as after a Reload here or in another tab. */
const takeOver = () =>
  act(() => {
    Object.assign(navigator.serviceWorker, { controller: {} });
    navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));
  });

const stubReload = () => {
  const reload = vi.fn();
  vi.stubGlobal('location', { ...window.location, reload });
  return reload;
};

beforeEach(() => {
  useRegisterSW.mockClear();
  updateServiceWorker.mockClear();
  setController(true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (navigator as { serviceWorker?: unknown }).serviceWorker;
});

describe('UpdatePrompt', () => {
  it('shows nothing until there is a new version', () => {
    render(<Prompt />);
    register();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says a new version is installing, then offers to reload', () => {
    render(<Prompt />);
    const registration = register();
    const { worker, become } = fakeWorker();

    act(() => {
      Object.assign(registration, { installing: worker });
      registration.dispatchEvent(new Event('updatefound'));
    });
    expect(screen.getByRole('alert')).toHaveTextContent(INSTALLING);

    // The installing notice fades out while this one comes in.
    become('installed');
    expect(screen.getByText(READY)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeVisible();
  });

  it('notices an install that started before the registration resolved', () => {
    render(<Prompt />);
    register(fakeWorker().worker);

    expect(screen.getByRole('alert')).toHaveTextContent(INSTALLING);
  });

  it('says nothing about the first install', () => {
    setController(false);
    render(<Prompt />);
    register(fakeWorker().worker);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('hides the notice when the install fails', async () => {
    render(<Prompt />);
    const { worker, become } = fakeWorker();
    register(worker);

    become('redundant');

    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('offers to reload when a new version was already waiting', () => {
    render(<Prompt />);
    act(() => registeredOptions().onNeedRefresh?.());

    expect(screen.getByRole('alert')).toHaveTextContent(READY);
  });

  it('shows the notices at the bottom left, and on top on phones and tablets', () => {
    const { unmount } = render(<Prompt />);
    act(() => registeredOptions().onNeedRefresh?.());
    const snackbar = () => screen.getByRole('alert').closest('.MuiSnackbar-root');
    expect(snackbar()).toHaveClass('MuiSnackbar-anchorOriginBottomLeft');
    unmount();

    // A tablet held upright: the offline notice in the bottom centre would reach the update one.
    stubScreenWidth(768);
    render(<Prompt />);
    act(() => registeredOptions().onNeedRefresh?.());
    expect(snackbar()).toHaveClass('MuiSnackbar-anchorOriginTopLeft');
  });

  it('puts the buttons under the message on phones, beside it on wider screens', () => {
    const buttonsIn = () =>
      screen.getByRole('button', { name: 'Reload' }).closest('.MuiAlert-message, .MuiAlert-action');
    const { unmount } = render(<Prompt />);
    act(() => registeredOptions().onNeedRefresh?.());
    expect(buttonsIn()).toHaveClass('MuiAlert-action');
    unmount();

    stubScreenWidth(360);
    render(<Prompt />);
    act(() => registeredOptions().onNeedRefresh?.());
    expect(buttonsIn()).toHaveClass('MuiAlert-message');
  });

  it('keeps the running version on Later', async () => {
    render(<Prompt />);
    act(() => registeredOptions().onNeedRefresh?.());

    fireEvent.click(screen.getByRole('button', { name: 'Later' }));

    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });

  it('keeps Later until the app is next opened', async () => {
    render(<Prompt />);
    const registration = register();
    act(() => registeredOptions().onNeedRefresh?.());
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());

    // Workbox's own notice of the same version, and a newer version installing.
    act(() => registeredOptions().onNeedRefresh?.());
    const { worker, become } = fakeWorker();
    act(() => {
      Object.assign(registration, { installing: worker });
      registration.dispatchEvent(new Event('updatefound'));
    });
    become('installed');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('activates the new version on Reload, then reloads once it has taken over', () => {
    const reload = stubReload();
    render(<Prompt />);
    register();
    act(() => registeredOptions().onNeedRefresh?.());

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(updateServiceWorker).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();

    takeOver();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('asks instead of reloading when another tab chose Reload, even after Later', async () => {
    const reload = stubReload();
    render(<Prompt />);
    register();
    act(() => registeredOptions().onNeedRefresh?.());
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());

    takeOver();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(READY);

    // Nothing is waiting any more: Reload only reloads the page.
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalledOnce();
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });

  it('takes the first install claiming the page for no update', () => {
    setController(false);
    const reload = stubReload();
    render(<Prompt />);
    register();

    takeOver();

    expect(reload).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it("leaves reloading to the page, not to the plugin's takeover", () => {
    const reload = stubReload();
    render(<Prompt />);

    act(() => registeredOptions().onNeedReload?.());

    expect(reload).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('checks for a new version every hour while online', () => {
    vi.useFakeTimers();
    render(<Prompt />);
    const registration = register();

    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS);
    expect(registration.update).toHaveBeenCalledOnce();

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS);
    expect(registration.update).toHaveBeenCalledOnce();
  });

  it('ignores a failed registration', () => {
    render(<Prompt />);

    act(() => registeredOptions().onRegisteredSW?.('/sw.js', undefined));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
