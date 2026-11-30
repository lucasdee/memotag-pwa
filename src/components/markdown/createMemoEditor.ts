import {
  Editor,
  defaultValueCtx,
  editorViewCtx,
  editorViewOptionsCtx,
  rootCtx,
  serializerCtx,
} from '@milkdown/kit/core';
import { clipboard } from '@milkdown/kit/plugin/clipboard';
import { history } from '@milkdown/kit/plugin/history';
import { commonmark, linkAttr } from '@milkdown/kit/preset/commonmark';
import { gfm } from '@milkdown/kit/preset/gfm';
import { Plugin } from '@milkdown/kit/prose/state';
import { $prose } from '@milkdown/kit/utils';

export type MemoEditorOptions = {
  /** The element the editor renders into. */
  root: HTMLElement;
  /** The markdown to show. */
  value: string;
  /** Without it, the editor only shows the markdown. */
  editable?: {
    /** Called with the markdown after every change to the document. */
    onChange: (markdown: string) => void;
    /** Extra attributes for the editable element, such as its accessible name. */
    attributes?: Record<string, string>;
  };
};

/**
 * Calls `onChange` with the markdown on every change. Milkdown's own listener
 * plugin waits 200 ms first, so a quick Save could miss the last keystrokes.
 */
const changeListener = (onChange: (markdown: string) => void) =>
  $prose(
    (ctx) =>
      new Plugin({
        view: () => ({
          update: (view, prevState) => {
            if (!view.state.doc.eq(prevState.doc)) onChange(ctx.get(serializerCtx)(view.state.doc));
          },
        }),
      }),
  );

/**
 * Creates a Milkdown editor for memo content: CommonMark with GitHub's extensions
 * (tables, strikethrough, task lists, autolinks). Milkdown drops unsafe link URLs
 * such as `javascript:` and shows raw HTML as text, so other users' memos are
 * safe to render; links open in a new tab.
 */
export const createMemoEditor = async ({
  root,
  value,
  editable,
}: MemoEditorOptions): Promise<Editor> => {
  const editor = Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root);
      ctx.set(defaultValueCtx, value);
      ctx.update(editorViewOptionsCtx, (options) => ({
        ...options,
        editable: () => !!editable,
        attributes: editable?.attributes,
      }));
      ctx.set(linkAttr.key, () => ({ target: '_blank', rel: 'noopener noreferrer' }));
    })
    .use(commonmark)
    .use(gfm);
  if (editable) editor.use(history).use(clipboard).use(changeListener(editable.onChange));

  await editor.create();
  // Milkdown marks every editor a textbox, even one that only shows markdown.
  if (!editable) editor.action((ctx) => ctx.get(editorViewCtx).dom.removeAttribute('role'));
  return editor;
};
