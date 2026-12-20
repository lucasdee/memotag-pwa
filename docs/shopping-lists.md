# Shopping lists

How the app shows and changes shopping lists and their items, so that several people can check items off in a shop at the same time. What users see is in [features.md](features.md#shopping-lists); the API's side (how lists, items, prices and the catalog are stored, and why) is in memotag-api's [docs/shopping-lists.md](https://github.com/lucasdee/memotag-api/blob/main/docs/shopping-lists.md).

## Shared with memos

Lists are shared, loaded, searched and edited like memos, by the same components: `components/shared/` serves every `SharedKind` (`'memo'` and `'list'`, in `hooks/useSharing.ts`). The form with its drafts and 409 choices, the loader that keeps a list on screen, the search kept in the address, and the sharing dialogs are the memo ones (see [editing.md](editing.md)). A change to how memos are shared, loaded, searched or edited usually belongs there and reaches both.

Lists have their own query keys (`shoppingListsKey` > `listKey(uuid)` > `itemsKey(uuid)` and `listAssignmentsKey(uuid)`), hooks (`hooks/useShoppingLists.ts`) and error codes (`SHOPPING_LIST_*`).

## Items

### Seeing others' changes

An open list and its items refetch every 15 seconds (`LIST_POLL_MS`), so what others add or check shows up without reloading. React Query pauses this while the tab is hidden, and it stops after a 403: the list is gone or no longer shared.

### Checks and edits show at once

Checks and field changes go through `useItemChange` (`useCheckItem`, `useUpdateItem`):

- **The items show them from the pending mutations' variables** (`usePendingChanges`), laid over what was loaded, not by editing the cached items. A poll that lands while a check is on its way can't undo it, and a failed change needs no rollback: the item simply shows what it had.
- **They share one mutation scope per list**, so they reach the API one at a time, in the order they were made: checking and at once unchecking an item leaves it unchecked.
- **A check sends the state, never a toggle** (`{ checked: true }`), so two people checking the same item don't undo each other.
- **None waits for the refetch after another.** Each refetches the items when it settles, without waiting, so a burst of checks on a slow connection goes out at once.

Adding and deleting items don't wait for their refetch either, so the next item can be added at once.

### Adding

The Add an item field suggests products once typing pauses. Enter looks the typed name up itself rather than trusting the suggestions, which may not have caught up: a name typed and entered at once would otherwise lose its product.

### Prices and totals

- Prices are typed in the major unit ("12,50" or "12.50") and kept in the minor unit the API takes.
- An item costs its quantity times its unit price, rounded half up to the minor unit, per item; a list's total adds these up (`utils/items.ts`: `itemTotalMinor`, `listSummary`). That mirrors the API, which reports each list's `totalMinor` for the cards. The summary above the items computes its own, as it follows checks and edits still being saved.
- The fake API in the unit tests (`recount` in `src/test/handlers.ts`) computes totals on its own rather than importing `utils/items.ts`, so a mistake in either shows.
- Quantities are 0.01–9999.99 with at most 2 decimals (`parseQuantity`, `validateItem`), as the API allows.

### Currency

A list's currency changes only while no item has a price: the API refuses it otherwise (409 `SHOPPING_LIST_CURRENCY_LOCKED`), so `ListItems` greys the picker out then. A new list takes its author's default, set in Settings > Profile. `CurrencyPicker` serves both places, listing the currencies the browser's `Intl` knows, by code or by name in the app's language.

## The catalog

- The categories' order is changed by dragging with dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`), or with the up and down buttons, which need no dragging. A drag handle has `touch-action: none`, so a finger drags instead of scrolling. dnd-kit's screen reader texts (instructions, announcements, role description) are English only, so they come from the catalogs.
- A new order shows at once while it is saved. On a 409 (a category added or deleted meanwhile), the old order comes back, the categories are reloaded, and the page says why.
- Items are dragged between category groups on a list's page the same way.
- **A category's icon** is one of the API's `CategoryIcon` keys, and each key has a drawing in `src/assets/categoryIcons/` (`utils/categoryIcons.ts` maps them; `tsc` fails when the API has a key without one). `CategoryLabel` paints the drawing in the colour of the text around it through a CSS mask, so one file serves every theme, and hides it from screen readers, as the name always shows. A key this version of the app has no drawing for (one the API added later) shows only the name.
- **Edit sends only what changed** (name, icon or both), so it can't undo a change another MOD made to the other meanwhile.

## Findings

- **Pending variables, not an edited cache.** With the usual optimistic update (editing the cached items), a poll landing between a check and its response would put the old state back, and a failure would need a rollback to the state from before. Showing the pending variables over the loaded data avoids both.
- **The currency picker keeps the picked currency in its own state while it is saved.** A refusal that came at once never rendered the mutation as pending, so the picker would have gone on showing the refused currency.
- **A 422 for the unit price was swallowed.** The form named the field differently from the API's `details`, so the error matched no field; it now lands on the price field.
- **The app bar no longer fit at 600 px** with a fifth link, so the menu now takes over below 900 px (phones and tablets held upright).
- **Title suggestions leave out lists found only by an item's name,** as their titles don't contain what was typed.
- **E2E specs that create categories** run in the `system-settings` project: one added meanwhile made the catalog spec's reorder fail with a 409.
- **A keyboard drag in Playwright waits for each announcement, and for dnd-kit's timer after the pick-up.** An arrow key pressed before dnd-kit has measured the rows moves nothing, and Playwright presses keys faster than anyone. The pick-up's announcement can also come before dnd-kit listens for the arrow keys, which it starts in a `setTimeout`, as Chrome handles input before timers: the spec runs one zero-delay timer in the page before the first arrow key. Without it, the arrow key moved nothing in 3 of 5 runs once the spec did a little more before the drag.
- **An icon raised its label's line.** An `inline-flex` box takes its baseline from its first item, here the empty icon, whose bottom edge then sat on the text's baseline: headings with an icon were 4–5 px taller than those without. `CategoryLabel` is `vertical-align: top`.
- **The items can start below the test window** (under the list's details and the Add an item field), so the drag spec scrolls an item into view first: the mouse can't reach it otherwise.
- **Polling costs** two requests every 15 seconds for each open list (the list and its items), only while its tab is visible.
