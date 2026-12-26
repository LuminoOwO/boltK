# boltK

An unofficial, lightweight and moddable Android client for Kleinanzeigen, built like
[boltV](https://github.com/LuminoOwO/boltV). Someone requested a Kleinanzeigen version of the
bolt apps, so here it is.

**Status: in development (0.1.0-dev builds).** The plan is in [docs/PLAN.md](docs/PLAN.md).

boltK is not affiliated with, endorsed by or connected to Kleinanzeigen or Adevinta.

## What it does

- **The official app's look and layout** on top of the Kleinanzeigen website: Home, search
  results, listings, Post an ad, Messages and your ads, with the app's tabs and buttons.
- **What the website leaves out on phones:** sorting results (newest, price, distance,
  relevance), the place pin on Home, filter chips, buyer protection on listings, Make an offer
  and Buy now (the website's own checkout).
- **Privacy first:** cookie consent is rejected automatically, ads and trackers are blocked, and
  third-party cookies are off. Only when a payment box of another company (PayPal, Klarna, a card
  check) is about to load does boltK ask, and then it allows only that company's cookies.
- **Notifications** for new messages without Google services: boltK checks now and then, the
  same way the website does.
- **Colour schemes** with boltV's names (boltK pink by default, Kleinanzeigen's green as an
  option), dark mode and OLED black.
- **Mods:** built-in ones you can turn on and off, and your own (see [docs/MODS.md](docs/MODS.md)).
- English, or German when the phone is set to German.

## Building

Java 8, no libraries: `TOOLS=$PWD/tools ./build.sh` makes `build/boltk.apk`.

## License

GPL-3.0-or-later, see [LICENSE](LICENSE).

The app's font is [Figtree](https://github.com/erikdkennedy/figtree), under the SIL Open Font
License 1.1 (`assets/fonts/Figtree-LICENSE.txt`).
