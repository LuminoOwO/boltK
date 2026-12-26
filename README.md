<img src="docs/logo.svg" width="96" alt="boltK logo">

# boltK

A tiny, privacy-focused Android client for Kleinanzeigen, under 400 KB instead of a 69 MB app.
It wraps the Kleinanzeigen mobile website in a native shell. The shell blocks ads and trackers,
adds native tabs, and restyles the site to look and feel like the official app, with what the
website leaves out on phones added back.

boltK was made because someone asked for a Kleinanzeigen app in this style.

Unofficial project, not affiliated with Kleinanzeigen or Adevinta. You use it with your own
Kleinanzeigen account and under Kleinanzeigen's terms; ad and tracker blocking and the app's
restyling are not something Kleinanzeigen supports. Use it at your own risk.

## Download
Get the APK from [Releases](https://github.com/LuminoOwO/boltK/releases) (Android 10 or newer).
Release builds are signed with the project's key; its certificate SHA-256 is
`49:A6:F0:45:67:03:68:B1:A2:A4:26:82:7C:72:28:7E:F5:00:6C:84:79:10:1D:BB:DB:98:A7:16:B8:45:47:75`.
Updates only install over a build signed with that key. What changed: [CHANGELOG.md](CHANGELOG.md).

## Features
- **Looks like the official app:** native tabs (Search, Favourites, Post, Messages, Profile), the
  app's Home with the search field, place pin, saved-searches bell, category icons and the newest
  listings as a two-column grid; search results with filter chips; listings with the photo from
  the top, the key facts in a card, the seller card and one bottom bar; messages as a full-width
  list, each chat on its own page; Favourites with saved ads and saved searches; Profile with your
  listings and followers as a row of numbers
- **What the website leaves out on phones:** sorting results (relevance, newest, lowest and highest
  price, distance), the place for Home, chips for every filter (place, category, price, shipping,
  parcel service, Buy now, seller, ad type), the ones set first with an X, saving a search, buyer protection, Buy now
  and Make an offer on listings, the seller's "Active since", TOP badges and short dates on cards
- **Privacy first:** the cookie banner is answered with "reject all" for you; ads, trackers and the
  site's usage statistics never leave the phone; third-party cookies are off. Only before a payment
  box of another company (PayPal, Klarna, a card check) loads does boltK ask, and then it allows only
  that company's cookies, on this page or always
- **Polite to the site:** everything boltK asks for itself goes through the same browser engine,
  cookies and sign-in as the pages you open, one request at a time and paced. If Kleinanzeigen ever
  shuts out your network for a while, boltK makes no requests of its own for six hours
- **Notifications** for new messages and the site's notifications, without Google services: boltK
  checks now and then (every 15, 30 or 60 minutes), the same way the website does
- **Speed and storage:** photos are kept for the session or between sessions up to a size you
  choose; the site's scripts, styles, fonts and icons are kept by the app so pages load at once;
  a listing starts loading while your finger rests on it; pages show once they are finished, with
  an outline of the page while it loads
- **Animations** (each can be turned off): page outlines with a moving shine while loading, photos
  fading in, pages sliding, buttons that react to your finger
- **Photo viewer** with pinch zoom and saving one photo or all of a listing
- **Colour schemes:** boltK pink (default), Kleinanzeigen's green, Hot pink, Rose gold, Ruby,
  Sunset, Amber, Gold, Ice, Electric blue, Violet, Pearl and Silver, with the same contrast as the
  site's own colours; the app icon follows the scheme
- **Dark mode** and **OLED black** (black backgrounds instead of dark grey in dark mode)
- **Mods:** every part above is a built-in mod you can switch off, and you can add your own CSS/JS
  mods from a .zip or a folder ([docs/MODS.md](docs/MODS.md))
- **boltK settings**, a native page: notifications, colours, swipe between tabs, opening other
  websites in your browser, photo and site-file storage, mods, clearing the cache or all cookies
  and site data, an optional daily update check, version, source code and license
- English, or German when the phone is set to German
- No analytics, no third-party libraries

## Build (no Android SDK or Gradle required)
```bash
./setup_tools.sh                 # fetches aapt2, android.jar (API 34), dex2jar, apktool, uber-apk-signer into ./tools
TOOLS=$PWD/tools ./build.sh      # -> build/boltk.apk (debug build)
adb install -r build/boltk.apk
```
Requirements: Java 17+, curl, unzip, zip. minSdk 29, targetSdk 34, package `io.github.luminoowo.boltk`.
The version comes from `VERSION`. The versionCode is 20000 plus the number of commits, so every
build installs over the one before; builds not exactly at the release tag are named
`<version>-dev.<commits>`.

Release build (the keystore stays outside the repo):
```bash
RELEASE=1 KEYSTORE=~/keys/boltk.jks KEY_ALIAS=boltk KEYSTORE_PASS=... TOOLS=$PWD/tools ./build.sh
```
CI (`.github/workflows/build.yml`) builds on every push and uploads the APK as an artifact, and a
signed release when the `KEYSTORE_B64`, `KEY_ALIAS`, `KEYSTORE_PASS` and `KEY_PASS` secrets are set.

## Debugging
Debug builds only: the WebView is inspectable (`chrome://inspect` in desktop Chrome, phone over
USB), and every blocked host is logged once (`adb logcat -s boltK`).

## Project layout
```
AndroidManifest.xml
src/io/github/luminoowo/boltk/
  MainActivity.java                       the single activity: WebViews per tab, tabs, settings
  Notifier.java | NotifyJob.java | WebFetch.java   notifications and unread counts
  DesktopPages.java | SiteGuard.java      the site's desktop pages (paced), pausing when shut out
  ThirdPartyCookies.java                  third-party cookies off, asked per payment provider
  ImageCache.java | SiteFiles.java        stored photos and site files
  Placeholder.java | Skeleton.java | Animations.java   no half-built pages, loading outlines
  Mods.java | ModImport.java | ModPage.java          mod loader and mod settings (docs/MODS.md)
res/                                      strings (English, German), colours, themes, vector icons
assets/inject.css | inject.js             core restyling and the mod API
assets/mods/<id>/                         built-in mods (app look, privacy, search, listing, messages, …)
assets/themes/                            colour schemes (generated by scripts/theme.py)
assets/blocklist.txt                      blocked hosts and paths
docs/                                     mods (MODS.md), the original plan (PLAN.md), logo
```

## License
boltK is free software: you can redistribute it and/or modify it under the terms of the
[GNU General Public License](LICENSE) as published by the Free Software Foundation, either
version 3 of the License, or (at your option) any later version (SPDX: `GPL-3.0-or-later`).
It comes with no warranty. Anyone who distributes a modified boltK has to publish its source.

## Credits
- Font: [Figtree](https://github.com/erikdkennedy/figtree), SIL Open Font License 1.1
  (`assets/fonts/Figtree-LICENSE.txt`).
- UI icons: shapes after [Material Icons](https://fonts.google.com/icons) by Google, Apache License 2.0.
- The boltK logo is original artwork made for this project.
- Kleinanzeigen is a trademark of its owners. boltK is an independent, unofficial client and is
  not affiliated with, endorsed or sponsored by Kleinanzeigen or Adevinta.
