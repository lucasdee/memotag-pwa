# Architecture

How the app is put together: how it talks to the API and keeps a session, where its API types come from, and where things are in the code. The rules the code relies on are in [CLAUDE.md](../CLAUDE.md).

## Connecting to the API

- `VITE_API_URL` (in `.env`, see `.env.example`) is the API's base URL. It defaults to `http://localhost:3000`.
- The API's `CORS_ORIGIN` must be this app's origin: `http://localhost:5173` for `npm run dev`.
- Sessions use a short-lived access token, kept in memory only, and a refresh-token cookie (`HttpOnly`, `SameSite=Strict`, path `/auth`) set by the API. The cookie is only sent when the app and the API are on the same site: use the same host name for both (`localhost`, not `127.0.0.1`), and in production put the API on a subdomain of the app's domain (see [deployment.md](deployment.md)).
- `src/api/session.ts` refreshes the access token before it expires, or when a request gets a 401, and retries that request once. Refreshes are shared within a tab and serialized across tabs with a Web Lock, because the API rotates the refresh token on every use. A reload restores the session from the cookie.
- API responses are never cached by the service worker.

## API types

The request and response types in `src/api/types.ts` come from `src/api/generated/api.ts`, a copy of the backend's committed `generated/api.ts` (generated from its OpenAPI spec). Don't edit it. After the backend API changes, copy it again and commit the result:

```bash
npm run types:sync                              # from ../memotag-api
API_TYPES_SRC=/path/to/api.ts npm run types:sync # from another checkout
```

## Data flow

Server data flows **page or component → hook in `hooks/` (React Query) → function in `api/` → `authFetch` or `apiFetch`**. Pages don't call `fetch` or the `api/` functions themselves, so caching and invalidation stay in one place.

