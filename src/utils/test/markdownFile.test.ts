import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadMarkdown, itemsMarkdown, markdownFile } from '../markdownFile';
import { captureDownloads } from '../../test/downloads';
import type { ShoppingListItem } from '../../api/types';

describe('markdownFile', () => {
  it('starts with the title as a heading, its characters staying what they are', () => {
    expect(markdownFile({ title: 'The *big* [plan]', tags: ['work'] }, 'Steps', 'heading')).toBe(
      '# The \\*big\\* \\[plan\\]\n\nSteps\n',
    );
  });

  it.each([
    ['Learn C #', '# Learn C \\#'],
    ['###', '# \\###'],
    ['Learn C#', '# Learn C#'],
  ])('keeps the “#” at the end of %j, which would close the heading', (title, heading) => {
    expect(markdownFile({ title, tags: [] }, '', 'heading')).toBe(`${heading}\n`);
  });

  it.each(['https://shop.pl/milk_2l_x', 'www.shop.pl/milk_2l', 'jan_k@shop.pl'])(
    'leaves the address %s as it is, unlike the text around it',
    (address) => {
      expect(markdownFile({ title: `my_shop ${address} a_b`, tags: [] }, '', 'heading')).toBe(
        `# my\\_shop ${address} a\\_b\n`,
      );
    },
  );

  it('starts with the title and tags as YAML, quoted', () => {
    expect(
      markdownFile({ title: 'Plan: "A" \\ B', tags: ['home', 'yes'] }, 'Steps', 'frontMatter'),
    ).toBe('---\ntitle: "Plan: \\"A\\" \\\\ B"\ntags: ["home","yes"]\n---\n\nSteps\n');
    expect(markdownFile({ title: 'Plan', tags: [] }, 'Steps', 'frontMatter')).toContain(
      '\ntags: []\n',
    );
  });

  it('is only the title when there is nothing below it', () => {
    expect(markdownFile({ title: 'Plan', tags: [] }, '', 'heading')).toBe('# Plan\n');
  });
});

describe('itemsMarkdown', () => {
  const item = (overrides: Partial<ShoppingListItem>) =>
    ({
      name: 'Milk',
      variant: null,
      description: null,
      quantity: 1,
      unit: 'PIECE',
      unitPriceMinor: null,
      checked: false,
      ...overrides,
    }) as ShoppingListItem;

  it('lists each group’s items, checked or not, with their details on one line', () => {
    const milk = item({
      quantity: 2,
      unit: 'L',
      unitPriceMinor: 399,
      description: 'Organic,\n- or *any*',
      checked: true,
    });
    const bags = item({ name: 'Bin bags', variant: '60 l' });

    expect(
      itemsMarkdown(
        [
          { name: 'Dairy_1', items: [milk, item({ name: 'Butter', unitPriceMinor: 250 })] },
          { name: 'No category', items: [bags] },
        ],
        'USD',
      ),
    ).toBe(
      [
        '## Dairy\\_1',
        '',
        '- [x] Milk (2 l · $3.99/l · Organic, - or \\*any\\* · $7.98)',
        '- [ ] Butter ($2.50)',
        '',
        '## No category',
        '',
        '- [ ] Bin bags · 60 l',
      ].join('\n'),
    );
  });
});

describe('downloadMarkdown', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves a file named after the title, and lets go of it later', async () => {
    vi.useFakeTimers();
    const downloads = captureDownloads();
    const revoke = (URL.revokeObjectURL = vi.fn());

    downloadMarkdown('Zażółć', 'Gęślą');

    expect(await downloads()).toEqual([{ name: 'Zażółć.md', text: 'Gęślą' }]);
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:download');
  });
});
