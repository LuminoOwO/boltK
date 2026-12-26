# Mods

A mod changes how Kleinanzeigen pages look or behave inside boltK. Each one is a folder with up to
three files. They're injected into every Kleinanzeigen page, the same way as the app's own styling.

The app's own look and its optional features are built-in mods themselves (`assets/mods/`).
The ones marked *always on* are part of the app (`"permanent": true`): they aren't listed in the
settings and can't be turned off. The others can.

| id | What it does |
|---|---|
| `app-look` | *always on*: no site header, menu or footer; a title bar on pages you open (the tab's name on Favourites, Messages, My ads and Post); Favourites with Saved ads \| Saved searches tabs; Home with the search pill, bell, category icons and a feed of new listings; hearts on cards (the site's watchlist); pages made for computers fitted to the phone |
| `search-page` | *always on*: results with Back, the search field and filter chips (the filters set first, with an X) at the top; compact cards; the filter page as the app's sheet, with the order |
| `item-page` | *always on*: the listing with its photo from the top, Back, save and share over it, a title bar once scrolled, the key facts in a card and one bar for contacting the seller |
| `post-page` | *always on*: the ad form laid out for the phone, each field under its name |
| `privacy` | rejects the cookie banner for you (only what is needed), blocks ad and tracking requests, hides empty ad slots; each with its own switch |
| `animations` | each part with its own switch: loading outlines (where the page's photos, text and buttons were last time, kept per kind of page) with a moving shine; photos fading in; pages sliding; tabs fading; the tab icon bouncing; press feedback on cards, buttons and chips; the heart popping |

Turn mods on or off under **Profile → boltK settings → Mods** (or long-press the Profile
tab). The page reloads with the new set.

## Format

```
<id>/
  mod.json   required  {"name": "...", "description": "...", "enabled": true, "settings": [...]}
  mod.css    optional  added to the app's stylesheet
  mod.js     optional  run on every page pass (see below)
```

- `id`: lowercase letters, digits and `-`, up to 41 characters.
- `enabled` is the default for built-in mods. Mods you add yourself always start off.
- `permanent: true` (built-in mods only) keeps a mod on and out of the settings list.
- Order: built-in mods by id, then user mods by id. Later CSS wins on equal specificity.

## Settings

A mod can have its own settings page in the app. `settings` in `mod.json` is a list of entries;
each value entry has a `key`, a `title` and optionally a `default` and a `sub` line. Values are stored
by the app and handed to the mod as `boltk.settings` (an object keyed by `key`).

| type | shows | value |
|---|---|---|
| `section` | a section heading (`title`) | — |
| `info` | a line of explanation (`text`) | — |
| `switch` | an on/off row | `true` / `false` |
| `choice` | a page with one choice of `options` (`[{"value": ..., "title": ..., "sub": ...}]`); with `"custom": {"unit": "MB", "min": 20, "max": 50000}` also a "Custom" row that asks for any whole number in that range (use it for every size a mod stores) | the chosen `value` (a custom one as a string of digits) |
| `multi` | a grid of chips (`options` as strings, `columns`; `short` names it in summaries), with "Clear selection" | list of strings |
| `words` | a list of texts typed in (`add` is the field's hint); tap one to remove it | list of strings |
| `folder` | a folder picked with Android's folder picker (`default_title` names the default, `info` explains it) | the folder's URI, `""` for the default |
| `list` | a list of entries added with `add`; `source: "brands"` searches the site's brands (`search_hint`); each entry has its own `fields` (any of the types above) | list of objects |

See `assets/mods/animations/mod.json` for an example.

## Adding your own

In **boltK settings → Mods**, tap **Add a mod from a file** (a `.zip`) or **Add a mod from a
folder**. boltK copies `mod.json`, `mod.css` and `mod.js` (at the top of the zip or folder, or in one
folder inside it; nothing else is read, 1 MB per file at most). The id comes from `"id"` in
`mod.json`, else the folder or file name. Adding a mod with the same id again updates it.

It shows in the list as "(added by you)" and starts off; turning it on asks you to confirm once.
Its page has **Remove this mod**. The files live in
`Android/data/io.github.luminoowo.boltk/files/mods/<id>/` (other apps can't write there), so you can
also copy a folder there over USB or adb.

## Writing CSS

- The page has `html.boltk` and `html[data-boltk-page=...]` with one of `home`, `search`,
  `catalog` (results and categories), `filters`, `item`, `member`, `inbox`, `favourites`, `searches`, `mine`,
  `settings`, `sell`, `consent`, `other`.
- Dark mode is `html[data-theme="dark"]`. Use the site's colour tokens so both themes work, always
  in their `-rgb` form, e.g. `rgb(var(--kds-sema-color-surface-rgb))` (page background),
  `rgb(var(--kds-sema-color-on-surface-rgb))` (text), `rgb(var(--kds-sema-color-interactive-rgb))`
  (links and accents); `rgba(var(--kds-sema-color-on-surface-rgb), .14)` makes a divider.
- The site has older pages (ids and `adlist--item`-style classes) and newer ones (Tailwind classes).
  Prefer ids; match Tailwind classes with `[class*="..."]`.
- While a mod shows something that isn't the page's usual first screen (a part of the page opened
  over it), it can set `html.boltk-no-outline`: the Loading outlines mod then doesn't measure the
  page for the next time.

## Writing JS

`mod.js` runs as the body of `function (boltk) { ... }` on every page commit, load and history
update, so it must be idempotent (check whether your element already exists before adding it).
Errors are caught per mod and logged to the console as `boltK mod <id>:`.

`boltk` has:

| | |
|---|---|
| `boltk.page` | the page kind (as in `data-boltk-page`) |
| `boltk.dark` | `true` in dark mode |
| `boltk.oled` | `true` when OLED black is on (in dark mode only): surfaces are black, not dark grey |
| `boltk.version` | the app version, e.g. `"1.1.0"` |
| `boltk.texts` | the app's own UI strings (`inbox`, `favourites`, `myads`, `post`, `save`, `share`, `back`, `settings`, `location`, `category`, `price`, `filters`, …) |
| `boltk.settings` | this mod's settings values (see Settings) |
| `boltk.once(key, fn)` | runs `fn` once per document |
| `boltk.ready()` | says the page is whole: the app shows it at once instead of waiting until it has held still for 200 ms. Call it only when you know nothing visible is still to come (the filter page calls it once the site has drawn the rows of its categories) |
| `boltk.fetchPage(url)` | `fetch(url)` with the site's cookies, like opening the page. Gives the `Response` |
| `boltk.ready(el)` | whether you can add to `el` now. The site's React takes over the page's HTML a while after it shows; adding inside a part it hasn't taken over yet makes it throw that part away and build it again (its loading skeleton flashes). When this says `false`, skip the change: the mods run again once `el` is ready. Adding to `document.body` is always fine |
| `boltk.onBack(fn)` | Back: `fn` is called before the app goes back; return `true` when it closed something of yours (a menu, a sheet) and Back stops there. Register once per page (in `boltk.once`) |
| `boltk.settled()` | `true` once every `boltk.ready` a mod asked has come true (or was given up on) and the site has taken the page over. The app keeps a new page covered until then, so a mod that waits with `boltk.ready` is in place when the page first shows. Item pages are the exception: they show as soon as the server-drawn page is styled, so a mod that adds to one after `boltk.ready` should keep its room with CSS until then (as real-price and item-page do) |

## Rules

- Mods run with the page's rights on Kleinanzeigen pages. The page also has `window.boltkApp`, the
  app's small bridge: `open(url)` (a Kleinanzeigen link as its own page), `back()`,
  `share(url, title)` (Android's share sheet), `photos(json, index)` (the photo viewer),
  `settings()` (boltK's settings), `swipeTab(dir)`, `swipeOk(bool)`, `outline(url, json)` and
  `preload(url)`/`cancelPreload()` (used by the app itself). It only acts for the page on screen and
  only for https Kleinanzeigen links. Still, only install mods you have read or trust: a mod can do
  anything the signed-in website can.
- A mod must not touch payment or sign-in flows, captchas or the site's bot protection, and must
  never send messages or post anything by itself.
- Built-in mods follow the project's rules: no assets taken from the official app, no tracking,
  no third-party code.
