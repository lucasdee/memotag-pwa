/**
 * The inset of a memo page's main section (the memo, or its form): some padding, which on
 * phones reaches 8px into the container's 16px gutter so the content has more room.
 * MarkdownField's editor undoes it there to run from one edge of the screen to the other.
 */
export const memoSectionSx = { p: { xs: 1.5, sm: 2 }, mx: { xs: -1, sm: 0 } };
