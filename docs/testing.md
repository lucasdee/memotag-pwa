# Testing

The unit tests (Vitest, against a fake API) and the end-to-end tests (Playwright, against the real API). The rules for writing them are in [CLAUDE.md](../CLAUDE.md#tests).

## Unit tests

Unit tests are powered by Vitest, React Testing Library and user-event. They live in `test/` folders next to the code; setup is in `src/setupTests.ts`. Requests go to an [MSW](https://mswjs.io) server (`src/test/server.ts`) whose handlers in `src/test/handlers.ts` behave like the API, so no backend is needed; override them per test with `server.use(...)`, and build the API's error responses (a code and a message) with `errorResponse`. `renderWithProviders` (`src/test/renderWithProviders.tsx`) renders with the theme provider, React Query, a router and the auth provider. jsdom has no `matchMedia`, so the system theme is light in tests unless one stubs it with `stubSystemColorScheme` (`src/test/matchMedia.ts`). jsdom can't type into the Milkdown editor, so page tests swap it for a textarea with `vi.mock(..., () => import('…/test/MarkdownEditorStub'))`; the tests in `src/components/markdown/test/` cover the real editor. Coverage must stay at 90% or more.

```bash
npm run test
npm run test:ui   # interactive UI for Vitest
```

## End-to-end tests

The tests in `e2e/` drive the app in Chromium against a real memotag-api, with [Playwright](https://playwright.dev). They catch what the MSW-backed unit tests can't: the refresh-token cookie, real API responses, and timing in a real browser.

Prerequisites:

- memotag-api checked out next to this repo (or set `API_DIR` to its folder), with `npm install` run there and its `.env` set up. Its `CORS_ORIGIN` must be `http://localhost:5173`.
- The browser, once: `npx playwright install chromium`.
- For `test:e2e:local`: Docker.
- For `e2e/email-verification.spec.ts` with `npm run test:e2e`: the mail catcher of `e2e/compose.yml` running (`docker compose -f e2e/compose.yml up -d mail`).

```bash
npm run test:e2e:local       # against a throwaway database in Docker (recommended)
npm run test:e2e             # against the database in the API's .env
npm run test:e2e:ui          # Playwright's UI mode, to run and debug single tests
npx playwright show-report   # the HTML report of the last run, with traces of failures
npm run test:e2e:cleanup     # deletes test users a stopped run left behind (see below)
```

`npm run test:e2e:local` (`scripts/e2e-local.mjs`) starts the MySQL 8.0.43 in `e2e/compose.yml`, the version the hosted databases run and the same database CI uses, and the mail catcher beside it. It applies the API's migrations, runs Playwright with the API pointed at it, and removes the database again. The data lives in memory, so every run starts from an empty database and leaves nothing behind. It takes Playwright's arguments, such as `npm run test:e2e:local -- e2e/auth.spec.ts` or `-- --ui`, and `-- --keep-db` keeps the database running for the next run. The database listens on `127.0.0.1:3307` (`E2E_DB_PORT`). The rest of the API's settings, such as the JWT secrets, still come from its `.env`.

- Playwright starts the API (`npm run dev` in `API_DIR`, with `RATE_LIMIT_ENABLED=false`, `BCRYPT_COST=4`, `PASSWORD_BREACH_CHECK=false`, so no test run sends passwords' hash prefixes to Have I Been Pwned, and the `EMAIL_SUPPORT_*` settings of the mail catcher) and this app's dev server on port 5173. With `npm run test:e2e`, it uses servers that are already running, so start an API you run yourself with these too: the per-IP limits on register and login would stop the tests, and at the API's usual [bcrypt cost](https://github.com/lucasdee/memotag-api/blob/main/docs/configuration.md#environment) every register and login takes ~200 ms of its single thread, which the workers queue behind (a run took over twice as long). `npm run test:e2e:local` always starts its own API, and stops if port 3000 is taken.
- Every test registers its own users, named `e2e_…`, through the API, and deletes them afterwards, one at a time, even when it fails. Their passwords follow from their usernames, so run the tests against a test database only.
- Only a run that is stopped halfway (Ctrl+C, a crash) leaves users behind, and only in the database of `npm run test:e2e`. `npm run test:e2e:cleanup` (`e2e/cleanup.ts`) deletes them, with their memos, through the API at `E2E_API_URL`. Start that API first, with `RATE_LIMIT_ENABLED=false`, since every user costs a login. It lists the `e2e_` users it can't sign in as, such as ones made before passwords followed from usernames, or before they changed to meet the API's password rules.
- A test also fails on browser problems its assertions don't check: console errors, uncaught exceptions, failed requests, and API responses of 400 and above. Tests allow the ones they expect with `errors.allow(...)` (see `e2e/fixtures.ts`).
- Specs that change system settings or the shopping catalog (`e2e/registration-switch.spec.ts`, `e2e/email-verification.spec.ts`, `e2e/shopping-catalog.spec.ts`, `e2e/shopping-item-categories.spec.ts`) change them for every test at once, so they run in their own Playwright project, `system-settings`, one at a time and only after all the other tests have finished. Naming such a file still runs every other test first; to run it alone, add `--no-deps` (`npm run test:e2e:local -- e2e/registration-switch.spec.ts --no-deps`), but never together with other specs. They restore the settings afterwards, even when they fail.
- Updating the app (`e2e/app-update.spec.ts`) needs a service worker, which the dev server doesn't register. The spec builds the app for production itself (`e2e/support/preview.ts`, with `e2e/support/preview.vite.config.ts`), serves the build with `vite preview` on a free port, builds a second version over it, and drives the update in two tabs. The E2E build calls the API at `/api`, which the preview forwards to `E2E_API_URL`, so the API's single `CORS_ORIGIN` still fits. Vite runs one build of a project at a time, so such specs have their own Playwright project, `app-build`, with one worker; it runs beside the others. `e2e/share-target-worker.spec.ts` is there too: no test can open the system's share menu, so it posts to the service worker the form that the built manifest's `share_target` describes.
- Emails: the API the tests start sends its emails to the mail catcher (Mailpit) of `e2e/compose.yml` and CI, never to a mailbox in the API's `.env`. `verificationEmail` (`e2e/support/mail.ts`) reads the newest code sent to an address through Mailpit's HTTP API on `127.0.0.1:8025`, and `passwordChangedEmail` the text of the newest email about a password change.
- Making an admin: only an admin can give a user a global role through the API, so the first one needs the database. `e2e/support/db.ts` sets it there directly, only ever for `e2e_` users. It also skips the API's one-minute pause between emailed codes (`endResendPause`), which the tests shouldn't wait for. It connects with the `DATABASE_*` variables that CI and `npm run test:e2e:local` set, and otherwise reads them from the API's `.env`.
- Fixtures (`e2e/fixtures.ts`): `newUser` (a unique user, for tests that register through the UI), `createUser` (registered through the API), `pageFor(user)` (a page in its own browser context, signed in through the API), and `errors`.
- CI: the `e2e` job in `.github/workflows/ci.yml` runs the suite on every push to `main` and every pull request, once the `check` job (lint, build, unit tests) has passed. It checks out memotag-api's `main` next to this repo, builds it, migrates a throwaway MySQL 8.0.43, and uploads the HTML report and traces when a test fails.
- Environment variables: `API_DIR` (default `../memotag-api`), `E2E_API_CMD` (default `npm run dev`), `E2E_API_URL` (default `http://localhost:3000`), `E2E_WORKERS` (default 2 with `npm run test:e2e`, against the database in the API's `.env`; with `npm run test:e2e:local` and in CI, Playwright's own default, half the CPU cores).
