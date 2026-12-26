// Official-app look: a title bar on every page but Home, results, a listing and the forms. On a
// tab's own page (Favourites, Messages, My ads) it has the tab's name and no Back, like the app;
// My ads also gets the gear for boltK's settings.
var d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
var BACK = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M20 12H4.5M11 5l-7 7 7 7"/></svg>';
var SEND = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z"/></svg>';
var GEAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/></svg>';
// pages with their own top (Home's search, the results' search, the listing's photo, the forms)
var OWN = { home: 1, catalog: 1, item: 1, consent: 1, sent: 1 };
// a message went out: the app goes back to the listing with a notice (the page stays as it is if it cannot)
if (boltk.page === 'sent' && app && app.sent && !window.__boltkSent) { window.__boltkSent = 1; app.sent(); }
// a tab's own page: its name, no Back
var ROOT = { favourites: tx.favourites || 'Favourites', searches: tx.favourites || 'Favourites', inbox: tx.inbox || 'Messages', mine: tx.myads || 'My ads', sell: tx.post || 'Post' };
// Favourites has two tabs, as in the app: saved ads and saved searches (each replaces the other)
var FAV = [['favourites', '/m-merkliste.html', tx.favads || 'Saved ads'], ['searches', '/m-meine-suchen.html', tx.favsearches || 'Saved searches']];

