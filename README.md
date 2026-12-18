# memotag-pwa

Memotag, a React + TypeScript + Vite PWA with Material UI, the frontend of [memotag-api](https://github.com/lucasdee/memotag-api): users register, log in, and create, share and tag memos and shopping lists.

Author: lucasdee

## Quick start

Prerequisites: Node.js 26 and npm.

Install dependencies and start the dev server:

```bash
npm install
cp .env.example .env   # optional: the API URL defaults to http://localhost:3000
npm run dev
```

The app talks to a running memotag-api (see [Connecting to the API](#connecting-to-the-api)).

Build and preview production output:

```bash
npm run build
npm run preview
```

Run tests and coverage:

```bash
npm run test
npm run test:coverage
```

Lint and check the formatting, or fix what can be fixed:

```bash
npm run lint
npm run format:check
npm run lint:fix
npm run format
```

Check the translations, and regenerate their key types after changing `src/i18n/locales/en/translation.json` (how texts and languages work, and how to add them: [docs/i18n.md](docs/i18n.md)):

```bash
npm run i18n:check
npm run i18n:types
```

## Features

- Home screen, registration, login, and a Settings page, where signing in lands (a Profile tab, the first, with your account, your display name and the currency of the shopping lists you create, USD for a new account, which you change there, and Delete account; a Local tab for this device's settings, ending with the version the app runs: the commit it was built from and the commit's date; and a System tab for settings that apply to everyone), with routes only signed-in users can open. Signed-in pages have an app bar with the Memotag logo (`public/logo.svg`), dark in every theme so the logo reads on it. On phones and tablets held upright (screens narrower than 900 px) the app bar's links and Log out are in a menu
- English and Polish, picked on the Settings page's Local tab: System (the default) follows the browser's languages, in Polish if it prefers Polish and in English otherwise, also when they change while the app is open; English and Polski fix the language. The choice is remembered on the device (in `localStorage`). Dates are written in the app's language, as the browser writes it (British or American English), and MUI's own texts (an Autocomplete's Clear, an Alert's Close) follow the language too. The API's errors are worded from their codes; its field messages for invalid input (422) stay in English, though the app's own checks catch nearly all of them first
- Date, time and battery in the app bar (at its right end, after Log out; on phones left of the menu button), each turned on with a switch on the Settings page's Local tab (both off by default) and remembered on the device (in `localStorage`): the date and time ("13 Dec, 14:05", in the app's language) update every minute; the battery level, shown on phones and tablets only (touch screens, held either way) above the date and time, is an MUI battery icon for the charge (charging icons while charging, an alert below 20%) and the percentage. The battery comes from the Battery Status API, which only Chromium-based browsers have; elsewhere its switch is greyed out and says why
- Keeping the screen on: a switch on the Settings page's Local tab (off by default, remembered on the device in `localStorage`) stops the screen from turning off and the device from going to sleep while a signed-in page is open and in view. It uses the Screen Wake Lock API (Chromium, Safari 16.4+, Firefox 126+, on HTTPS or `localhost`); the browser lets the lock go when the page is hidden, and the app takes it again on return. The browser may still refuse it, in battery saver for example, and then the screen sleeps as usual. Where the API is missing, the switch is greyed out and says why
- Themes, picked on the Settings page's Local tab: System (the browser's light or dark, and the default; it follows the system when that changes), Light, Dark and Extra dark (pure black for OLED screens, with surfaces set apart by thin borders instead of a lighter tint). The choice is remembered on the device (in `localStorage`), and `index.html` applies it before the app loads, so a dark theme doesn't flash white
- Turning registration off: on the Settings page's System tab, users whose global role is ADMIN can switch off "Allow new users to register". Everyone else sees the switch greyed out. While registration is off, the Register button on the home screen and the link on the login page are greyed out (not hidden) with a note saying registration is turned off, and the register page greys out its form; existing users still log in. The setting is read from the API's `GET /settings`, which needs no login; if it can't be read, registering is offered and the API decides. A registration the API refuses because it was turned off meanwhile greys out the form and keeps what was typed
- Global roles: below the System tab's settings, users whose global role is ADMIN see Roles, the users whose global role is MOD or ADMIN (themselves included), each with a picker to give them another role (USER, MOD or ADMIN). Find a user searches every user by username or display name, ignoring case and accents, and lists the first 20 matches. Changing your own role asks first, and then the admin-only settings and Roles go away at once; the API refuses to change the role of the only ADMIN, and the page says so. Others don't see Roles at all
- Shopping catalog, on the Settings page's Categories and Products tabs (they scroll on phones): the categories shopping lists group products by, in an order like the aisles of a shop, and the products everyone can pick, each with the category it goes in by default and the unit its items start with (pieces unless set). Everyone sees them; users whose global role is MOD or ADMIN add, rename and delete categories and put them in order, by dragging a category's handle (with a mouse, a finger, or the keyboard: Space, the arrow keys, Space, with each step announced to screen readers in the app's language) or with its up and down buttons, and add, change and delete products. A new order shows at once and is saved; if someone added or deleted a category meanwhile, the page says so and shows the categories as they are now. Products are searched by name, ignoring case and accents, and the first 40 shown. Names already taken, ignoring case and accents, are shown at the name field
- Account deletion from Settings > Profile, after confirming with your password: it deletes the memos and shopping lists you wrote, the assignments you made, and your access to memos and lists shared with you, then signs you out
- Memos: list the memos assigned to you, newest first, each showing when it was created and by whom ("You" for your own) (the list loads 20 at a time and loads more as you scroll to the bottom, or with Load more), search them above the list (by title, in a field always shown, from 2 characters on, ignoring case and accents, with the matching titles suggested as you type; by tags, in the Filter by tags panel, picked from your tags with how many memos carry each; and whether a memo needs all the tags or any of them; the search is kept in the address, so Back and reloads keep it), create memos (a new memo opens once created, in place of the form, so Back returns to where you came from), make a copy of any memo shared with you (Make a copy, on its card and its page, opens a new memo with its title, as "… (copy)", content and tags; the copy counts as unsaved changes until it is created), open a memo from its title (or "Read more" on a card whose content is cut off) to read it in full on its own page, open its editor (`/memos/<uuid>/edit`) to change its title, content and tags, delete memos (after confirming, from their card or page), and assign memos to other users (searched by name). Each memo's page shows the same details as its card and, once the memo has been edited, when and by whom it was last modified (the editor leaves these details out), who it is shared with, with their role and who assigned them, and let you remove assignees (after confirming) or leave the memo. What you can do with a memo depends on whether you wrote it and on your role on it: its author can edit and delete it, its ADMINs can edit and delete it, assign any role and remove anyone, its MODs can edit it, assign USERs and remove USERs, its USERs can read it, and are sent from the editor's address to the memo's page. Anyone can leave a memo except its author, who can't be removed, and anyone can remove assignments they made if their role is at least as high as the assignee's
- Shopping lists, from the app bar's Shopping link (`/shopping-lists`): each has a title, an optional description in markdown and tags, and is shared like a memo, with the same roles and rules (its author and ADMINs edit and delete it, MODs edit it and assign USERs, USERs read it; anyone but the author can leave it). The lists page shows the lists assigned to you, newest first, 20 at a time with Load more, each with how many of its items are checked ("3 of 10 checked"), or Completed once all are; it is searched like the memo list, by title or the name of an item on the list, and by tags, kept in the address. A list opens on its own page, with who it is shared with, and its editor (`/shopping-lists/<uuid>/edit`) works like a memo's: it asks before leaving with unsaved changes, keeps them as a draft, and offers the same choices when the list changed meanwhile or can't be saved to any more (saving as a new list)
- Shopping list items, on a list's page: everyone the list is shared with checks items off (a check shows at once; checked items sink to the bottom and say who checked them, if someone else did), and its author, MODs and ADMINs add, edit, move and delete them. The Add an item field suggests the products whose name contains what is typed (everyone's and your own, with their category, marked "On the list" when they are), and adds a product with its category and unit, the name typed on its own (Enter), or the name saved to My products first. Each item's menu edits its name, quantity (a number with up to 2 decimals) and unit (pieces, kg, l, packs or metres), price per unit, note and category, moves it to a category, or deletes it; the dialog shows what the item costs as you type. An item costs its quantity times its unit price, rounded half up to the grosz, and shows it beside its name, with its quantity and unit price below. Items are grouped by category, in the categories' order with those without one last, and an editor can drag an item by its handle into another category's group; a switch shows them in one list instead, remembered on the device (in `localStorage`). The list shows how many items are checked, what the priced ones cost together (once some are checked, also what is in the cart and what is left) and how many have no price, in the list's own currency: its author's default when it was made, which its author, MODs and ADMINs change in the Currency field above the items while no item has a price (prices are kept in the currency's smallest unit, so after that it is locked). Currencies are picked from those the browser knows, found by code or by name in the app's language. The lists page shows each list's total on its card. An open list refetches its items every 15 seconds, so what others add or check shows up without reloading
- My products (`/shopping-lists/products`, linked from the shopping lists): your own products, which only you can pick for your lists, each with the category it goes in by default and the unit its items start with; added, changed and deleted there or from a list's Add an item field
- Unsaved changes: leaving the new-memo page or a memo's editor with changes that aren't saved (by Cancel, a link, or the browser's Back and Forward) asks first whether to keep editing or discard them; reloading or closing the tab gets the browser's own prompt, and Log out asks too ("Discard and log out"). Saving doesn't ask
- Autosaved drafts: while a memo form (new or edit) has unsaved changes, they are kept on the device as you type, in `localStorage`, per user and memo. They survive a reload, a closed tab or an expired session: the next time the form opens (after logging in again, if the session ended), it starts from them, says so, and offers "Discard them" (which, for a copy, starts over from the copy). Saving, discarding or undoing the changes, or leaving the form within the app, removes the draft; logging out or deleting the account removes all of the user's drafts from the device
- Edits of a memo someone changed meanwhile: an edit is saved with the memo's version it was made to, and the API refuses it (409) if the memo has another version by now. The form then keeps the changes and offers "Save mine anyway" (saving them over the newest version), "Load their version" (dropping them) or "Save as a new memo" (keeping both; the new memo is titled "… (copy)", shortened if needed to stay within 128 characters). It says the same before saving when a refetch shows a newer version, or when a restored draft was made to an older one
- A memo that fails to refresh stays on screen with a warning (and Retry), so an open edit isn't lost
- Changes that can't be saved to their memo any more (it was deleted or unshared, or the user's role no longer allows editing it) stay in the form with saving disabled, and can be saved as a new memo instead. The same goes for a kept draft of such a memo; only someone without changes is sent to the memo's page
- Memo content in markdown (CommonMark with GitHub's tables, strikethrough and task lists), written and shown with [Milkdown](https://milkdown.dev): the editor has a formatting toolbar and markdown shortcuts (`# `, `- `, `**bold**`, Ctrl+B) and, on phones, runs from one edge of the screen to the other, and memo cards show a preview of the first lines, faded out with a "Read more" link when there is more. The editor can switch to the markdown source, shown with line numbers and syntax colours in [CodeMirror](https://codemirror.net), which keep a contrast of at least 4.5:1 for text and 3:1 for the dimmed markup and line numbers in every theme; the last mode chosen is remembered on the device, and can also be set on the Settings page's Local tab. Milkdown loads in its own chunk the first time a memo is shown, and CodeMirror in another the first time the markdown source is opened
- An Install App button at the bottom right, in the theme's colours, once the browser offers to install the app (Chromium-based browsers; elsewhere the browser's menu installs it), an offline notice shown over the current page, which keeps the page and any unsaved changes, and a notice when a new version of the app is installing, then asking to reload now or later instead of reloading by itself

