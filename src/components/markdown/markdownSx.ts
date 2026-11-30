import type { SxProps, Theme } from '@mui/material';

/** One line of body text, the unit `maxLines` previews are measured in. */
export const LINE_HEIGHT_EM = 1.5;

/** Styles for markdown that Milkdown renders, in the editor and the viewer alike. */
export const markdownSx: SxProps<Theme> = (theme) => ({
  ...theme.typography.body1,
  lineHeight: LINE_HEIGHT_EM,
  wordBreak: 'break-word',
  // What ProseMirror's own stylesheet sets, which the editor relies on.
  '& .ProseMirror': {
    position: 'relative',
    outline: 'none',
    whiteSpace: 'pre-wrap',
    wordWrap: 'break-word',
    fontVariantLigatures: 'none',
  },
  '& .ProseMirror-selectednode': { outline: `2px solid ${theme.palette.primary.main}` },
  // Markdown joins lines with a single newline between them, but memos were plain
  // text, where a newline is a line break. Show it as one, and keep it a newline.
  '& span[data-type="hardbreak"][data-is-inline="true"]::after': {
    content: '"\\A"',
    whiteSpace: 'pre',
  },
  // Blocks are spaced only from the block before them, so the content has no outer
  // margins. (Emotion warns about :first-child, which would be the other way.)
  '& p, & h1, & h2, & h3, & h4, & h5, & h6, & ul, & ol, & blockquote, & pre, & table, & hr': {
    m: 0,
  },
  '& * + p, & * + ul, & * + ol, & * + blockquote, & * + pre, & * + table': { mt: 1 },
  '& * + h1, & * + h2, & * + h3, & * + h4, & * + h5, & * + h6, & * + hr, & hr + *': { mt: 2 },
  '& h1, & h2, & h3, & h4, & h5, & h6': { fontWeight: 500, lineHeight: 1.3 },
  '& h1': { fontSize: '1.75rem' },
  '& h2': { fontSize: '1.5rem' },
  '& h3': { fontSize: '1.25rem' },
  '& h4, & h5, & h6': { fontSize: '1rem' },
  '& ul, & ol': { pl: 3 },
  '& li': { position: 'relative' },
  '& li > * + *': { mt: 0.5 },
  '& li + li': { mt: 0.25 },
  '& li[data-item-type="task"]': {
    listStyle: 'none',
    '&::before': { content: '"☐"', position: 'absolute', ml: -2.5 },
    '&[data-checked="true"]::before': { content: '"☑"' },
  },
  '& blockquote': {
    pl: 2,
    borderLeft: `4px solid ${theme.palette.divider}`,
    color: theme.palette.text.secondary,
  },
  '& code': {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontSize: '0.875em',
    px: 0.5,
    borderRadius: 0.5,
    bgcolor: theme.palette.action.hover,
  },
  '& pre': {
    p: 1.5,
    overflowX: 'auto',
    whiteSpace: 'pre-wrap',
    borderRadius: 1,
    bgcolor: theme.palette.action.hover,
    '& code': { p: 0, bgcolor: 'transparent' },
  },
  '& a': { color: theme.palette.primary.main },
  '& hr': { border: 0, borderTop: `1px solid ${theme.palette.divider}` },
  '& img': { maxWidth: '100%' },
  '& table': { borderCollapse: 'collapse' },
  '& th, & td': { px: 1, py: 0.5, border: `1px solid ${theme.palette.divider}` },
});
