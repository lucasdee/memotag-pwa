# Roadmap

Suggested next steps for the app, from what the code, its `shortcut:` comments and these docs leave open. None is planned yet; each says why it matters and what it would touch. The API's are in memotag-api's [roadmap](https://github.com/lucasdee/memotag-api/blob/main/docs/roadmap.md).

## Change your password

Nobody can change their password, as the API has no way to yet (its roadmap plans `PUT /users/me/password`). Once it does, the Profile tab would get a form with the current password and the new one twice, checked with `validatePassword` (`utils/validation.ts`) before it is sent. A wrong current password is a 403 that shows on its field. The API logs out every device and answers with a new login; the app keeps its access token in `tokenStore` as after logging in (the new refresh cookie replaces the old one), so this device stays signed in.

## Check items off while offline

Shops often have poor signal, and checking an item off is the one thing people do there. Today every mutation runs even offline and fails at once (`networkMode: 'always'` in `queryClient.ts`), on purpose: a paused form save would later send old values and navigate away from newer typing (see [editing.md](editing.md#findings)). Item checks don't have that problem, so they could be the exception:

- Give `useCheckItem` (in `hooks/useShoppingLists.ts`) `networkMode: 'online'`. React Query then pauses checks while offline and sends them when the connection returns. A paused mutation still counts as pending, so `usePendingChanges` already shows it checked, and the list's shared mutation scope already sends them in order. That scope runs its mutations one after another, though, so an item edit made after a paused check would wait behind it instead of failing: checks need a scope of their own (`useCheckItem` apart from `useUpdateItem`).
- Without more, queued checks are lost if the tab is closed or reloaded while offline. Keeping them needs `@tanstack/react-query-persist-client` and the check's `mutationFn` registered with `setMutationDefaults`, so a restored mutation knows what to run.
- The offline notice should then say that checks will be sent later, and editing items stays online-only.

## Reuse a list

A weekly list ends up Completed, with nothing to start it over but unchecking every item by hand. With the API's endpoints for it (its roadmap):

- **Uncheck all** and **Remove checked items** in the list's actions, for its editors, each asking first, as it changes the list for everyone shopping from it.
- **Make a copy** for lists. Unlike a memo's copy, which opens the new-memo form with its values (`CopyState`), a list's is made by the API, as it copies the items too: the app opens the new list once it exists.

## Add several items at once

A list of groceries pasted into Add an item becomes one item with a long name. When the pasted text has several lines, the field could offer "Add 7 items" instead, each line looked up as Enter does (a product of that name brings its category and unit), sent together with the API's bulk endpoint (its roadmap) or one at a time until it exists. Lines longer than a name may be (64 characters), and more items than the list has room for (200), are named before anything is added.

## Live updates instead of polling

An open list refetches itself and its items every 15 seconds (`LIST_POLL_MS`), so others' checks show up late, and each open list costs two requests every 15 seconds. Once the API streams a list's changes (its roadmap), the list's queries would refetch on each message instead. The stream is read with `fetch` and the access token, refreshed as `authFetch` does, since `EventSource` can't send it. It closes while the tab is hidden, and polling stays as the fallback when it drops.

## Search memo content, or by relevance

The memo and list searches match titles (and lists' item names) only, as the API does. Once the API has relevance or content search (its roadmap), `MemosPage` and `SharedSearch` would offer it, and the title suggestions would follow the new results.

## Memo history

An edit replaces a memo, and "Save mine anyway" deliberately overwrites a newer version, so what someone wrote can be gone for good. Once the API keeps versions (its roadmap), a History button on the memo's page would list them (who and when), show one read-only with `MarkdownViewer`, and restore it as an ordinary edit with `expectedVersion`, so the 409 choices apply as to any edit.

## Download memos as markdown

Memos are markdown, but the only way to take one out of the app is to copy its text. A memo's page could offer Download: a `.md` file named after its title, with the title as a heading, made with a `Blob` and a link, without a dependency. All of a user's memos at once means paging through `GET /memos` and packing the files into a zip, which needs a zip library, loaded lazily like the editors, or an API endpoint that streams one.

## Share into the app

With a `share_target` in the manifest (`VitePWA` in `vite.config.ts`), the installed app shows up in the system's share sheet: shared text or a link would open New memo with it, through the location state Make a copy already uses (`CopyState`, `copiedValues`), so it is kept as a draft until saved. Chromium supports it for installed apps, on Android and desktop; Safari doesn't. A later step could share into a list's Add an item.

## Notifications for shared lists

Once the API sends Web Push (its roadmap), a switch in Settings > Local would ask the browser's permission and register the subscription. The service worker needs a `push` handler that shows the notification and a `notificationclick` one that opens the list. The worker is generated now (`generateSW` in `vite.config.ts`, see [pwa.md](pwa.md)), so adding them means `injectManifest` with a worker file of the app's own. On iPhone and iPad, Safari delivers push only to an app added to the Home Screen (iOS 16.4 and later); on a Mac it delivers it to the website too.

## Known shortcuts

- **The hourly update check's interval is never cleared** (`UpdatePrompt.tsx`), as the component lives as long as the app. If it ever unmounts (a layout change, a test harness), clear it there.

## Docs upkeep

- **Screenshots** in `features.md`, for the screens that are hard to picture: the list page with its summary, the conflict choices, and the update notice.
