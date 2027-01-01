// Official-app look: a title bar on every page but Home, results, a listing and the forms. On a
// tab's own page (Favourites, Messages, My ads) it has the tab's name and no Back, like the app;
// My ads also gets the gear for boltK's settings.
var d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
var BACK = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M5.06 12H19.67M12.36 4.71 5.06 12l7.3 7.29"/></svg>';
var SEND = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z"/></svg>';
var GEAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.43 12.98c.04-.32.07-.64.07-.98 0-.34-.03-.66-.07-.98l2.11-1.65c.19-.15.24-.42.12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1c-.52-.4-1.08-.73-1.69-.98l-.38-2.65A.49.49 0 0 0 14 2h-4c-.25 0-.46.18-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.49-1a.57.57 0 0 0-.18-.03c-.17 0-.34.09-.43.25l-2 3.46c-.13.22-.07.49.12.64l2.11 1.65c-.04.32-.07.65-.07.98s.03.66.07.98l-2.11 1.65c-.19.15-.24.42-.12.64l2 3.46a.5.5 0 0 0 .61.22l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.49 1c.06.02.12.03.18.03.17 0 .34-.09.43-.25l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.65zm-1.98-1.71c.04.31.05.52.05.73 0 .21-.02.43-.05.73l-.14 1.13.89.7 1.08.84-.7 1.21-1.27-.51-1.04-.42-.9.68c-.43.32-.84.56-1.25.73l-1.06.43-.16 1.13-.2 1.35h-1.4l-.19-1.35-.16-1.13-1.06-.43c-.43-.18-.83-.41-1.23-.71l-.91-.7-1.06.43-1.27.51-.7-1.21 1.08-.84.89-.7-.14-1.13c-.03-.31-.05-.54-.05-.74s.02-.43.05-.73l.14-1.13-.89-.7-1.08-.84.7-1.21 1.27.51 1.04.42.9-.68c.43-.32.84-.56 1.25-.73l1.06-.43.16-1.13.2-1.35h1.39l.19 1.35.16 1.13 1.06.43c.43.18.83.41 1.23.71l.91.7 1.06-.43 1.27-.51.7 1.21-1.07.85-.89.7.14 1.13zM12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm0 6c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/></svg>';
var SHARE = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 0 0 21 5a3 3 0 1 0-5.91.7L8.04 9.81A2.99 2.99 0 0 0 3 12a2.99 2.99 0 0 0 5.04 2.19l7.12 4.16c-.05.21-.08.43-.08.65A2.92 2.92 0 1 0 18 16.08z"/></svg>';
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
  // the filter page: a row open, its name (search-page's)
  if (boltk.page === 'filters') return h.classList.contains('boltk-filter-row') && h.getAttribute('data-boltk-row') || tx.filters || 'Filters';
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
  suggestKeep();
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
  var share = bar.querySelector('.share'), pro = boltk.page === 'member' && /^\/pro\//.test(location.pathname);
  if ((boltk.page === 'mine' || pro) && !share && app && app.share && (pro || myId())) {
    // the profile others see, as the app's share button sends (a business's page: that page)
    share = d.createElement('button'); share.type = 'button'; share.className = 'share'; share.innerHTML = SHARE;
    share.setAttribute('aria-label', tx.share || 'Share');
    share.onclick = function () {
      if (pro) return app.share(location.origin + location.pathname, title());
      var id = myId(); if (id) app.share(location.origin + '/s-bestandsliste.html?userId=' + id, '');
    };
    bar.insertBefore(share, bar.querySelector('.gear')); // share, then the gear, as in the app
  } else if (boltk.page !== 'mine' && !pro && share) share.remove();
  var gear = bar.querySelector('.gear');
  if (boltk.page === 'mine' && !gear && app && app.settings) {
    gear = d.createElement('button'); gear.type = 'button'; gear.className = 'gear'; gear.innerHTML = GEAR;
    gear.setAttribute('aria-label', tx.settings || 'Settings');
    gear.onclick = function () { app.settings(); };
    bar.appendChild(gear);
  } else if (boltk.page !== 'mine' && gear) gear.remove();
  // Favourites with nothing saved: the app's words (the site's ask to tap a star; boltK shows hearts)
  if (boltk.page === 'favourites' && tx.favnone) {
    var none = d.querySelector('main .mx-auto.flex-col.items-center[class*="max-w-[520px]"]');
    var nh = none && none.querySelector(':scope > h2'), np = none && none.querySelector(':scope > p');
    if (nh && np && !nh.hasAttribute('data-boltk') && /\bStern\b/.test(np.textContent)) {
      nh.setAttribute('data-boltk', '');
      nh.textContent = tx.favnone;
      np.textContent = tx.favnonetext;
    }
  }
  if (boltk.page === 'favourites') favRows();
  // My ads with none: the app's words, and "Privater Anbieter" as the app says it
  if (boltk.page === 'mine') {
    var an = d.getElementById('msgbox-empty'), ah = an && an.querySelector('h3'), ap = an && an.querySelector('p');
    if (ah && ap && tx.adsnone && !ah.hasAttribute('data-boltk')) { ah.setAttribute('data-boltk', ''); ah.textContent = tx.adsnone; ap.textContent = tx.adsnonetext; }
    [].forEach.call(d.querySelectorAll('[data-testid="user-info"] > li'), function (li) {
      [].forEach.call(li.childNodes, function (n) { if (n.nodeType === 3 && /^\s*Privater Nutzer\s*$/.test(n.nodeValue)) n.nodeValue = 'Privater Anbieter'; });
    });
  }
  // ...and with no saved searches: the app's heading, and the way to save one in boltK (the site's
  // and the app's speak of a star, which neither boltK nor the phone site has)
  var sn = boltk.page === 'searches' && tx.searchnone && d.getElementById('empty-list-message');
  var sh = sn && sn.querySelector('p.text-title4'), sp = sh && sh.nextElementSibling;
  if (sh && sp && !sh.hasAttribute('data-boltk') && /\bStern\b/.test(sp.textContent)) {
    sh.setAttribute('data-boltk', '');
    sh.textContent = tx.searchnone;
    sp.textContent = tx.searchnonetext;
  }
}
// Home: the search pill's icon and the bell (saved searches, whose new results the site e-mails),
// and the newest listings below the gallery, more as you scroll (the site's own results, /s-k0)
var SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.6"/><path d="M15.4 15.4 20 20"/></svg>'; // the app's outline icons (since its new Home)
var BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M6.2 17.4V11a5.8 5.8 0 0 1 11.6 0v6.4l1.7 1.8h-15z"/><path d="M9.7 20.3a2.3 2.3 0 0 0 4.6 0z" fill="currentColor" stroke="none"/></svg>';
// A result card (li[data-adid], on result pages and a listing's similar ones) as Home's feed
// shows it: its link, photo, place, title and price
function cardOf(li) {
  var id = li.getAttribute('data-adid'), href = li.getAttribute('data-href');
  if (!id || !href) return null;
  var im = li.querySelector('img'), src = im ? (im.getAttribute('src') || '').replace(/rule=\$_\d+\.AUTO/, 'rule=$_59.AUTO') : '';
  var q = function (sel) { var e = li.querySelector(sel); return e ? e.textContent.trim().replace(/\s+/g, ' ') : ''; };
  // free listings as the app says it (an empty price in the "Zu verschenken" category, 192)
  var price = q('.adlist--item--price');
  if (/^zu verschenken$/i.test(price) || (!price && /\/\d+-192-\d+\/?$/.test(href))) price = 'Zu verschenken';
  return { id: id, href: href, src: src, loc: q('.adlist--item--info--location'), ti: q('.adlist--item--boldtitle') || q('.adlist--item--title'), pr: price };
}
// What "Für dich empfohlen" goes by, kept on the phone only (localStorage): v, the listings looked
// at (left out of it); l, the latest twelve of them with their similar listings and category; q,
// the latest searches and categories looked through (their first page)
function fyLoad() {
  try { var o = JSON.parse(localStorage.getItem('boltk-foryou')); if (o && o.v && o.l) { o.q = o.q || []; return o; } } catch (e) { }
  return { v: [], l: [], q: [] };
}
if (boltk.page === 'catalog') boltk.once('foryou-search', function () {
  var u = location.pathname.replace(/^\/s-seite:\d+\//, '/s-').replace(/\/seite:\d+\//, '/') + location.search;
  if (!/^\/s-/.test(u) || /^\/s-k0(\?|$)/.test(u) || /^\/s-(suchen|suche-|kategorien)/.test(u)) return;
  var o = fyLoad();
  o.q = [u].concat(o.q.filter(function (x) { return x !== u; })).slice(0, 6);
  try { localStorage.setItem('boltk-foryou', JSON.stringify(o)); } catch (e) { }
});
if (boltk.page === 'item') boltk.once('foryou-note', function () {
  // once the page is all there (the first pass can come while it is still arriving), and again at
  // its load, in case its similar listings come late
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', fyNote); else fyNote();
  addEventListener('load', fyNote);
});
function fyNote() {
  var m = location.pathname.match(/^\/s-anzeige\/[^/]+\/(\d+)-/);
  if (!m) return;
  var id = m[1], o = fyLoad(), cat = '';
  [].forEach.call(d.querySelectorAll('[class*="breadcrump"] a, [class*="breadcrumb"] a'), function (a) {
    var u = a.getAttribute('href') || '';
    if (/^\/s-[^/]+\/c\d+$/.test(u)) cat = u; // the deepest one
  });
  var k = [].map.call(d.querySelectorAll('#vip-ad-similar li[data-adid]'), cardOf).filter(Boolean).slice(0, 12);
  o.v = [id].concat(o.v.filter(function (x) { return x !== id; })).slice(0, 300);
  o.l = [{ id: id, c: cat, k: k }].concat(o.l.filter(function (x) { return x.id !== id; })).slice(0, 12);
  try { localStorage.setItem('boltk-foryou', JSON.stringify(o)); } catch (e) { }
}
function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 21.2s-6.6-6.3-6.6-11.6a6.6 6.6 0 0 1 13.2 0c0 5.3-6.6 11.6-6.6 11.6z"/><circle cx="12" cy="9.6" r="2.3"/></svg>';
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
// The last searches (on this phone only), as the app lists them on its search screen
var HISTORY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 3a9 9 0 0 0-9 9H1l3.9 3.9.1.1L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3Zm-1 5v5l4.25 2.52.77-1.28-3.52-2.09V8H12Z"/></svg>';
// the app's search screen: its magnifier (round, as drawn on each suggestion), the X that empties the field
var SUGGEST = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="10.5" r="8"/><path d="M16.7 16.2 20.6 20.1" stroke-width="2.2" stroke-linecap="round"/></svg>';
var CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
var MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm-1-9a1 1 0 0 1 2 0v6a1 1 0 0 1-2 0V5Zm6 6a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z"/></svg>';
function recentList() {
  try { var l = JSON.parse(localStorage.getItem('boltk-recent') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}
function remember(t) {
  t = String(t || '').trim();
  if (!t) return;
  var l = recentList().filter(function (x) { return String(x).toLowerCase() !== t.toLowerCase(); });
  l.unshift(t);
  try { localStorage.setItem('boltk-recent', JSON.stringify(l.slice(0, 10))); } catch (e) { }
}
// The suggestions while typing are the site's own: its desktop search box asks its suggestion service
// (autocomplete.kleinanzeigen.de) as you type. The box's settings are on the site's desktop-layout
// pages (Messages, a chat): kept here for Home and the results, which don't have that box.
var SUGGEST_AGENT = 'Algolia for vanilla JavaScript (lite) 3.32.1'; // the site's own client, as it introduces itself
function suggestKeep() {
  var b = d.querySelector('[data-algolia-index][data-algolia-app-id][data-algolia-api-key]');
  if (!b) return;
  var s = JSON.stringify({ i: b.getAttribute('data-algolia-index'), a: b.getAttribute('data-algolia-app-id'),
    k: b.getAttribute('data-algolia-api-key'), p: b.getAttribute('data-algolia-use-proxy') === 'true' });
  try { if (localStorage.getItem('boltk-suggest') !== s) localStorage.setItem('boltk-suggest', s); } catch (e) { }
}
function suggestKeys() {
  try { var s = JSON.parse(localStorage.getItem('boltk-suggest') || 'null'); return s && s.p && s.i && s.a && s.k ? s : null; } catch (e) { return null; }
}
// A search field in use (Home's, the results'): the app's search screen. In the bar Back, the field and
// the mic, or an X once there is text; under it the last searches, or the suggestions while typing.
// o: q (the field), bar (where the buttons go), back and clear (the bar's own, if it has them), leave
// (Back while no search screen is open), text (the field's text once it closes), go(text, category)
// (category: undefined keeps the search's own, '' is all of them)
function searchScreen(o) {
  var q = o.q;
  if (!q || q.__boltkScreen) return;
  q.__boltkScreen = 1;
  var box = d.createElement('div'); box.id = 'boltk-recent'; d.body.appendChild(box);
  q.setAttribute('autocapitalize', 'none'); // as the app's field: search words in small letters
  q.setAttribute('enterkeyhint', 'search'); // and the keyboard's search key
  // its taps and the mic's stay their own (the field keeps its focus and the keyboard)
  // (no default on pointerdown/mousedown: the focus stays; a touchstart's default stays, or the tap would be no click)
  var keep = function (el) {
    ['pointerdown', 'mousedown'].forEach(function (t) { el.addEventListener(t, function (e) { e.preventDefault(); e.stopPropagation(); }); });
    el.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
  };
  var back = o.back;
  if (!back) {
    back = d.createElement('button'); back.type = 'button'; back.id = 'boltk-searchback'; back.innerHTML = BACK;
    back.setAttribute('aria-label', tx.back || 'Back');
    o.bar.insertBefore(back, o.bar.firstChild);
  }
  back.onclick = function (e) { e.preventDefault(); if (!close() && o.leave) o.leave(); };
  var clear = o.clear;
  if (!clear) {
    clear = d.createElement('button'); clear.type = 'button'; clear.id = 'boltk-qclear'; clear.innerHTML = CLOSE;
    clear.setAttribute('aria-label', tx.recentclear || 'Clear');
    o.bar.appendChild(clear);
  }
  keep(clear);
  clear.onclick = function (e) { e.preventDefault(); q.value = ''; q.focus(); typed(); };
  if (app && app.canVoice && app.canVoice()) {
    var mic = d.createElement('button'); mic.type = 'button'; mic.id = 'boltk-mic'; mic.innerHTML = MIC;
    mic.setAttribute('aria-label', tx.voice || 'Search by voice');
    keep(mic);
    mic.onclick = function (e) { e.preventDefault(); e.stopPropagation(); app.voice(); };
    o.bar.appendChild(mic);
  }
  var hint = '';
  function open() {
    if (h.classList.contains('boltk-searching')) return;
    h.classList.add('boltk-searching');
    hint = q.getAttribute('placeholder') || '';
    q.setAttribute('placeholder', tx.searchwhat || 'What are you looking for?');
    typed();
  }
  function close() {
    if (!h.classList.contains('boltk-searching')) return false;
    h.classList.remove('boltk-searching', 'boltk-typed');
    seq++; clearTimeout(timer);
    q.value = o.text ? o.text() : ''; // Home's field empty again, the results' search as it was, as in the app
    q.setAttribute('placeholder', hint);
    q.blur();
    if (location.hash === '#menu') history.back(); // the site's own search panel, behind ours
    return true;
  }
  function go(t, cat) { q.value = t; remember(t); o.go(t, cat); }
  window.__boltkVoice = function (t) { if (t) go(t); };
  q.addEventListener('focus', open);
  q.addEventListener('input', typed);
  if (boltk.onBack) boltk.onBack(close);
  // a search opens its results as their own page: the page is as it was when it shows again
  d.addEventListener('visibilitychange', function () { if (d.hidden) close(); });
  var seq = 0, timer = 0;
  function typed() {
    var t = q.value.trim();
    h.classList.toggle('boltk-typed', !!q.value);
    clearTimeout(timer);
    var n = ++seq;
    if (!t) return fill();
    var s = suggestKeys();
    if (!s) return rows(t, null);
    // as the site's box asks: a moment after the last key, ten suggestions
    timer = setTimeout(function () {
      fetch('https://autocomplete.kleinanzeigen.de/1/indexes/' + encodeURIComponent(s.i) + '/query?x-algolia-agent=' + encodeURIComponent(SUGGEST_AGENT)
        + '&x-algolia-application-id=' + encodeURIComponent(s.a) + '&x-algolia-api-key=' + encodeURIComponent(s.k), {
        method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
        body: JSON.stringify({ params: 'query=' + encodeURIComponent(t) + '&hitsPerPage=10' })
      }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (n === seq) rows(t, j && j.hits);
      }).catch(function () { if (n === seq) rows(t, null); });
    }, 100);
  }
  // the suggestions as the app lists them: the first one once per category it is found in ("in all"
  // first, then each with its category's name under it), then the others; what goes past the typed
  // words in bold. Without them (no answer, or no settings yet): the last searches with these words.
  function rows(t, hits) {
    box.textContent = '';
    var l = [];
    if (hits && hits.length) {
      (hits[0].categories || []).forEach(function (c) {
        var id = +c.id || 0, r = { q: hits[0].completion, cat: id ? String(id) : '', name: id ? (c.localizedNames || {}).de_DE : '' };
        if (id) l.push(r); else l.unshift(r);
      });
      if (!l.length) l.push({ q: hits[0].completion });
      hits.slice(1).forEach(function (x) { l.push({ q: x.completion }); });
    } else {
      recentList().forEach(function (x) { if (String(x).toLowerCase().indexOf(t.toLowerCase()) >= 0) l.push({ q: x, old: 1 }); });
    }
    l.forEach(function (x) {
      if (!x.q) return;
      var r = d.createElement('button'); r.type = 'button'; r.className = 'r' + (x.name ? ' two' : '');
      r.innerHTML = (x.old ? HISTORY : SUGGEST) + '<span class="t"><span></span><b></b></span>';
      var lead = String(x.q).toLowerCase().indexOf(t.toLowerCase()) === 0 && !x.old ? t.length : x.q.length;
      r.querySelector('.t span').textContent = x.q.slice(0, lead);
      r.querySelector('.t b').textContent = x.q.slice(lead);
      if (x.name) { var c = d.createElement('small'); c.textContent = x.name; r.querySelector('.t').appendChild(c); }
      keep(r);
      r.onclick = function () { go(x.q, x.cat); };
      box.appendChild(r);
    });
  }
  function fill() {
    var l = recentList();
    box.textContent = '';
    if (!l.length) return;
    var hd = d.createElement('div'); hd.className = 'h';
    var s = d.createElement('span'); s.textContent = tx.recent || 'Recent searches'; hd.appendChild(s);
    var c = d.createElement('button'); c.type = 'button'; c.textContent = tx.recentclear || 'Clear';
    keep(c);
    c.onclick = function () { try { localStorage.removeItem('boltk-recent'); } catch (e) { } fill(); };
    hd.appendChild(c); box.appendChild(hd);
    l.forEach(function (t) {
      var r = d.createElement('button'); r.type = 'button'; r.className = 'r';
      r.innerHTML = HISTORY + '<span class="t"></span>'; r.lastChild.textContent = t;
      keep(r);
      r.onclick = function () { go(t); };
      box.appendChild(r);
    });
  }
  return { open: open, close: close };
}
boltk.searchScreen = searchScreen;
// Home's categories as the app's row of tabs: "Für dich" (this page) first, then the app's order and
// line breaks, and a chevron at the end for all of them
var CAT_ORDER = ['195', '80', '210', '153', '102', '161', '17', '130', '185', '73', '231', '297', '272', '235', '400'];
var CAT_NAMES = { '210': 'Auto, Rad\n& Boot', '80': 'Haus\n& Garten', '153': 'Mode\n& Beauty', '17': 'Familie, Kind\n& Baby',
  '185': 'Freizeit &\nHobby', '73': 'Musik, Filme\n& Bücher', '231': 'Eintrittskar-\nten & Tickets', '297': 'Dienst-\nleistungen',
  '272': 'Verschenken\n& Tauschen', '235': 'Unterricht\n& Kurse', '400': 'Nachbar-\nschaftshilfe' };
var CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10.3l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function catLabel(a, text) {
  [].slice.call(a.childNodes).forEach(function (n) { if (n.nodeType === 3) n.remove(); });
  var l = a.querySelector('.boltk-cl');
  if (!l) { l = d.createElement('span'); l.className = 'boltk-cl'; a.appendChild(l); }
  l.textContent = text;
}
function homeCats() {
  var box = d.getElementById('home-categories'), ul = box && box.querySelector(':scope > ul');
  if (!ul || box.classList.contains('boltk-tabs')) return;
  box.classList.add('boltk-tabs');
  [].forEach.call(ul.children, function (li) {
    var a = li.querySelector('a');
    if (!a) return;
    var m = /\/c(\d+)$/.exec(a.getAttribute('href') || '');
    if (!m) { li.classList.add('boltk-moved'); return; }
    var i = CAT_ORDER.indexOf(m[1]);
    li.style.order = i < 0 ? 99 : i + 1;
    catLabel(a, CAT_NAMES[m[1]] || a.textContent.trim());
  });
  // its tile in the scheme's colours, as the site's icons are (boltK recolours those as they load)
  var c = (tx.icons || '#1D4B00,#B5E941,#E9F8C6').split(','), st = '" fill="' + c[1] + '" stroke="' + c[0] + '" stroke-width="1.8" stroke-linejoin="round"/>';
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="' + c[2] + '"/>'
    + '<path d="M18 11.5C18.9 17.4 20.6 19.1 26.5 20C20.6 20.9 18.9 22.6 18 28.5C17.1 22.6 15.4 20.9 9.5 20C15.4 19.1 17.1 17.4 18 11.5Z' + st
    + '<path d="M27 8.5C27.4 11 28 11.6 30.5 12C28 12.4 27.4 13 27 15.5C26.6 13 26 12.4 23.5 12C26 11.6 26.6 11 27 8.5Z' + st + '</svg>';
  var fy = d.createElement('li'); fy.className = 'boltk-foryou'; fy.style.order = 0;
  var fa = d.createElement('a'); fa.className = 'categorienav--item'; fa.href = '/'; fa.setAttribute('aria-current', 'page');
  fa.style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  catLabel(fa, tx.foryou || 'Für dich');
  fa.onclick = function (e) { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); };
  fy.appendChild(fa);
  ul.insertBefore(fy, ul.firstChild);
  var more = d.createElement('button'); more.type = 'button'; more.id = 'boltk-catsmore'; more.innerHTML = CHEVRON;
  more.setAttribute('aria-label', tx.allcats || 'Alle Kategorien');
  // the filter page's category list, as the app's sheet (the site's own list is every listing's results)
  more.onclick = function () {
    var f = d.getElementById('headerbar-search');
    var u = location.origin + '/s-suche-eingrenzen?searchContext=' + encodeURIComponent(placeContext(placeNow(f))) + '#boltk-row=Kategorie&cats';
    if (app && app.open) app.open(u); else location.href = u;
  };
  box.appendChild(more);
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
    // a suggestion with a category searches in it; anything else in all of them (boltK's page script
    // sends Home's search as soon as it is asked to: the category goes in first, and out again after)
    searchScreen({ q: d.getElementById('headerbar-search-query'), bar: hb, go: function (t, c) {
      // plain words, no category and no place: straight to the results' own address (the form's
      // goes through a redirect to it, a round trip more)
      var w = String(t || '').trim().replace(/\s+/g, ' '), lo = f.querySelector('[name=locationId]');
      if (!c && (!lo || !lo.value) && /^[\p{L}\p{N}][\p{L}\p{N} -]*$/u.test(w)) {
        location.href = '/s-' + encodeURIComponent(w.toLowerCase().replace(/ /g, '-')) + '/k0';
        return;
      }
      var e = f.querySelector('[name=categoryId]');
      if (e) e.value = c || '';
      if (f.requestSubmit) f.requestSubmit(); else f.submit();
      if (e) e.value = '';
    } });
  }
  if (!d.getElementById('boltk-bell')) {
    var b = d.createElement('a'); b.id = 'boltk-bell'; b.href = '/m-benachrichtigungen.html'; b.innerHTML = BELL; // the app's bell: the notifications
    b.setAttribute('aria-label', tx.notifications || 'Notifications');
    var bn = d.createElement('span'); bn.className = 'n'; b.appendChild(bn);
    hb.appendChild(b);
    // the site's new notifications on it, as the app's bell (MainActivity.showBadge sends the count)
    window.__boltkBell = function (n) { n = +n || 0; bn.textContent = n > 99 ? '99+' : n ? String(n) : ''; };
    try { window.__boltkBell(localStorage.getItem('boltk-bell')); } catch (e) { }
  }
  homeCats();
  var gal = d.getElementById('home-adgallery'), main = d.getElementById('page-content');
  if (!main || d.getElementById('boltk-feed')) return;
  var feed = d.createElement('section'); feed.id = 'boltk-feed';
  // until the first cards are there: four cards' shapes, so the page doesn't grow when they come
  var sk = '<a class="sk" aria-hidden="true"><div class="ph"></div><div class="loc"></div><div class="ti"></div><div class="pr"></div></a>';
  feed.innerHTML = '<h2></h2><div class="grid">' + sk + sk + sk + sk + '</div><div class="more"></div>';
  feed.querySelector('h2').textContent = tx.justin || 'Gerade neu reingekommen';
  if (gal && gal.nextSibling) main.insertBefore(feed, gal.nextSibling); else main.appendChild(feed);
  var grid = feed.querySelector('.grid'), seen = {}, busy = false, done = false;
  // "Für dich empfohlen" as the app's, once there is something to go by (boltK picks it on the
  // phone: the site has no such feed): the site's similar listings of the listings looked at
  // lately, taken in turn, then those listings' categories; else the newest listings
  var fy = fyLoad(), viewed = {};
  fy.v.forEach(function (id) { viewed[id] = 1; });
  var recs = fy.l.length > 0 || fy.q.length > 0;
  if (recs) feed.querySelector('h2').textContent = tx.recs || 'Recommended for you';
  var first = [];
  for (var r = 0; r < 12; r++) fy.l.forEach(function (l) { if (l.k[r]) first.push(l.k[r]); });
  // then, in turn, the latest searches and the categories of the listings looked at, page by page
  // (each page's own link to the next)
  var srcs = [];
  fy.q.slice(0, 3).forEach(function (u) { srcs.push({ u: u, n: 1, max: 5 }); });
  var cats = 0;
  fy.l.forEach(function (l) { if (l.c && cats < 3 && !srcs.some(function (x) { return x.u === l.c; })) { cats++; srcs.push({ u: l.c, n: 1, max: 5 }); } });
  // after those (or without any), the newest listings in the place Home is set to (radius twice:
  // in the path and as distance), with the session's cookies, as the site's own pages ask
  var p = placeNow(f), at = p.id ? 'l' + p.id + (p.r ? 'r' + p.r : '') : '', dist = p.id && p.r ? '?distance=' + p.r : '';
  var newest = { u: '/s-k0' + at + dist, n: 1, max: 20 }, turn = 0;
  var show = function (list) {
    var out = '', n = 0;
    list.forEach(function (o) {
      if (!o || seen[o.id] || viewed[o.id]) return;
      seen[o.id] = 1; n++;
      out += '<a href="' + esc(o.href) + '" data-adid="' + esc(o.id) + '"><div class="ph">' + (o.src ? '<img loading="lazy" src="' + esc(o.src) + '" alt="">' : '') + '</div>'
        + '<div class="loc">' + esc(o.loc) + '</div><div class="ti">' + esc(o.ti) + '</div>'
        + '<div class="pr">' + esc(o.pr) + '</div></a>';
    });
    [].forEach.call(grid.querySelectorAll('.sk'), function (e) { e.remove(); });
    if (out) grid.insertAdjacentHTML('beforeend', out);
    return n;
  };
  var load = function () {
    if (busy || done) return;
    if (!srcs.length && newest) { srcs.push(newest); newest = null; }
    if (!srcs.length) { done = true; return; }
    var src = srcs[turn++ % srcs.length];
    busy = true;
    fetch(src.u, { credentials: 'include' }).then(function (r) { return r.text(); }).then(function (t) {
      var doc = new DOMParser().parseFromString(t, 'text/html');
      var n = show([].map.call(doc.querySelectorAll('li[data-adid]'), cardOf));
      var next = doc.querySelector('a[href*="seite:' + (src.n + 1) + '/"]');
      if (next && src.n < src.max) { src.u = next.getAttribute('href'); src.n++; }
      else srcs.splice(srcs.indexOf(src), 1);
      busy = false;
      // a page with nothing new (all seen): the next one at once, so the end of the list moves on
      if (!n) load();
    }).catch(function () { busy = false; srcs.splice(srcs.indexOf(src), 1); });
  };
  if (first.length) show(first);
  if (first.length < 8) load();
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: '1200px' }).observe(feed.querySelector('.more'));
}
// the notifications' times as the app writes them: "Heute 00:16" (the site: "Heute, 00:16")
// (the list comes after the page: done again as it changes)
if (boltk.page === 'notifications') boltk.once('notif-times', function () {
  var fix = function () {
    [].forEach.call(d.querySelectorAll('[data-testid="notification"] time'), function (t) {
      var v = t.textContent, w = v.replace(/^(Heute|Gestern|Today|Yesterday),\s*/, '$1 ');
      if (w !== v) t.textContent = w;
    });
  };
  fix();
  if (window.MutationObserver) new MutationObserver(fix).observe(d.body || h, { childList: true, subtree: true, characterData: true });
});
// the user's own id, from My ads' page data
function myId() {
  var id = null;
  [].some.call(d.querySelectorAll('script[type="application/json"]'), function (sc) {
    var m = /"userId":"?(\d+)/.exec(sc.textContent);
    if (m) id = m[1];
    return !!m;
  });
  return id;
}
// "Aktiv seit 17.01.2025" as the app writes it: 17.01.25
function shortSince() {
  var w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT), n;
  while ((n = w.nextNode())) {
    if (/Aktiv seit/.test(n.nodeValue) || (n.previousSibling && /Aktiv seit/.test(n.parentNode.textContent))) {
      var v = n.nodeValue.replace(/\b(\d{2}\.\d{2}\.)\d{2}(\d{2})\b/, '$1$2');
      if (v !== n.nodeValue) n.nodeValue = v;
    }
  }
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
  // the app's "Following" count isn't on the website: its place stays, so Followers sits where it does in the app
  cell('0', tx.statfollowing || 'Following');
  row.lastChild.className = 'gap';
  if (data && data.followers !== null) cell(data.followers, tx.statfollowers || 'Followers');
  shortSince();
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
// Favourites (savedLoad).
// the app's card heart (o: outline, f: saved) and, for the rows of a seller's page, the larger plain one (m)
var HEART = '<svg viewBox="0 0 24 24"><path class="o" d="M12 9.22C12.66 7.92 14.25 7.05 15.62 7.05 16.95 7.05 18.02 8.57 18.02 10.46 18.02 12.42 13.94 16.8 12 16.8 10.06 16.8 5.98 12.42 5.98 10.46 5.98 8.57 7.06 7.05 8.39 7.05 9.76 7.05 11.35 7.92 12 9.22Z"/><path class="f" d="M12 9.97C12.63 8.33 14.17 7.24 15.49 7.24 16.76 7.24 17.78 8.72 17.78 10.55 17.78 12.41 13.59 16.64 12 16.64 10.41 16.64 6.22 12.41 6.22 10.55 6.22 8.72 7.24 7.24 8.51 7.24 9.83 7.24 11.37 8.33 12 9.97Z"/>'
  + '<path class="m" d="M12 20.3 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 0 1 6.8 6.8z"/></svg>';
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
// Saved ads as the app's rows (mod.css): the district without its postcode, the date without the
// comma ("Gestern 22:36"), Direkt kaufen as the app's chip, and a share button beside Message
function favRows() {
  // (here: run() first comes before the file's later lines have run)
  var FAV_SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm0 2.2 6 2.25V11c0 3.9-2.5 7.6-6 8.9-3.5-1.3-6-5-6-8.9V6.45l6-2.25Zm1.7 4.3c-1.9 0-3.3 1.1-3.8 2.7H9v1.3h.7v.5H9v1.3h.9c.5 1.6 1.9 2.7 3.8 2.7.7 0 1.3-.1 1.8-.4l-.4-1.3c-.4.2-.9.3-1.4.3-1 0-1.9-.5-2.3-1.3h2.6V13h-2.9v-.5h2.9v-1.3h-2.6c.4-.8 1.3-1.3 2.3-1.3.5 0 1 .1 1.4.3l.4-1.3c-.5-.3-1.1-.4-1.8-.4Z" fill="currentColor"/></svg>';
  var FAV_SHARE = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.3-2.9-2.8-2.9z"/></svg>'; // item-page's
  [].forEach.call(d.querySelectorAll('main li > article:not([data-boltk])'), function (a) {
    var link = a.querySelector('h2 a[href*="/s-anzeige/"]');
    if (!link) return;
    a.setAttribute('data-boltk', '');
    var info = a.querySelectorAll(':scope > div:nth-child(2) > .justify-between > span');
    var text = function (span, f) {
      [].forEach.call(span.childNodes, function (n) { if (n.nodeType === 3 && n.nodeValue.trim()) n.nodeValue = f(n.nodeValue.trim()); });
    };
    if (info[0]) text(info[0], function (t) { return t.replace(/^\d{5}\s+/, ''); });
    if (info[1]) text(info[1], function (t) { return t.replace(/^(Heute|Gestern),\s*/, '$1 '); });
    [].forEach.call(a.querySelectorAll(':scope > div:nth-child(2) > div.gap-xxsmall > span'), function (s) {
      if (/^Direkt kaufen$/.test(s.textContent.trim()) && !s.classList.contains('boltk-buynow')) {
        s.classList.add('boltk-buynow'); s.insertAdjacentHTML('afterbegin', FAV_SHIELD);
      }
    });
    var acts = a.querySelector(':scope > div:nth-child(2) > div.mt-auto'), right = acts && acts.lastElementChild;
    if (right && app && app.share) {
      var b = d.createElement('button'); b.type = 'button'; b.className = 'boltk-favshare';
      b.setAttribute('aria-label', tx.share || 'Share'); b.innerHTML = FAV_SHARE;
      b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); app.share(link.href.split('#')[0], link.textContent.trim()); };
      right.appendChild(b);
    }
    [].forEach.call(a.querySelectorAll(':scope > div:nth-child(2) > div.mt-auto :is(button, a)'), function (b) {
      if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.textContent.trim());
    });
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
  var cards = d.querySelectorAll('#srp-results li[data-adid] .adlist--item--imagebox, #boltk-feed a[data-adid] .ph, a[data-boltk-pro="link"][data-adid]');
  if (!cards.length) return;
  // drawn at once; while the list is being read they show as not saved, and the saved ones fill in
  // when it is there (it used to hold all hearts back, so they could come in after the page showed)
  if (!SAVED.ids && !SAVED.waiting) savedLoad(hearts);
  var ids = SAVED.ids || {};
  [].forEach.call(cards, function (box) {
    var card = box.closest('[data-adid]'), id = card && card.getAttribute('data-adid');
    var b = box.querySelector('.boltk-heart');
    if (!id || box.closest('astro-island[ssr]')) return; // a React island not live yet (search-page's /pro/ note)
    if (!b) {
      b = d.createElement('button'); b.type = 'button'; b.className = 'boltk-heart'; b.innerHTML = HEART;
      b.setAttribute('aria-label', tx.save || 'Save');
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); if (SAVED.ids) toggleSaved(id, b); else savedLoad(function () { toggleSaved(id, b); }); }, true);
      box.appendChild(b);
    }
    b.classList.toggle('on', !!ids[id]);
  });
}
if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', hearts); else hearts();
boltk.once('hearts', function () {
  if (window.MutationObserver) {
    var heartQ = 0;
    new MutationObserver(function () { if (!heartQ) heartQ = setTimeout(function () { heartQ = 0; hearts(); }, 250); })
      .observe(d.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['ssr', 'data-adid'] }); // (a card marked later: search-page's /pro/ rows)
  }
  addEventListener('pageshow', function () { SAVED.ids = null; hearts(); });
});
