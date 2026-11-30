import { describe, expect, it } from 'vitest';
import { createTheme } from '@mui/material';
import { highlightTree, tagHighlighter, tags, type Tag } from '@lezer/highlight';
import { listMark, markdownHighlight, markdownLanguage } from '../codemirrorMarkdown';

/** Each highlighted piece of `source`, with the class the highlighter gives it. */
const highlighted = (source: string, highlighter: Parameters<typeof highlightTree>[1]) => {
  const pieces: [string, string][] = [];
  highlightTree(markdownLanguage.parser.parse(source), highlighter, (from, to, classes) =>
    pieces.push([source.slice(from, to), classes]),
  );
  return pieces;
};

/** Names the tags the source editor colours, to see which one each piece gets. */
const byTag = tagHighlighter([
  { tag: listMark, class: 'list-mark' },
  { tag: tags.processingInstruction, class: 'markup' },
  { tag: tags.heading, class: 'heading' },
  { tag: tags.strong, class: 'strong' },
  { tag: tags.emphasis, class: 'emphasis' },
  { tag: tags.monospace, class: 'code' },
  { tag: tags.link, class: 'link' },
  { tag: tags.url, class: 'url' },
]);

describe('markdown source highlighting', () => {
  it('tells list markers apart from other markup', () => {
    expect(highlighted('- milk\n1. eggs', byTag)).toEqual(
      expect.arrayContaining([
        ['-', 'list-mark'],
        ['1.', 'list-mark'],
      ]),
    );
    expect(highlighted('# Plan', byTag)).toEqual([
      ['#', 'heading markup'],
      [' Plan', 'heading'],
    ]);
  });

  // Markup inside formatting gets both tags; the markup colour wins (see below).
  it('tags each kind of formatting, and its markup as markup', () => {
    expect(highlighted('**milk** *eggs* `code` [mum](https://example.com)', byTag)).toEqual([
      ['**', 'strong markup'],
      ['milk', 'strong'],
      ['**', 'strong markup'],
      ['*', 'emphasis markup'],
      ['eggs', 'emphasis'],
      ['*', 'emphasis markup'],
      ['`', 'markup'],
      ['code', 'code'],
      ['`', 'markup'],
      ['[', 'link markup'],
      ['mum', 'link'],
      [']', 'link markup'],
      ['(', 'link markup'],
      ['https://example.com', 'link url'],
      [')', 'link markup'],
    ]);
  });

  it('gives formatting, list markers and markup different colours, markup last', () => {
    const theme = createTheme({ palette: { mode: 'dark' } });
    const style = markdownHighlight(theme);
    const css = style.module!.getRules();
    const ruleOf = (tag: Tag) => {
      const name = style.style([tag])!;
      const match = new RegExp(`\\.${name} ?\\{([^}]*)\\}`).exec(css)!;
      return { at: match.index, colour: /(?:^|;)\s*color: ?([^;]+)/.exec(match[1])?.[1] };
    };

    expect(
      [tags.heading, tags.strong, tags.emphasis, listMark, tags.processingInstruction].map(
        (tag) => ruleOf(tag).colour,
      ),
    ).toEqual([
      theme.palette.primary.main,
      theme.palette.warning.light,
      theme.palette.secondary.main,
      theme.palette.warning.light,
      theme.palette.text.disabled,
    ]);
    // Later rules win, so markup inside formatting (the ** of **milk**) is dimmed too.
    expect(ruleOf(tags.processingInstruction).at).toBeGreaterThan(ruleOf(tags.strong).at);
  });
});
