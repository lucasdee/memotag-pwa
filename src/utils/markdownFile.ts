import { formatPrice } from './format';
import { itemDetails, itemLabel, itemTotalMinor } from './items';
import { asMarkdown } from './shareTarget';
import type { ShoppingListItem } from '../api/types';

/** How a downloaded file keeps the title: as its first heading, or with the tags as YAML. */
export type MarkdownFormat = 'heading' | 'frontMatter';

/** What markdown makes a link by itself: a web or an email address. */
const ADDRESS = /((?:https?:\/\/|www\.)\S+|[\w.+-]+@\S+)/i;

/**
 * Text as markdown on one line, as an item's note may have several, which would end the item. Its
 * characters stay what they are, and addresses as they came: a backslash would become part of one.
 */
const onOneLine = (text: string) =>
  text
    .replace(/\s+/g, ' ')
    .split(ADDRESS)
    // Splitting by a group keeps what it matched, at every other place.
    .map((part, index) => (index % 2 === 1 ? part : asMarkdown(part)))
    .join('');

/** A heading. Markdown would take "#" on its own at the end as closing it, and leave it out. */
const heading = (level: '#' | '##', text: string) =>
  `${level} ${onOneLine(text)}`.replace(/ (#+)$/, ' \\$1');

/** The text of a memo's or shopping list's markdown file: its title (and tags), then `body`. */
export const markdownFile = (
  { title, tags }: { title: string; tags: string[] },
  body: string,
  format: MarkdownFormat,
) => {
  const start =
    format === 'heading'
      ? heading('#', title)
      : // YAML reads JSON's strings and arrays as they are, whatever a title has in it.
        `---\ntitle: ${JSON.stringify(title)}\ntags: ${JSON.stringify(tags)}\n---`;
  // A list may have neither a description nor items.
  return `${[start, body].filter(Boolean).join('\n\n')}\n`;
};

/** A shopping list's items as task lists, each group's under its name, as the list shows them. */
export const itemsMarkdown = (
  groups: { name: string; items: ShoppingListItem[] }[],
  currency: string,
) =>
  groups
    .map(({ name, items }) => {
      const lines = items.map((item) => {
        const cost = itemTotalMinor(item);
        const details = [
          ...itemDetails(item, currency),
          cost !== null && formatPrice(cost, currency),
        ]
          .filter(Boolean)
          .join(' · ');
        const text = details ? `${itemLabel(item)} (${details})` : itemLabel(item);
        return `- [${item.checked ? 'x' : ' '}] ${onOneLine(text)}`;
      });
      return `${heading('##', name)}\n\n${lines.join('\n')}`;
    })
    .join('\n\n');

/**
 * Saves `text` on the device as `<title>.md`. The browser itself replaces what the system doesn't
 * allow in a file's name, and shortens one that is too long.
 */
export const downloadMarkdown = (title: string, text: string) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  link.download = `${title}.md`;
  link.click();
  // Not at once: Safari reads the file only after the click has returned.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
};