## Connecting to the API

- `VITE_API_URL` (in `.env`, see `.env.example`) is the API's base URL. It defaults to `http://localhost:3000`.
- The API's `CORS_ORIGIN` must be this app's origin: `http://localhost:5173` for `npm run dev`.
- Sessions use a short-lived access token, kept in memory only, and a refresh-token cookie (`HttpOnly`, `SameSite=Strict`, path `/auth`) set by the API. The cookie is only sent when the app and the API are on the same site: use the same host name for both (`localhost`, not `127.0.0.1`), and in production put the API on a subdomain of the app's domain (see [Deploying](#deploying)).
- `src/api/session.ts` refreshes the access token before it expires, or when a request gets a 401, and retries that request once. Refreshes are shared within a tab and serialized across tabs with a Web Lock, because the API rotates the refresh token on every use. A reload restores the session from the cookie.
- API responses are never cached by the service worker.

### API types

The request and response types in `src/api/types.ts` come from `src/api/generated/api.ts`, a copy of the backend's committed `generated/api.ts` (generated from its OpenAPI spec). Don't edit it. After the backend API changes, copy it again and commit the result:

```bash
npm run types:sync                              # from ../memotag-api
API_TYPES_SRC=/path/to/api.ts npm run types:sync # from another checkout
```

