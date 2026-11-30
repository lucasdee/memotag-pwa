import { alpha, type Theme } from '@mui/material';
import { defineLanguageFacet, HighlightStyle, Language } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { GFM, parser } from '@lezer/markdown';
import { CODE_FONT, LINE_HEIGHT_EM } from './markdownSx';

/**
 * Markdown (CommonMark with GitHub's extensions) for CodeMirror, for highlighting.
 * Built from the parser directly: @codemirror/lang-markdown would also bring in HTML,
 * CSS and JavaScript support for embedded code, which memos don't need.
 */
export const markdownLanguage = new Language(
  defineLanguageFacet(),
  parser.configure(GFM),
  [],
  'markdown',
);

/** Colours for markdown source, from the app's theme. */
export const markdownHighlight = (theme: Theme) =>
  HighlightStyle.define([
    { tag: tags.heading, fontWeight: 'bold', color: theme.palette.primary.light },
    { tag: tags.strong, fontWeight: 'bold' },
    { tag: tags.emphasis, fontStyle: 'italic' },
    { tag: tags.strikethrough, textDecoration: 'line-through' },
    { tag: [tags.link, tags.url], color: theme.palette.primary.main },
    { tag: tags.monospace, backgroundColor: theme.palette.action.hover },
    {
      // The markup itself (#, *, >, [](), ```), quotes and rules.
      tag: [tags.processingInstruction, tags.labelName, tags.quote, tags.contentSeparator],
      color: theme.palette.text.secondary,
    },
  ]);

const MIN_HEIGHT = `${5 * LINE_HEIGHT_EM}rem`;
const PADDING_PX = 12;

/** The raw editor's look: like the memo form's other fields, with a line number gutter. */
export const rawEditorTheme = (theme: Theme) =>
  EditorView.theme(
    {
      '&': {
        color: theme.palette.text.primary,
        backgroundColor: 'transparent',
        fontSize: '0.875rem',
      },
      // The field's border shows focus.
      '&.cm-focused': { outline: 'none' },
      '.cm-scroller': { fontFamily: CODE_FONT, lineHeight: String(LINE_HEIGHT_EM) },
      // Five lines of body text, as tall as the formatted editor. The gutter gets the same
      // height (with the content's padding), so its border runs the whole way down.
      '.cm-content': {
        minHeight: MIN_HEIGHT,
        padding: `${PADDING_PX}px 0`,
        caretColor: theme.palette.primary.main,
      },
      '.cm-gutter': { minHeight: `calc(${MIN_HEIGHT} + ${2 * PADDING_PX}px)` },
      '.cm-line': { padding: '0 14px 0 8px' },
      '.cm-gutters': {
        backgroundColor: 'transparent',
        color: theme.palette.text.disabled,
        borderRight: `1px solid ${theme.palette.divider}`,
      },
      '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 12px' },
      '.cm-cursor, .cm-dropCursor': { borderLeftColor: theme.palette.primary.main },
      '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':
        { backgroundColor: alpha(theme.palette.primary.main, 0.3) },
    },
    { dark: theme.palette.mode === 'dark' },
  );
