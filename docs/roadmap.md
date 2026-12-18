# Roadmap

Suggested next steps for the app, from what the code, its `shortcut:` comments and these docs leave open. None is planned yet; each says why it matters and what it would touch. The API's are in memotag-api's [roadmap](https://github.com/lucasdee/memotag-api/blob/main/docs/roadmap.md).

## Check items off while offline

Shops often have poor signal, and checking an item off is the one thing people do there. Today every mutation runs even offline and fails at once (`networkMode: 'always'` in `queryClient.ts`), on purpose: a paused form save would later send old values and navigate away from newer typing (see [editing.md](editing.md#findings)). Item checks don't have that problem, so they could be the exception:

- Give `useCheckItem` (in `hooks/useShoppingLists.ts`) `networkMode: 'online'`. React Query then pauses checks while offline and sends them when the connection returns. A paused mutation still counts as pending, so `usePendingChanges` already shows it checked, and the list's shared mutation scope already sends them in order. That scope runs its mutations one after another, though, so an item edit made after a paused check would wait behind it instead of failing: checks need a scope of their own (`useCheckItem` apart from `useUpdateItem`).
- Without more, queued checks are lost if the tab is closed or reloaded while offline. Keeping them needs `@tanstack/react-query-persist-client` and the check's `mutationFn` registered with `setMutationDefaults`, so a restored mutation knows what to run.
- The offline notice should then say that checks will be sent later, and editing items stays online-only.

## Search memo content, or by relevance

The memo and list searches match titles (and lists' item names) only, as the API does. Once the API has relevance or content search (its roadmap), `MemosPage` and `SharedSearch` would offer it, and the title suggestions would follow the new results.

## Known shortcuts

- **The hourly update check's interval is never cleared** (`UpdatePrompt.tsx`), as the component lives as long as the app. If it ever unmounts (a layout change, a test harness), clear it there.

## Docs upkeep

- **A link check in CI.** The docs link to each other and to the API's docs by anchor, and a renamed heading breaks them silently. A small script over `README.md`, `CLAUDE.md` and `docs/*.md` (relative files, anchors as GitHub's heading slugs) would fit in the `check` job, without a new dependency.
- **Screenshots** in `features.md`, for the screens that are hard to picture: the list page with its summary, the conflict choices, and the update notice.
