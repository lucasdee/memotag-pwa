import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import InstallPrompt from '../InstallPrompt';

/** Fires the browser's `beforeinstallprompt`, with a `prompt` to check it is shown. */
const offerInstall = () => {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(() => Promise.resolve());
  Object.assign(event, { prompt });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('InstallPrompt', () => {
  it('renders nothing until the browser offers to install', () => {
    const { container } = render(<InstallPrompt />);

    expect(container).toBeEmptyDOMElement();
  });

  it('shows an install button instead of the browser prompt', () => {
    render(<InstallPrompt />);

    const { event } = offerInstall();

    expect(event.defaultPrevented).toBe(true);
    expect(screen.getByRole('button', { name: 'Install App' })).toHaveClass('MuiFab-primary');
  });

  it('prompts once and hides the button', () => {
    render(<InstallPrompt />);
    const { prompt } = offerInstall();

    fireEvent.click(screen.getByRole('button', { name: 'Install App' }));

    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Install App' })).not.toBeInTheDocument();
  });

  it('stops listening when unmounted', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<InstallPrompt />);

    unmount();

    expect(remove).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function));
  });
});
