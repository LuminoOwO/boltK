// Official-app look: a title bar on every page but Home, results, a listing and the forms. On a
// tab's own page (Favourites, Messages, My ads) it has the tab's name and no Back, like the app;
// My ads also gets the gear for boltK's settings.
var d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
var BACK = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M20 12H4.5M11 5l-7 7 7 7"/></svg>';
var GEAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/></svg>';
// pages with their own top (Home's search, the results' search, the listing's photo, the forms)
var OWN = { home: 1, catalog: 1, item: 1, sell: 1, consent: 1 };
// a tab's own page: its name, no Back
var ROOT = { favourites: tx.favourites || 'Favourites', searches: tx.favourites || 'Favourites', inbox: tx.inbox || 'Messages', mine: tx.myads || 'My ads' };
// Favourites has two tabs, as in the app: saved ads and saved searches (each replaces the other)
var FAV = [['favourites', '/m-merkliste.html', tx.favads || 'Saved ads'], ['searches', '/m-meine-suchen.html', tx.favsearches || 'Saved searches']];

function title() {
  if (ROOT[boltk.page]) return ROOT[boltk.page];
  var hd = d.querySelector('main h1, #main h1, h1');
  var t = hd && hd.textContent.trim();
  return t && t.length < 60 ? t : d.title.replace(/\s*[|·–-]\s*kleinanzeigen(\.de)?\s*$/i, '').replace(/\s*\|.*$/, '');
}
function run() {
  var on = !OWN[boltk.page] && !!d.body, bar = d.getElementById('boltk-pagebar');
  h.classList.toggle('boltk-titled', on);
  h.classList.toggle('boltk-root', !!ROOT[boltk.page]);
  if (!on) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = d.createElement('div'); bar.id = 'boltk-pagebar';
    var b = d.createElement('button'); b.type = 'button'; b.className = 'back'; b.innerHTML = BACK;
    b.setAttribute('aria-label', tx.back || 'Back');
    b.onclick = function () { if (app && app.back) app.back(); else history.back(); };
    var t = d.createElement('div'); t.className = 't';
    bar.appendChild(b); bar.appendChild(t); d.body.appendChild(bar);
  }
  var t2 = title(), el = bar.querySelector('.t');
  if (el.textContent !== t2) el.textContent = t2;
  var sub = d.getElementById('boltk-subtabs'), fav = boltk.page === 'favourites' || boltk.page === 'searches';
  h.classList.toggle('boltk-subtabbed', fav);
  if (fav && !sub) {
    sub = d.createElement('div'); sub.id = 'boltk-subtabs';
    FAV.forEach(function (f) {
      var a = d.createElement('a'); a.href = f[1]; a.textContent = f[2]; a.setAttribute('data-page', f[0]);
      a.onclick = function (e) { e.preventDefault(); e.stopPropagation(); if (boltk.page !== f[0]) location.replace(f[1]); };
      sub.appendChild(a);
    });
    d.body.appendChild(sub);
  } else if (!fav && sub) sub.remove();
  if (sub) [].forEach.call(sub.children, function (a) { a.classList.toggle('on', a.getAttribute('data-page') === boltk.page); });
  var gear = bar.querySelector('.gear');
  if (boltk.page === 'mine' && !gear && app && app.settings) {
    gear = d.createElement('button'); gear.type = 'button'; gear.className = 'gear'; gear.innerHTML = GEAR;
    gear.setAttribute('aria-label', tx.settings || 'Settings');
    gear.onclick = function () { app.settings(); };
    bar.appendChild(gear);
  } else if (boltk.page !== 'mine' && gear) gear.remove();
}
run();
boltk.once('app-look', function () {
  // the page's heading can come in after the first pass
  if (window.MutationObserver) {
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; run(); }, 150); })
      .observe(d.body || h, { childList: true, subtree: true });
  }
});
