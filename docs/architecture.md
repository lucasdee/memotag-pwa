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
- `public/` — static assets and PWA icons; `public/.htaccess` — Apache/LiteSpeed settings for the built app (see [deployment.md](deployment.md))
