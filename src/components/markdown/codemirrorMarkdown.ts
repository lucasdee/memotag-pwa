import {
  alpha,
  darken,
  decomposeColor,
  getContrastRatio,
  getOverlayAlpha,
  lighten,
  recomposeColor,
  type PaletteColor,
  type Theme,
} from '@mui/material';
import { defineLanguageFacet, HighlightStyle, Language } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { styleTags, Tag, tags } from '@lezer/highlight';
import { GFM, parser } from '@lezer/markdown';
import { CODE_FONT, LINE_HEIGHT_EM } from './markdownSx';

/**
 * List markers (`-`, `*`, `1.`), which the parser tags as markup like `#` and `**`. A tag
 * of their own lets them stand out, so a list's shape shows at a glance.
 */
export const listMark = Tag.define(tags.processingInstruction);

/**
 * Markdown (CommonMark with GitHub's extensions) for CodeMirror, for highlighting.
 * Built from the parser directly: @codemirror/lang-markdown would also bring in HTML,
 * CSS and JavaScript support for embedded code, which memos don't need.
 */
export const markdownLanguage = new Language(
  defineLanguageFacet(),
  parser.configure([GFM, { props: [styleTags({ ListMark: listMark })] }]),
  [],
  'markdown',
);

/** The contrast text needs against its background (WCAG AA for body text). */
export const TEXT_CONTRAST = 4.5;
/** The contrast for the dimmed markup and line numbers, which only need to stay visible. */
export const MARKUP_CONTRAST = 3;

/** `color` painted over the opaque `background`: what a translucent colour shows as. */
export const flatten = (color: string, background: string) => {
  const fg = decomposeColor(color);
  const opacity = fg.values[3] ?? 1;
  if (opacity >= 1) return color;
  const bg = decomposeColor(background).values;
  return recomposeColor({
    type: 'rgb',
    values: [0, 1, 2].map((i) => Math.round(fg.values[i] * opacity + bg[i] * (1 - opacity))) as [
      number,
      number,
      number,
    ],
  });
};

/**
 * What the raw editor can sit on. It has no background of its own and sits on the page,
 * whose background is the same colour as `background.paper` in every theme. In dark mode MUI
 * lightens raised Paper with a white overlay (elevation 1 by default), unless the theme
 * removes it, as extra dark does; the colours also read on that, so the editor can sit in a
 * Paper too.
 */
export const editorBackgrounds = (theme: Theme) => {
  const paper = flatten(theme.palette.background.paper, '#fff');
  return theme.palette.mode === 'dark'
    ? [paper, flatten(alpha('#fff', getOverlayAlpha(1)), paper)]
    : [paper];
};

/** The lowest contrast `color` has on any of `backgrounds`. */
export const contrastOn = (color: string, backgrounds: string[]) =>
  Math.min(
    ...backgrounds.map((background) => getContrastRatio(flatten(color, background), background)),
  );

/**
 * `color`, darkened (on light backgrounds) or lightened (on dark ones) as little as needed
 * for a contrast of at least `ratio` on each of `backgrounds`.
 */
export const readable = (color: string, backgrounds: string[], ratio: number) => {
  const towards =
    getContrastRatio('#000', backgrounds[0]) > getContrastRatio('#fff', backgrounds[0])
      ? darken
      : lighten;
  // Opaque first: darkening a translucent black (text.disabled) wouldn't change it.
  const base = flatten(color, backgrounds[0]);
  let candidate = base;
  for (let step = 1; step <= 20 && contrastOn(candidate, backgrounds) < ratio; step++) {
    candidate = towards(base, step / 20);
  }
  return candidate;
};

/**
 * Colours for markdown source, from the app's theme: each kind of formatting in its own
 * colour, and the markup characters dimmed so the text stands out. Every colour is adjusted
 * where needed to stay readable on the editor's background, in every theme.
 */
export const markdownHighlight = (theme: Theme) => {
  const { palette } = theme;
  const backgrounds = editorBackgrounds(theme);
  // The light shades read well on a dark background, the dark ones on a light one.
  const shade = (color: PaletteColor) => (palette.mode === 'dark' ? color.light : color.dark);
  const text = (color: string, on = backgrounds) => readable(color, on, TEXT_CONTRAST);
  const codeBackground = alpha(shade(palette.success), 0.14);
  return HighlightStyle.define([
    { tag: tags.heading, fontWeight: 'bold', color: text(palette.primary.main) },
    { tag: tags.strong, fontWeight: 'bold', color: text(shade(palette.warning)) },
    { tag: tags.emphasis, fontStyle: 'italic', color: text(palette.secondary.main) },
    {
      tag: tags.strikethrough,
      textDecoration: 'line-through',
      color: text(palette.text.secondary),
    },
    { tag: tags.link, color: text(shade(palette.info)) },
    { tag: tags.url, color: text(alpha(shade(palette.info), 0.7)), textDecoration: 'underline' },
    {
      tag: tags.monospace,
      // Code has a tint of its own colour behind it.
      color: text(
        shade(palette.success),
        backgrounds.map((background) => flatten(codeBackground, background)),
      ),
      backgroundColor: codeBackground,
      borderRadius: '2px',
    },
    { tag: tags.quote, fontStyle: 'italic', color: text(palette.text.secondary) },
    { tag: listMark, color: text(shade(palette.warning)) },
    {
      // The markup itself (#, **, >, [](), ```), link labels and rules.
      tag: [tags.processingInstruction, tags.labelName, tags.contentSeparator],
      color: markupColor(theme),
    },
  ]);
};

/** The dimmed colour of markup and line numbers: quieter than text, but still visible. */
export const markupColor = (theme: Theme) =>
  readable(theme.palette.text.disabled, editorBackgrounds(theme), MARKUP_CONTRAST);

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
        color: markupColor(theme),
        borderRight: `1px solid ${theme.palette.divider}`,
      },
      '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 12px' },
      '.cm-cursor, .cm-dropCursor': { borderLeftColor: theme.palette.primary.main },
      '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':
        { backgroundColor: alpha(theme.palette.primary.main, 0.3) },
    },
    { dark: theme.palette.mode === 'dark' },
  );
