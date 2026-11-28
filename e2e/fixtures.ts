import { test as base, type BrowserContext, type Page } from '@playwright/test';
import { API_URL, deleteAccount, login, register } from './support/api';
import { makeUser, type RegisteredUser, type TestUser } from './support/users';

const APP_ORIGIN = 'http://localhost:5173';

/** A GET to the origin that the browser cancelled. */
const abortedGet = (origin: string) =>
  new RegExp(`request failed: GET ${origin}/\\S* net::ERR_ABORTED$`);

/**
 * Problems the browser reports that aren't worth a failure:
 * - a page that loads without a session asks for a refresh and gets a 401;
 * - `page.goto` cancels the GETs still running on the page it leaves, such as the favicon,
 *   or a list the page was still loading. Other cancelled requests still count.
 */
const ALWAYS_ALLOWED = [
  /POST \/auth\/refresh -> 401$/,
  abortedGet(APP_ORIGIN),
  abortedGet(API_URL),
];

/**
 * Collects what went wrong in the watched pages: console errors, uncaught exceptions,
 * failed requests and API responses of 400 and above. A test fails on any of them that it
 * didn't allow, which catches stray requests that the assertions themselves miss.
 */
export class ErrorWatcher {
  private readonly problems: string[] = [];
  private readonly allowed: RegExp[] = [...ALWAYS_ALLOWED];
  private stopped = false;

  /** Starts watching a page. `label` names it in the report, such as the user's part. */
  watch(page: Page, label: string) {
    const add = (problem: string) => {
      if (!this.stopped) this.problems.push(`[${label}] ${problem}`);
    };
    page.on('console', (message) => {
      // The browser logs every error response; the response listener reports those with their URL.
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) {
        add(`console: ${message.text()}`);
      }
    });
    page.on('pageerror', (error) => add(`page error: ${error.message}`));
    page.on('requestfailed', (request) =>
      add(`request failed: ${request.method()} ${request.url()} ${request.failure()?.errorText}`),
    );
    page.on('response', (response) => {
      if (response.url().startsWith(API_URL) && response.status() >= 400) {
        const path = response.url().slice(API_URL.length);
        add(`${response.request().method()} ${path} -> ${response.status()}`);
      }
    });
  }

  /** Allows problems the test expects, such as `/POST \/auth\/login -> 401$/` for a wrong password. */
  allow(...patterns: RegExp[]) {
    this.allowed.push(...patterns);
  }

  /** Stops collecting, before pages are closed (closing cancels their requests). */
  stop() {
    this.stopped = true;
  }

  unexpected() {
    return this.problems.filter((problem) => !this.allowed.some((re) => re.test(problem)));
  }

  report() {
    return this.problems.join('\n');
  }
}

type Fixtures = {
  /** The browser problems of this test's pages. */
  errors: ErrorWatcher;
  /** A new, unique user, not registered: for tests that register through the UI. Deleted afterwards. */
  newUser: (key: string, options?: { displayName?: string | null }) => TestUser;
  /** A new user registered through the API. Deleted afterwards. */
  createUser: (key: string, options?: { displayName?: string | null }) => Promise<RegisteredUser>;
  /**
   * A page in a browser context of its own, signed in as the user (through the API, so the
   * refresh-token cookie is set and the app restores the session on load), or signed out
   * for null. Nothing is loaded yet. `label` names it in the error report.
   */
  pageFor: (user: TestUser | null, label?: string) => Promise<Page>;
};

export const test = base.extend<Fixtures>({
  // Playwright reads a fixture's dependencies from its first parameter, so it must be a pattern.
  // eslint-disable-next-line no-empty-pattern
  errors: async ({}, use, testInfo) => {
    const errors = new ErrorWatcher();
    await use(errors);
    // Fixtures that use this one are torn down first, so every page is closed by now.
    const report = errors.report();
    if (report)
      await testInfo.attach('browser problems', { body: report, contentType: 'text/plain' });
    const unexpected = errors.unexpected();
    if (unexpected.length) {
      throw new Error(`Unexpected browser problems:\n${unexpected.join('\n')}`);
    }
  },

  page: async ({ page, errors }, use) => {
    errors.watch(page, 'page');
    await use(page);
    errors.stop();
  },

  newUser: async ({ request }, use, testInfo) => {
    const users: TestUser[] = [];
    await use((key, options) => {
      const user = makeUser(testInfo.workerIndex, key, options?.displayName);
      users.push(user);
      return user;
    });
    // Also when the test failed: the test database keeps no users behind. A user the test
    // never registered, or deleted itself, is skipped. One at a time: deleting accounts that
    // share memos at the same moment is a race no test here is about.
    for (const user of users) await deleteAccount(request, user);
  },

  createUser: async ({ request, newUser }, use) => {
    await use(async (key, options) => {
      const user = newUser(key, options);
      const { uuid } = await register(request, user);
      return { ...user, uuid };
    });
  },

  pageFor: async ({ browser, errors }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (user, label) => {
      const context = await browser.newContext();
      contexts.push(context);
      if (user && !(await login(context.request, user))) {
        throw new Error(`Could not log in ${user.username}`);
      }
      const page = await context.newPage();
      errors.watch(page, label ?? user?.username ?? 'signed out');
      return page;
    });
    errors.stop();
    await Promise.all(contexts.map((context) => context.close()));
  },
});

export { expect } from '@playwright/test';
