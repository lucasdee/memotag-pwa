import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { stubBattery } from './support/battery';

const toggle = (page: Page, name: string) => page.getByRole('switch', { name });
const saver = (page: Page, name = 'Screen saver') => page.getByRole('dialog', { name });

/** Turns the screen saver on before the page loads, to start after a minute. */
const turnOn = (page: Page) =>
  page.addInitScript(() => {
    localStorage.setItem('keepScreenOn', 'on');
    localStorage.setItem('screenSaver', 'on');
    localStorage.setItem('screenSaverDelay', '1');
  });

test.describe('screen saver', () => {
  test('starts after the chosen time without activity, and closes on a click', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await page.clock.install();
    await page.goto('/settings/local');
    await expect(toggle(page, 'Screen saver')).toBeDisabled();

    await toggle(page, 'Keep the screen on').click();
    await toggle(page, 'Screen saver').click();
    await page.getByRole('combobox', { name: 'Start after' }).click();
    await page.getByRole('option', { name: '2 minutes' }).click();
    await expect(page.getByRole('listbox')).toBeHidden();

    await page.clock.fastForward('01:30');
    await expect(saver(page)).toHaveCount(0);
    // Any activity, such as moving the mouse, starts the time over.
    await page.mouse.move(5, 5);
    await page.clock.fastForward('01:30');
    await expect(saver(page)).toHaveCount(0);
    await page.clock.fastForward('00:31');
    await expect(saver(page)).toBeVisible();
    await expect(saver(page).locator('time')).toHaveText(/^\d{1,2}:\d{2}/);

    // Right above a switch: the click must not reach it.
    const box = (await toggle(page, 'Keep the screen on').boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(saver(page)).toHaveCount(0);
    await expect(toggle(page, 'Keep the screen on')).toBeChecked();
    await expect(toggle(page, 'Screen saver')).toBeChecked();
  });

  test('covers an open dialog, which a key closing the screen saver leaves open', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await turnOn(page);
    await page.clock.install();
    await page.goto('/settings/local');
    await page.getByRole('button', { name: 'Log out' }).click();
    const dialog = page.getByRole('dialog', { name: 'Do you want to log out?' });
    await expect(dialog).toBeVisible();

    await page.clock.fastForward('01:01');
    // Not by role: the open dialog hides the rest of the page from assistive technology.
    const cover = page.locator('[aria-label="Screen saver"]');
    await expect(cover).toBeVisible();
    // Every corner and the centre, where the dialog is.
    const covered = await cover.evaluate((element) => {
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      const points = [
        [1, 1],
        [width - 2, 1],
        [1, height - 2],
        [width - 2, height - 2],
        [width / 2, height / 2],
      ];
      return (
        width === window.innerWidth &&
        points.every(([x, y]) => element.contains(document.elementFromPoint(x, y)))
      );
    });
    expect(covered).toBe(true);

    await page.keyboard.press('Escape');
    await expect(cover).toHaveCount(0);
    await expect(dialog).toBeVisible();
  });

  test('bounces the logo, counting corner hits and bounces, and keeping the best scores', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.clock.install();
    await page.goto('/settings/local');
    const count = saver(page).getByRole('img', { name: /corner/ });
    const bounces = saver(page).getByText(/^Bounces:/);
    const logo = saver(page).getByRole('img', { name: 'Memotag' });
    /**
     * Opens Preview with the logo heading up and to the left at 45°, `left` and `top` pixels
     * from those edges: it is a quarter of the window's shorter side.
     */
    const preview = async (left: number, top: number) => {
      await page.evaluate(
        ([left, top]) => {
          const size = Math.min(innerWidth, innerHeight) / 4;
          const random = [0.5, 0.2, 0.2, left / (innerWidth - size), top / (innerHeight - size)];
          // Over and over: the dev server's StrictMode starts the logo twice.
          let calls = 0;
          Math.random = () => random[calls++ % random.length];
        },
        [left, top],
      );
      await page.getByRole('button', { name: 'Preview' }).click();
      await expect(logo).toHaveAttribute('src', '/logo512.png');
    };

    await toggle(page, 'Bouncing logo').click();
    await expect(toggle(page, 'Show the best scores')).toBeChecked();
    await preview(100, 100);
    await expect(count).toHaveAccessibleName('0 corner hits, 0 bounces');
    await expect(bounces).toHaveText('Bounces: 0');
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    const { width, height } = (await logo.boundingBox())!;
    expect(width).toBeCloseTo(180);
    expect(height).toBeCloseTo(180);

    // 100 px at 15% of 720 a second, at 45°, takes about 1.3 s.
    await page.clock.runFor(2000);
    await expect(count).toHaveAccessibleName('1 corner hit, 0 bounces since the last one');
    await expect(saver(page).getByText('Best: 1')).toBeVisible();
    // Bounced off the corner, and still on the screen.
    const box = (await logo.boundingBox())!;
    expect(box.x).toBeGreaterThan(0);
    expect(box.y).toBeGreaterThan(0);
    await saver(page).click();

    // The best score stays for the next screen saver. This time the logo bounces off the top
    // 540 px from the left, then hits the bottom left corner, about 7.1 s later.
    await preview(640, 100);
    await expect(saver(page).getByText('Best: 1')).toBeVisible();
    await page.clock.runFor(2000);
    await expect(count).toHaveAccessibleName('0 corner hits, 1 bounce');
    await expect(bounces).toHaveText('Bounces: 1');
    await page.clock.runFor(7000);
    await expect(count).toHaveAccessibleName('1 corner hit, 0 bounces since the last one');
    await expect(bounces).toHaveText('Bounces: 0');
    await saver(page).click();

    // In a window twice as wide as high, the logo goes from a corner off the bottom into the
    // next corner: the fewest bounces between two corner hits is then 1. Corner hits are
    // announced to screen readers, and once turned on, said out loud: recorded here instead.
    await toggle(page, 'Read out corner hits').click();
    await page.evaluate(() => {
      speechSynthesis.speak = ({ lang, text }) =>
        document.body.setAttribute('data-said', `${lang}: ${text}`);
    });
    await page.setViewportSize({ width: 700, height: 400 });
    await preview(100, 100);
    await page.clock.runFor(17_000);
    await expect(saver(page).getByText('Fewest: 1')).toBeVisible();
    await expect(saver(page).getByRole('status')).toHaveText('2 corner hits, 1 bounce before it');
    await expect(page.locator('body')).toHaveAttribute(
      'data-said',
      'en-US: 2 corner hits, 1 bounce before it',
    );
    await saver(page).click();

    // Exact hits have best scores of their own.
    await toggle(page, 'Count only exact corner hits').click();
    await preview(100, 103);
    await page.clock.runFor(3000);
    await expect(count).toHaveAccessibleName('0 corner hits, 2 bounces');
    await expect(saver(page).getByText('Best: 0')).toBeVisible();
    await expect(saver(page).getByText(/Fewest/)).toHaveCount(0);
  });

  for (const { locale, preview, name, brightness } of [
    { locale: 'en-US', preview: 'Preview', name: 'Screen saver', brightness: 'Brightness' },
    { locale: 'pl-PL', preview: 'Podgląd', name: 'Wygaszacz ekranu', brightness: 'Jasność' },
  ]) {
    test.describe(`in ${locale}`, () => {
      test.use({ locale });

      test('previews while off, as bright as chosen, and moves every minute within the margins', async ({
        createUser,
        pageFor,
      }) => {
        const page = await pageFor(await createUser('alice'));
        await stubBattery(page);
        // Without the transition, so a spot can be measured at once.
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.clock.install();
        await page.goto('/settings/local');
        // From 60% to 80%, while the screen saver is off.
        const slider = page.getByRole('slider', { name: brightness });
        await slider.focus();
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowRight');
        await expect(slider).toHaveAttribute('aria-valuetext', '80%');
        await page.getByRole('button', { name: preview }).click();
        const content = saver(page, name).locator('.MuiStack-root');
        await expect(content).toHaveCSS('opacity', '0.8');
        // With its sign: the clock may show 42 too.
        await expect(content.getByText('42%')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        // The extremes, alternately: the content then moves as far as it ever does, between the
        // corners at the bottom left and the top right.
        await page.evaluate(() => {
          let calls = 0;
          Math.random = () => (calls++ % 2 ? 0.99999 : 0);
        });
        const spot = () => content.evaluate((element) => element.style.transform);

        for (const size of [
          { width: 360, height: 740 },
          { width: 740, height: 360 },
          { width: 1280, height: 720 },
        ]) {
          await test.step(`${size.width} × ${size.height}`, async () => {
            await page.setViewportSize(size);
            let before = (await content.boundingBox())!;
            for (let minute = 0; minute < 2; minute++) {
              const from = await spot();
              await page.clock.fastForward('01:00');
              await expect.poll(spot).not.toBe(from);
              const box = (await content.boundingBox())!;
              expect(box.x).toBeGreaterThanOrEqual(16);
              expect(box.y).toBeGreaterThanOrEqual(16);
              expect(box.x + box.width).toBeLessThanOrEqual(size.width - 16);
              expect(box.y + box.height).toBeLessThanOrEqual(size.height - 16);
              // Both ways at once.
              expect(box.x).not.toBe(before.x);
              expect(box.y).not.toBe(before.y);
              before = box;
            }
          });
        }
      });
    });
  }
});
