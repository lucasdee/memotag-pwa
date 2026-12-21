import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { fillLoginForm } from './support/auth';
import { contentEditor } from './support/memos';
import { buildApp, serveApp } from './support/preview';

type Shared = { title?: string; text?: string; file?: { name: string; content: string } };

/**
 * Shares into the app as the system's share sheet does, which no test can open: posts the form
 * the built manifest's `share_target` describes. So this also checks that the manifest and the
 * service worker agree on the address and the fields.
 */
const share = (page: Page, shared: Shared) =>
  page.evaluate(async ({ title, text, file }) => {
    const { share_target: target } = await (await fetch('/manifest.webmanifest')).json();
    const form = document.createElement('form');
    form.action = target.action;
    form.method = target.method;
    form.enctype = target.enctype;
    const addField = (name: string, value: string) => {
      const field = document.createElement('textarea');
      field.name = name;
      field.value = value;
      form.append(field);
    };
    if (title) addField(target.params.title, title);
    if (text) addField(target.params.text, text);
    if (file) {
      const input = document.createElement('input');
      const transfer = new DataTransfer();
      transfer.items.add(new File([file.content], file.name, { type: 'text/markdown' }));
      input.type = 'file';
      input.name = target.params.files[0].name;
      input.files = transfer.files;
      form.append(input);
    }
    document.body.append(form);
    // After this call has returned: the navigation would cut it off.
    setTimeout(() => form.submit());
  }, shared);

test.describe('the service worker, given a share', () => {
  // A production build per run, as only a build has a service worker.
  test.slow();

  test('opens a new memo with a shared file, and with shared text', async ({
    createUser,
    page,
    errors,
  }, testInfo) => {
    const outDir = testInfo.outputPath('dist');
    await buildApp(outDir, 'share');
    const { url, stop } = await serveApp(outDir);
    try {
      // Leaving a page cancels requests it was still making, such as the session refresh.
      errors.allow(new RegExp(`request failed: \\S+ ${url}/\\S* net::ERR_ABORTED$`));
      const alice = await createUser('alice');
      const addresses: string[] = [];
      page.on('framenavigated', (frame) => addresses.push(frame.url()));
      const open = async () => {
        await page.goto(url);
        await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      };

      await test.step('a markdown file with Polish letters in its name', async () => {
        await open();
        await share(page, { file: { name: 'Zakupy żółć.md', content: '# Lista\n\n- mleko 😀' } });
        await fillLoginForm(page, alice.username, alice.password);

        await expect(page.getByRole('heading', { name: 'New memo' })).toBeVisible();
        await expect(page.getByLabel('Title')).toHaveValue('Zakupy żółć');
        await expect(contentEditor(page).getByRole('heading', { name: 'Lista' })).toBeVisible();
        await expect(contentEditor(page).getByRole('listitem')).toHaveText('mleko 😀');
      });

      await test.step('a link ending like an image, which has a cache of its own', async () => {
        // Without the first share's draft. The browser asks before leaving its unsaved form.
        await page.evaluate(() => localStorage.clear());
        page.once('dialog', (dialog) => void dialog.accept());
        await open();
        await share(page, { title: 'A photo', text: 'https://example.com/photo.jpg' });
        await fillLoginForm(page, alice.username, alice.password);

        await expect(page.getByLabel('Title')).toHaveValue('A photo');
        await expect(contentEditor(page).getByRole('link', { name: 'A photo' })).toHaveAttribute(
          'href',
          'https://example.com/photo.jpg',
        );
      });

      // Nothing shared was in an address, which the browser's history would keep, and the
      // worker's copy is gone.
      expect(addresses).toContain(`${url}/share-target`);
      expect(addresses.filter((address) => /[?#]/.test(address))).toEqual([]);
      expect(await page.evaluate(() => caches.has('share-target'))).toBe(false);
    } finally {
      stop();
    }
  });
});
