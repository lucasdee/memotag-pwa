# CLAUDE.md

Guidance for Claude Code (and anyone else) working in this repository. The [README](README.md) has the essentials and indexes the reference in `docs/`: the features (`docs/features.md`), connecting to the API and the key files (`docs/architecture.md`), the PWA, deploying, development and the tests. This file covers how the code is put together, the rules it relies on, and how changes are made. Don't repeat the docs here: when behaviour changes, update the doc that describes it (`docs/features.md` and the key files in `docs/architecture.md` in particular).

## What this is

The frontend of [memotag-api](https://github.com/lucasdee/memotag-api), a PWA for **memos**: users register, log in, write memos in markdown, tag them, and share them with other users, each with a role on that memo (`USER`, `MOD`, `ADMIN`). The API is usually checked out next to this repo (`../memotag-api`); the type sync, the E2E tests and CI all expect it there (or `API_DIR` / `API_TYPES_SRC`).

Stack: Node ≥ 26, TypeScript 6, React 19, Vite 8 with `vite-plugin-pwa`, MUI 9 (Emotion), React Router 8 (data router), TanStack Query 5, i18next 27 with react-i18next 18 (and `i18next-cli`) for the UI's texts, Milkdown 7 and CodeMirror 6 for memo content, Vitest 5 + Testing Library + MSW 3 for unit tests, Playwright for E2E, ESLint 10 and Prettier. ES modules (`"type": "module"`).

## Commands

```bash
npm run dev               # Vite on http://localhost:5173 (talks to VITE_API_URL, default http://localhost:3000)
npm run build             # tsc -b (app, vite.config.ts, i18next.config.ts, e2e) then vite build into dist/
npx vitest run            # unit tests once (npm run test starts watch mode)
npx vitest run src/pages/test/MemoPage.test.tsx   # one file
npm run test:coverage     # unit tests with the 90% thresholds, as CI runs them
npm run lint && npm run format:check   # ESLint, then Prettier (lint:fix and format write the fixes)
npm run i18n:check        # translations: key types up to date, no text in components, no missing or unused keys
npm run docs:check        # every link and #anchor in README.md, CLAUDE.md and docs/ leads somewhere, and those between them and ../memotag-api's docs, both ways
npm run i18n:types        # regenerate src/i18n/generated/ after changing src/i18n/locales/en/translation.json
npm run types:sync        # copy ../memotag-api/generated/api.ts into src/api/generated/
npm run test:e2e:local    # Playwright against a throwaway MySQL 8.0.43 in Docker (needs the API checked out)
npm run test:e2e:local -- e2e/memos.spec.ts --repeat-each=3
```

Before calling a change done, run what CI runs: lint, `format:check`, `i18n:check`, `docs:check`, build, `test:coverage`, and for anything a user can see or do, the E2E suite (`test:e2e:local`).

**Windows:** run Vitest from PowerShell. From Git Bash the root resolves as `c:/…` instead of `C:/…`, and every file fails with "No test suite found". That is a path-casing problem, not a regression. Commit messages containing double quotes break `git commit -m` in Windows PowerShell 5.1; write the message to a file and use `git commit -F`.

## Layout

```
index.html               inline script that paints the stored theme before the app loads (reads localStorage 'themePreference')
src/
  main.tsx               awaits initI18n; ThemePreferenceProvider > QueryClientProvider > data router > AuthProvider > App
  App.tsx                offline notice, routes (PublicOnly / RequireAuth > AppLayout), InstallPrompt, UpdatePrompt (SW registration), ScreenSaver
  config.ts              API_URL from VITE_API_URL
  queryClient.ts         no retries for 4xx, staleTime 30 s, mutations never retry and fail at once offline
  api/                   client.ts (apiFetch), session.ts (authFetch, refresh), tokenStore.ts, errors.ts,
                         auth.ts / memos.ts / users.ts / settings.ts (one function per endpoint), types.ts, generated/api.ts
  auth/                  AuthProvider, useAuth, RequireAuth, PublicOnly
  pages/                 one component per route
  components/            AppLayout (app bar, Log out), dialogs, memos/, shoppingLists/, shared/ (both kinds), markdown/
  components/markdown/   MarkdownEditor / MarkdownViewer (lazy entry points), Milkdown and CodeMirror internals
  hooks/                 useMemos, useShoppingLists (queries + mutations), useSharing, useUserSearch, useUnsavedChangesGuard, useNotice, …
  theme/                 theme preference (localStorage) and createAppTheme (light, dark, extraDark)
  i18n/                  i18n.ts (the i18next instance, initI18n, setLanguagePreference, LabelKey),
                         locales/<lang>/translation.json (the texts: en, pl), languagePreference.ts and
                         useLanguagePreference.ts (System, English or Polski, in localStorage),
                         generated/ (key types from `npm run i18n:types`: never edit resources.d.ts)
  utils/                 permissions.ts, validation.ts, items.ts, memoDrafts.ts, storage.ts, paths.ts, format.ts,
                         categoryIcons.ts, markdownFile.ts
  assets/categoryIcons/  the shopping categories' icons, one SVG per API CategoryIcon key (see Styling)
  test/                  MSW server and handlers (a fake API), renderWithProviders, stubs and polyfills
  **/test/*.test.ts(x)   unit tests next to the code they cover
e2e/                     Playwright specs, fixtures.ts, support/ helpers, compose.yml, cleanup.ts
docs/                    the reference and guides the README indexes (features, architecture, PWA, i18n, development, testing, deployment)
scripts/                 e2e-local.mjs, sync-api-types.mjs, check-links.mjs (the docs' links; the same file as memotag-api's)
public/.htaccess         Apache/LiteSpeed rewrite and cache rules, copied into dist/
```

`src/components/DndSortList/` is a leftover from the project template, kept on purpose: nothing in the app uses it, only its own test.

Data flows **page/component → hook in `hooks/` (React Query) → function in `api/` → `authFetch`/`apiFetch`**. Pages don't call `fetch` or the `api/` functions for server data directly; they use the hooks, so caching and invalidation stay in one place.

## Invariants: don't break these

**Talking to the API**

- Every authenticated call goes through `authFetch` (`api/session.ts`). Only `refreshSession` calls `/auth/refresh`: the API rotates the refresh token on every use and treats a reused one as theft (revoking the whole login), so refreshes are shared within a tab (`inFlight`) and serialized across tabs with a Web Lock. A second, independent refresh path would log users out.
- The access token lives in memory only (`tokenStore`), never in `localStorage`/`sessionStorage`. A reload restores the session from the `HttpOnly` refresh cookie (`AuthProvider`).
- `apiFetch` sends `credentials: 'include'`, and the cookie only reaches the API on the same site: `localhost` for both in development (not `127.0.0.1`), a subdomain of the app's domain in production.
- When a refresh gets a 401, `expireSession` fires `onSessionExpired`; `AuthProvider` clears the query cache and signs out with `signedOutBy: 'expired'`, and `RequireAuth` sends the user to `/login` with `from`, so they come back; without a `from`, signing in lands on the Welcome page (`PublicOnly`). After `logout`/`deleted` they go to `/` instead.
- The service worker never caches API responses (they are per user and need a fresh token). Only images get a runtime cache in `vite.config.ts`. The other `runtimeCaching` entry there takes what other apps share (`share_target`, a POST) and keeps it in the `share-target` cache until `ShareTargetPage` has read it, never in the address, which the browser's history keeps: Workbox writes its functions' source into `sw.js`, so they can't use anything from outside them, and its path and cache must match the manifest's and `utils/shareTarget.ts`'s.
- Errors are `ApiError` (status 0 for network failures). Show them with `errorMessage`, and map a 422's `details` onto form fields with `fieldErrors`. Tell the API's errors apart by `code` (its `ErrorCode`, such as `USERNAME_TAKEN`), never by matching the English `message`, which may be reworded. Responses that don't come from the API itself, such as a proxy's 502, have no code.

**API types**

- `src/api/generated/api.ts` is a copy of the API's committed `generated/api.ts`: never edit it, run `npm run types:sync`. Import types from `src/api/types.ts`, which re-exports and derives them; nothing in it is written by hand.
- CI's `api-types` job fails when the copy differs from the API's `main`. So an API change that touches types is merged in the API first, then synced here in its own PR. A breaking response change needs matching code here.

**Rules mirrored from the API**

- `utils/permissions.ts` mirrors the API's memo permission rules (author vs. per-memo role; who may edit, delete, assign which roles, remove whom; the author's assignment can't be removed), and `utils/validation.ts` its validation rules and messages (lengths after NFC normalization, emails lowercased, new passwords: 12 or more characters and ≤ 72 bytes, with a lowercase and an uppercase letter, a digit and a symbol, not containing the username or the email's local part, tag pattern, tags trimmed, lowercased and de-duplicated; a product's variants trimmed and de-duplicated ignoring case, at most 20 of 32 characters, its default one of them). They only decide what the UI offers; the API still enforces everything. When the API's rules change, change these, the MSW handlers in `src/test/handlers.ts`, and `docs/features.md` together.
- An item costs its quantity times its unit price, rounded half up to the minor unit per item, and a list's total adds these up: `utils/items.ts` (`itemTotalMinor`, `listSummary`) mirrors the API's `countsByList`, and `recount` in `src/test/handlers.ts` computes it on its own, so a mistake in one shows. Quantities are 0.01–9999.99 with at most 2 decimals (`parseQuantity`, `validateItem`). The API reports a list's `totalMinor`; the items' summary computes its own, as it must follow checks and edits still being saved.
- Prices are in the minor unit of their list's `currency`, so the API changes a list's currency (`PUT /shopping-lists/{uuid}/currency`) only while none of its items has a price (409 `SHOPPING_LIST_CURRENCY_LOCKED`): `ListItems` greys its picker out then, and `src/test/handlers.ts` refuses it the same way. A new list takes its author's default (`user.currency`, changed in Settings > Profile through `updateProfile`). There is no system-wide currency.
- The API answers 403 for memos that don't exist as well as for ones the user can't see, so uuids can't be probed. `SharedLoader` shows one message for 403 and 404; don't distinguish them in the UI.
- The memo list is paged, so its search runs in the API (`q`, `tags` and `match` on `GET /memos`), never over the memos loaded. `src/test/handlers.ts` filters before paging the way the API does: titles without case or accents, as `utf8mb4_unicode_ci` compares them (`foldText`; letters that don't decompose, such as `ł`, only match themselves), and all or any of the tags.
- Once `SharedLoader` has loaded a memo, it keeps rendering it when a refetch fails and only adds a warning above it (with Retry, or saying the memo is gone for a 403). Replacing the page would unmount an open edit, and `SharedForm` deletes its draft on unmount. For the same reason `MemoEditorPage` keeps the form, `locked`, when the memo is gone or the role no longer allows editing, as long as there are changes or a kept draft; don't redirect it away.
- A wrong password on `DELETE /users/me` and `PUT /auth/password` is a 403, not a 401, so `authFetch` doesn't refresh and retry it.
- The API's checks of a new password that the app can't make, a common password with digits and symbols added and one found in a data breach, come as 422 codes (`PASSWORD_TOO_COMMON`, `PASSWORD_BREACHED`), not `details`: forms map them onto the password field with `isRefusedPassword`. `PUT /auth/password` is under `/auth` so that the refresh cookie goes with it and the API keeps this device's login while it signs out the others: the app stores no new tokens.
- While an admin requires email confirmation, `POST /auth/login` answers 403 `EMAIL_NOT_VERIFIED`. `register` signs in right after creating the account, so that 403 is the one trigger for `VerifyEmailForm` on the register and login pages, whatever the settings said when they loaded. The code screen keeps the username and password in component state, never in the location state, which browsers write to disk.

**Server state (React Query)**

- Query keys are hierarchical: `memoKey(uuid)` starts with `memosKey`, and `assignmentsKey(uuid)` with `memoKey(uuid)`, so invalidating the list refetches open memos and dropping a memo drops its assignees. Keep new memo-related keys under them. The list is `memoListKey`, also under `memosKey`, and each search adds its `MemoSearch` after it (`useMemosQuery`). A new search then starts from the first page, as the API's cursor isn't tied to the filter, and `useForgetMemo` reaches every searched list through `setQueriesData({ queryKey: memoListKey })`.
- Memos and tag counts change together: mutations that change memos invalidate both (`useInvalidateMemos`). Deleting or leaving a memo removes it from the cache at once (`useForgetMemo`), so a page still showing it doesn't refetch it and get a 403.
- The Welcome page's overview (`useOverviewQuery`) is stale at once, so every visit refetches it, showing the cached one meanwhile, and mutations don't invalidate it. The exceptions are `useRefreshItems`, as item changes save in the background and may finish after the user has already gone there, and `useForgetMemo` and `useForgetShoppingList`, which drop it so it doesn't show what was just deleted.
- Shopping lists follow every memo rule above and in Forms and navigation, with their own keys (`shoppingListsKey` > `listKey(uuid)` > `listAssignmentsKey(uuid)`, `listListKey`, `listTagsKey`) and hooks (`useShoppingLists.ts`), and their own error codes (`SHOPPING_LIST_*`). A change to how memos are shared, loaded, searched or edited usually belongs in `components/shared/` and so reaches both.
- A list's items (`itemsKey(uuid)`, under `listKey(uuid)`) and the list's page refetch every 15 s (`LIST_POLL_MS`), stopping after a 403. Checks and field changes go through `useItemChange`: the items show them at once from the pending mutations' variables (`usePendingChanges`), not by editing the cache, so a poll that lands meanwhile can't undo them and a failure needs no rollback; and they share a mutation scope, so they reach the API in the order they were made. A check sends the state (`{ checked }`), never a toggle. Adding and deleting don't wait for the refetch that follows, so the next item can be added at once.

**Forms and navigation**

- The app uses a data router (`createBrowserRouter` in `main.tsx`, `createMemoryRouter` in tests) because `useBlocker` needs one. `App` still declares its routes with `<Routes>`.
- A form with unsaved changes uses `useUnsavedChangesGuard` and renders `UnsavedChangesDialog`. Call `allowNavigation()` right before navigating after a save or delete, or the guard blocks it. The guard reports to `UnsavedChangesContext`, so Log out asks too.
- `SharedForm` writes its unsaved changes to a draft on every change (`utils/memoDrafts.ts`, per user and memo) and offers it when it opens again, so reloads, closed tabs and expired sessions lose nothing. It removes the draft when the changes are saved, discarded or undone, and when it unmounts within the app, except after the session expired; `AuthProvider` removes a user's drafts on logout and account deletion. A copy of a memo, or what another app shared (Make a copy and `ShareTargetPage` pass the values, titled as the form should show them, as `CopyState` in the location state; `CreateMemoPage` reads them with `copiedValues`), is the form's `startValues`: unsaved changes from the start, so it is kept as a draft and leaving asks. A kept new-memo draft still comes first, and its Discard starts over from those values; a share is added to that draft first (`addToDraft`), or it would stay out of sight.
- An edit is saved with `expectedVersion`, the memo's version the changes were made to (kept by `SharedForm` as `baseVersion`, and in drafts), so the API answers 409 when the memo changed meanwhile. `useUpdateMemo` refetches the memo on a 409 or 403, and `SharedForm` offers to save over the newest version, load it, or save the changes as a new memo (`onSaveAsNew`); don't send edits without a version except for drafts kept before memos had versions.
- Messages after a navigation are passed with `useNavigateWithNotice` (in the location state) and shown by `useNotice` on the page navigated to.
- The memo search lives in the address (`?q=…&tag=…&match=any`, written with `replace` by `MemosPage`), so Back from a memo and reloads keep it. It is written with `flushSync`: the router otherwise renders a new address in a transition, and the fields would build the next change on the old search (picking two tags quickly kept only the second). `flushSync` only works with the `RouterProvider` from `react-router/dom`; imported from `react-router`, it is ignored with only a warning. The title is sent once typing pauses, and only from 2 characters on (`titleSearch`, which `isMemoSearchActive` uses too, so shorter text doesn't count as a search). Whatever describes the results (the empty states, the title suggestions) follows the search the results are for, not the field: going by the field, clearing a search showed "No memos yet" until the debounced title caught up.

**Text and languages** (the full guide, with how-tos and the Polish style guide: `docs/i18n.md`)

- All UI text, labels and `aria-label`s included, comes from the catalogs, `src/i18n/locales/<en|pl>/translation.json`: components call `useTranslation()`, plain functions (`errorMessage`, the validators, `copyTitle`) `i18n.t`. Never write UI text in a component; `npm run i18n:check` (in CI) fails on it, on a key either language lacks, on mismatched placeholders, and on keys no longer used. A new text goes into both catalogs. After changing the English one, run `npm run i18n:types` and commit `src/i18n/generated/`, which types the keys and the values each text needs.
- The language is a device setting (Settings > Local): System, the default, takes the first of the browser's `navigator.languages` the app has, else English, and follows them when they change; a picked language stays. It lives in the i18next instance, not in React state: `setLanguagePreference` stores and switches it, `currentLanguage()` reads it. `<html lang>`, MUI's own texts (`createAppTheme(resolved, language)`) and dates (`formattingLocale`: the browser's tag for the app's language, so `en-GB` dates stay British) follow it.
- Polish texts address the user informally with capitalized Twój / Ci / Ciebie, never use gendered past-tense forms (-łeś / -łaś), call a memo "notatka", and use „…” quotes. Numbers in them use `{{count, number}}` (Polish grouping: 21 845) and plurals the `_one` / `_few` / `_many` / `_other` keys; the catalog test checks each language has exactly its plural forms.
- A component that renders text from a plain function that uses `i18n.t` calls `useTranslation()` itself, so that it re-renders when the language changes. Static lists of labels (menus, tabs, switches, toolbar buttons) hold keys typed `LabelKey`, translated where they render, in the file that lists them: i18next-cli only links `t(labelKey)` to keys listed in the same file.
- The components in `components/shared/` serve every `SharedKind` (`hooks/useSharing.ts`). Each text that names the kind of item gets its own flat map, `const LOCKED = { memo: 'memoForm.locked' } as const satisfies KindTexts`, used as `t(LOCKED[kind])`: i18next-cli counts every value of a flat map indexed at run time as used, but can't follow a nested one. Adding a kind to `SharedKind` makes `tsc` point at every map, and every hook in `useSharing.ts`, that needs it.
- The English validation texts keep the API's wording word for word.
- The API's errors are worded from their `code`, by `apiErrors.<CODE>` in the catalog, whose English texts are the API's messages: `tsc` fails if a code the API has is missing. An error without a code, or with one the catalog doesn't know, shows the API's message. A 422's `details` are shown as they come: they aren't translated.

**Browser storage**

- `localStorage` keys: `themePreference` (also read by the inline script in `index.html`: keep the key and values in sync), `languagePreference` (`system`, `en` or `pl`), `memoEditorMode`, `topBarClock`, `topBarBattery`, `keepScreenOn`, `screenSaver`, `screenSaverBounce`, `screenSaverShowBest`, `screenSaverExactCorners`, `screenSaverAnnounce` and `shoppingGroupByCategory` (`on` or `off`, through `useStoredFlag`; `screenSaverShowBest` and the last one are on until turned off), `screenSaverDelay` (minutes) and `screenSaverBrightness` (percent, 10 to 100), through `useStoredChoice`, `screenSaverBest`, `screenSaverBestExact`, `screenSaverFewest` and `screenSaverFewestExact` (the bouncing logo's best scores, numbers), and `memoDraft:<userUuid>:<memoUuid|new>` and `listDraft:<userUuid>:<listUuid|new>` (`utils/memoDrafts.ts`). Every access goes through `utils/storage.ts` (`readStored`, `readChoice`, `writeStored`, `removeStored`), whose functions catch the errors, because storage can be blocked or full; the app must keep working without it.

**Markdown**

- dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) orders the shopping categories. Every drag has another way to do the same (the up and down buttons), its handle gets `touch-action: none` so a finger drags instead of scrolling, and its screen reader texts (instructions, announcements, `roleDescription`) come from the catalogs, as dnd-kit's own are in English.
- Milkdown and CodeMirror are large and load lazily, each in its own chunk: only `MarkdownEditor` and `MarkdownViewer` import them, with `import()`: through `lazy()`, and for the viewer also `MarkdownViewerPreload`, which the pages that show markdown render so it loads before their content arrives. Don't import from `@milkdown/*` or `@codemirror/*` anywhere else that pages load eagerly.
- The source editor's colours keep a contrast of at least 4.5:1 for text and 3:1 for dimmed markup and line numbers in every theme; `codemirrorMarkdown.test.ts` checks this. Keep it when changing colours or adding a theme.

**Styling**

- Use MUI components and `sx`. Don't use `:first-child` / `:nth-child` in `sx`: Emotion logs a console error for them in development, which fails every E2E test that renders the component (the `errors` fixture), and unit tests don't notice. Use sibling selectors such as `* + p`.
- Pages should work in all four themes (System, Light, Dark, Extra dark); Extra dark uses pure black surfaces separated by borders (`createAppTheme`).
- The screen saver (`ScreenSaver.tsx`) covers everything, so nothing gets a higher `zIndex`: what must be seen over it goes inside it, where it moves too, as a still bright spot is what burns in. It isn't an MUI `Modal`, whose focus trap would compete with that of a dialog left open underneath.
- The category icons (`src/assets/categoryIcons/`) are single-colour 24×24 outlines (stroke 2, round caps and joins). `CategoryLabel` paints them in the text colour through a CSS mask, so one file serves every theme and its own colours are ignored. They are decorative (`aria-hidden`), as the category's name always shows. A new icon starts as a value of the API's `CategoryIcon` enum; after `types:sync`, `utils/categoryIcons.ts` fails to compile until it has a drawing and a label in both catalogs.

## Tests

**Unit** (`src/**/test/*.test.ts(x)`, jsdom):

- `setupTests.ts` starts i18next as `main.tsx` does, in jsdom's browser language (`en-US`), and switches back to English after every test, so tests render the English texts and query them by their English names. To test Polish, switch with `i18n.changeLanguage('pl')` or `setLanguagePreference`, or make the browser prefer it with `stubBrowserLanguages` (`src/test/browserLanguages.ts`; undo with `vi.restoreAllMocks()`).
- Every request hits MSW (`src/test/server.ts`); an unhandled request fails the test. `src/test/handlers.ts` is a stateful fake of the API (`mockApi`, `seedMemo`, `authoredBy`, `testUser`, `otherUsers`); override per test with `server.use(http.get(api('/…'), …))`. Build an override that stands for an API error with `errorResponse(status, code, message)`, using the code and message the real API sends. `setupTests.ts` resets it, the token store and `localStorage` after every test.
- Render with `renderWithProviders` (theme, React Query without retries, a memory data router, `AuthProvider`, and a `LocationProbe` showing the current path), and check where navigation went with `currentLocation()`. Start signed in by setting `mockApi.session = true`; `auth` renders a page in a fixed auth state instead. Hooks get React Query from `queryClientWrapper(client)`, a closing dialog is awaited with `waitForNoDialog()`, and a memo for a component rendered on its own comes from `makeMemo(overrides)` (`src/test/memos.ts`).
- jsdom can't type into Milkdown: page tests replace the editor with `vi.mock('…/components/markdown/MarkdownEditor', () => import('…/test/MarkdownEditorStub'))`. Wait for rendered markdown with `findMarkdown`. jsdom has no `matchMedia` (use `stubSystemColorScheme`) and no layout (`domPolyfills.ts`).
- Query by role and accessible name, as a user would. Coverage must stay at 90% (lines, branches, functions, statements); CI fails below it.

**E2E** (`e2e/*.spec.ts`, Playwright, Chromium, against a real API and database):

- New user-facing features get a spec. Use the fixtures in `e2e/fixtures.ts` (`createUser`, `newUser`, `pageFor(user)`, `errors`) and the helpers in `e2e/support/`. Set up preconditions through the API (`apiAs(request, user).createMemo(…)`, `.assign(…)`) and drive only the behaviour under test through the UI.
- Keep the suite fast as it grows. Don't wait for real timers such as a poll or the hourly update check: `page.clock.install()` before the page loads, then `fastForward` (`e2e/shopping-items.spec.ts`). Checks that only look at one setup go in one test, with a `test.step` per viewer (`e2e/memo-assignees.spec.ts`); tests that change it keep a setup of their own.
- A test fails on any console error, page error, failed request or API response ≥ 400 it didn't expect; allow expected ones with `errors.allow(/^\[label\] METHOD \/path -> 403$/)`.
- Memo content is a Milkdown editor, not a textarea: use `contentEditor`, `typeContent`, `memoContent`, and for the source editor `setEditorMode`, `sourceLines`, `sourceLineNumbers` (`e2e/support/memos.ts`). Each test gets a fresh browser context, so it starts in Formatted mode, the default theme and the System language. `playwright.config.ts` sets the browser's locale to `en-US`, as Playwright would otherwise use the machine's (a Polish one would turn every spec Polish); a spec about another language sets its own with `test.use({ locale: 'pl-PL' })`, which `pageFor` contexts follow.
- Memo content shows as plain text until Milkdown is ready, which on the dev server can come after the content, and formatting it moves whatever is below. A click pressed before that and released after lands elsewhere, and Playwright, which checks only where the press lands, takes it as done. `gotoMemos` and `openMemoPage` wait until the content is formatted; a spec that opens such a page another way and clicks below the content waits for `memoContent` first.
- The API the tests start sends its emails to Mailpit (`e2e/compose.yml`, and a service in CI), never to a mailbox in the API's `.env`: read a code with `verificationEmail` (`e2e/support/mail.ts`), and skip the API's minute between codes with `endResendPause` (`e2e/support/db.ts`) rather than waiting for it.
- System settings are global: a spec that changes them would break the tests running beside it (turning registration off fails every `createUser`). Such specs belong to the `system-settings` project in `playwright.config.ts` (one worker, after all other tests), restore what they change in a fixture, and get admins from `setGlobalRole` (`e2e/support/db.ts`). Repeat them with `--no-deps`, on their own.
- The shopping catalog (categories, their order, SYSTEM products) is global too, so its specs are in the `system-settings` project as well, and so is any spec that creates categories (`shopping-item-categories.spec.ts`): one added meanwhile makes the catalog spec's reordering fail with a 409. They name what they create with a tag unique to the test, check only their own entries (a shared database may hold others), and delete them in a fixture.
- A keyboard drag with dnd-kit waits for each announcement before the next key (`e2e/shopping-catalog.spec.ts`): an arrow key pressed before dnd-kit has measured the rows moves nothing, and Playwright presses keys faster than anyone. Right after a pick-up, dnd-kit announces the item over its own place. That announcement can still come before dnd-kit listens for the arrow keys, which it starts in a `setTimeout` (Chrome handles input before timers): after it, run one zero-delay timer in the page before the first arrow key.
- Specs about updating the app and sharing into it (`e2e/app-update.spec.ts`, `e2e/share-target-worker.spec.ts`) need a production build with its service worker, which the dev server doesn't have: they build and serve one themselves (`e2e/support/preview.ts`) and run in the `app-build` project, one at a time, as Vite refuses a second build of the project while one runs. The preview server can hold back the new version's `index.html` (`/__e2e/hold`, `/__e2e/release`), so the install can be seen going on: Playwright's routing doesn't reach the service worker's requests.
- Use `exact: true` for user names, which the "Shared with" list repeats in "Assigned by …". Run new or changed specs with `--repeat-each=3`; repeats have found real races before.
- Controls whose state comes from the address, such as the memo search's radio buttons, change a moment after the click, once the router has updated the URL. Playwright's `check()` checks at once and fails there: `click()` them, then `expect(…).toBeChecked()`.
- Test users are named `e2e_…` and their passwords follow from their usernames (`passwordFor`), so only run the suite against a test database. A test that changes a user's password changes it back in a `finally` (`changePassword` in `e2e/support/api.ts`), as the fixtures delete users with the password they were created with. `npm run test:e2e:local` uses a throwaway Docker database and needs no approval. `npm run test:e2e` (and `test:e2e:cleanup`) use the database in the API's `.env`, which may be a shared hosted database: ask before running them.
- The E2E database is MySQL 8.0.43, the version the hosted databases run, in `e2e/compose.yml` and in CI's `e2e` service, as for memotag-api's db tests: when the host's version changes, change all three.

## Style

- Prettier: single quotes (JSX too), semicolons, trailing commas, width 100, LF line endings, 2 spaces. `format:check` checks the formatting of every file, TS included; ESLint leaves formatting to Prettier (`eslint-config-prettier`). The README and `src/api/generated` are Prettier-ignored.
- Function components typed as `FC<Props>`; components and pages are default exports. `import type` for types (`verbatimModuleSyntax`).
- Comments explain _why_, in full sentences: the API behaviour a check mirrors, the race it closes, the browser quirk it works around. Exported functions, hooks and props get a JSDoc summary. Match that when adding code; don't comment what the code already says.
- UI text and error messages are user-facing sentences, written in the catalog (see Text and languages). Validation messages match the API's wording (`Please provide a title that is at least 3 characters long`).

## Git workflow

- `main` is changed only through pull requests, which the owner reviews and merges by hand. Never commit to `main` directly; check the current branch right before committing.
- One branch per change, made from an up-to-date `main`, named `<type>/<short-topic>` (`feat/memo-drafts-on-expiry`, `fix/email-rules-like-api`, `docs/…`, `test/…`, `ci/…`, `refactor/…`, `chore/…`).
- Conventional commit subjects with an optional scope: `feat(memos): …`, `fix: …`, `test(e2e): …`, `ci: …`. The body explains the problem and why this fix, in prose.
- Push the branch, then print a concise PR description (a title, plus a short body: what changed and why, and how it was tested) as raw Markdown in a code block, for the owner to paste into the PR. Then stop: the owner opens and merges the PR. Start the next change only after the merge.
- CI (`.github/workflows/ci.yml`) runs on PRs and on pushes to `main`: `check` (npm audit at high, lint, format check, build, unit tests with coverage), `api-types` (the generated types match the API's `main`), `docs` (the docs' links lead somewhere, and those between them and the API's docs, both ways, against its `main`), and `e2e` (after `check`: builds the API's `main`, migrates a MySQL 8.0.43 service, runs Playwright, uploads the report on failure).
- Every merge to `main` that passes CI is deployed (`.github/workflows/deploy.yml`, see `docs/deployment.md`): to `test` at once, to `production` after approval. A new build-time setting (`VITE_*`) must be added to the build step of `deploy-environment.yml` and to both GitHub Environments.
