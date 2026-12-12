import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { card, gotoMemos } from './support/memos';

test.describe('the memo list loads more as you scroll', () => {
  test('shows the newest 20 memos, then the older ones at the bottom, each once', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const api = await apiAs(request, alice);
    const titles = Array.from({ length: 25 }, (_, i) => `Memo ${String(i + 1).padStart(2, '0')}`);
    // One after another, so they are created in title order.
    for (const title of titles) await api.createMemo({ title, content: 'Content' });
    const page = await pageFor(alice);

    await gotoMemos(page);
    const articles = page.getByRole('article');
    await expect(articles).toHaveCount(20);
    await expect(articles.first()).toHaveAccessibleName('Memo 25');
    await expect(card(page, 'Memo 05')).toHaveCount(0);

    await page.getByRole('button', { name: 'Load more' }).scrollIntoViewIfNeeded();

    await expect(articles).toHaveCount(25);
    await expect(articles.last()).toHaveAccessibleName('Memo 01');
    for (const title of titles) await expect(card(page, title)).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);
  });
});
