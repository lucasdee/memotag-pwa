import { describe, expect, it } from 'vitest';
import { addToDraft, shareTargetValues } from '../shareTarget';
import { MAX_CONTENT_LENGTH, MAX_TITLE_LENGTH, type MemoValues } from '../validation';

/** The values for what the browser posts: the fields it fills, and the files by name. */
const values = (fields: Record<string, string>, files: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  for (const [name, content] of Object.entries(files)) {
    form.append('files', new File([content], name));
  }
  return shareTargetValues(form);
};

describe('shareTargetValues', () => {
  describe('text and links', () => {
    it('names a shared page’s link by its title', async () => {
      expect(await values({ title: 'A page', text: 'https://example.com/a' })).toEqual({
        title: 'A page',
        content: '[A page](https://example.com/a)',
        tags: [],
      });
    });

    it('takes the link from its own field too, once', async () => {
      const url = 'https://example.com/a';
      const content = 'Worth reading\n\n[A page](https://example.com/a)';

      const apart = await values({ title: 'A page', text: 'Worth reading', url });
      const twice = await values({ title: 'A page', text: `Worth reading\n\n${url}`, url });

      expect(apart.content).toBe(content);
      expect(twice.content).toBe(content);
    });

    it('keeps a link that another one in the text starts with', async () => {
      const text = 'See https://example.com/a?id=5 too';

      expect((await values({ text, url: 'https://example.com/a' })).content).toBe(
        `${text}\n\nhttps://example.com/a`,
      );
    });

    it('names the link below a shared selection', async () => {
      const text = '"some words"\r\n https://example.com/a#:~:text=some';

      expect((await values({ title: 'A page', text })).content).toBe(
        '"some words"  \n[A page](https://example.com/a#:~:text=some)',
      );
    });

    it.each([
      ['in Polish', 'W tym link: https://example.com/', 'https://example.com/a'],
      ['in Japanese', 'リンク: https://example.com/ を含む', 'https://example.com/a'],
      ['without “www.”', 'W tym link: https://www.example.com/', 'https://www.example.com/a'],
    ])('names a selection by its site for Chrome’s own title, %s', async (_case, title, page) => {
      const link = `${page}#:~:text=some`;

      expect(await values({ title, text: `"some words"\n ${link}` })).toEqual({
        title: 'example.com',
        content: `"some words"  \n[example.com](${link})`,
        tags: [],
      });
    });

    it.each([
      ['a page', 'About https://example.com/', 'https://example.com/a'],
      ['a selection', 'About https://other.example/', 'https://example.com/a#:~:text=some'],
    ])('keeps the title of %s that has an address in it', async (_case, title, text) => {
      expect((await values({ title, text })).title).toBe(title);
    });

    it('escapes what markdown would read in a title or an address', async () => {
      const shared = { title: '[Solved] a_b *c* $& `d`', text: 'https://example.com/A_(b)' };

      const { title, content } = await values(shared);

      expect(content).toBe(
        '[\\[Solved\\] a\\_b \\*c\\* $& \\`d\\`](https://example.com/A_\\(b\\))',
      );
      expect(title).toBe('[Solved] a_b *c* $& `d`');
    });

    it.each([
      ['without a title', '', 'https://example.com/a'],
      ['inside a sentence', 'A page', 'Read https://example.com/a today'],
      ['next to another one', 'Two', 'https://example.com/a  \nhttps://example.com/b'],
      ['already in markdown', 'A page', '[here](https://example.com/a)'],
    ])('leaves a link alone %s', async (_case, title, text) => {
      expect((await values({ title, text })).content).toBe(text);
    });

    it('leaves the title empty when none was shared', async () => {
      expect(await values({ text: 'Buy milk' })).toEqual({
        title: '',
        content: 'Buy milk',
        tags: [],
      });
    });

    it('takes what came only as a title as the content', async () => {
      expect(await values({ title: 'https://example.com/a', text: '', url: '' })).toEqual({
        title: '',
        content: 'https://example.com/a',
        tags: [],
      });
    });

    it('keeps line breaks, which markdown would show as spaces', async () => {
      expect((await values({ text: 'Milk\nEggs\r\nTea\n\nBread' })).content).toBe(
        'Milk  \nEggs  \nTea\n\nBread',
      );
    });

    it('puts the title on one line and within the API’s limit', async () => {
      const { title } = await values({ title: `A\n  page ${'x'.repeat(200)}`, text: 'Text' });

      expect(title).toMatch(/^A page x+$/);
      expect(title).toHaveLength(MAX_TITLE_LENGTH);
    });

    it('is empty when nothing was shared', async () => {
      expect(await values({})).toEqual({ title: '', content: '', tags: [] });
    });
  });

  describe('files', () => {
    it('takes a markdown file as it is, titled with its name', async () => {
      const text = '# Plan\none\ntwo\n\nhttps://example.com/a';

      expect(await values({ title: 'ignored' }, { 'plan.v2.md': text })).toEqual({
        title: 'plan.v2',
        content: text,
        tags: [],
      });
      expect((await values({}, { 'PLAN.MARKDOWN': text })).content).toBe(text);
    });

    it('puts several files, and text sent with them, into one memo', async () => {
      expect(await values({ text: 'Both' }, { 'a.md': 'One', 'b.md': 'Two' })).toEqual({
        title: 'a',
        content: 'Both\n\nOne\n\nTwo',
        tags: [],
      });
    });

    it('takes only the start of a huge file, still too long to save', async () => {
      const { content } = await values({}, { 'log.txt': 'x'.repeat(1_000_000) });

      expect(content).toHaveLength(100_000);
      expect(content.length).toBeGreaterThan(MAX_CONTENT_LENGTH);
    });

    it('keeps the line breaks of a text file', async () => {
      expect(await values({}, { 'list.txt': 'Milk\nEggs' })).toEqual({
        title: 'list',
        content: 'Milk  \nEggs',
        tags: [],
      });
    });
  });
});

describe('addToDraft', () => {
  const draft: MemoValues = { title: 'Links', content: 'First\n', tags: ['web'] };
  const shared: MemoValues = { title: 'A *page*', content: 'Second', tags: [] };

  it('adds the content at the end, below its title', () => {
    expect(addToDraft(draft, shared)).toEqual({
      title: 'Links',
      content: 'First\n\nA \\*page\\*\n\nSecond',
      tags: ['web'],
    });
  });

  it('leaves out a title the content already has', () => {
    const link = { ...shared, content: '[A \\*page\\*](https://example.com/a)' };

    expect(addToDraft(draft, link).content).toBe(`First\n\n${link.content}`);
  });

  it('gives a draft without a title the shared one', () => {
    expect(addToDraft({ ...draft, title: ' ' }, shared)).toEqual({
      title: 'A *page*',
      content: 'First\n\nSecond',
      tags: ['web'],
    });
  });

  it('starts the content of a draft that has none', () => {
    expect(addToDraft({ ...draft, title: '', content: '' }, shared).content).toBe('Second');
  });

  it('adds the same share only once', () => {
    const once = addToDraft(draft, shared);

    expect(addToDraft(once, shared)).toBe(once);
    expect(addToDraft({ ...draft, content: 'Second' }, shared).content).toBe('Second');
  });

  it('adds text the draft’s last words happen to end with', () => {
    expect(addToDraft({ ...draft, content: 'The Second' }, shared).content).toMatch(
      /^The Second\n\n.*\n\nSecond$/,
    );
  });
});
