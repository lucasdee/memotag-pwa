import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import MarkdownViewer from '../MarkdownViewer';
import { findMarkdown } from '../../../test/markdown';
import { resizeAll } from '../../../test/domPolyfills';

const renderViewer = async (value: string, maxLines?: number) => {
  const result = render(<MarkdownViewer value={value} maxLines={maxLines} />);
  return { ...result, content: await findMarkdown(result.container) };
};

describe('MarkdownViewer', () => {
  it('shows the markdown as plain text until Milkdown has loaded', () => {
    render(<MarkdownViewer value='**Milk**' />);

    expect(screen.getByText('**Milk**')).toBeInTheDocument();
  });

  it('never shows the plain text and the formatted markdown at once', async () => {
    const { container } = render(<MarkdownViewer value='Milk' />);
    let shownTwice = false;
    const observer = new MutationObserver(() => {
      if (screen.queryAllByText('Milk').length > 1) shownTwice = true;
    });
    observer.observe(container, { childList: true, subtree: true });

    await findMarkdown(container);
    observer.disconnect();

    expect(shownTwice).toBe(false);
    expect(screen.getAllByText('Milk')).toHaveLength(1);
  });

  it('formats CommonMark and GitHub’s extensions', async () => {
    const { content } = await renderViewer(
      [
        '# Shopping',
        '**Milk** and _eggs_ and ~~bread~~ and `code`',
        '- one\n- two',
        '1. first',
        '> quoted',
        '| a | b |\n| - | - |\n| 1 | 2 |',
        '- [x] done',
      ].join('\n\n'),
    );

    expect(content.querySelector('h1')).toHaveTextContent('Shopping');
    expect(content.querySelector('strong')).toHaveTextContent('Milk');
    expect(content.querySelector('em')).toHaveTextContent('eggs');
    expect(content.querySelector('del')).toHaveTextContent('bread');
    expect(content.querySelector('code')).toHaveTextContent('code');
    expect(content.querySelectorAll('ul > li')).toHaveLength(3);
    expect(content.querySelector('ol > li')).toHaveTextContent('first');
    expect(content.querySelector('blockquote')).toHaveTextContent('quoted');
    expect(content.querySelector('table')).toHaveTextContent(/a\s*b\s*1\s*2/);
    expect(content.querySelector('li[data-item-type="task"]')).toHaveAttribute(
      'data-checked',
      'true',
    );
  });

  it('opens safe links in a new tab and drops unsafe ones', async () => {
    const { content } = await renderViewer('[ok](https://example.com) [bad](javascript:alert(1))');

    const [ok, bad] = content.querySelectorAll('a');
    expect(ok).toHaveAttribute('href', 'https://example.com');
    expect(ok).toHaveAttribute('target', '_blank');
    expect(ok).toHaveAttribute('rel', 'noopener noreferrer');
    expect(bad.getAttribute('href')).toBe('');
  });

  it('shows raw HTML as text', async () => {
    const { content } = await renderViewer(
      '<script>alert(1)</script> <img src=x onerror=alert(1)>',
    );

    expect(
      content.querySelector('script, img:not(.ProseMirror-separator)'),
    ).not.toBeInTheDocument();
    expect(content).toHaveTextContent('<script>alert(1)</script>');
  });

  it('is not editable, so it is no textbox', async () => {
    const { content } = await renderViewer('Milk');

    expect(content).not.toHaveAttribute('contenteditable');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('shows the content formatted at once when the formatter is ready', async () => {
    await renderViewer('Milk');

    const { container } = render(<MarkdownViewer value='**Eggs**' />);

    // No plain text first, which would move what is below once formatted.
    expect(container.querySelector('.ProseMirror strong')).toHaveTextContent('Eggs');
    expect(screen.queryByText('**Eggs**')).not.toBeInTheDocument();
  });

  it('shows new content when the value changes', async () => {
    const { content, rerender } = await renderViewer('Milk');

    rerender(<MarkdownViewer value='**Eggs**' />);

    await waitFor(() => expect(content.querySelector('strong')).toHaveTextContent('Eggs'));
    expect(content).not.toHaveTextContent('Milk');
  });

  it('shows one copy under StrictMode, which mounts twice', async () => {
    const { container } = render(
      <StrictMode>
        <MarkdownViewer value='Milk' />
      </StrictMode>,
    );

    await findMarkdown(container);
    await waitFor(() => expect(container.querySelectorAll('.ProseMirror')).toHaveLength(1));
  });

  describe('with maxLines', () => {
    const layout = (contentHeight: number, boxHeight: number) => {
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(contentHeight);
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(boxHeight);
      act(resizeAll);
    };

    it('limits the height to that many lines', async () => {
      const { container } = await renderViewer('Milk', 8);

      // 8 lines of 1.5em at jsdom's 16px font size.
      const box = container.querySelector('[data-overflowing]');
      expect(box).toHaveStyle({ maxHeight: '192px', overflow: 'hidden' });
    });

    it('fades the end out only when the content is cut off', async () => {
      const { container } = await renderViewer('Milk', 8);
      const box = () => container.querySelector('[data-overflowing]');

      layout(300, 192);
      expect(box()).toHaveAttribute('data-overflowing', 'true');

      layout(24, 192);
      expect(box()).toHaveAttribute('data-overflowing', 'false');
      vi.restoreAllMocks();
    });

    it('tells when the content starts and stops being cut off', async () => {
      const onOverflowChange = vi.fn();
      const { container } = render(
        <MarkdownViewer value='Milk' maxLines={8} onOverflowChange={onOverflowChange} />,
      );
      await findMarkdown(container);
      expect(onOverflowChange).toHaveBeenLastCalledWith(false);

      layout(300, 192);
      expect(onOverflowChange).toHaveBeenLastCalledWith(true);

      layout(24, 192);
      expect(onOverflowChange).toHaveBeenLastCalledWith(false);
      vi.restoreAllMocks();
    });

    it('stops measuring once unmounted', async () => {
      const { unmount } = await renderViewer('Milk', 8);

      unmount();

      expect(() => act(resizeAll)).not.toThrow();
    });
  });

  it('shows the content in full without maxLines', async () => {
    const { container } = await renderViewer('Milk');

    expect(container.querySelector('[data-overflowing]')).not.toBeInTheDocument();
  });
});
