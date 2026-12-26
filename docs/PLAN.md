# boltK plan

boltK is an unofficial, lightweight and moddable Android client for Kleinanzeigen,
built the same way as [boltV](https://github.com/LuminoOwO/boltV): a small native shell
around the marketplace's mobile website that looks and feels like the official app, with
built-in mods on top.

boltK exists because a boltV user asked for a Kleinanzeigen version of the bolt apps.

Status: **0.1.0 released (2026-12-26).** This plan was written before the code and is kept as
the record of what was decided; what is built is in [CHANGELOG.md](../CHANGELOG.md).

## 1. What Kleinanzeigen is (and how it differs from Vinted)

- Germany's largest general classifieds marketplace (formerly eBay Kleinanzeigen; owned by
  Adevinta since 2021, renamed in 2023). It claims about 36 million monthly users and over
  50 million listings.
- **Classifieds, not a shop.** Most deals are local: message the seller, haggle ("VB" means the
  price is negotiable), meet, pay cash. It also has "Zu verschenken" (free), swaps, "Gesuche"
  (wanted ads), and big verticals: cars, real estate, jobs, services, pets.
- **Optional shipping and payment:** "Sicher bezahlen" (buyer protection up to 2,000 €; the
  buyer pays 0.35 € + 4.5 %), "Direkt kaufen" (fixed-price buy now, opt-in per listing), and
  DHL/Hermes labels inside the platform.
- **Private and commercial sellers.** Commercial sellers ("PRO") pay for packages and can now
  message users who saved their listing. Paid visibility for everyone: Top-Anzeige, Galerie,
  Hochschieben (bump).
- **Ads everywhere, plus a paid way out:** the consent screen is "pay or OK". You either accept
  tracking by about 300 partners, or pay for "Kleinanzeigen Pur" (1.99 €/month) to get no
  external ads.
- **Key screens:** Start (feed), search with category and location/radius, listing page,
  Merkliste (saved listings), Nachrichten (chat), Anzeige aufgeben (post a listing), Meins
  (my listings, settings), saved searches ("Suchaufträge") with alerts, user profiles with
  ratings and badges.

Compared with Vinted:

| | Vinted (boltV) | Kleinanzeigen (boltK) |
|---|---|---|
| Deal type | shipped, platform payment | mostly local pickup, cash, haggling |
| Site tech | React 19, hydration traps | server-rendered classic site (Zepto), simpler to inject into |
| Dark mode on the site | full token set | none: boltK has to build it |
| Bot protection | DataDome | Akamai-style sensor script (and possibly DataDome) |
| Login | Vinted email login | Auth0 login page (login.kleinanzeigen.de) |
| Biggest pains | slow loads, clutter | ads, scams in chat, noisy results (PRO/commercial, promoted, wanted ads) |

## 2. Probe of the mobile site (2026-12-25, logged out)

- Pages are server-rendered HTML. Addresses are readable and stable:
  - search: `/s-<words>/k0`, paged with `/s-seite:N/…`;
  - category: `/s-<slug>/c<id>`;
  - listing: `/s-anzeige/<slug>/<id>-<category>-<place>`;
  - `/s-suchen.html` (all categories), `/m-merkliste.html`, `/m-nachrichten.html`,
    `/p-anzeige-aufgeben.html` (all three send you to login when signed out).
- Hosts: `www.`, `static.`, `img.`, `gateway.`, `api.`, `login.kleinanzeigen.de`;
  `cdn.auth0.com`; trackers and ads: `server.sgtm-legacy.kleinanzeigen.de` (server-side
  Google Tag Manager), `googletagmanager.com`, `cdn.adjust.com`, `*.kameleoon.io`,
  `pagead2.googlesyndication.com`, prebid; `unpkg.com`.
- The site ships ad-blocker detection scripts.
- A script served from a random-looking path on `www.` is the bot sensor. **It must never be
  blocked, faked or bypassed.**
- Light theme only (page background rgb(244,242,239)); no `prefers-color-scheme` rules.

## 3. What carries over from boltV

Everything that made boltV good stays the same:

- **Goals, in order:** feels 1:1 like the official app, then light and fast, then privacy, then
  moddable. Users shouldn't have to adjust to a new app, only to better
  features and QOL.
- **Build:** Java 8, no lambdas, no libraries, no Gradle. `build.sh` with aapt2 / javac / dx /
  uber-apk-signer. Size: don't bloat it.
- **Shell:** page layers per tab (Back keeps the page under it), native bottom bar, native photo
  viewer, native search page (history with delete, empty search = all listings), native
  settings in the official app's look, pull to refresh, outlines and shine while loading, no
  half-built pages.
- **Mod system:** built-in mods (`assets/mods/<id>/mod.json|css|js`), per-mod native settings
  pages (switch, choice, custom number, words, lists), permanent mods for the core look, user
  mods imported from zip or folder with a warning.
- **Privacy:** host blocklist for ads and trackers, no analytics, session-only photo cache by
  default, custom MB limits for everything that stores data.
- **Notifications:** checked the way the site itself does it, from a hidden WebView on the real
  domain, 30 min default (off/15/30/60), stop after any refusal, notification categories like
  the official app. Optional mod: take over the official app's notifications (permission only
  when the mod is on, no official logo).
