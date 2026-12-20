import { useEffect, type FC } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

const loads = vi.fn();

/** A fresh MarkdownViewer module, with MilkdownViewer replaced by `factory`. */
const importViewer = async (factory: () => { default: FC<{ value: string }> }) => {
  vi.resetModules();
  vi.doMock('../MilkdownViewer', () => {
    loads();
    return factory();
  });
  return import('../MarkdownViewer');
};

/** Lets the import's callbacks run once the module has loaded. */
const settle = async () => {
  await waitFor(() => expect(loads).toHaveBeenCalledOnce());
  await act(() => new Promise((done) => setTimeout(done)));
};

afterEach(() => {
  loads.mockReset();
  vi.doUnmock('../MilkdownViewer');
});

describe('MarkdownViewerPreload', () => {
  it('loads the formatter, so a viewer mounted afterwards shows it at once', async () => {
    const { default: MarkdownViewer, MarkdownViewerPreload } = await importViewer(() => ({
      default: ({ value }) => <p>Formatted {value}</p>,
    }));
    const { container } = render(<MarkdownViewerPreload />);
    await settle();
    expect(container).toBeEmptyDOMElement();

    render(<MarkdownViewer value='Milk' />);

    // Without the preload, React would show the plain text first and hold the formatted
    // content back for 300 ms.
    expect(screen.getByText('Formatted Milk')).toBeInTheDocument();
    expect(screen.queryByText('Milk')).not.toBeInTheDocument();
  });

  it('stays quiet when the formatter fails to load', async () => {
    // An unhandled rejection would fail the run.
    const { MarkdownViewerPreload } = await importViewer(() => {
      throw new Error('Failed to fetch dynamically imported module');
    });

    render(<MarkdownViewerPreload />);

    await settle();
  });
});

describe('MarkdownViewer', () => {
  it('keeps its viewer when the formatter loads while it is shown', async () => {
    const mounts = vi.fn();
    const CountedViewer: FC<{ value: string }> = ({ value }) => {
      useEffect(() => mounts(), []);
      return <p>Formatted {value}</p>;
    };
    const { default: MarkdownViewer } = await importViewer(() => ({ default: CountedViewer }));
    const { rerender } = render(<MarkdownViewer value='Milk' />);
    await screen.findByText('Formatted Milk');

    // A card re-renders when its content turns out to be cut off, for one.
    rerender(<MarkdownViewer value='Eggs' />);

    // Swapping in the loaded viewer would mount it again, with a new editor.
    expect(screen.getByText('Formatted Eggs')).toBeInTheDocument();
    expect(mounts).toHaveBeenCalledOnce();
  });
});
