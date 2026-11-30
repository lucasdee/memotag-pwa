import { alpha, type PaletteColor, type Theme } from '@mui/material';
import { defineLanguageFacet, HighlightStyle, Language } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { styleTags, Tag, tags } from '@lezer/highlight';
import { GFM, parser } from '@lezer/markdown';
import { CODE_FONT, LINE_HEIGHT_EM } from './markdownSx';

/**
 * Markdown (CommonMark with GitHub's extensions) for CodeMirror, for highlighting.
 * Built from the parser directly: @codemirror/lang-markdown would also bring in HTML,
 * CSS and JavaScript support for embedded code, which memos don't need.
 */
/**
 * List markers (`-`, `*`, `1.`), which the parser tags as markup like `#` and `**`. A tag
 * of their own lets them stand out, so a list's shape shows at a glance.
 */
export const listMark = Tag.define(tags.processingInstruction);

export const markdownLanguage = new Language(
  defineLanguageFacet(),
  parser.configure([GFM, { props: [styleTags({ ListMark: listMark })] }]),
  [],
  'markdown',
);

/**
 * Colours for markdown source, from the app's theme: each kind of formatting in its own
 * colour, and the markup characters dimmed so the text stands out.
 */
export const markdownHighlight = (theme: Theme) => {
  const { palette } = theme;
  // The light shades read well on a dark background, the dark ones on a light one.
  const shade = (color: PaletteColor) => (palette.mode === 'dark' ? color.light : color.dark);
  return HighlightStyle.define([
    { tag: tags.heading, fontWeight: 'bold', color: palette.primary.main },
    { tag: tags.strong, fontWeight: 'bold', color: shade(palette.warning) },
    { tag: tags.emphasis, fontStyle: 'italic', color: palette.secondary.main },
    { tag: tags.strikethrough, textDecoration: 'line-through', color: palette.text.secondary },
    { tag: tags.link, color: shade(palette.info) },
    { tag: tags.url, color: alpha(shade(palette.info), 0.7), textDecoration: 'underline' },
    {
      tag: tags.monospace,
      color: shade(palette.success),
      backgroundColor: alpha(shade(palette.success), 0.14),
      borderRadius: '2px',
    },
    { tag: tags.quote, fontStyle: 'italic', color: palette.text.secondary },
    { tag: listMark, color: shade(palette.warning) },
    {
      // The markup itself (#, **, >, [](), ```), link labels and rules.
      tag: [tags.processingInstruction, tags.labelName, tags.contentSeparator],
      color: palette.text.disabled,
    },
  ]);
};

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