- **Themes:** colour schemes, icon follows the scheme (on by default), OLED black, dark mode
  (off / on / system).
- **Releases:** semver, versionCode from the commit count, `-dev.N` builds, own release key in
  CI secrets, CHANGELOG section as release notes. Bug fixes are released without asking;
  features need an OK.
- **Rules:** never bypass bot protection, captchas or login checks; never block login, payment
  or anti-fraud hosts; no assets or code from the official app; English in code and docs; the
  test account never messages anyone and never buys.

Reuse plan: start boltK from a copy of boltV's shell (fresh history, new package
`io.github.luminoowo.boltk`). Then strip the Vinted-specific code and keep the generic parts:
layers, photo viewer, settings UI, mod system, image cache, site files, skeletons, animations,
notifications framework and schemes. Later these can move into a shared core used by both apps.

## 4. Built-in mods (same kind as boltV's)

**Core look (always on):** app look, ad hiding, search page, inbox tabs.

**Carried over and adapted:**

| Mod | Default | Kleinanzeigen twist |
|---|---|---|
| Infinite scroll | on | follows the site's `s-seite:N` pages, paced, stops at the site's page cap |
| Real price | off | price + shipping + Sicher bezahlen fee when shipping is offered; "Nur Abholung" items show the distance instead; estimates marked ≈ |
| Price history | off | remembers prices you've seen; shows drops (sellers lower prices a lot here) |
| Keyword mute | off | also mutes sellers |
| Default filters | off | your default location and radius, private sellers only, "Versand möglich", price range: set once in the site's own filters, never re-added after you remove them |
| Save photos | on | Download/boltK |
| Offline Merkliste | off | the saved-listings copy, paced even slower than boltV's (Akamai) |
| Fast inbox | on | pictures of Nachrichten and chats while the live page loads |
| Animations | on | outlines, shine, slides, press feedback, heart pop; every part a switch |
| Official app's notifications | off | takes over the official app's pushes |

**New, Kleinanzeigen-specific ideas:**

| Mod | Default | What it does |
|---|---|---|
| Scam guard | on | warns, locally, in chats and on listings about the classic tricks: payment links outside the site, "PayPal Friends", WhatsApp or phone numbers, prices far below similar listings. Warnings only; nothing is ever blocked or sent anywhere |
| Result cleaner | off | separate switches to hide promoted listings (Top/Galerie), commercial sellers, wanted ads ("Gesuche"), duplicate re-posts and "Zu verschenken" |
| Distance badge | on | km from your location on cards, from the site's own data |
| Saved-search alerts | off | new listings for your Suchaufträge as notifications, using the site's own data at a slow pace |
| Seen listings | off | dims listings you've already opened |
| Reply templates | off | your own quick texts ("Is it still available?", "Last price?") to insert into the chat field. Nothing is sent automatically |
| Copy listing | on | "Copy link" and "Copy text" in the listing's ⋮ menu |

## 5. Order of work

1. **Groundwork (0.1.0):** official Kleinanzeigen app installed on the VM through Aurora; a test
   account is signed in in both apps. Shell copied from boltV and stripped; package,
   name, icon and blocklist; consent handling (see questions); Auth0 login works in the
   WebView.
2. **Parity pass:** screen by screen against the official app, light and dark (boltK's own dark
   theme for the site). Tabs, Start, search and filters, listing page, Merkliste, Nachrichten,
   Meins, settings, posting a listing (view only).
3. **Notifications and saved searches.**
4. **Mods, one at a time** in the order the maintainer picks. Each is tested on the VM and released.
5. **Name check, logo and colours, then publish** (license, README note "not affiliated with
   Kleinanzeigen", release key).

## 6. Risks

- **Ad blocking hits the business model** (ads + Pur). boltV blocks ads too, and ad blocking
  itself has held up in German courts (BGH, "Werbeblocker IV"). But Kleinanzeigen detects
  blockers and could ban accounts. The README should say so.
- **Bot protection:** Akamai-style protection reacts to request patterns. Every background
  request (notifications, offline Merkliste, saved searches) has to be rare, paced, sent from
  the real WebView, and stop at the first refusal.
- **Terms of use:** automated access is very likely forbidden. Mods only read what the user's
  own browsing loads, plus a few paced lookups like a person would make.
- **Trademark:** the name and icon must not use "Kleinanzeigen", its logo or its lime green.

## 7. Decisions (2026-12-25)

1. **Consent screen:** privacy first. boltK rejects everything optional on the consent screen
   by itself (the site's "Datenschutzeinstellungen" path), as far as the site allows that
   without paying. Ad and tracker hosts are blocked anyway.
2. **App language:** boltK's own screens are English by default and German when the phone is
   set to German.
3. **Test account:** a separate test account is used on the test device.
4. **First milestone:** parity with the official app (look and all functionality), together
   with the privacy mod (ad blocking, cookie and consent handling). Everything else waits
   until that works.
5. **Name and look:**
   - The name boltK is final. The logo uses boltV's style.
   - Theming is exactly like the official app: the same light and dark themes, contrast and
     layout.
   - The accent comes from boltV's colour schemes, with the same names. boltK pink is the
     default.
   - One extra option, off by default, brings back Kleinanzeigen's own colours.
