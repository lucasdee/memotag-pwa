import { cutTitle, type MemoValues } from './validation';

/** A link that is all its line holds, as sharing a page or a selection from a browser gives. */
const LINK_ON_ITS_OWN_LINE = /^[ \t]*(https?:\/\/\S+)[ \t]*$/gm;

/** A title as markdown text: brackets, emphasis and the like stay the characters they are. */
export const asMarkdown = (title: string) => title.replace(/[\\[\]*_`<~]/g, '\\$&');

/**
 * Turns the link a title belongs to into `[title](link)`. That is the only one on a line of its
 * own: one inside a sentence has its text around it, and one title can't name several links.
 */
const nameLink = (text: string, title: string) =>
  title && text.match(LINK_ON_ITS_OWN_LINE)?.length === 1
    ? text.replace(
        LINK_ON_ITS_OWN_LINE,
        // A function, as a "$&" in a title would mean something in a replacement string.
        (_line, link: string) => `[${asMarkdown(title)}](${link.replace(/[\\()]/g, '\\$&')})`,
      )
    : text;

/**
 * The title for a share. With a selection and the link to it (`#:~:text=`), which comes last,
 * Chrome on Android may send "Including link: https://example.com/", in the phone's language,
 * instead of the page's title. Such a share is titled with the site's name.
 */
const shareTitle = (title: string, content: string) => {
  const link = content.split(/\s+/).at(-1) ?? '';
  const [, address, site] = /^(https?:\/\/(?:www\.)?([^/]+)\/).*#:~:text=/.exec(link) ?? [];
  return cutTitle(address && title.includes(address) ? site : title.replace(/\s+/g, ' '));
};

/**
 * Makes single line breaks markdown's hard ones, which would otherwise show as a space. Two
 * spaces rather than a backslash, which would show at the end of a list item.
 */
const keepLineBreaks = (text: string) => text.replace(/(\S)[ \t]*\r?\n(?=[ \t]*\S)/g, '$1  \n');

/**
 * The most text taken from a share, far past what a memo holds: the form says it is too long,
 * but the editor takes seconds to open a file of a few megabytes, even on a fast computer.
 */
const MAX_SHARED_LENGTH = 100_000;

/**
 * The values of a new memo for what another app shared, given the form the browser posts for
 * it (`share_target` in vite.config.ts): a `title`, `text` and `url`, each of which may be
 * missing, and any `files`.
 */
export const shareTargetValues = async (form: FormData): Promise<MemoValues> => {
  const get = (name: string) => String(form.get(name) ?? '').trim();
  const files = form.getAll('files').filter((file) => file instanceof File);
  const texts = [get('text'), ...(await Promise.all(files.map((file) => file.text())))];
  const text = texts.filter(Boolean).join('\n\n').slice(0, MAX_SHARED_LENGTH).trim();
  const fileName = files[0]?.name;
  if (fileName) {
    // By the name, not the type: Android may send a markdown file as plain text.
    const isMarkdown = /\.(md|markdown)$/i.test(fileName);
    return {
      title: cutTitle(fileName.replace(/\.[^.]*$/, '')),
      content: isMarkdown ? text : keepLineBreaks(text),
      tags: [],
    };
  }

  // Android has no field for the link: it comes in the text, or from some apps in the title.
  const url = get('url');
  const content = text.split(/\s+/).includes(url) ? text : [text, url].filter(Boolean).join('\n\n');
  if (!content) return { title: '', content: get('title'), tags: [] };
  const title = shareTitle(get('title'), content);
  return { title, content: keepLineBreaks(nameLink(content, title)), tags: [] };
};

/** The cache, and the address in it, where the service worker keeps a share (vite.config.ts). */
const SHARE_CACHE = 'share-target';
const SHARE_KEY = '/share-target';

/** What the service worker kept of the last share, as a new memo's values; empty without one. */
export const readShare = async (): Promise<MemoValues> => {
  try {
    const kept = await (await caches.open(SHARE_CACHE)).match(SHARE_KEY);
    if (kept) return await shareTargetValues(await kept.formData());
  } catch {
    // Storage is blocked, so nothing was kept.
  }
  return { title: '', content: '', tags: [] };
};

/** Removes the kept share from the device, once a memo has it. */
export const removeShare = async () => {
  try {
    await caches.delete(SHARE_CACHE);
  } catch {
    // Nothing kept to remove.
  }
};

/**
 * A new memo's kept draft with something shared added at its end. The shared title fills an
 * empty title, or else goes above the shared content, unless that has it already. What the
 * draft already ends with isn't added again, so sharing the same thing twice doesn't repeat it.
 */
export const addToDraft = (draft: MemoValues, shared: MemoValues): MemoValues => {
  const content = draft.content.trimEnd();
  if (`\n\n${content}`.endsWith(`\n\n${shared.content}`)) return draft;
  const titled = draft.title.trim() !== '';
  const heading = asMarkdown(shared.title);
  return {
    ...draft,
    title: titled ? draft.title : shared.title,
    content: [content, titled && !shared.content.includes(heading) && heading, shared.content]
      .filter(Boolean)
      .join('\n\n'),
  };
};
