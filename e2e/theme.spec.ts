import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { contentEditor, setEditorMode, sourceLines } from './support/memos';

const WHITE = 'rgb(255, 255, 255)';
const BLACK = 'rgb(0, 0, 0)';
const DARK = 'rgb(18, 18, 18)';

const themeButton = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Theme' }).getByRole('button', { name, exact: true });

const bodyBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe('theme', () => {
  test('follows the system theme until one is picked, which is remembered', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await page.emulateMedia({ colorScheme: 'light' });

    await page.goto('/settings/local');
    await expect(themeButton(page, 'System')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => bodyBackground(page)).toBe(WHITE);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => bodyBackground(page)).toBe(DARK);

    await themeButton(page, 'Light').click();
    await expect.poll(() => bodyBackground(page)).toBe(WHITE);

    await themeButton(page, 'Extra dark').click();
    await expect.poll(() => bodyBackground(page)).toBe(BLACK);
    const card = page.locator('main .MuiPaper-root').first();
    await expect(card).toHaveCSS('background-color', BLACK);
    await expect(card).toHaveCSS('background-image', 'none');
    await expect(page.locator('header')).toHaveCSS('background-color', BLACK);

    await page.emulateMedia({ colorScheme: 'light' });
    await page.reload();
    await expect(themeButton(page, 'Extra dark')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => bodyBackground(page)).toBe(BLACK);
  });

  test('colours markdown source in each theme', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));

    for (const theme of ['Light', 'Dark', 'Extra dark']) {
      await page.goto('/settings/local');
      await themeButton(page, theme).click();
      await page.goto('/memos/new');
      await setEditorMode(page, 'Markdown');
      await contentEditor(page).click();
      // Replaces the previous round's text, which the form restores as a draft after page.goto.
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.type('# Plan');

      const heading = sourceLines(page).first().locator('span').last();
      await expect(heading).toHaveText(' Plan');
      const [text, colour] = await Promise.all([
        contentEditor(page).evaluate((element) => getComputedStyle(element).color),
        heading.evaluate((element) => getComputedStyle(element).color),
      ]);
      expect(colour, theme).not.toBe(text);
    }
  });
});