- **Query keys are hierarchical,** so invalidating a parent refetches what is under it: `memosKey` > `memoKey(uuid)` > `assignmentsKey(uuid)`, and the memo list (`memoListKey`, with each search's parameters after it) under `memosKey`. Shopping lists have the same tree under `shoppingListsKey` (see [shopping-lists.md](shopping-lists.md)).
- **Lists are infinite queries:** 20 items a page, the next page from the previous one's `nextCursor`. A search is part of the key, so a new search starts from the first page.
- **Deleting or leaving** removes an item from every cached page of every searched list at once (`useForgetMemo`), so a page still showing it doesn't refetch it and get a 403.
- **Errors** are `ApiError`, worded for users with `errorMessage` from their API error `code` ([i18n.md](i18n.md#errors)); a 422's `details` are mapped onto form fields with `fieldErrors`.
- **The markdown editors load lazily,** each in its own chunk: Milkdown (about 140 kB gzipped) as soon as a page that shows memos or a shopping list opens (`MarkdownViewerPreload`), so it is usually ready by the time the content arrives, CodeMirror the first time the markdown source is opened. Only `MarkdownEditor` and `MarkdownViewer` import them. Viewers mounted once Milkdown has loaded render it directly, not through `lazy()`: a lazy component shows its fallback on its first render even when its chunk has loaded, and React then holds the content back until 300 ms after the fallback showed, which kept memo content as plain text (and what is below it moving) for that long.
- **Memo content is shown without an editor per viewer.** One read-only Milkdown editor, created once when its chunk loads and kept off the page, lends its parser and schema to every `MarkdownViewer` (`createMarkdownRenderer`), which turns its markdown into static DOM before the browser paints. Once that editor is ready, content shows formatted from its first frame, so nothing below it moves; before, each viewer created its own editor, and a memo list showed plain text while twenty of them were built. The schema's `toDOM` still drops unsafe link URLs and shows raw HTML as text.

## Project structure (key files)

- `package.json` — scripts and dependencies
- `vite.config.ts` — plugin and PWA configuration
- `tsconfig.json` — TypeScript project references, which `tsc -b` checks: `tsconfig.app.json` (`src/`), `tsconfig.node.json` (`vite.config.ts`, `i18next.config.ts`) and `tsconfig.e2e.json` (`e2e/`, `playwright.config.ts`), which share `tsconfig.base.json`
- `index.html` — app entry, with a script that applies the stored theme before the app loads
- `src/main.tsx` — app bootstrap (texts, theme, React Query, a data router so pages can block navigation, auth)
- `src/i18n/` — the app's texts and languages: the i18next instance (`i18n.ts`), one catalog per language (`locales/<language>/translation.json`), the language preference (`languagePreference.ts`, `useLanguagePreference.ts`), and the key types generated from the English catalog (`generated/`); `i18next.config.ts` configures `i18next-cli`, which `npm run i18n:check` runs
- `src/App.tsx` — routes
- `src/hooks/useUnsavedChangesGuard.ts`, `src/components/UnsavedChangesDialog.tsx` — asking before leaving a form with unsaved changes; `src/hooks/unsavedChangesContext.ts` lets the app bar's Log out ask too; `src/utils/memoDrafts.ts` keeps the memo and list forms' unsaved changes as drafts
- `src/pages/ShareTargetPage.tsx`, `src/utils/shareTarget.ts` — text, links and files shared from other apps, which the service worker (`vite.config.ts`) hands over, made into a new memo or added to its draft
- `src/api/` — API client, session handling and generated types
- `src/theme/` — the theme preference (`ThemePreferenceProvider`, `useThemePreference`), stored in `localStorage`, and the MUI themes it picks from (`createAppTheme`)
- `src/components/OptionSwitch.tsx`, `src/components/LanguageSwitch.tsx`, `src/components/ThemeSwitch.tsx` — the switches on the Settings page's Local tab (language, theme and editor mode), each with its label and help text
- `src/components/TopBarStatus.tsx` — the app bar's date, time and battery level; `src/hooks/useNow.ts`, `src/hooks/useBatteryLevel.ts`, `src/components/BatteryLevel.tsx` and `src/components/batteryIcon.ts` are shared with the screen saver
- `src/hooks/useStoredFlag.ts` — on/off settings and choices kept on the device, shared by the Settings page and what they change
- `src/hooks/useWakeLock.ts` — keeps the screen on while signed-in pages are visible (Screen Wake Lock API), when turned on in Settings > Local
- `src/components/ScreenSaver.tsx`, `src/hooks/useScreenSaver.ts` — the screen saver, and when it starts and closes; `src/components/BouncingLogo.tsx` — its bouncing mode's logo, which counts the corners it hits and the bounces between them
- `src/utils/storage.ts` — `localStorage` access that keeps working when storage is blocked or full
- `src/auth/` — auth state (`AuthProvider`, `useAuth`) and route guards
- `src/components/VerifyEmailForm.tsx` — the code screen that confirms a new account's email address, shown by the register and login pages
- `src/pages/` — home (signed out), Welcome (signed in, at `/home`), login, register, settings (with its Profile, Local, System, Categories and Products tabs), memo list, new memo, memo (read-only) and memo editor pages, and the same four for shopping lists
- `src/components/memos/` — memo card, its action buttons (`MemoActions`), tag input, and the delete dialog
- `src/components/shoppingLists/` — shopping list card and delete dialog, and a list's items: the section (`ListItems`, with the drag between categories), each item (`ItemRow`), the add field (`ItemPicker`) and its question about a product's variants (`VariantChooser`), the edit dialog (`ItemDialog`) and the unit picker (`UnitSelect`, also in the product dialog)
- `src/components/shared/` — what memos and shopping lists share: the form (`SharedForm`), the loader that keeps an item on screen when a refetch fails (`SharedLoader`), the list search (`SharedSearch`), the assignee list, user search, the assign and remove-assignee dialogs, and the Download button; each keeps the texts that name the kind of item in small maps by `SharedKind` (`hooks/useSharing.ts`)
- `src/components/ConfirmDialog.tsx` — the dialog that asks before something that can't be undone (deleting a memo or the account, removing an assignee, discarding changes)
- `src/components/markdown/` — the markdown editor and viewer for memo content (Milkdown, and CodeMirror for the markdown source, both loaded lazily)
- `src/hooks/useMemos.ts`, `src/hooks/useShoppingLists.ts`, `src/hooks/useUserSearch.ts` — React Query hooks for memos, shopping lists, their tags and users; `src/hooks/useSearchInUrl.ts` keeps a list's search in the address
- `src/hooks/useOverview.ts` — the Welcome page's counts and latest memos and lists
- `src/hooks/useSystemSettings.ts` — the system settings (`useRegistrationEnabled` for the pages shown before logging in)
- `src/components/GlobalRoles.tsx`, `src/hooks/useGlobalRoles.ts` — the System tab's Roles, where admins give users global roles
- `src/pages/CategorySettingsPage.tsx`, `src/pages/ProductSettingsPage.tsx`, `src/pages/MyProductsPage.tsx`, `src/components/catalog/`, `src/hooks/useCatalog.ts` — the shopping catalog: categories (ordered with dnd-kit), and products, everyone's and each user's own (`ProductCatalog` shows either)
- `src/assets/categoryIcons/`, `src/utils/categoryIcons.ts`, `src/components/catalog/CategoryLabel.tsx`, `CategoryIconSelect.tsx` — the categories' icons: a drawing and a label for each of the API's `CategoryIcon` keys, a category's name after its icon, and the picker
- `src/utils/permissions.ts` — what each role on a memo or shopping list allows
- `src/utils/validation.ts` — form and tag checks mirroring the API's rules
- `src/utils/items.ts` — item units and their texts, and what items and lists cost, rounded as the API rounds it
- `src/utils/markdownFile.ts` — memos and shopping lists as markdown files, and saving them on the device
- `src/components/CurrencyPicker.tsx` — the currency field of the Profile tab and of a list's List options dialog
- `src/components/InstallPrompt.tsx` — custom PWA install UI
- `src/components/UpdatePrompt.tsx` — service worker registration, and the notices about a new version (installing, then Reload or Later)
- `src/components/Offline.tsx` — offline notice, shown over the page
- `src/hooks/useOnlineStatus.ts` — online/offline hook
- `e2e/`, `playwright.config.ts` — end-to-end tests with Playwright; `scripts/e2e-local.mjs` runs them against a database in Docker
- `public/` — static assets and PWA icons; `public/.htaccess` — Apache/LiteSpeed settings for the built app (see [deployment.md](deployment.md))

## Findings

What we ran into, and why things are the way they are:

- **One refresh at a time, across tabs.** The API rotates the refresh token on every use and treats a reused one as theft, ending the login. Two tabs refreshing at once would sign the user out, so refreshes are shared within a tab and serialized across tabs with a Web Lock, and only `refreshSession` ever calls `/auth/refresh`.
- **A data router for one hook.** `useBlocker`, which asks before leaving a form with unsaved changes, only works under a data router. `main.tsx` uses `createBrowserRouter` with a single splat route, and `App` keeps its `<Routes>`, so nothing else changed.
- **The memo search is written with `flushSync`.** Picking two tags quickly kept only the second: the router renders a new address in a transition, which input events keep interrupting, so the tag field built the second pick on the old search. `flushSync` makes the fields show the new search before the next input, but only with the `RouterProvider` from `react-router/dom`; imported from `react-router`, it is ignored with just a warning. Unit tests can't catch this, as `act()` finishes every transition before the next event; in E2E the tag search failed 6 of 10 repeats before and passed 10 of 10 after.
- **The search runs in the API.** Once the memo list was paged, the app no longer had every memo, so it couldn't search them itself. The title is sent once typing pauses, and only from 2 characters on.
- **Shared components, flat text maps.** Memos and lists share `components/shared/`, and each text that names the kind of item has its own flat map by `SharedKind` (`{ memo: 'memoForm.locked', list: '…' }`). `i18next-cli` counts every value of a flat map indexed at run time as used, but can't follow a nested one, and adding a kind makes `tsc` point at every map that needs it.
- **Errors are told apart by `code`.** The register page used to decide which field a 409 belonged to by looking for "username" in the API's English message; the API's error codes replaced that, and made the Polish texts possible.
