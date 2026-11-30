import { describe, expect, it } from 'vitest';
import { alpha, type Theme } from '@mui/material';
import { highlightTree, tagHighlighter, tags, type Tag } from '@lezer/highlight';
import {
  MARKUP_CONTRAST,
  TEXT_CONTRAST,
  contrastOn,
  editorBackgrounds,
  flatten,
  listMark,
  markdownHighlight,
  markdownLanguage,
  markupColor,
  readable,
} from '../codemirrorMarkdown';
import { createAppTheme } from '../../../theme/createAppTheme';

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

  /** The CSS rule the highlight style gives `tag`: where it is, and its colour. */
  const rules = (theme: Theme) => {
    const style = markdownHighlight(theme);
    const css = style.module!.getRules();
    return (tag: Tag) => {
      const name = style.style([tag])!;
      const match = new RegExp(`\\.${name} ?\\{([^}]*)\\}`).exec(css)!;
      return {
        at: match.index,
        colour: /(?:^|;)\s*color: ?([^;]+)/.exec(match[1])![1],
        background: /background-color: ?([^;]+)/.exec(match[1])?.[1],
      };
    };
  };

  it('gives formatting, list markers and markup different colours, markup last', () => {
    const ruleOf = rules(createAppTheme('dark'));

    const colours = [
      tags.heading,
      tags.strong,
      tags.emphasis,
      tags.monospace,
      tags.link,
      tags.processingInstruction,
    ].map((tag) => ruleOf(tag).colour);
    expect(new Set(colours).size).toBe(colours.length);
    // List markers share bold's colour.
    expect(ruleOf(listMark).colour).toBe(ruleOf(tags.strong).colour);
    // Later rules win, so markup inside formatting (the ** of **milk**) is dimmed too.
    expect(ruleOf(tags.processingInstruction).at).toBeGreaterThan(ruleOf(tags.strong).at);
  });

  const textTags = {
    heading: tags.heading,
    strong: tags.strong,
    emphasis: tags.emphasis,
    strikethrough: tags.strikethrough,
    link: tags.link,
    url: tags.url,
    code: tags.monospace,
    quote: tags.quote,
    'list mark': listMark,
  };

  describe.each(['light', 'dark', 'extraDark'] as const)('in the %s theme', (name) => {
    const theme = createAppTheme(name);
    const backgrounds = editorBackgrounds(theme);
    const ruleOf = rules(theme);

    it.each(Object.entries(textTags))('keeps %s readable', (_, tag) => {
      const { colour, background } = ruleOf(tag);
      // Code has a tint behind it.
      const on = background ? backgrounds.map((bg) => flatten(background, bg)) : backgrounds;
      expect(contrastOn(colour, on)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    });

    it('keeps markup and line numbers visible, but dimmer than text', () => {
      const markup = ruleOf(tags.processingInstruction).colour;
      expect(markup).toBe(markupColor(theme));
      expect(contrastOn(markup, backgrounds)).toBeGreaterThanOrEqual(MARKUP_CONTRAST);
      expect(contrastOn(markup, backgrounds)).toBeLessThan(
        contrastOn(theme.palette.text.primary, backgrounds),
      );
    });
  });
});

describe('readable', () => {
  it('leaves a colour that already reads well as it is', () => {
    expect(readable('#000', ['#fff'], TEXT_CONTRAST)).toBe('#000');
  });

  it('darkens a colour on a light background, and lightens it on a dark one', () => {
    const onWhite = readable('#9e9e9e', ['#fff'], TEXT_CONTRAST);
    const onBlack = readable('#424242', ['#000'], TEXT_CONTRAST);

    expect(contrastOn(onWhite, ['#fff'])).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrastOn(onBlack, ['#000'])).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrastOn(onWhite, ['#000'])).toBeLessThan(contrastOn('#9e9e9e', ['#000']));
    expect(contrastOn(onBlack, ['#fff'])).toBeLessThan(contrastOn('#424242', ['#fff']));
  });

  it('adjusts a translucent colour as it shows on the background', () => {
    const dimmed = readable(alpha('#000', 0.38), ['#fff'], MARKUP_CONTRAST);
    expect(contrastOn(dimmed, ['#fff'])).toBeGreaterThanOrEqual(MARKUP_CONTRAST);
  });

  it('measures a translucent colour as it shows on the background', () => {
    expect(flatten(alpha('#000', 0.5), '#fff')).toBe('rgb(128, 128, 128)');
    expect(flatten('#123456', '#fff')).toBe('#123456');
  });
});