function title() {
  if (ROOT[boltk.page]) return ROOT[boltk.page];
  if (boltk.page === 'contact') return tx.write || 'Write a message';
  if (boltk.page === 'filters') return tx.filters || 'Filters';
  var hd = d.querySelector('main h1, #main h1, h1');
  var t = hd && hd.textContent.trim();
  return t && t.length < 60 ? t : d.title.replace(/\s*[|·–-]\s*kleinanzeigen(\.de)?\s*$/i, '').replace(/\s*\|.*$/, '');
}
// The site's older icons are fixed-colour SVG files (green "-interactive" ones): drawn as a mask
// in the element's own text colour instead, so they follow the colour scheme like the text next to them.
function tintIcons() {
  [].forEach.call(d.querySelectorAll('.icon:not([data-boltk-tint]), [class*="icon-"]:not([data-boltk-tint])'), function (e) {
    var bg = getComputedStyle(e).backgroundImage;
    if (bg === 'none') return; // its style may not be there yet: look again on the next pass
    e.setAttribute('data-boltk-tint', '');
    if (!/^url\(.*-interactive[^/]*\.svg/.test(bg)) return;
    var st = e.style;
    st.webkitMaskImage = st.maskImage = bg;
    st.webkitMaskSize = st.maskSize = 'contain';
    st.webkitMaskRepeat = st.maskRepeat = 'no-repeat';
    st.webkitMaskPosition = st.maskPosition = 'center';
    st.setProperty('background-image', 'none', 'important');
    st.setProperty('background-color', 'currentColor', 'important');
  });
}
function run() {
  if (boltk.page === 'mine') stats(); // its profile is drawn by the site's script, after load
  tintIcons();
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
  if (el.textContent !== t2 && !el.hasAttribute('data-own')) el.textContent = t2; // data-own: a mod's own title (a chat's)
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
  // a site dialog (contacting a seller): its Send in the bar, as an icon, and as a big button below
  var submit = d.getElementById('dialog-submit'), send = bar.querySelector('.send');
  var filt = boltk.page === 'filters'; // the search filters: "show results" below, nothing in the bar
  if (submit && !send) {
    send = d.createElement('button'); send.type = 'button'; send.className = 'send'; send.innerHTML = SEND;
    if (filt) send.style.display = 'none';
    send.setAttribute('aria-label', tx.send || 'Send');
    send.onclick = function () { submit.click(); };
    bar.appendChild(send);
    var big = d.createElement('button'); big.type = 'button'; big.id = 'boltk-sendbar'; big.innerHTML = SEND + '<span></span>';
    // opened by Home's pin, the page only sets the place: no results to show
    big.lastChild.textContent = filt ? (h.classList.contains('boltk-for-home') ? (tx.apply || 'Apply') : (tx.results || 'Show results')) : (tx.send || 'Send');
    if (filt) big.firstChild.remove();
    big.onclick = function () { submit.click(); };
    d.body.appendChild(big);
  }
  var gear = bar.querySelector('.gear');
  if (boltk.page === 'mine' && !gear && app && app.settings) {
    gear = d.createElement('button'); gear.type = 'button'; gear.className = 'gear'; gear.innerHTML = GEAR;
    gear.setAttribute('aria-label', tx.settings || 'Settings');
    gear.onclick = function () { app.settings(); };
    bar.appendChild(gear);
  } else if (boltk.page !== 'mine' && gear) gear.remove();
}
// Home: the search pill's icon and the bell (saved searches, whose new results the site e-mails),
// and the newest listings below the gallery, more as you scroll (the site's own results, /s-k0)
var SEARCH_ICON = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>';
var BELL = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2zm-2 1H8v-6c0-2.48 1.51-4.5 4-4.5s4 2.02 4 4.5v6z"/></svg>';
function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var PIN = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 2a5 5 0 0 1 5 5c0 2.88-2.88 7.19-5 9.88C9.92 16.21 7 11.85 7 9a5 5 0 0 1 5-5zm0 2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>';
// The place Home searches in: the site keeps it (mw_up, set by any search with a place); its name
// comes from the site's filter page, remembered here
function placeNow(f) {
  var m = /(?:^|; )mw_up=([^;]*)/.exec(d.cookie), id = '', r = '';
  try { var l = String(JSON.parse(decodeURIComponent(m[1])).loc).split('+'); id = l[0]; r = l[1] || ''; }
  catch (e) { var li = f && f.querySelector('[name=locationId]'); id = li ? li.value : ''; }
  return { id: id && id !== '0' ? id : '', r: r && r !== '0' ? r : '' };
}
function placeContext(p) { return '/s-anzeigen/c0-l' + (p.id || 0) + (p.r ? '?distance=' + p.r : ''); }
function placeShow(f) {
  var p = placeNow(f), q = d.getElementById('headerbar-search-query');
  var set = function (name) {
    if (q) q.setAttribute('placeholder', p.id && name && tx.searchin ? tx.searchin.replace('{place}', name + (p.r ? ' + ' + p.r + ' km' : '')) : (tx.searchall || ''));
  };
  ['locationId', 'distance'].forEach(function (n, i) { var e = f.querySelector('[name=' + n + ']'); if (e) e.value = i ? p.r : (p.id || ''); });
  if (!p.id) return set('');
  var known = {}; try { known = JSON.parse(localStorage.getItem('boltk-place') || '{}'); } catch (e) { }
  if (known.id === p.id && known.name) return set(known.name);
  set('');
  // with the session's cookies, as the site's own pages ask (a filter page keeps the place as it is)
  fetch('/s-suche-eingrenzen?searchContext=' + encodeURIComponent(placeContext(p)), { credentials: 'include' })
    .then(function (r) { return r.text(); }).then(function (t) {
      var m = /"currentLocation":\s*\{[^}]*?"name":\s*"([^"]*)"/.exec(t);
      if (!m) return;
      var name = m[1].replace(/^\d{5}\s+/, ''); // "80331 Altstadt": the place, as in the app
      try { localStorage.setItem('boltk-place', JSON.stringify({ id: p.id, name: name })); } catch (e) { }
      if (placeNow(f).id === p.id) set(name);
    }).catch(function () { });
}
function home() {
  var hb = d.getElementById('headerbar');
  if (!hb) return;
  var f = d.getElementById('headerbar-search');
  if (f && !d.getElementById('boltk-search-icon')) {
    var ic = d.createElement('span'); ic.id = 'boltk-search-icon'; ic.innerHTML = SEARCH_ICON; f.appendChild(ic);
    f.style.position = 'relative';
    // the pin in the search field, as in the app: the site's place choice (no map: nothing goes to Google)
    var pin = d.createElement('button'); pin.type = 'button'; pin.id = 'boltk-pin'; pin.innerHTML = PIN;
    pin.setAttribute('aria-label', tx.location || 'Location');
    // its taps stay its own: on the field under it they'd open the site's search panel
    ['touchstart', 'pointerdown', 'mousedown', 'focusin'].forEach(function (t) { pin.addEventListener(t, function (e) { e.stopPropagation(); }); });
    pin.onclick = function (e) {
      e.preventDefault(); e.stopPropagation();
      var u = location.origin + '/s-suche-eingrenzen?searchContext=' + encodeURIComponent(placeContext(placeNow(f))) + '#boltk-row=Ort&home';
      if (app && app.open) app.open(u); else location.href = u;
    };
    f.appendChild(pin);
    placeShow(f);
    // a place chosen on the filter page (opened by the pin) shows here at once
    addEventListener('storage', function (e) { if (e.key === 'boltk-place-set') placeShow(f); });
  }
  if (!d.getElementById('boltk-bell')) {
    var b = d.createElement('a'); b.id = 'boltk-bell'; b.href = '/m-meine-suchen.html'; b.innerHTML = BELL;
    b.setAttribute('aria-label', tx.favsearches || 'Saved searches');
    hb.appendChild(b);
  }
  var gal = d.getElementById('home-adgallery'), main = d.getElementById('page-content');
  if (!main || d.getElementById('boltk-feed')) return;
  var feed = d.createElement('section'); feed.id = 'boltk-feed';
  feed.innerHTML = '<h2></h2><div class="grid"></div><div class="more"></div>';
  feed.querySelector('h2').textContent = tx.justin || 'Gerade neu reingekommen';
  if (gal && gal.nextSibling) main.insertBefore(feed, gal.nextSibling); else main.appendChild(feed);
  var grid = feed.querySelector('.grid'), seen = {}, pageNo = 0, busy = false, done = false;
  var load = function () {
    if (busy || done) return;
    busy = true; pageNo++;
    // with the session's cookies, as the site's own pages ask; a search also becomes the place the
    // site keeps, so it is sent in the place Home is set to (radius twice: in the path and as distance)
    var p = placeNow(f), at = p.id ? 'l' + p.id + (p.r ? 'r' + p.r : '') : '', dist = p.id && p.r ? '?distance=' + p.r : '';
    fetch((pageNo === 1 ? '/s-k0' : '/s-seite:' + pageNo + '/k0') + at + dist, { credentials: 'include' }).then(function (r) { return r.text(); }).then(function (t) {
      var doc = new DOMParser().parseFromString(t, 'text/html'), out = '', n = 0;
      [].forEach.call(doc.querySelectorAll('li[data-adid]'), function (li) {
        var id = li.getAttribute('data-adid'), href = li.getAttribute('data-href');
        if (!href || seen[id]) return;
        seen[id] = 1; n++;
        var im = li.querySelector('img'), src = im ? (im.getAttribute('src') || '').replace(/rule=\$_\d+\.AUTO/, 'rule=$_59.AUTO') : '';
        var q = function (sel) { var e = li.querySelector(sel); return e ? e.textContent.trim().replace(/\s+/g, ' ') : ''; };
        // free listings as the app says it (an empty price in the "Zu verschenken" category, 192)
        var price = q('.adlist--item--price');
        if (/^zu verschenken$/i.test(price) || (!price && /\/\d+-192-\d+\/?$/.test(href))) price = 'Zu verschenken';
        out += '<a href="' + esc(href) + '" data-adid="' + esc(id) + '"><div class="ph">' + (src ? '<img loading="lazy" src="' + esc(src) + '" alt="">' : '') + '</div>'
          + '<div class="loc">' + esc(q('.adlist--item--info--location')) + '</div><div class="ti">' + esc(q('.adlist--item--boldtitle')) + '</div>'
          + '<div class="pr">' + esc(price) + '</div></a>';
      });
      if (out) grid.insertAdjacentHTML('beforeend', out);
      if (!n || pageNo >= 20) done = true;
      busy = false;
    }).catch(function () { busy = false; done = true; });
  };
  load();
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: '1200px' }).observe(feed.querySelector('.more'));
}
// My ads: the counts as a row of numbers, as in the app (the site's page data has them)
function stats() {
  var posted = d.querySelector('[data-testid="posted-ads"]');
  if (!posted || d.getElementById('boltk-stats')) return;
  var data = null;
  [].some.call(d.querySelectorAll('script[type="application/json"]'), function (sc) {
    if (!/followersCounter/.test(sc.textContent)) return false;
    var m = /"postedAds":(\d+)/.exec(sc.textContent), f = /"followersCounter":(\d+)/.exec(sc.textContent);
    data = { ads: m ? m[1] : null, followers: f ? f[1] : null };
    return true;
  });
  var ads = data && data.ads !== null ? data.ads : ((/\d+/.exec(posted.textContent) || [])[0]);
  if (ads === undefined || ads === null) return;
  var row = d.createElement('div'); row.id = 'boltk-stats';
  var cell = function (n, label) {
    var c = d.createElement('div'); var b = d.createElement('strong'); b.textContent = n; var l = d.createElement('span'); l.textContent = label;
    c.appendChild(b); c.appendChild(l); row.appendChild(c);
  };
  cell(ads, tx.statads || 'Listings');
  if (data && data.followers !== null) cell(data.followers, tx.statfollowers || 'Followers');
  posted.parentNode.insertBefore(row, posted);
  posted.style.display = 'none';
}
run();
// Home's parts once they are all there (the first pass can come while the page is still arriving)
if (boltk.page === 'home') { if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', home); else home(); }
boltk.once('app-look', function () {
  // the page's heading can come in after the first pass
  if (window.MutationObserver) {
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; run(); }, 150); })
      .observe(d.body || h, { childList: true, subtree: true });
  }
});
// Hearts on the cards (results, Home's listings, similar listings), as in the app: saving uses the
// site's own watchlist (the heart on a listing does the same); which ads are saved comes from
// Favourites, read again at most once a minute.
var HEART = '<svg viewBox="0 0 24 24"><path d="M12 20.3 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 0 1 6.8 6.8z"/></svg>';
// (one list for the document: every pass of this mod sees the same, or an older pass's observer would
// set a heart back to what its own copy said)
var SAVED = window.__boltkSaved || (window.__boltkSaved = { ids: null });
// Which are saved is read from Favourites once per document at most, and the answer is shared by all
// of the app's pages (localStorage) for 5 minutes, unless something was saved or removed since
// ('boltk-fav-at', stamped by every save and unsave). Every pass and page asked on its own before:
// a results page fetched Favourites five times.
function savedLoad(done) {
  try {
    var c = JSON.parse(localStorage.getItem('boltk-saved') || 'null'), at = +localStorage.getItem('boltk-fav-at') || 0;
    if (c && c.ids && Date.now() - c.t < 300000 && c.t >= at) { SAVED.ids = c.ids; return done(); }
  } catch (e) { }
  if (SAVED.waiting) return SAVED.waiting.push(done);
  SAVED.waiting = [done];
  var end = function () { var w = SAVED.waiting; SAVED.waiting = null; w.forEach(function (f) { try { f(); } catch (e) { } }); };
  fetch('/m-merkliste.html', { credentials: 'include' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    var ids = {}, re = /&quot;id&quot;:\[0,(\d{7,})\]/g, m;
    while ((m = re.exec(t))) ids[m[1]] = 1;
    SAVED.ids = ids;
    if (t) savedStore();
    end();
  }).catch(function () { SAVED.ids = SAVED.ids || {}; end(); });
}
function savedStore() { try { localStorage.setItem('boltk-saved', JSON.stringify({ t: Date.now(), ids: SAVED.ids })); } catch (e) { } }
function csrf() { var m = d.querySelector('meta[name="_csrf"]'); return m ? m.content : null; }
function toggleSaved(id, btn) {
  var on = !SAVED.ids[id], tok = csrf();
  if (!tok) return;
  if (on) SAVED.ids[id] = 1; else delete SAVED.ids[id];
  btn.classList.toggle('on', on); savedStore();
  fetch(on ? '/merkliste-anzeige-hinzufuegen' : '/merkliste-anzeige-loeschen', {
    method: 'POST', credentials: 'include', body: 'adId=' + encodeURIComponent(id),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-CSRF-TOKEN': tok }
  }).then(function (r) {
    if (!r.ok) throw 0;
    try { localStorage.setItem('boltk-fav-at', String(Date.now())); } catch (e) { }
    savedStore(); // this page's list knows the change: still good for the others
  }).catch(function () {
    if (on) delete SAVED.ids[id]; else SAVED.ids[id] = 1;
    btn.classList.toggle('on', !on); savedStore();
  });
}
// Favourites on screen again: the site makes the page on its server, so what was saved since it loaded
// (a listing in another tab, a search) isn't on it. As the app's lists are always fresh, it loads
// again then, or when it has been away for five minutes.
if (boltk.page === 'favourites' || boltk.page === 'searches') boltk.once('fav-fresh', function () {
  var key = boltk.page === 'favourites' ? 'boltk-fav-at' : 'boltk-searches-at', loaded = Date.now();
  d.addEventListener('visibilitychange', function () {
    if (d.visibilityState !== 'visible') return;
    var at = 0;
    try { at = +localStorage.getItem(key) || 0; } catch (e) { }
    if (at > loaded || Date.now() - loaded > 300000) location.reload();
  });
});
function hearts() {
  if (!csrf()) return; // signed out (or a page without the site's forms): no hearts
  var cards = d.querySelectorAll('#srp-results li[data-adid] .adlist--item--imagebox, #boltk-feed a[data-adid] .ph');
  if (!cards.length) return;
  if (!SAVED.ids) return savedLoad(hearts);
  [].forEach.call(cards, function (box) {
    var card = box.closest('[data-adid]'), id = card && card.getAttribute('data-adid');
    var b = box.querySelector('.boltk-heart');
    if (!id) return;
    if (!b) {
      b = d.createElement('button'); b.type = 'button'; b.className = 'boltk-heart'; b.innerHTML = HEART;
      b.setAttribute('aria-label', tx.save || 'Save');
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); toggleSaved(id, b); }, true);
      box.appendChild(b);
    }
    b.classList.toggle('on', !!SAVED.ids[id]);
  });
}
if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', hearts); else hearts();
boltk.once('hearts', function () {
  if (window.MutationObserver) {
    var heartQ = 0;
    new MutationObserver(function () { if (!heartQ) heartQ = setTimeout(function () { heartQ = 0; hearts(); }, 250); })
      .observe(d.documentElement, { childList: true, subtree: true });
  }
  addEventListener('pageshow', function () { SAVED.ids = null; hearts(); });
});
