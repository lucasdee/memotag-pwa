import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { contentEditor } from './support/memos';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

/**
 * The outlined box around the content editor: the innermost element that holds both its
 * mode switch and the editor itself.
 */
const contentField = (page: Page) =>
  page
    .locator('div')
    .filter({ has: page.getByRole('group', { name: 'Editor mode' }) })
    .filter({ has: contentEditor(page) })
    .last();

type Api = Awaited<ReturnType<typeof apiAs>>;

/** Both pages with the memo form, and how to get to each: the editor needs a memo first. */
const forms = [
  { name: 'the new memo form', heading: 'New memo', url: async () => '/memos/new' },
  {
    name: 'the memo editor',
    heading: 'Edit memo',
    url: async (api: Api) => {
      const memo = await api.createMemo({ title: 'Groceries', content: 'Milk' });
      return `/memos/${memo.uuid}/edit`;
    },
  },
];

test.describe('the content editor', () => {
  for (const { name, heading, url } of forms) {
    test(`runs edge to edge on a phone and is outlined on wider screens, in ${name}`, async ({
      request,
      createUser,
      pageFor,
    }) => {
      const alice = await createUser('alice');
      const page = await pageFor(alice);
      const address = await url(await apiAs(request, alice));

      await page.setViewportSize(PHONE);
      await page.goto(address);
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
      const field = contentField(page);
      await expect(field).toHaveCSS('border-top-width', '1px');
      await expect(field).toHaveCSS('border-left-width', '0px');
      await expect(field).toHaveCSS('border-radius', '0px');
      const box = await field.boundingBox();
      expect(box?.x).toBeCloseTo(0, 0);
      expect(box?.width).toBeCloseTo(PHONE.width, 0);
      // Running to the edges must not make the page scroll sideways.
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);

      await page.setViewportSize(DESKTOP);
      await expect(field).toHaveCSS('border-left-width', '1px');
      await expect(field).toHaveCSS('border-radius', '4px');
      expect((await field.boundingBox())?.x).toBeGreaterThan(0);
    });
  }
});
