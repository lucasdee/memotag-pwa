# Features

What the app does for its users, screen by screen. How it is built is in [architecture.md](architecture.md); the API it talks to is [memotag-api](https://github.com/lucasdee/memotag-api).

## Signing in and the app bar

- A home screen with Log in and Register, and the login and register pages. Every other page needs a signed-in user. Signing in lands on the [Welcome page](#welcome-page), and so does opening the app while still signed in.
- Opening a page that needs a signed-in user asks to log in first, then shows that page. Registering instead leads there too, with or without the emailed code.
- **Passwords**, when registering and when changing one: at least 12 characters, with a lowercase and an uppercase letter, a digit and a symbol (letters with accents count, and so does a space as a symbol), and not containing the username or the part of the email address before the `@`. The field says so before anything is typed, and the app checks it before sending. The API also refuses a common password with digits and symbols added (`Password123!`) and one found in a data breach; that shows on the field too. Logging in still takes passwords set before these rules.
- Signed-in pages have an app bar with the Memotag logo, which leads to the Welcome page, dark in every theme so the logo reads on it, and links to Home (the Welcome page), Memos, Shopping and Settings, and Log out. On phones and tablets held upright (narrower than 900 px), the links and Log out are in a menu. Log out asks first ("Do you want to log out?").
- An expired session sends the user to the login page and, after logging in, back to the page they were on. Logging out or deleting the account goes to the home screen.
- **Confirming the email address:** while an ADMIN requires it (Settings > System), registering shows a code screen instead of signing in: the API emails an 8-digit code, in the app's language, and the user enters it to sign in. Spaces in a pasted code don't count. Logging in to an account that still waits for its code shows the same screen.
  - Send a new code emails another, which replaces the old one, and then waits a minute before it can be pressed again, as the API sends no code sooner. Right after registering it starts that minute already waiting, and so it does after the email couldn't be sent, as the API stored the new code before it failed.
  - A wrong code is marked on the field; one that expired, or whose 5 tries are used up, says to ask for a new one. Back returns to the form, empty after registering. Registering again with the same username and password replaces the account still waiting for its code, so a mistyped email address can be corrected at once.
  - The code screen keeps the username and password in memory only: after a reload, logging in again brings it back.

## Welcome page

At `/home`, from the app bar's logo and Home link:

- the app's icon and a greeting by display name, or username without one,
- how many memos and shopping lists the user has, those shared with them included,
- buttons to create a new memo or a new shopping list,
- the 5 memos edited last, by anyone, each with the date of its last change,
- the 5 shopping lists changed last, each with how many of its items are checked, or Completed. Adding, editing or checking an item moves its list up; deleting one doesn't, as the API doesn't record when.

Below each five, a link leads to all of them, which stay sorted by when they were created. If they can't be loaded, the page says so and offers Retry, and the buttons still work.

## Settings

| Tab        | Who sees it | What's on it                                                                                                                                               |
| ---------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Profile    | Everyone    | The account (email, global role, member since, user id), the display name, the default currency of new shopping lists, Change password, and Delete account |
| Local      | Everyone    | This device's settings: language, theme, editor mode, date and time, battery, keeping the screen on, the screen saver, and the app's version               |
| System     | Everyone    | Allow new users to register, and require them to confirm their email address, which only ADMINs change; ADMINs also see Roles                              |
| Categories | Everyone    | The shopping categories; MODs and ADMINs change them                                                                                                       |
| Products   | Everyone    | Everyone's products; MODs and ADMINs change them                                                                                                           |

The tabs scroll sideways on phones.

### Profile

- The display name and the default currency are changed here. A new account's currency is USD; lists already made keep theirs.
- **Changing the password** asks for the current one and the new one twice. **Sign out other devices**, on unless unticked, ends every other login, so a password someone else may know leaves no session behind; this browser stays signed in, in all its tabs. Signed-out devices notice when they next refresh their session, a few minutes at most, or at once on a reload. A wrong current password shows on its field, a message confirms the change, and password managers offer to update the saved password (the dialog names the account to them). The API then emails the account, in the app's language, when the password changed and whether the other devices were signed out, so an owner who didn't make the change hears of it.
- **Deleting the account** asks for the password. It deletes the memos and shopping lists the user wrote, the assignments they made, and their access to memos and lists shared with them, then signs them out.

### This device (Local)

Everything on this tab is remembered on the device, not the account.

- **Language:** System (the default) follows the browser's languages, in Polish if it prefers Polish and in English otherwise, also when they change while the app is open. English and Polski fix the language. Dates are written in the app's language as the browser writes it (British or American English), and MUI's own texts (an Autocomplete's Clear, an Alert's Close) follow too. The API's errors are worded from their codes; its messages for invalid fields (422) stay in English, but the app's own checks catch nearly all of them first. How it works: [i18n.md](i18n.md).
- **Theme:** System (the browser's light or dark, the default, following the system when it changes), Light, Dark, and Extra dark (pure black for OLED screens, with surfaces set apart by thin borders instead of a lighter tint). The stored theme is applied before the app loads, so a dark theme doesn't flash white.
- **Editor mode:** whether memo content opens formatted or as markdown source (see [Markdown](#markdown)).
- **Date and time, and battery,** in the app bar, at its right end after Log out (on phones, left of the menu button). Both are off by default.
  - The date and time ("13 Dec, 14:05", in the app's language) update every minute.
  - The battery level shows above the date and time: an icon for the charge (charging icons while charging, an alert below 20%) and the percentage. A computer (without a touch screen as its main pointer) doesn't show it at 100% and charging, as Chromium reports the same for one without a battery.
- **Keep the screen on** (off by default) stops the screen from turning off and the device from going to sleep while a signed-in page is open and in view. The browser lets go when the page is hidden, and the app takes it again on return. The browser may still refuse, in battery saver for example, and then the screen sleeps as usual.
- **Screen saver** (off by default) protects an OLED screen that stays on from burn-in. It can be turned on only while Keep the screen on is, and is suspended when that is turned off.
  - It starts after 1, 2, 5 (the default), 10, 15 or 30 minutes, or 1, 2 or 4 hours, without a touch, a key or the mouse in the app's window. The time starts over when the app is hidden and shown again. Preview shows it at once, also while it is off.
  - It covers the whole window in black, with the logo, the time, the date and the battery level (as in the app bar, whether or not that is on), dimmed to the brightness chosen. Every minute they move to a random spot, a little both across and up or down, and never closer than 16 px to an edge.
  - **Brightness** (60% by default) sets how bright its content is, from 10% to 100% in steps of 10, the bouncing logo and its count included: less light wears the screen less. The slider is right below the switch, and shows and works while the screen saver is off too, as it changes what Preview shows.
  - A click, a tap, any key or Android's Back button (in Chromium-based browsers) closes it, and does nothing else on the page underneath, which stays as it was.
  - When a new version is ready, it says "Update available"; the notice with Reload and Later is underneath.
  - **Bouncing logo** (off by default) mimics an old DVD player instead: the logo (`logo512.png`, a quarter of the screen's shorter side) bounces from edge to edge at a random angle, and a number in the centre counts its corner hits, from 0 each time. Under it, "Bounces: 7" counts the edge hits since the last corner hit (or since the screen saver opened), and goes back to 0 at each one. A near corner hit's two edge hits count as the corner hit, not as bounces. Nothing else shows, an update included. Its switches show only while it is on, and stay on while the screen saver is off, as they change what Preview shows:
    - **Show the best scores** (on by default) adds the device's records under the bounces: the fewest bounces between two corner hits ("Fewest: 4", once there is one; the bounces before the first corner hit don't count, as the logo starts at a random spot), and the most corner hits ("Best: 5").
    - **Count only exact corner hits** (off by default): otherwise, hitting one edge within 4% of the logo's size of the other counts too, about one in every few minutes. Exact hits, both edges in the same frame, are rare, and have best scores of their own.
    - **Read out corner hits** (off by default): the device says each corner hit out loud as it comes, with the bounces before it ("4 corner hits, 7 bounces before it"), in a voice for the app's language where the device has one, through the browser's own speech (the Web Speech API), with no screen reader needed. Screen readers announce the same words whether or not it is on, and the count's accessible name includes the bounces ("3 corner hits, 7 bounces since the last one"). Browsers speak only once the page has had a click or a tap, which Preview is; Safari on iPhone and iPad may also want its first words to follow a tap.
    - The count lights up when it goes up, and the best scores when they are beaten. The bounces never light up, as they change every few seconds. They all move every minute like the normal content.
  - In a browser tab, the browser's own bars stay visible, as a page may enter full screen only right after a click. The installed app has none where the system lets it fill the screen, as Android does.
- **The version** the app runs, at the end of the tab: the commit it was built from and the commit's date.

A switch the browser can't support is greyed out and says why (see [Browser support](#browser-support)).

### System

- **Allow new users to register:** ADMINs can turn registration off; everyone else sees the switch greyed out. While it is off, the Register button on the home screen and the link on the login page are greyed out (not hidden) with a note saying registration is turned off, the register page greys out its form, and existing users still log in. If the setting can't be read, registering is offered and the API decides. A registration refused because it was turned off meanwhile greys out the form and keeps what was typed.
- **Require new users to confirm their email address:** off by default. While it is on, new users enter a code emailed to them before they can log in (see [Signing in and the app bar](#signing-in-and-the-app-bar)). Turning it off lets those still waiting for their code log in.
- **Roles,** for ADMINs only: the users whose global role is MOD or ADMIN (themselves included), each with a picker to give them another role (USER, MOD or ADMIN).
  - Find a user searches every user by username or display name, ignoring case and accents, and lists the first 20 matches.
  - Changing your own role asks first; then the admin-only settings and Roles go away at once.
  - The API refuses to change the role of the only ADMIN, and the page says so.

## Memos

### The list and its search

- The memos assigned to you, newest first, each with when it was created and by whom ("You" for your own). The list loads 20 at a time, and more as you scroll to the bottom or press Load more.
- **Search** above the list:
  - by title, in a field always shown, from 2 characters on, ignoring case and accents, with the matching titles suggested as you type;
  - by tags, in the Filter by tags panel, picked from your tags with how many memos carry each;
  - with whether a memo needs all the picked tags or any of them.
- The search is kept in the address, so Back and reloads keep it.

### Reading, writing and copying

- **A memo's page** shows it in full, with the same details as its card, who it is shared with (their role, and who assigned them), and, once it has been edited, when and by whom it was last modified. A card whose content is cut off has Read more.
- **New memo** opens the memo once it is created, in place of the form, so Back returns to where you came from.
- **The editor** (`/memos/<uuid>/edit`) changes the title, content and tags. USERs, who can't edit, are sent from the editor's address to the memo's page.
- **Make a copy,** on any memo shared with you, opens a new memo with its title (as "… (copy)"), content and tags. The copy counts as unsaved changes until it is created.
- **Download,** on the page of any memo shared with you, saves it on the device as a markdown file named after its title. Its menu asks how the file keeps the title: as a heading above the content, or, with the tags, as YAML front matter, which apps such as Obsidian read.
- **Share into Memotag** from other apps: the installed app is in the system's share menu for text, links, and `.md` and `.txt` files. What is shared opens a new memo with it, unsaved until it is created; signed out, you log in or register first.
  - A shared page becomes a link named by the page's title, `[title](link)`, and the memo gets that title. A link inside a sentence, one of several, or one shared without a title stays as it is.
  - A selection shared from Chrome on Android with the link to it is named by the site, such as `example.com`, when Chrome doesn't send the page's title with it.
  - Text without a title leaves the title for you to type. Its line breaks are kept.
  - A file's memo is titled with the file's name. Several files shared at once become one memo.
  - An unsaved new memo is added to rather than replaced (see [Never losing work](#never-losing-work)).
- **Delete** asks first, from the memo's card or page.

### Sharing and roles

A memo is shared by assigning it to other users, found by name, each with a role on that memo. The roles are the API's ([memotag-api's permissions](https://github.com/lucasdee/memotag-api/blob/main/docs/endpoints.md#sharing-and-permissions)); the app only offers what they allow:

| On a memo, you may…               | Author       | ADMIN    | MOD     | USER |
| --------------------------------- | ------------ | -------- | ------- | ---- |
| Read it, see who it's shared with | yes          | yes      | yes     | yes  |
| Edit it                           | yes          | yes      | yes     | no   |
| Delete it                         | yes          | yes      | no      | no   |
| Assign others                     | by your role | any role | as USER | no   |
| Remove others                     | by your role | anyone   | USERs   | no   |
| Leave it                          | no           | yes      | yes     | yes  |

Removing an assignee asks first. Anyone can also remove the assignments they made, if their role is at least as high as the assignee's. The author can't be removed.

## Shopping lists

From the app bar's Shopping link (`/shopping-lists`).

### Lists

- A list has a title, an optional description in markdown, and tags. It is shared like a memo, with the same roles and rules: its author and ADMINs edit and delete it, MODs edit it and assign USERs, USERs read it and check its items off, and anyone but the author can leave it.
- **The lists page** shows the lists assigned to you, newest first, 20 at a time with Load more, each with how many of its items are checked ("3 of 10 checked"), or Completed once all are, and what it costs. It is searched like the memo list, by title or the name of an item on the list, and by tags, kept in the address.
- **A list's page** has its items, who it is shared with, and Edit, Assign, Delete or Leave as the role allows. Its editor (`/shopping-lists/<uuid>/edit`) works like a memo's, with the same protection for unsaved changes (see [Never losing work](#never-losing-work)), saving as a new list where a memo would be saved as a new memo.

### Items

- **Checking off** is for everyone the list is shared with. A check shows at once; checked items sink to the bottom and say who checked them, if someone else did.
- **Adding, editing, moving and deleting** items is for the list's author, MODs and ADMINs.
- **Add an item** suggests the products whose name contains what is typed (everyone's and your own, with their category, marked "On the list" when they are). It adds a product with its category and unit, the name typed on its own (Enter), or the name saved to My products first.
- **A product with variants** (bin bags: 35 l, 60 l, 120 l) asks "Which variant of …?" before it is added, with a button for each: its default variant first, selected and focused, so Enter takes it, then the others, marked "on the list" when they are, and Any for none. Escape, or typing on, closes the question. The item is then named with its variant, such as "Bin bags · 60 l".
- **Each item's menu** edits its name, variant (its product's variants are suggested, but any text will do), quantity (a number with up to 2 decimals) and unit (pieces, kg, l, packs or metres), price per unit, note and category, moves it to a category, or deletes it. The dialog shows what the item costs as you type.
- **Grouped by category,** in the categories' order, with those without one last; an editor can drag an item by its handle into another category's group. A switch in List options (the button beside the Items heading) shows them in one list instead, remembered on the device.
- **Download,** beside List options, is for everyone the list is shared with. It saves the list as a markdown file, in the same two formats as a memo: its description, then its items as they are shown (grouped or not), as a checklist with each one's quantity, prices and note.
- **Others' changes show up** without reloading: an open list refetches its items every 15 seconds.

### Prices and currency

- An item costs its quantity times its unit price, rounded half up to the smallest unit of the list's currency (the cent, the grosz). It shows beside its name, with its quantity and unit price below.
- The list shows how many items are checked, what the priced ones cost together (once some are checked, also what is in the cart and what is left), and how many have no price.
- **Each list has its own currency:** its author's default when it was made. Its author, MODs and ADMINs change it in List options, but only while no item has a price: prices are kept in the currency's smallest unit, so after that it is locked.
- Currencies are picked from those the browser knows, found by code or by name in the app's language.

### My products

Your own products (`/shopping-lists/products`, linked from the shopping lists), which only you can pick for your lists, each with the category it goes in by default, the unit its items start with, and its variants, if it comes in several (up to 20, such as sizes), with the one offered first. They are added, changed and deleted there, or added from a list's Add an item field.

## Shopping catalog

On the Settings page's Categories and Products tabs. Everyone sees them; global MODs and ADMINs change them.

- **Categories** are what lists group items by, in an order like the aisles of a shop. Each can have an icon, one of 26 drawings that come with the app (Fruit, Dairy, Cleaning products, Electronics, …), shown before its name wherever the category appears: a list's group headings, the Add an item suggestions, an item's menu and dialog, and the products. The icons are drawn in the colour of the text around them, so they suit every theme. Categories are added and edited (a name and, picked from a list, an icon), deleted, and put in order by dragging a category's handle (with a mouse, a finger, or the keyboard: Space, the arrow keys, Space, with each step announced to screen readers in the app's language) or with its up and down buttons. A new order shows at once and is saved; if someone added or deleted a category meanwhile, the page says so and shows the categories as they are now.
- **Products** are what everyone can pick, each with the category it goes in by default, the unit its items start with (pieces unless set), and its variants with an optional default, as in My products: typed as chips, with duplicates merged ignoring case; removing the default's chip removes the default. They are searched by name, ignoring case and accents, and the first 40 shown.
- A name already taken, ignoring case and accents, is shown at the name field.

## Never losing work

The memo and list forms, new or edited, protect changes that aren't saved yet. How it works: [editing.md](editing.md).

- **Leaving asks.** Leaving a form with unsaved changes (by Cancel, a link, or the browser's Back and Forward) asks first whether to keep editing or discard them. Reloading or closing the tab gets the browser's own prompt, and Log out asks whether to discard them ("Discard and log out") in place of its usual question. Saving doesn't ask.
- **Drafts on the device.** Unsaved changes are kept on the device as you type, per user and memo or list. They survive a reload, a closed tab or an expired session: the next time the form opens (after logging in again, if the session ended), it starts from them, says so, and offers "Discard them" (which, for a copy or something shared from another app, starts over from that). Saving, discarding or undoing the changes, or leaving the form within the app, removes the draft; logging out or deleting the account removes all of the user's drafts from the device.
- **Sharing into an unsaved memo.** Something shared from another app is added at the end of a new memo's draft, and a message says so. Sharing one link after another collects them in one memo.
- **Someone else's edit meanwhile.** An edit is saved with the version it was made to, and the API refuses it if the memo or list has another version by now. The form then keeps the changes and offers "Save mine anyway" (over the newest version), "Load their version" (dropping them) or "Save as a new memo" or list (keeping both; the new one is titled "… (copy)", shortened if needed to stay within 128 characters). It says the same before saving when a refetch shows a newer version, or when a restored draft was made to an older one.
- **A failed refresh** keeps the memo or list on screen with a warning and Retry, so an open edit isn't lost.
- **Changes that can't be saved any more** (the memo or list was deleted or unshared, or your role no longer allows editing it) stay in the form with saving disabled, and can be saved as a new one instead. The same goes for a kept draft of it; only someone without changes is sent to its page.
- **Offline,** a notice shows over the current page, which keeps the page and any unsaved changes. Saving while offline says the server can't be reached and keeps the form.

## Markdown

Memo content and list descriptions are markdown (CommonMark with GitHub's tables, strikethrough and task lists), written and shown with [Milkdown](https://milkdown.dev).

- The editor has a formatting toolbar and markdown shortcuts (`# `, `- `, `**bold**`, Ctrl+B), and on phones runs from one edge of the screen to the other.
- It can switch to the markdown source, with line numbers and syntax colours ([CodeMirror](https://codemirror.net)) that keep a contrast of at least 4.5:1 for text and 3:1 for dimmed markup and line numbers in every theme. The last mode chosen is remembered on the device, and can also be set on the Local tab.
- Memo cards show a preview of the first lines, faded out with Read more when there is more.
- The editor loads as soon as a page that shows memos or a shopping list opens, usually before the content arrives, and the source view the first time it is opened; until then, content shows as plain text. Once it has loaded, content shows formatted from the start.

## Install, offline and updates

How it works: [pwa.md](pwa.md).

- **Install App,** a button at the bottom right in the theme's colours, once the browser offers to install the app. Elsewhere, the browser's menu installs it.
- **A new version** is never forced: a notice says it is installing, then asks to reload now or later. While the screen saver shows, it says so there.

## Browser support

The app runs in current browsers. A few features depend on the browser:

| Feature              | Needs                                                                                | Elsewhere                                           |
| -------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Battery level        | The Battery Status API: Chromium-based browsers                                      | The switch is greyed out and says why               |
| Keep the screen on   | The Screen Wake Lock API: Chromium, Safari 16.4+, Firefox 126+; HTTPS or `localhost` | The switch is greyed out and says why               |
| Screen saver         | Keep the screen on (above); the battery level in it needs the Battery Status API     | The switch is greyed out and says why               |
| Read out corner hits | The Web Speech API's speech synthesis: all current browsers                          | The switch is greyed out and says why               |
| Install App button   | The `beforeinstallprompt` event: Chromium-based browsers                             | Install from the browser's menu, where it offers it |
| Share into Memotag   | The Web Share Target API: Chromium-based browsers, with the app installed            | Paste into New memo                                 |
