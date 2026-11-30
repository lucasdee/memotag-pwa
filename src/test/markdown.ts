import { waitFor } from '@testing-library/react';

/**
 * Waits until Milkdown has rendered markdown inside `container`, and returns its
 * element. Until then, MarkdownViewer shows the content as plain text.
 */
export const findMarkdown = (container: HTMLElement = document.body) =>
  waitFor(() => {
    const rendered = container.querySelector<HTMLElement>('.ProseMirror');
    if (!rendered) throw new Error('Milkdown has not rendered the markdown yet');
    return rendered;
  });