## PWA details

- Service worker registration and updates: `src/components/UpdatePrompt.tsx` (uses `virtual:pwa-register/react`, with `registerType: 'prompt'`). A new version is never forced on the user: while it installs, a notice says so (at the bottom left; on phones and tablets, below 900 px, at the top, where it can't cover the offline notice or the install button), and once it is installed the user picks Reload (the new version takes over and the page reloads) or Later (the running version stays; the new one takes over once every window of the app is closed). On phones, below 600 px, the two buttons sit under the message, so the message keeps the full width. A Reload in another tab asks in this one too rather than reloading it. Besides the browser's check on every load, the app checks for a new version every hour while it is open and online.
- Install prompt: `src/components/InstallPrompt.tsx` keeps the browser's own banner away on `beforeinstallprompt` and shows an MUI button instead, which opens the browser's install prompt once.
- Offline notice: `src/hooks/useOnlineStatus.ts` follows the browser's `online`/`offline` events, and `App.tsx` shows `src/components/Offline.tsx` over the page while offline. The page stays mounted, so unsaved changes (such as an open memo edit) survive the connection dropping; saving while offline shows a "Cannot reach the server" error and keeps the form.
- Icons & manifest: `public/logo192.png`, `public/logo512.png`, and the PWA manifest are configured in `vite.config.ts` (via `VitePWA`). `public/favicon.ico` (16, 32 and 48 px) and `public/apple-touch-icon.png` (180 px, on white) are made from `public/logo512.png` and linked from `index.html`.

Open DevTools → Application to inspect the registered service worker and cached resources.

## Deploying

The app is a static site: `npm run build` writes it to `dist/`. On hosting with Apache or LiteSpeed (typical shared hosting with Node support), deploy the API as its own Node app on a subdomain:

| Part | Address (example)       | What runs there                                    |
| ---- | ----------------------- | -------------------------------------------------- |
| App  | `https://myapp.com`     | the contents of `dist/`, in the domain's web root  |
| API  | `https://api.myapp.com` | memotag-api, as a Node app                         |

1. API: set `NODE_ENV=production` (the refresh cookie is then `Secure`, so both need HTTPS) and `CORS_ORIGIN=https://myapp.com`.
2. App: build with the API's address, e.g. `VITE_API_URL=https://api.myapp.com` in `.env.production.local`. It is built into the code, so changing it needs a new build. Upload the contents of `dist/`, including the hidden `.htaccess`.

The two are different hosts of one site, so the browser still sends the refresh-token cookie (`SameSite=Strict`). The API must be on a subdomain of the app's domain: on another domain the cookie isn't sent and sessions don't last.

`dist/.htaccess` (copied from `public/.htaccess`) needs `mod_rewrite` and `AllowOverride FileInfo`, both usual on shared hosting:

- Page URLs such as `/memos/<uuid>` exist only in the app, so any path that isn't a file answers with `index.html` and the router shows the page: links, reloads and shared links all work. A missing file in `assets/` stays a 404.
- `index.html` and `sw.js` are sent with `Cache-Control: no-cache`, so browsers check them on every visit and a new release reaches users. The files in `assets/` have a hash in their names and can be cached.

The app must be at the root of its domain: under a subfolder it would also need Vite's `base` and the router's `basename`.

### Automatic deployment

`.github/workflows/deploy.yml` deploys `main` to two GitHub Environments, `test` and `production`. It starts after every successful CI run of a push to `main`, deploys to `test`, and then, after approval in the `production` environment, to production. Each deployment (`deploy-environment.yml`) builds with the environment's `VITE_API_URL` and uploads `dist/` over explicit FTPS in an order that never serves a page whose files are missing: `assets/` first, without deleting older files that open tabs may still load, then the other files, `index.html`, and `sw.js` last. It then checks that the server returns the `index.html` and `sw.js` just built, every asset `index.html` loads, and `index.html` for a page URL. Finally it deletes the hashed files (`assets/` and `workbox-*.js`) that none of the last three releases loads. Each release records its files in a list in `.releases/` on the server; nothing is deleted until three releases are recorded.

To redeploy or roll back, run the workflow by hand (Actions → Deploy → Run workflow) with the commit to deploy; it must be on `main`. Deploy API changes first: the app's production deployment should follow the API release it needs.

## Project structure (key files)

- `package.json` — scripts and dependencies
- `vite.config.ts` — plugin and PWA configuration
- `tsconfig.json` — TypeScript project references, which `tsc -b` checks: `tsconfig.app.json` (`src/`), `tsconfig.node.json` (`vite.config.ts`, `i18next.config.ts`) and `tsconfig.e2e.json` (`e2e/`, `playwright.config.ts`), which share `tsconfig.base.json`
- `index.html` — app entry, with a script that applies the stored theme before the app loads
- `src/main.tsx` — app bootstrap (texts, theme, React Query, a data router so pages can block navigation, auth)
- `src/i18n/` — the app's texts and languages: the i18next instance (`i18n.ts`), one catalog per language (`locales/<language>/translation.json`), the language preference (`languagePreference.ts`, `useLanguagePreference.ts`), and the key types generated from the English catalog (`generated/`); `i18next.config.ts` configures `i18next-cli`, which `npm run i18n:check` runs
- `src/App.tsx` — routes
- `src/hooks/useUnsavedChangesGuard.ts`, `src/components/UnsavedChangesDialog.tsx` — asking before leaving a form with unsaved changes; `src/hooks/unsavedChangesContext.ts` lets the app bar's Log out ask too; `src/utils/memoDrafts.ts` keeps the memo and list forms' unsaved changes as drafts
- `src/api/` — API client, session handling and generated types
- `src/theme/` — the theme preference (`ThemePreferenceProvider`, `useThemePreference`), stored in `localStorage`, and the MUI themes it picks from (`createAppTheme`)
- `src/components/OptionSwitch.tsx`, `src/components/LanguageSwitch.tsx`, `src/components/ThemeSwitch.tsx` — the switches on the Settings page's Local tab (language, theme and editor mode), each with its label and help text
- `src/components/TopBarStatus.tsx`, `src/components/batteryIcon.ts`, `src/hooks/useBatteryLevel.ts` — the app bar's date, time and battery level; `src/hooks/useStoredFlag.ts` keeps their on/off switches on the device, shared by the Settings page and the app bar
- `src/hooks/useWakeLock.ts` — keeps the screen on while signed-in pages are visible (Screen Wake Lock API), when turned on in Settings > Local
- `src/utils/storage.ts` — `localStorage` access that keeps working when storage is blocked or full
- `src/auth/` — auth state (`AuthProvider`, `useAuth`) and route guards
- `src/pages/` — home, login, register, settings (with its Profile, Local, System, Categories and Products tabs), memo list, new memo, memo (read-only) and memo editor pages, and the same four for shopping lists
- `src/components/memos/` — memo card, the Edit, Assign and Delete buttons (`MemoActions`), tag input, and the delete dialog
- `src/components/shoppingLists/` — shopping list card and delete dialog, and a list's items: the section (`ListItems`, with the drag between categories), each item (`ItemRow`), the add field (`ItemPicker`), the edit dialog (`ItemDialog`) and the unit picker (`UnitSelect`, also in the product dialog)
- `src/components/shared/` — what memos and shopping lists share: the form (`SharedForm`), the loader that keeps an item on screen when a refetch fails (`SharedLoader`), the list search (`SharedSearch`), the assignee list, user search, and the assign and remove-assignee dialogs; each keeps the texts that name the kind of item in small maps by `SharedKind` (`hooks/useSharing.ts`)
- `src/components/ConfirmDialog.tsx` — the dialog that asks before something that can't be undone (deleting a memo or the account, removing an assignee, discarding changes)
- `src/components/markdown/` — the markdown editor and viewer for memo content (Milkdown, and CodeMirror for the markdown source, both loaded lazily)
- `src/hooks/useMemos.ts`, `src/hooks/useShoppingLists.ts`, `src/hooks/useUserSearch.ts` — React Query hooks for memos, shopping lists, their tags and users; `src/hooks/useSearchInUrl.ts` keeps a list's search in the address
- `src/hooks/useSystemSettings.ts` — the system settings (`useRegistrationEnabled` for the pages shown before logging in)
- `src/components/GlobalRoles.tsx`, `src/hooks/useGlobalRoles.ts` — the System tab's Roles, where admins give users global roles
- `src/pages/CategorySettingsPage.tsx`, `src/pages/ProductSettingsPage.tsx`, `src/pages/MyProductsPage.tsx`, `src/components/catalog/`, `src/hooks/useCatalog.ts` — the shopping catalog: categories (ordered with dnd-kit), and products, everyone's and each user's own (`ProductCatalog` shows either)
- `src/utils/permissions.ts` — what each role on a memo or shopping list allows
- `src/utils/validation.ts` — form and tag checks mirroring the API's rules
- `src/utils/items.ts` — item units and their texts, and what items and lists cost, rounded as the API rounds it
- `src/components/CurrencyPicker.tsx` — the currency field of the Profile tab and of a list's page
- `src/components/InstallPrompt.tsx` — custom PWA install UI
- `src/components/UpdatePrompt.tsx` — service worker registration, and the notices about a new version (installing, then Reload or Later)
- `src/components/Offline.tsx` — offline notice, shown over the page
- `src/hooks/useOnlineStatus.ts` — online/offline hook
- `e2e/`, `playwright.config.ts` — end-to-end tests with Playwright; `scripts/e2e-local.mjs` runs them against a database in Docker
- `public/` — static assets and PWA icons; `public/.htaccess` — Apache/LiteSpeed settings for the built app (see [Deploying](#deploying))

## Testing

Unit tests are powered by Vitest, React Testing Library and user-event. They live in `test/` folders next to the code; setup is in `src/setupTests.ts`. Requests go to an [MSW](https://mswjs.io) server (`src/test/server.ts`) whose handlers in `src/test/handlers.ts` behave like the API, so no backend is needed; override them per test with `server.use(...)`, and build the API's error responses (a code and a message) with `errorResponse`. `renderWithProviders` (`src/test/renderWithProviders.tsx`) renders with the theme provider, React Query, a router and the auth provider. jsdom has no `matchMedia`, so the system theme is light in tests unless one stubs it with `stubSystemColorScheme` (`src/test/matchMedia.ts`). jsdom can't type into the Milkdown editor, so page tests swap it for a textarea with `vi.mock(..., () => import('…/test/MarkdownEditorStub'))`; the tests in `src/components/markdown/test/` cover the real editor. Coverage must stay at 90% or more.

```bash
npm run test
npm run test:ui   # interactive UI for Vitest
```

### End-to-end tests

The tests in `e2e/` drive the app in Chromium against a real memotag-api, with [Playwright](https://playwright.dev). They catch what the MSW-backed unit tests can't: the refresh-token cookie, real API responses, and timing in a real browser.

Prerequisites:

- memotag-api checked out next to this repo (or set `API_DIR` to its folder), with `npm install` run there and its `.env` set up. Its `CORS_ORIGIN` must be `http://localhost:5173`.
- The browser, once: `npx playwright install chromium`.
- For `test:e2e:local`: Docker.

```bash
npm run test:e2e:local       # against a throwaway database in Docker (recommended)
npm run test:e2e             # against the database in the API's .env
npm run test:e2e:ui          # Playwright's UI mode, to run and debug single tests
npx playwright show-report   # the HTML report of the last run, with traces of failures
npm run test:e2e:cleanup     # deletes test users a stopped run left behind (see below)
```

`npm run test:e2e:local` (`scripts/e2e-local.mjs`) starts the MariaDB in `e2e/compose.yml`, the same database CI uses. It applies the API's migrations, runs Playwright with the API pointed at it, and removes the database again. The data lives in memory, so every run starts from an empty database and leaves nothing behind. It takes Playwright's arguments, such as `npm run test:e2e:local -- e2e/auth.spec.ts` or `-- --ui`, and `-- --keep-db` keeps the database running for the next run. The database listens on `127.0.0.1:3307` (`E2E_DB_PORT`). The rest of the API's settings, such as the JWT secrets, still come from its `.env`.

- Playwright starts the API (`npm run dev` in `API_DIR`, with `RATE_LIMIT_ENABLED=false`) and this app's dev server on port 5173. With `npm run test:e2e`, it uses servers that are already running, so start an API you run yourself with `RATE_LIMIT_ENABLED=false`, or the per-IP limits on register and login stop the tests. `npm run test:e2e:local` always starts its own API, and stops if port 3000 is taken.
- Every test registers its own users, named `e2e_…`, through the API, and deletes them afterwards, one at a time, even when it fails. Their passwords follow from their usernames, so run the tests against a test database only.
- Only a run that is stopped halfway (Ctrl+C, a crash) leaves users behind, and only in the database of `npm run test:e2e`. `npm run test:e2e:cleanup` (`e2e/cleanup.ts`) deletes them, with their memos, through the API at `E2E_API_URL`. Start that API first, with `RATE_LIMIT_ENABLED=false`, since every user costs a login. It lists the `e2e_` users it can't sign in as, such as ones made before passwords followed from usernames.
- A test also fails on browser problems its assertions don't check: console errors, uncaught exceptions, failed requests, and API responses of 400 and above. Tests allow the ones they expect with `errors.allow(...)` (see `e2e/fixtures.ts`).
- Specs that change system settings or the shopping catalog (`e2e/registration-switch.spec.ts`, `e2e/shopping-catalog.spec.ts`, `e2e/shopping-item-categories.spec.ts`) change them for every test at once, so they run in their own Playwright project, `system-settings`, one at a time and only after all the other tests have finished. Naming such a file still runs every other test first; to run it alone, add `--no-deps` (`npm run test:e2e:local -- e2e/registration-switch.spec.ts --no-deps`), but never together with other specs. They restore the settings afterwards, even when they fail.
- Updating the app (`e2e/app-update.spec.ts`) needs a service worker, which the dev server doesn't register. The spec builds the app for production itself (`e2e/support/preview.ts`, with `e2e/support/preview.vite.config.ts`), serves the build with `vite preview` on a free port, builds a second version over it, and drives the update in two tabs. The E2E build calls the API at `/api`, which the preview forwards to `E2E_API_URL`, so the API's single `CORS_ORIGIN` still fits. Vite runs one build of a project at a time, so such specs have their own Playwright project, `app-build`, with one worker; it runs beside the others.
- Making an admin: only an admin can give a user a global role through the API, so the first one needs the database. `e2e/support/db.ts` sets it there directly, only ever for `e2e_` users. It connects with the `DATABASE_*` variables that CI and `npm run test:e2e:local` set, and otherwise reads them from the API's `.env`.
- Fixtures (`e2e/fixtures.ts`): `newUser` (a unique user, for tests that register through the UI), `createUser` (registered through the API), `pageFor(user)` (a page in its own browser context, signed in through the API), and `errors`.
- CI: the `e2e` job in `.github/workflows/ci.yml` runs the suite on every push to `main` and every pull request, once the `check` job (lint, build, unit tests) has passed. It checks out memotag-api's `main` next to this repo, builds it, migrates a throwaway MariaDB, and uploads the HTML report and traces when a test fails.
- Environment variables: `API_DIR` (default `../memotag-api`), `E2E_API_CMD` (default `npm run dev`), `E2E_API_URL` (default `http://localhost:3000`), `E2E_WORKERS` (default 2 with `npm run test:e2e`, against the database in the API's `.env`; with `npm run test:e2e:local` and in CI, Playwright's own default, half the CPU cores).

## License

This project is covered by the LICENSE file in the repository.
