# Changelog

## 0.1.13 (2026-12-27)

- Back from a filter opened by a results chip (such as Preis) put a second copy of the results on
  top, so it took one more Back to leave them; it now returns to the results you came from.

## 0.1.12 (2026-12-26)

- The room under the filters, the message form and a listing showed as a lighter band at the end
  of the page; it now has the page's own background.

## 0.1.11 (2026-12-26)

- The filters' last row and the message form's last lines could lie under their bottom buttons
  (the same cause as 0.1.10's listing fix).

## 0.1.10 (2026-12-26)

- The end of a long listing could not be scrolled out from under the bottom bar (for a business,
  its "Rechtliche Angaben"): the room for the bar now lies under the listing.
- The site's dialogs on a listing (such as a business's "Rechtliche Angaben") lay under boltK's
  top and bottom bars, their close button under the status bar.

## 0.1.9 (2026-12-26)

- Search results: the heart is back on every card. On some cards (photos the site shows whole)
  the photo lay over it, so a tap there opened the listing instead of saving it.

## 0.1.8 (2026-12-26)

- Fewer requests to the site: which ads you saved (for the hearts on cards) is read once and
  shared by all of the app's pages for five minutes, or until you save or remove one. A results
  page used to read Favourites up to five times at once.

## 0.1.7 (2026-12-26)

- Sign-in in dark mode: the button's label ("Weiter", "Fortfahren") was nearly invisible. The
  sign-in page has a dark theme of its own, but the site always asked for the light one, which the
  app then darkened by itself. boltK now asks for the page's dark theme (with its logo), and
  "Passkey verwenden" is readable there too.

## 0.1.6 (2026-12-26)

- A heart tapped on a card could turn itself off again a moment later while the page stayed open
  (the listing was saved all the same, and a second tap took it out again). The page now keeps
  one list of what is saved.

## 0.1.5 (2026-12-26)

- Going Back to search results could show them half built (an empty search field, the cards and
  the count as the site draws them, no "Save search"), and after Back the page could save or
  filter another search's words. A page is now built once all of it is there, and the search
  form keeps what the address says.

## 0.1.4 (2026-12-26)

- A listing saved (or removed) from another tab now shows in Favourites when you go back to it;
  it used to show only after restarting the app. Saved searches likewise, and both are fresh
  again after five minutes away.

## 0.1.3 (2026-12-26)

- Free listings in search results and Home's feed say "Zu verschenken", as in the app (in the
  site's free category the price used to be empty).
- Listings without shipping no longer show an empty grey chip after the price.

## 0.1.2 (2026-12-26)

- Search results: some cards (often TOP listings) showed no price. The site cuts a card's
  description short, sometimes in the middle of a tag, and the price ended up inside the hidden
  description; it now shows under the title again.
- A chat read down to its newest message stays there when the keyboard opens (the newest
  messages used to slide out of view under it).

## 0.1.1 (2026-12-26)

- Kleinanzeigen could shut out a network for a while ("IP-Bereich vorübergehend gesperrt"), probably
  because of boltK's own requests: the desktop pages it reads for buyer protection, Buy now and
  sorting were fetched outside the browser, without cookies and with a made-up desktop browser
  name. They now load in a hidden browser view with the same engine and sign-in as the app's
  pages, one at a time and paced, as Chrome's "Desktop site" would. Home's new listings and the
  place name are asked for with cookies too, in the place Home is set to.
- If the site shows that page anyway, boltK makes no requests of its own for six hours (no desktop
  pages, no preloading, no background checks) and says so once.
- Buyer protection, Buy now, Make an offer and "Active since" work again with the site's new
  desktop listing page.

## 0.1.0 (2026-12-26)

The first boltK build: the boltV shell on the Kleinanzeigen website, laid out like the official
app.

### Looks like the app
- Tabs: Search, Favourites, Post, Messages, My ads. The tab bar goes on listings, chats and while
  typing.
- Home: search field with the place pin and the saved-searches bell, category icons, gallery and
  the newest listings as a two-column grid.
- Search results: search field, chips for order, place, category, price and all filters. The
  filters open on the site's own filter page, at the chosen row.
- Listings: tall photo, card with place, price, shipping and buyer protection, seller card with
  listings count and "Active since". The bottom bar has Make an offer and Buy now, and once the
  price scrolls away it shows the price with a round offer button.
- Messages as a full-width list, each chat on its own page. Messages stay unread until their
  chat is opened.
- Favourites with Saved ads and Saved searches; My ads laid out like the app's profile.
- Post an ad opens the form at once; the site's dialogs (AI step, category picker) fit the phone.
- Colour schemes with boltV's names (boltK pink by default, Kleinanzeigen green as an option),
  site icons in the scheme's colours, dark mode and OLED black. English, or German when the
  phone is set to German.

### What the website leaves out on phones
- Sorting results: Relevance, Newest, Lowest price, Highest price, Distance.
- Buyer protection and the Buy now / Make an offer flags of a listing (from the site's desktop
  page, fetched without cookies).
- Buy now through the website's own checkout; Make an offer through the site's offer step in
  the chat.

### Privacy
- Cookie consent rejected automatically; ads, trackers and the site's usage statistics blocked.
- Third-party cookies off. Before a payment box of another company (PayPal, Klarna, a card
  check) loads, boltK asks, and allows only that company's cookies, here or always.

### Other
- Notifications for new messages and site notifications, without Google services.
- Mods: built-in ones to turn on and off, and your own.
- Font: Figtree (SIL Open Font License).
