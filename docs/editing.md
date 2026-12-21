# Editing without losing work

The memo and shopping list forms (`SharedForm`, for both) make sure nothing typed is lost: not by leaving, a reload, an expired session, someone else's edit, a deleted memo or a dropped connection. This document explains how each part works, how they fit together, and what we learned building them. What users see is in [features.md](features.md#never-losing-work); the rules the code must keep are under "Forms and navigation" in [CLAUDE.md](../CLAUDE.md).

## The parts

| Protects against                     | How                                                                                            | Where                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Leaving the form within the app      | Blocks the navigation and asks                                                                 | `useUnsavedChangesGuard`, `UnsavedChangesDialog`                       |
| Log out                              | The guard reports to a context the app bar reads                                               | `unsavedChangesContext.ts`, `AppLayout`                                |
| Reload, closed tab, crash            | A draft on the device, written on every change                                                 | `utils/memoDrafts.ts`, `SharedForm`                                    |
| An expired session                   | The draft is kept when the form unmounts after the session ended, and offered after logging in | `SharedForm`, `AuthProvider`, `RequireAuth`                            |
| Someone else's edit meanwhile        | The edit names its version; a 409 offers three ways on                                         | `SharedForm` (`baseVersion`), `useUpdateMemo`, `useUpdateShoppingList` |
| A refresh that fails                 | The loaded item stays, with a warning above it                                                 | `SharedLoader`                                                         |
| The item deleted or the role lowered | The form stays, locked, and offers to save as a new item                                       | `MemoEditorPage` and the list editor (`locked`, `onSaveAsNew`)         |
| The connection dropping              | A notice over the page, and saves fail at once instead of waiting                              | `Offline`, `queryClient.ts`                                            |

## How it works

### Leaving and logging out

- `useUnsavedChangesGuard` blocks navigation with React Router's `useBlocker` while the form has changes, and asks the browser for its own prompt (`beforeunload`) on reloads and closed tabs. `useBlocker` needs a data router, which is why `main.tsx` uses `createBrowserRouter` while `App` still declares its routes with `<Routes>`.
- A form counts as changed when its values, compared as they would be saved, differ from where it started: undoing an edit stops the prompt.
- After a save or delete, the page calls `allowNavigation()` right before it navigates, or the guard would block its own navigation.
- The guard reports to `UnsavedChangesContext`, which `AppLayout` provides, so Log out asks "Discard and log out" in place of its plain "Do you want to log out?".

### Drafts

- While the form differs from the item, `SharedForm` writes its values to `localStorage` on every change, under `memoDraft:<userUuid>:<memoUuid|new>` (`listDraft:` for lists), with the version the changes were made to.
- When the form opens and finds a draft, it starts from it, says so, and offers Discard.
- The draft is removed when the changes are saved, discarded or undone, and when the form unmounts within the app (leaving it, saving, deleting). A reload or a closed tab never unmounts it, so the draft survives those.
- An expired session is the exception: the form unmounts, but keeps the draft, and `RequireAuth` brings the user back to the form after logging in.
- Logging out and deleting the account remove all of the user's drafts (`AuthProvider`), so nothing they typed stays on the device.
- **A copy** of a memo (Make a copy passes its values as `CopyState` in the location state) is the new form's starting point, counted as unsaved changes, so it is kept as a draft and leaving asks. A new-memo draft that was already there comes first, and its Discard starts over from the copy.
- **Something shared from another app** opens the form the same way, with one difference: a new-memo draft that is already there gets the share added at its end (`addToDraft`, before the form reads the draft), and a message says so. Discard then starts over from the share alone.
- Storage may be blocked or full; then nothing is kept, and the browser's leave prompt is the only protection. Every access goes through `utils/storage.ts`, which never throws.

### Versions and conflicts

- `SharedForm` keeps the version its changes were made to (`baseVersion`, also stored in drafts) and saves with it as `expectedVersion`. The API answers 409 when the item has another version by now.
- On a 409 (or a 403), `useUpdateMemo` and `useUpdateShoppingList` refetch the item. The form keeps the changes and offers:
  - **Save mine anyway:** saves over the newest version, with that version as `expectedVersion`, so a third edit meanwhile is still caught;
  - **Load their version:** drops the changes;
  - **Save as a new memo** (or list): keeps both, titled "… (copy)".
- The same choice shows before saving when a background refetch brings a newer version, or a restored draft was made to an older one. The buttons wait until the newer version has loaded, so neither acts on stale data.

### Keeping the form on screen

- Once `SharedLoader` has loaded an item, a failed refetch adds a warning above it instead of replacing the page: with Retry, or, for a 403, saying it is gone. Replacing the page would unmount the form, and the form deletes its draft on unmount. The warning sits in a fixed slot before the item, so it appearing doesn't remount the form.
- When the item is gone, or the user's role no longer allows editing it, the editor keeps the form **locked**: saving is disabled, the changes and draft stay, and a warning offers Save as a new memo (or list). It redirects to the item's page only when there are no changes and no kept draft.

### Offline

- The offline notice is a snackbar over the routes, which stay mounted, so a form keeps its values while the connection is down.
- Mutations run even offline (`networkMode: 'always'` in `queryClient.ts`), so a save fails at once with "Cannot reach the server" and the form keeps its values.

## Findings

What we ran into, and why things are the way they are:

- **An expired session used to drop exactly the changes being saved.** Pressing Save is often what finds the session over. That led to the first drafts, kept only on session expiry, and later to writing a draft on every change, as a reload or a closed tab lost work just as well.
- **The full-screen offline page threw away edits.** It replaced the route tree, unmounting the open form; nothing navigated, so the guard never asked, and its Try Again button reloaded the page. It became a snackbar over the page.
- **React Query's default would have made offline saves worse.** It pauses a mutation until the connection returns, then sends the values from when Save was pressed and navigates away, dropping whatever was typed meanwhile. Hence `networkMode: 'always'`.
- **The loader's error page deleted drafts.** A refetch that failed (a server error, or a 403 after the memo was unshared) replaced the editor with the error, which unmounted the form and deleted its draft. The loader now replaces the page only when it has nothing loaded.
- **Redirecting a user who lost the right to edit deleted their changes** the same way, and a draft kept for such a memo was never offered again. The form stays, locked, with Save as a new memo.
- **The draft's base is kept apart from the form's starting values,** so a background refetch can't hide that the item changed since the changes began.
- **Drafts made before memos had versions** have no `baseVersion`: they are compared by content, and saved without `expectedVersion`.
- **Milkdown reports changes after a 200 ms debounce,** so a quick Save would miss the last keystrokes. The editor reports every change without it.
- **Creating a memo replaces the form's history entry,** so Back after creating a copy doesn't reopen a filled copy form.
- **A second share would have stayed out of sight.** A share is a draft at once, so sharing two links in a row found the first one's draft, and the form shows a draft before the values it is opened with: the second link would only have appeared after Discard, and been lost on saving. Hence adding to the draft.
- **An E2E test can find its own draft** from an earlier step: the theme spec types into the new-memo form three times across page loads, so it selects the field's text before typing.
