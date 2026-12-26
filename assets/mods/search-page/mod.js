// Search results like the app: Back, the search as a pill (with ✕ to clear) and the filter button at
// the top; under it chips that open the site's filters; the site's own header and button go.
var d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
var BACK = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M5.06 12H19.67M12.36 4.71 5.06 12l7.3 7.29"/></svg>';
// the app's outline icons, measured on its results bar (lens, clear, filter)
var SEARCH = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.34" stroke-linecap="round" d="M5.68 11a5.32 5.32 0 1 1 10.65 0 5.32 5.32 0 1 1-10.65 0ZM14.77 14.77l3.06 3.06"/></svg>';
var CLEAR = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" d="M7.76 7.76l8.48 8.48m0-8.48-8.48 8.48"/></svg>';
var TUNE = '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 8h3m6 0h9M3 16h9m6 0h3"/><circle cx="9" cy="8" r="3"/><circle cx="15" cy="16" r="3"/></g></svg>';
var SORTS = [['RECOMMENDED', 'sortbest', 'Relevance'], ['SORTING_DATE', 'sortnew', 'Newest'], ['PRICE_AMOUNT', 'sortcheap', 'Lowest price'],
  ['PRICE_AMOUNT_DESC', 'sortdear', 'Highest price'], ['DISTANCE', 'sortnear', 'Distance']];
function sortNow() {
  var m = /[?&]sortingField=([A-Z_]+)/.exec(location.search);
  return m && SORTS.some(function (o) { return o[0] === m[1]; }) ? m[1] : 'SORTING_DATE';
}
function sortName(v) { for (var i = 0; i < SORTS.length; i++) if (SORTS[i][0] === v) return tx[SORTS[i][1]] || SORTS[i][2]; return ''; }
// Listings of a desktop result page (DesktopPages) built like the phone page's own cards
function desktopCards(html) {
  var box = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
  var t = function (e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  var out = d.createDocumentFragment();
  [].forEach.call(box.querySelectorAll('article[data-adid]'), function (a) {
    var href = a.getAttribute('data-href'), id = a.getAttribute('data-adid');
    if (!href || !/^\/s-anzeige\//.test(href)) return;
    var img = a.querySelector('img'), src = img ? (img.getAttribute('src') || '').replace(/rule=\$_\d+\.AUTO/, 'rule=$_35.AUTO') : '';
    var col = a.children[1] || a, top = col.children[0], h3 = a.querySelector('h3');
    var count = a.querySelector('[data-image-container] > div');
    var price = h3 && h3.parentElement.querySelector(':scope > div p'); // under the title: its description, then the price
    var li = d.createElement('li'); li.className = 'j-adlistitem adlist--item'; li.setAttribute('data-adid', id); li.setAttribute('data-href', href);
    li.innerHTML = '<div class="adlist--item--imagebox adlist--item--imagebox-noBackground adlist--item--imagebox-viewport"></div>'
      + '<div class="adlist--item--descarea"><div class="adlist--item--info"><div class="adlist--item--info--location"></div><div class="adlist--item--info--date"></div></div>'
      + '<strong class="adlist--item--boldtitle"><a></a></strong><div class="adlist--item--price"></div></div>';
    var ib = li.firstChild;
    if (/^https:\/\/img\.kleinanzeigen\.de\//.test(src)) {
      var im = d.createElement('img'); im.loading = 'lazy'; im.src = src; im.alt = h3 ? t(h3) : ''; ib.appendChild(im);
    }
    if (count && /^\d+$/.test(t(count))) { var c = d.createElement('div'); c.className = 'has-image-count'; c.textContent = t(count); ib.appendChild(c); }
    // "50667 Altstadt-Nord" "(6 km)": the place and how far, as the phone page has it
    var where = top && top.children[0] ? [].map.call(top.children[0].querySelectorAll('span'), t).join(' ') : '';
    li.querySelector('.adlist--item--info--location').textContent = where.replace(/^\d{5}\s*/, '');
    li.querySelector('.adlist--item--info--date').textContent = top && top.children[1] ? t(top.children[1]) : '';
    var ta = li.querySelector('.adlist--item--boldtitle a'); ta.href = href; ta.textContent = h3 ? t(h3) : '';
    li.querySelector('.adlist--item--price').textContent = t(price);
    out.appendChild(li);
  });
  return out;
}
// for the infinite-scroll mod: the same cards, and the touch-ups of new ones
window.__boltkSrp = { desktopCards: function (html) { return desktopCards(html); }, cards: function () { cards(); } };
// the listings of this page in that order: built like the site's own, in place of its newest-first ones
function sorted(sort) {
  var list = d.getElementById('srp-results');
  if (!list || !app || !app.sortedResults) return;
  h.classList.add('boltk-sorting');
  // the pages before and after this one keep the order
  var pages = function () {
    [].forEach.call(d.querySelectorAll('#srp-pagination a[href]'), function (a) {
      var u = a.getAttribute('href').split('?')[0];
      if (a.getAttribute('href') !== u + '?sortingField=' + sort) a.setAttribute('href', u + '?sortingField=' + sort);
    });
  };
  pages();
  window.__boltkSorted = function (html) {
    h.classList.remove('boltk-sorting');
    pages();
    if (html === null) return; // not to be had: the page stays newest first
    var out = desktopCards(html);
    if (!out.childNodes.length) return;
    [].forEach.call(list.querySelectorAll('li'), function (li) { li.remove(); });
    list.appendChild(out);
    cards();
  };
  app.sortedResults(location.href);
}
// The cards as in the app: paid listings marked TOP, and short dates ("02:19" today, then
// "Yesterday", the weekday within a week, "28.11.26" before that)
function shortDate(t) {
  var now = new Date(), day = function (n) { var x = new Date(now); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - n); return x; };
  var m = /^Heute,?\s*(\d{1,2}:\d{2})/.exec(t);
  if (m) return m[1];
  if (/^Gestern/.test(t)) return tx.yesterday || 'Yesterday';
  m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(t);
  if (!m) return t;
  var when = new Date(+m[3], +m[2] - 1, +m[1]);
  if (when >= day(6) && when < day(1)) {
    try { return when.toLocaleDateString(navigator.language, { weekday: 'long' }); } catch (e) { }
  }
  var short = m[1] + '.' + m[2] + '.' + m[3].slice(2);
  // a listing's similar listings have the weekday before it, as in the app ("Sa., 24.08.24")
  if (boltk.page === 'item') try {
    var wd = when.toLocaleDateString(navigator.language, { weekday: 'short' });
    return wd + (/^de/i.test(navigator.language) && !/\.$/.test(wd) ? '.' : '') + ', ' + short; // (the WebView's German has no dot: "So")
  } catch (e) { }
  return short;
}
var SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm0 2.2 6 2.25V11c0 3.9-2.5 7.6-6 8.9-3.5-1.3-6-5-6-8.9V6.45l6-2.25Zm1.7 4.3c-1.9 0-3.3 1.1-3.8 2.7H9v1.3h.7v.5H9v1.3h.9c.5 1.6 1.9 2.7 3.8 2.7.7 0 1.3-.1 1.8-.4l-.4-1.3c-.4.2-.9.3-1.4.3-1 0-1.9-.5-2.3-1.3h2.6V13h-2.9v-.5h2.9v-1.3h-2.6c.4-.8 1.3-1.3 2.3-1.3.5 0 1 .1 1.4.3l.4-1.3c-.5-.3-1.1-.4-1.8-.4Z" fill="currentColor"/></svg>'; // with €, as the app's (item-page's band)
function isFree(price, href) {
  var p = String(price || '').trim();
  return /^zu verschenken$/i.test(p) || (!p && /\/\d+-192-\d+\/?$/.test(href || ''));
}
// The app shows clothes, shoes and the like (Mode & Beauty and Familie, Kind & Baby, with all they
// hold) as a grid of two, homes (Immobilien) as large cards, other categories as rows: the
// category's top one is in the breadcrumb (or is the category itself)
function layout() {
  var form = d.getElementById('headerbar-search'), c = form && form.querySelector('[name=categoryId]');
  var ids = c ? [c.value] : [];
  [].forEach.call(d.querySelectorAll('.breadcrumbs .breadcrumbs--entry a[href]'), function (a) {
    var m = /c(\d+)/.exec(a.getAttribute('href').split('/').pop() || ''); if (m) ids.push(m[1]);
  });
  d.documentElement.setAttribute('data-boltk-shape', window.__boltkPhotoShape(ids)); // (the listing's photo when a card is tapped)
  if (ids.some(function (i) { return i === '153' || i === '17'; })) return 'boltk-grid';
  if (ids.indexOf('195') >= 0) return 'boltk-wide';
  return '';
}
// A listing's facts (the size, a car's km and year, a flat's m² and rooms) as the app has them: one
// bold line above the price, "96.397 km · EZ 09/2020", a size in the words of the category's filter
// ("M (38)": the site's tag only has the short key, "m"); "Direkt kaufen" stays a tag
var SIZES = window.__boltkSizes || (window.__boltkSizes = {}); // (kept over boltK's passes, as app-look's saved list)
function sizeWords(attrs) {
  for (var k in SIZES) delete SIZES[k];
  (attrs || []).slice().sort(function (a, b) { return /groesse/.test(b.key) - /groesse/.test(a.key); }).forEach(function (a) {
    (a.options || []).forEach(function (o) { var k = String(o.key).toLowerCase(); if (!(k in SIZES)) SIZES[k] = o.value; });
  });
  [].forEach.call(d.querySelectorAll('#srp-results .boltk-size'), sizeText);
}
function sizeText(el) {
  el.textContent = JSON.parse(el.getAttribute('data-keys')).map(function (k) {
    var w = SIZES[k.toLowerCase()];
    return w || (/^(?:\d*x*[sml]|\d+xl)$/i.test(k) ? k.toUpperCase() : k);
  }).join(' · ');
}
function sizeLine(li) {
  var at = li.querySelector('.adlist--item--attributes'), pr = li.querySelector('.adlist--item--price');
  if (!at || !pr || li.querySelector('.boltk-size')) return;
  // shipping is no fact: "Versand möglich" stays a grey tag, as in the app, which never says "Nur Abholung"
  var tags = [].filter.call(at.querySelectorAll('.simpletag'), function (t) {
    var v = t.textContent.trim();
    if (/^Nur Abholung$/i.test(v)) { t.classList.add('boltk-moved'); return false; }
    return !t.classList.contains('boltk-buynow') && !/^Versand/i.test(v);
  });
  if (!tags.length) return;
  var el = d.createElement('div'); el.className = 'boltk-size';
  el.setAttribute('data-keys', JSON.stringify(tags.map(function (t) { t.classList.add('boltk-moved'); return t.textContent.trim(); })));
  sizeText(el);
  pr.parentNode.insertBefore(el, pr);
}
function cards() {
  [].forEach.call(d.querySelectorAll('#srp-results li[data-adid]'), function (li) {
    var dt = li.querySelector('.adlist--item--info--date');
    if (dt && !dt.hasAttribute('data-boltk-date')) { var o = dt.textContent.trim(); dt.setAttribute('data-boltk-date', o); dt.textContent = shortDate(o); }
    // a description the site cut in the middle of a tag swallows the price (and the tags) after it:
    // they go back under the title, where the app has them
    var desc = li.querySelector('.adlist--item--description');
    if (desc) [].forEach.call(desc.querySelectorAll('.adlist--item--price, .adlist--item--attributes'), function (e) { desc.parentNode.appendChild(e); });
    // free listings as the app says it: the site leaves the price empty in the "Zu verschenken"
    // category (192, in the listing's address) and writes "Zu Verschenken" elsewhere
    var pr = li.querySelector('.adlist--item--price');
    if (pr && isFree(pr.textContent, li.getAttribute('data-href'))) pr.textContent = 'Zu verschenken';
    // "Direkt kaufen" as the app's chip: the buyer protection shield, in the accent colour
    [].forEach.call(li.querySelectorAll('.adlist--item--attributes .simpletag'), function (s) {
      if (s.classList.contains('boltk-buynow') || !/^Direkt kaufen$/.test(s.textContent.trim())) return;
      s.classList.add('boltk-buynow');
      s.insertAdjacentHTML('afterbegin', SHIELD);
    });
    sizeLine(li);
    var ib = li.querySelector('.adlist--item--imagebox');
    if (ib && /\btopad\b|-topad\b/.test(li.className) && !ib.querySelector('.boltk-top')) {
      var b = d.createElement('span'); b.className = 'boltk-top'; b.textContent = 'TOP'; ib.appendChild(b);
    }
  });
}
// Whether a filter is set, from the results address (/s-preis:10:50/lampe/k0c82l3331r20)
function chipOn(row) {
  var p = location.pathname, last = p.split('/').pop() || '';
  var num = function (re) { var m = re.exec(last); return !!(m && m[1] !== '0'); };
  switch (row) {
    case 'Ort': return num(/l(\d+)/);
    case 'Kategorie': return num(/c(\d+)/);
    case 'Preis': return /\/s-(?:[^/]*\/)*preis:|[/-]preis:/.test(p);
    case 'Versand': return /versand:/.test(p);
    case 'Paketdienst': return /paketdienst:/.test(p);
    case 'Direkt kaufen': return /direktkaufen:/.test(p);
    case 'Anbieter': return /anbieter:/.test(p);
    case 'Angebotstyp': return /anzeige:/.test(p);
  }
  return false;
}
// the chips: [text, in English, the filter page's row, only once set]
var CHIPS = [['location', 'Location', 'Ort'], ['category', 'Category', 'Kategorie'], ['price', 'Price', 'Preis'],
  ['fbuynow', 'Buy now', 'Direkt kaufen'], ['fship', 'Shipping', 'Versand'], ['fcarrier', 'Carrier', 'Paketdienst'],
  ['fseller', 'Seller', 'Anbieter', 1], ['fadtype', 'Offer type', 'Angebotstyp', 1]];
// The chips, as in the app: the filters set first, filled, saying what is set ("Berlin +10 km",
// "bis 50 €", "Hosen"), with an X that takes them off; then the others (the seller and offer type
// only once set). A category's own filters (Art, Marke, Farbe...) come after the price, from the
// site's category tree (attrs, null until it is read). "Buy now" goes on and off with a tap.
function drawChips(chips, attrs) {
  var form = d.getElementById('headerbar-search');
  var val = function (n) { var e = form && form.querySelector('[name="' + n + '"]'); return e ? e.value : ''; };
  var list = CHIPS.slice(0, 3).concat((attrs || []).map(function (a) { return [null, a.name, a.row, 0, a]; }), CHIPS.slice(3));
  var isOn = function (t) { return t[4] ? t[4].keys.some(function (k) { return !!val('attributes[' + k + ']'); }) : chipOn(t[2]); };
  // vehicles and homes: no buy-now and shipping chips in the app (they're kept while one is set)
  var noShip = (attrs && attrs.noShip) || h.classList.contains('boltk-wide');
  var set = list.filter(isOn), unset = list.filter(function (t) { return !isOn(t) && !t[3] && !(noShip && /^(Direkt kaufen|Versand|Paketdienst)$/.test(t[2])); });
  chips.textContent = '';
  set.concat(unset).forEach(function (t) {
    var on = isOn(t), c = d.createElement('button'); c.type = 'button';
    c.textContent = (on && chipText(t, val, attrs)) || (t[2] === 'Preis' && val('categoryId') === '203' && tx.rent) || (t[0] && tx[t[0]]) || t[1];
    if (on) { c.className = 'on'; c.insertAdjacentHTML('beforeend', '<span class="x">' + CHIP_X + '</span>'); }
    c.onclick = function (e) {
      if (t[2] === 'Direkt kaufen') return refilter(c, { buyNowOnly: on ? 'false' : 'true' });
      if (on && e.target.closest('.x')) {
        var off = {}; if (t[4]) t[4].keys.forEach(function (k) { off['attributes[' + k + ']'] = ''; });
        return refilter(c, t[4] ? off : CHIP_OFF[t[2]]);
      }
      filters(t[2]);
    };
    if (t[2] !== 'Direkt kaufen') preTouch(c, t[2]);
    chips.appendChild(c);
  });
}
// what a set chip says, as the app's: the place and radius, the category's name, the price, the choice
function chipText(t, val, attrs) {
  var num = function (n) { var x = +n; return isNaN(x) ? n : x.toLocaleString(navigator.language || 'de'); };
  if (t[4] && t[4].range) {
    // a range as the app writes it: "10,000 – 50,000 km", "bis 3 Etage", "ab 2015" (a year as it is)
    if (t[4].keys.length > 1) return '';
    var rv = val('attributes[' + t[4].key + ']').split(','), u = t[4].unit, n = function (x) { return t[4].year ? x : num(x); };
    if (rv[0] && rv[1]) return n(rv[0]) + ' – ' + n(rv[1]) + u;
    if (rv[0]) return (tx.pricefrom || 'from %s').replace('%s', n(rv[0]) + u);
    if (rv[1]) return (tx.priceto || 'up to %s').replace('%s', n(rv[1]) + u);
    return '';
  }
  if (t[4]) {
    var v = val('attributes[' + t[4].key + ']'), o = (t[4].options || []).filter(function (x) { return x.key === v; })[0];
    return o ? o.value : '';
  }
  var crumbs = [].map.call(d.querySelectorAll('.breadcrumbs .breadcrumbs--entry'), function (e) {
    var a = e.querySelector('a'); return { text: e.textContent.trim().replace(/\s+/g, ' '), href: a ? a.getAttribute('href') || '' : '' };
  });
  switch (t[2]) {
    case 'Ort':
      var place = crumbs[0] && /^Kleinanzeigen\s+(.+)$/.exec(crumbs[0].text), r = +val('distance');
      return place ? place[1] + (r > 0 ? ' +' + r + ' km' : '') : '';
    case 'Kategorie':
      var id = val('categoryId'), re = new RegExp('c' + id + '(?:[^0-9]|$)');
      var cr = crumbs.filter(function (c) { return id && re.test(c.href); })[0];
      // the category shown is the last entry, which isn't a link
      var last = crumbs.length > 1 && crumbs[crumbs.length - 1];
      if (!cr && id && last && !last.href) cr = last;
      return cr ? cr.text : '';
    case 'Preis':
      var lo = val('minPrice'), hi = val('maxPrice');
      if (lo && hi) return num(lo) + ' – ' + num(hi) + ' €';
      if (lo) return (tx.pricefrom || 'from %s').replace('%s', num(lo) + ' €');
      if (hi) return (tx.priceto || 'up to %s').replace('%s', num(hi) + ' €');
  }
  return '';
}
// A category's own filters as the app has them in its chips (its "Versand" has a chip already, and
// options without choices aren't filters): read from the site's category tree, the list its
// filter page loads; the app keeps it for a day, so this costs no request most of the time.
function catAttrs(done) {
  var form = d.getElementById('headerbar-search'), c = form && form.querySelector('[name=categoryId]'), id = c ? +c.value : 0;
  if (!id) return;
  fetch('https://api.kleinanzeigen.de/api/mweb/s-kategorie-baum', { headers: { Accept: 'application/json' } }).then(function (r) {
    if (!r.ok) throw 0;
    return r.text();
  }).then(function (t) {
    if (app && app.treeFresh && app.keepTree && !app.treeFresh()) app.keepTree(t);
    var found = null;
    (function walk(l) { for (var i = 0; i < l.length && !found; i++) { if (l[i].id === id) found = l[i]; else if (l[i].children) walk(l[i].children); } })(JSON.parse(t));
    var all = (found && found.attr) || [], a = [], avail = null;
    all.forEach(function (x) {
      if (!x.value || /\.versand_s$/.test(x.key)) return;
      if (x.type === 'ENUM' && x.options && x.options.length) a.push({ key: x.key, keys: [x.key], name: x.value, row: x.value, options: x.options });
      else if (x.style === 'range' && /^(LONG|DECIMAL)$/.test(x.type)) {
        // a month and a year to move in: one chip, as in the app (the filter page has two rows)
        if (/\.verfuegbar[my]_i$/.test(x.key)) {
          if (!avail) a.push(avail = { key: x.key, keys: [], name: 'Verfügbar ab', row: x.value, range: 1, unit: '' });
          avail.keys.push(x.key);
          return;
        }
        var yr = /jahr/i.test(x.value) || /\.ez_i$/.test(x.key);
        var unit = /\.km_i$/.test(x.key) ? ' km' : /\.power_i$/.test(x.key) ? ' PS' : /fläche/i.test(x.value) || /\.qm_d$/.test(x.key) ? ' m²' : yr ? '' : ' ' + x.value;
        a.push({ key: x.key, keys: [x.key], name: x.value, row: x.value, range: 1, unit: unit, year: yr });
      }
      // the yes-or-no features together, as the filter page has them
      else if (x.type === 'ENUM_COPTS' && x.options && x.options.length)
        a.push({ key: x.key, keys: all.filter(function (b) { return b.type === 'BOOLEAN'; }).map(function (b) { return b.key; }), name: x.value, row: x.value });
    });
    a.noShip = all.some(function (x) { return /\.km_i$/.test(x.key); });
    if (a.length) done(a);
  }).catch(function () { });
}
// what a chip's X sets on the site's filter form (a category takes its own filters with it)
var CHIP_OFF = { 'Ort': { locationId: '0', distance: '0' }, 'Kategorie': { categoryId: '0', own: 1 }, 'Preis': { minPrice: '', maxPrice: '' },
  'Versand': { shippable: '' }, 'Paketdienst': { shippingCarrier: '' }, 'Anbieter': { posterType: '' }, 'Angebotstyp': { adType: '' } };
var CHIP_X = '<svg viewBox="0 0 18 18"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="M4.5 4.5l9 9m0-9-9 9"/></svg>';
// a filter set or taken off from a chip: the site's own filter page tells this search's filters, and
// its form goes with this one changed (as the filter page's button would send it); the results
// show again in place (the app keeps the order and leaves the old ones out of Back)
function refilter(chip, change) {
  var b = d.querySelector('.filterbutton'), u = b && b.getAttribute('data-href');
  if (!u || h.classList.contains('boltk-sorting')) return;
  chip.classList.toggle('on');
  h.classList.add('boltk-sorting'); // the old results go, as the app's do
  fetch(u, { credentials: 'include' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
    var form = new DOMParser().parseFromString(t, 'text/html').querySelector('form[action="/s-suche-veraendern"]');
    if (!form) throw 0;
    // the filter page as the server sends it has no place and none of a category's own filters (its
    // script adds them): those come from this page's search form, which holds the whole search
    var vals = [], at = {};
    var add = function (e, over) {
      if (!e.name || (e.type === 'checkbox' || e.type === 'radio') && !e.checked) return;
      if (e.name in at) { if (over) vals[at[e.name]][1] = e.value; return; }
      at[e.name] = vals.length; vals.push([e.name, e.value]);
    };
    [].forEach.call(form.elements, function (e) { add(e, false); });
    var here = d.getElementById('headerbar-search');
    if (here) [].forEach.call(here.elements, function (e) { add(e, true); });
    var q = vals.map(function (x) {
      var v = x[0] in change ? change[x[0]] : change.own && x[0] !== 'q' && !(x[0] in BASE) ? '' : x[1];
      return encodeURIComponent(x[0]) + '=' + encodeURIComponent(v);
    });
    location.href = '/s-suche-veraendern?' + q.join('&');
  }).catch(function () {
    chip.classList.toggle('on'); h.classList.remove('boltk-sorting');
  });
}
// "Save search" at the bottom, as in the app. The phone page has none; the site's desktop button
// posts the search to /m-suche-abonnieren.json (and the same to /m-suche-loeschen.json to delete it)
var SAVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><mask id="boltk-save-m"><rect width="24" height="24" fill="#fff"/><circle cx="16.8" cy="16.8" r="5.6" fill="#000"/></mask></defs><path mask="url(#boltk-save-m)" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 20.3 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 0 1 6.8 6.8z"/><circle cx="16.5" cy="16.5" r="3.3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m19 19 2.6 2.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'; // the app's: a heart with a magnifier
function saveButton() {
  var form = d.getElementById('headerbar-search'), csrf = d.querySelector('meta[name=_csrf]');
  if (!form || !csrf || d.getElementById('boltk-save')) return;
  var key = 'boltk-saved:' + location.pathname + location.search;
  var v = function (n) { var e = form.querySelector('[name=' + n + ']'); return e ? e.value : ''; };
  var body = function () {
    var q = { keywords: v('q'), categoryId: v('categoryId'), locationId: v('locationId'), radius: v('distance'), sortingField: sortNow(),
      adType: v('adType'), posterType: v('posterType'), pageNum: '1', action: 'find', minPrice: v('minPrice'), maxPrice: v('maxPrice'), buyNowEnabled: 'false' };
    return Object.keys(q).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&');
  };
  var b = d.createElement('button'); b.type = 'button'; b.id = 'boltk-save';
  b.innerHTML = SAVE + '<span></span>';
  var show = function () {
    var on = localStorage.getItem(key) === '1';
    b.classList.toggle('on', on);
    b.lastChild.textContent = on ? (tx.searchsaved || 'Search saved') : (tx.savesearch || 'Save search');
  };
  show();
  b.onclick = function () {
    if (d.getElementById('login-area') && !d.getElementById('logout-area')) { // signed out: sign in first
      var u = location.origin + '/m-einloggen.html?targetUrl=' + encodeURIComponent(location.pathname + location.search);
      if (app && app.open) app.open(u); else location.href = u;
      return;
    }
    var on = localStorage.getItem(key) === '1';
    b.disabled = true;
    fetch(on ? '/m-suche-loeschen.json' : '/m-suche-abonnieren.json', { method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-csrf-token': csrf.content }, body: body() })
      .then(function (r) {
        if (!r.ok) throw 0;
        if (on) localStorage.removeItem(key); else localStorage.setItem(key, '1');
        localStorage.setItem('boltk-searches-at', String(Date.now())); // Favourites › Searches loads again when shown
      }).catch(function () { }).then(function () { b.disabled = false; show(); });
  };
  d.body.appendChild(b);
}
// the site's filter page (its filter button only has the address); a chip opens it at its own row
function filterUrl(row) {
  var b = d.querySelector('.filterbutton'), u = b && b.getAttribute('data-href');
  if (!u) return null;
  try { localStorage.setItem('boltk-filtersort', sortNow()); } catch (e) { } // its Sort row starts there
  return location.origin + u + (typeof row === 'string' ? '#boltk-row=' + encodeURIComponent(row) : '');
}
function filters(row) {
  var u = filterUrl(row);
  if (!u) return;
  if (app && app.open) app.open(u); else location.href = u;
}
// the filter page starts loading when a finger rests on its button or a chip (not a scroll of the
// chips), as a listing does: by the time the finger is up it is on its way
function preTouch(el, row) {
  if (!app || !app.preload) return;
  var pre = null, sx = 0, sy = 0;
  el.addEventListener('touchstart', function (e) {
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    clearTimeout(pre);
    pre = setTimeout(function () { var u = filterUrl(row); pre = 'sent'; if (u) app.preload(u); }, 70);
  }, { passive: true });
  el.addEventListener('touchmove', function (e) {
    if (!pre) return;
    var t = e.touches[0];
    if (Math.abs(t.clientX - sx) + Math.abs(t.clientY - sy) < 12) return;
    if (pre === 'sent') app.cancelPreload(); else clearTimeout(pre);
    pre = null;
  }, { passive: true });
  el.addEventListener('touchend', function () { if (pre !== 'sent') clearTimeout(pre); pre = null; }, { passive: true });
}
// The results page as the app's. Built once its parts are all there: boltK's first pass can come while
// the page is still arriving (a page loaded again by Back, from the cache), with no field and no list yet.
function results() {
  if (d.getElementById('boltk-searchbar')) return;
  if (d.activeElement && d.activeElement.blur) d.activeElement.blur(); // the keyboard from the search before
  var site = d.getElementById('headerbar-search-query'), form = d.getElementById('headerbar-search');
  // the search the address says, also after Back: the browser would put back what the fields held
  // when the page was left (another search's words, a suggestion's category)
  if (form) form.setAttribute('autocomplete', 'off');
  var bar = d.createElement('div'); bar.id = 'boltk-searchbar';
  bar.innerHTML = '<button type="button" class="back">' + BACK + '</button><form class="pill"><span class="i">' + SEARCH + '</span>'
    + '<input type="search" enterkeyhint="search" autocomplete="off"><button type="button" class="x">' + CLEAR + '</button></form>'
    + '<button type="button" class="tune">' + TUNE + '</button>';
  var inp = bar.querySelector('input');
  inp.value = site ? site.value : '';
  inp.placeholder = (site && site.getAttribute('placeholder')) || '';
  bar.querySelector('.back').setAttribute('aria-label', tx.back || 'Back');
  bar.querySelector('.back').onclick = function () { if (app && app.back) app.back(); else history.back(); };
  bar.querySelector('.x').onclick = function () { inp.value = ''; inp.focus(); };
  bar.querySelector('.tune').setAttribute('aria-label', tx.filters || 'Filters');
  bar.querySelector('.tune').onclick = function () { filters(); };
  preTouch(bar.querySelector('.tune'));
  // a new search keeps the filters: the site's own form sends it
  bar.querySelector('form').onsubmit = function (e) {
    e.preventDefault();
    inp.blur();
    if (site && form) { site.value = inp.value; form.submit(); }
  };
  var chips = d.createElement('div'); chips.id = 'boltk-chips';
  drawChips(chips, null);
  var lay = layout(); if (lay) d.documentElement.classList.add(lay);
  catAttrs(function (a) { drawChips(chips, a); sizeWords(a); });
  // the order is chosen on the filter page, as in the app: the phone page only has "newest", the
  // others come from the desktop page
  var sort = sortNow();
  d.body.appendChild(bar);
  d.body.appendChild(chips);
  // the field in use: the app's search screen (app-look's), with this search's words in it; a
  // suggestion with a category searches in it, anything else keeps this search's filters
  if (boltk.searchScreen) boltk.searchScreen({ q: inp, bar: bar, back: bar.querySelector('.back'), clear: bar.querySelector('.x'),
    leave: function () { if (app && app.back) app.back(); else history.back(); },
    text: function () { return site ? site.value : ''; },
    go: function (t, cat) {
      inp.blur();
      if (!site || !form) return;
      site.value = t;
      var c = form.querySelector('[name=categoryId]');
      if (c && cat !== undefined) c.value = cat;
      form.submit();
    } });
  if (sort !== 'SORTING_DATE') sorted(sort);
  saveButton();
  cards();
  // the count as the app writes it: "702.334 Ergebnisse", the search is in the field already
  var head = d.querySelector('#srp-header .main-headline');
  if (head) [].slice.call(head.childNodes).forEach(function (n) {
    if (n.nodeType === 3) n.nodeValue = n.nodeValue.replace(/\s*[–-]\s*$/, '');
    else if (n.tagName === 'H1') n.style.setProperty('display', 'none', 'important');
  });
  // the site's script adds and redraws cards after load: they get the same treatment
  var srp = d.getElementById('srp-results'), qd = 0;
  if (srp && window.MutationObserver) new MutationObserver(function () {
    if (!qd) qd = setTimeout(function () { qd = 0; cards(); }, 100);
  }).observe(srp, { childList: true, subtree: true, characterData: true });
}
if (boltk.page === 'catalog' && d.body) {
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', results); else results();
}
// a listing's similar listings: the same cards as the results (the facts line, short dates, TOP)
if (boltk.page === 'item') {
  var similar = function () {
    var srp = d.getElementById('srp-results');
    if (!srp || srp.hasAttribute('data-boltk-cards')) return;
    srp.setAttribute('data-boltk-cards', '');
    cards();
    var qs = 0;
    if (window.MutationObserver) new MutationObserver(function () { if (!qs) qs = setTimeout(function () { qs = 0; cards(); }, 100); })
      .observe(srp, { childList: true, subtree: true });
  };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', similar); else similar();
}

// Back on the filter page closes an open row first (the site shows it by the address's #part only),
// unless a chip opened it: then Back goes straight back to the results, like the app's sheet
// (on the page, not in this script: mods run again on every pass, each in its own scope)
// a row opens at the top (the site scrolls to where its list was: its search field would sit under the bar)
if (boltk.page === 'filters') addEventListener('hashchange', function () {
  if (/^#(refine-editor|boltk-sort)/.test(location.hash)) setTimeout(function () { scrollTo(0, 0); }, 0);
});
if (boltk.page === 'filters' && boltk.onBack) boltk.once('filters-back', function () { boltk.onBack(function () {
  if (h.boltkChipRow || h.classList.contains('boltk-cats') || !/^#(refine-editor|boltk-sort)/.test(location.hash)) return false; // (Home's category sheet has its own, catSheet)
  location.hash = '';
  return true;
}); });

// the filter page opened by a chip: that row opens at once (the site's own row, as if tapped)
// Home's chevron opens the category row as the app's "Kategorien" sheet: the top level in the app's
// order, each with its tile and the app's line under it (no button: a category opens its own list,
// and one there opens its results)
var CAT_ICON = { 0: 'alle', 210: 'auto', 195: 'immobilien', 80: 'haus-garten', 153: 'mode-beauty', 161: 'multimedia-elektronik',
  130: 'haustiere', 17: 'familie-kind-baby', 102: 'jobs', 185: 'freizeit-hobby-nachbarschaft', 73: 'musik-film',
  231: 'eintrittskarten-tickets', 297: 'dienstleistung', 272: 'verschenken-tauschen', 235: 'unterricht-kurse', 400: 'nachbarschaftshilfe' };
var CAT_SUB = { 0: 'Durchsuche das gesamte Angebot', 195: 'Wohnungen, Häuser & Grundstücke', 80: 'Möbel, Deko & Heimwerken',
  210: 'Fahrzeuge, Ersatzteile & Zubehör', 153: 'Kleidung, Accessoires & Schmuck', 102: 'Stellenangebote, Ausbildung & Karriere',
  161: 'Handy, Computer & Haushaltsgeräte', 17: 'Spielzeug, Babyartikel & Kinderbetreuung', 130: 'Tiere, Zubehör & Betreuung',
  185: 'Sport, Reisen & Kunst', 73: 'Instrumente, Bürobedarf & Unterhaltung', 231: 'Veranstaltungen, Bahn & Gutscheine',
  297: 'Haushaltshilfe, Elektronik & Pflege', 272: 'Gratis, Tauschbörse & Verleihen', 235: 'Weiterbildung, Nachhilfe & Sprachkurse',
  400: 'Hilfe in deiner Nähe' };
var CAT_SHEET = ['0', '195', '80', '210', '153', '102', '161', '17', '130', '185', '73', '231', '297', '272', '235', '400'];
function catSheet() {
  h.classList.add('boltk-cats');
  var run = function () {
    var ul = d.getElementById('refine-editor-enum-items');
    if (!ul) return;
    var top = !!ul.querySelector(':scope > li[data-value="0"].is-current');
    if (h.classList.contains('boltk-cats-top') !== top) h.classList.toggle('boltk-cats-top', top);
    // the title: "Kategorien", one level down the category's name (as the app's sheet)
    var cur = ul.querySelector(':scope > li.is-current .filternav-enumlist--item');
    var name = top ? 'Kategorien' : cur && cur.firstChild ? cur.firstChild.textContent.trim() : '';
    if (name && h.getAttribute('data-boltk-row') !== name) h.setAttribute('data-boltk-row', name);
    var bt = d.querySelector('#boltk-pagebar .t');
    if (name && bt && bt.textContent !== name) bt.textContent = name;
    if (top) [].forEach.call(ul.children, function (li) {
      var v = li.getAttribute('data-value'), it = li.querySelector('.filternav-enumlist--item');
      if (!it || !(v in CAT_ICON) || li.querySelector('.boltk-cs')) return;
      li.style.order = String(CAT_SHEET.indexOf(v));
      var im = d.createElement('img'); im.className = 'boltk-ci'; im.alt = '';
      im.src = 'https://static.kleinanzeigen.de/m/img/icons/categories/icn-' + CAT_ICON[v] + '.svg';
      var sub = d.createElement('span'); sub.className = 'boltk-cs'; sub.textContent = CAT_SUB[v];
      it.appendChild(sub); li.insertBefore(im, li.firstChild);
      // "Alle Kategorien" is chosen already (the site does nothing): it shows all listings, as in the app
      if (v === '0') li.addEventListener('click', function (e) {
        if (!h.classList.contains('boltk-cats-top')) return;
        e.stopPropagation(); e.preventDefault(); location.hash = '';
      }, true);
    });
  };
  // Back: one level up (the row above the chosen one), at the top the sheet closes (nothing applied)
  if (boltk.onBack) boltk.onBack(function () {
    var ul = d.getElementById('refine-editor-enum-items'), cur = ul && ul.querySelector(':scope > li.is-current');
    if (!cur) return false;
    var up = cur.previousElementSibling;
    if (up && !ul.querySelector(':scope > li[data-value="0"].is-current')) { h.boltkCatUp = true; (up.querySelector('.filternav-enumlist--item') || up).click(); return true; }
    if (app && app.close) { app.close(); return true; }
    return false;
  });
  var q = 0;
  if (window.MutationObserver) new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; run(); }, 30); })
    .observe(d.documentElement, { childList: true, subtree: true });
  run();
}
if (boltk.page === 'filters' && /#boltk-row=/.test(location.hash)) (function () {
  var arg = (location.hash.split('#boltk-row=')[1] || '').split('&');
  var want = decodeURIComponent(arg[0]), forHome = arg[1] === 'home';
  if (arg[1] === 'cats') catSheet(); // Home's chevron: the app's sheet of categories
  if (want === 'Direkt kaufen') { history.replaceState(history.state, '', location.pathname + location.search); return; } // a switch
  if (forHome) { // its button only sets the place (app-look made it already, or makes it later)
    h.classList.add('boltk-for-home');
    var lab = d.querySelector('#boltk-sendbar span');
    if (lab) lab.textContent = tx.apply || 'Apply';
  }
  history.replaceState(history.state, '', location.pathname + location.search);
  h.boltkChipRow = true;
  h.classList.add('boltk-row-opening'); // the list doesn't flash up first
  var shown = function () {
    var ed = /^#refine-editor/.test(location.hash) && d.querySelector(location.hash);
    return ed && getComputedStyle(ed).display !== 'none';
  };
  // the site makes its rows work some time after the page has loaded: until the row shows, tap again
  var asked = false, tap = function (n) {
    // the row's own label (the same words can stand in a row's choices too)
    var same = function (e) { return e.childElementCount === 0 && e.textContent.trim() === want; };
    var hit = [].filter.call(d.querySelectorAll('form[action="/s-suche-veraendern"] .filternav--item--label'), same)[0]
      || [].filter.call(d.querySelectorAll('form[action="/s-suche-veraendern"] *'), same)[0];
    if (hit && d.readyState === 'complete') {
      if (shown()) { h.classList.remove('boltk-row-opening'); scrollTo(0, 0); if (!asked) { asked = true; applied(); } return; }
      if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
      (hit.closest('a, button, li, label, [data-href], .j-open-modal') || hit.parentElement).click();
    }
    if (n < 40) setTimeout(function () { tap(n + 1); }, 250);
    else h.classList.remove('boltk-row-opening');
  };
  tap(0);
  // the row applied (the site goes back to its list): the results show at once, as from the app's sheet
  function applied() {
    addEventListener('hashchange', function done() {
      if (/^#refine-editor/.test(location.hash)) return;
      if (h.boltkCatUp) { h.boltkCatUp = false; tap(0); return; } // one level up in Home's category sheet: the row again
      removeEventListener('hashchange', done);
      var form = d.querySelector('form[action="/s-suche-veraendern"]');
      if (forHome && form) { // Home's pin: the site keeps the place; Home shows it, no results open
        var q = []; [].forEach.call(form.elements, function (e) {
          if (e.name && e.name !== 'q' && e.name !== 'sortingField' && (e.type !== 'checkbox' && e.type !== 'radio' || e.checked)) q.push(encodeURIComponent(e.name) + '=' + encodeURIComponent(e.value));
        });
        fetch('/s-suche-veraendern?' + q.join('&'), { credentials: 'include' }).catch(function () { }).then(function () {
          try { localStorage.setItem('boltk-place-set', String(Date.now())); } catch (e) { }
          if (app && app.close) app.close(); else history.back();
        });
        return;
      }
      var go = d.getElementById('dialog-submit');
      if (go) go.click();
    });
  }
})();
// The filter page as the app's sheet: the order first, then the site's rows in the app's groups and
// order, each group a rounded card (the CSS), and "Buy now" as a switch
var GROUPS = [['boltk-sortrow'], ['refine-home-filter-location', 'refine-home-filter-price', 'refine-home-filter-category'],
  ['refine-home-filter-buynow', 'refine-home-filter-shipping', 'refine-home-filter-shippingcarrier'], ['attributes'],
  ['refine-home-filter-postertype', 'refine-home-filter-adtype']];
function sheet() {
  var home = d.getElementById('refine-home'), form = d.querySelector('form[action="/s-suche-veraendern"]');
  if (!home || !form) return;
  // the site changes its rows (a category's own rows come and go, the values change): done again
  if (!home.boltkWatched && window.MutationObserver) {
    home.boltkWatched = 1;
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; sheet(); }, 50); })
      .observe(home, { childList: true, subtree: true, characterData: true });
  }
  // a row open (the site's list of places, prices...): Back in the bar, no Reset
  var row = /^#(refine-editor|boltk-sort)/.test(location.hash);
  if (h.classList.contains('boltk-sortpick') !== (location.hash === '#boltk-sort')) h.classList.toggle('boltk-sortpick', location.hash === '#boltk-sort');
  // the price's fields: the row's words in them (Von, Bis), as the app has them
  [].forEach.call(d.querySelectorAll('#refine-editor-range .inputgroup--row'), function (r) {
    var l = r.querySelector('label'), i = r.querySelector('input');
    if (l && i && i.placeholder !== l.textContent.trim()) i.placeholder = l.textContent.trim();
  });
  closer(form);
  if (h.classList.contains('boltk-filter-row') !== row) { h.classList.toggle('boltk-filter-row', row); h.classList.toggle('boltk-no-outline', row); }
  // its name in the bar (app-look's title): the row last tapped
  if (!home.boltkNamed) {
    home.boltkNamed = 1;
    home.addEventListener('click', function (e) {
      var lab = e.target.closest && e.target.closest('li') && e.target.closest('li').querySelector('.filternav--item--label');
      if (lab) h.setAttribute('data-boltk-row', lab.textContent.trim());
    }, true);
  }
  var bt = d.querySelector('#boltk-pagebar .t'), name = row && h.getAttribute('data-boltk-row') || tx.filters || 'Filters';
  if (bt && bt.textContent !== name) bt.textContent = name;
  if (!h.classList.contains('boltk-for-home')) { sortRow(home, form); reset(form); } // Home's pin only sets the place
  buyNow();
  // no price set: the app's "any" (the site writes " - €")
  var pv = d.getElementById('refine-home-filter-price-value');
  if (pv && /^\s*-\s*€\s*$/.test(pv.textContent)) pv.textContent = 'Beliebig';
  appWords(home);
  var groups = GROUPS.map(function () { return []; }); groups.push([]); // the last: rows the app doesn't have
  [].forEach.call(home.querySelectorAll('li'), function (li) {
    var g = li.parentElement && li.parentElement.id === 'refine-home-attributes-list' ? 3 : -1, k = 0;
    if (g < 0) GROUPS.forEach(function (ids, i) { var j = ids.indexOf(li.id); if (j >= 0) { g = i; k = j; } });
    if (g < 0) g = GROUPS.length;
    groups[g].push([k, li]);
  });
  var n = 0, top = true;
  groups.forEach(function (g) {
    // in the app's order (the category's own rows as the site has them); rows the site hides don't count
    var rows = g.sort(function (a, b) { return a[0] - b[0]; }).map(function (r) { return r[1]; })
      .filter(function (li) { return li.getClientRects().length > 0; });
    rows.forEach(function (li, i) {
      if (li.style.order !== String(n)) li.style.order = String(n);
      n++;
      li.classList.toggle('boltk-gf', i === 0);
      li.classList.toggle('boltk-gl', i === rows.length - 1);
      li.classList.toggle('boltk-gtop', i === 0 && top);
    });
    if (rows.length) top = false;
  });
}
// The rows in the app's words: nothing set is "Alle" (a choice), "Privat & Gewerblich" (the seller, which
// the app calls Verkäufer), "Angebote & Gesuche"; a value that is set in the accent colour (CSS)
var UNSET = { 'refine-home-filter-shipping': 'Alle', 'refine-home-filter-shippingcarrier': 'Alle',
  'refine-home-filter-postertype': 'Privat & Gewerblich', 'refine-home-filter-adtype': 'Angebote & Gesuche' };
function appWords(home) {
  [].forEach.call(home.querySelectorAll('li'), function (li) {
    var v = li.querySelector('.filternav--item--value'); if (!v) return;
    var word = UNSET[li.id] || (li.parentElement && li.parentElement.id === 'refine-home-attributes-list' ? 'Alle' : '');
    var t = v.textContent.trim(), none = t === 'Beliebig' || (word && t === word);
    if (none && word && t !== word) v.textContent = word;
    var set = !none && li.id !== 'boltk-sortrow' && li.id !== 'refine-home-filter-buynow' && !(li.id === 'refine-home-filter-location' && t === 'Ganz Deutschland') && t !== 'Alle Kategorien';
    if (li.classList.contains('boltk-set') !== set) li.classList.toggle('boltk-set', set);
  });
  var pl = d.querySelector('#refine-home-filter-postertype .filternav--item--label');
  if (pl && pl.textContent.trim() === 'Anbieter') pl.textContent = 'Verkäufer';
}
// the order, as the results had it (the results' own page only has "newest"; the rest comes from the desktop
// page): sent along with the filters, and the app keeps it for the results (MainActivity.filtersDone)
function sortRow(home, form) {
  var inp = form.querySelector('input[name=sortingField]');
  if (!inp) {
    inp = d.createElement('input'); inp.type = 'hidden'; inp.name = 'sortingField';
    var v = ''; try { v = localStorage.getItem('boltk-filtersort') || ''; } catch (e) { }
    inp.value = SORTS.some(function (o) { return o[0] === v; }) ? v : 'SORTING_DATE';
    form.appendChild(inp);
    // the distance needs a place: without one the results come newest first
    form.addEventListener('submit', function () {
      var loc = form.querySelector('input[name=locationId]');
      if (inp.value === 'DISTANCE' && (!loc || !loc.value || loc.value === '0')) inp.value = 'SORTING_DATE';
    }, true);
  }
  var li = d.getElementById('boltk-sortrow');
  if (!li) {
    var nav = d.createElement('nav'); nav.className = 'filternav'; nav.id = 'boltk-sortnav';
    nav.innerHTML = '<ul class="filternav--list"><li id="boltk-sortrow"><div class="filternav--item">'
      + '<strong class="filternav--item--label"></strong><div class="filternav--item--value"></div></div></li></ul>';
    li = nav.querySelector('li');
    li.querySelector('strong').textContent = tx.sorting || 'Sort by';
    li.onclick = function (e) {
      e.stopPropagation();
      h.setAttribute('data-boltk-row', tx.sorting || 'Sort by');
      sortPick(home, form, inp);
      location.hash = 'boltk-sort';
    };
    home.insertBefore(nav, home.firstChild);
  }
  var val = li.querySelector('.filternav--item--value');
  if (val.textContent !== sortName(inp.value)) val.textContent = sortName(inp.value);
}
// the order's own screen, as the app's (in place of the list, Back goes back to it): the choices, the
// one chosen with a tick; choosing one goes back to the list
function sortPick(home, form, inp) {
  var pk = d.getElementById('boltk-sortpick');
  if (!pk) { pk = d.createElement('section'); pk.id = 'boltk-sortpick'; home.parentNode.insertBefore(pk, home.nextSibling); }
  pk.textContent = '';
  var loc = form.querySelector('input[name=locationId]'), place = !!(loc && loc.value && loc.value !== '0');
  SORTS.forEach(function (o) {
    if (o[0] === 'DISTANCE' && !place) return;
    var b = d.createElement('button'); b.type = 'button'; b.textContent = sortName(o[0]);
    if (o[0] === inp.value) b.className = 'on';
    b.onclick = function () {
      inp.value = o[0];
      var sr = d.getElementById('boltk-sortrow');
      if (sr) sr.querySelector('.filternav--item--value').textContent = sortName(o[0]);
      location.hash = '';
    };
    pk.appendChild(b);
  });
}
// in a row's screen, an X at the right, as in the app: done with the filters (sent if anything changed)
function closer(form) {
  var bar = d.getElementById('boltk-pagebar');
  if (!bar) return;
  if (form.boltkStart === undefined) form.boltkStart = new URLSearchParams(new FormData(form)).toString();
  if (bar.querySelector('.close')) return;
  var b = d.createElement('button'); b.type = 'button'; b.className = 'close'; b.innerHTML = CLOSE_X;
  b.setAttribute('aria-label', tx.close || 'Close');
  b.onclick = function () {
    // (the site's own button would only take the open row's choice and go back to the list)
    // (from Home's pin it only closes: its button sets the place, there are no results under it)
    if (h.classList.contains('boltk-for-home') || new URLSearchParams(new FormData(form)).toString() === form.boltkStart) {
      if (app && app.close) app.close(); else history.back();
      return;
    }
    var s = form.querySelector('input[name=sortingField]'), loc = form.querySelector('input[name=locationId]');
    if (s && s.value === 'DISTANCE' && (!loc || !loc.value || loc.value === '0')) s.value = 'SORTING_DATE';
    HTMLFormElement.prototype.submit.call(form);
  };
  bar.appendChild(b);
}
var CLOSE_X = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5.67 5.67l12.66 12.66m0-12.66L5.67 18.33"/></svg>';
// Reset in the bar, as in the app: every filter back to none (the words stay), the order to newest; it
// lights up once something is set. The rows show it at once; "Show results" sends it.
var BASE = { locationId: '0', distance: '0', categoryId: '0', minPrice: '', maxPrice: '', adType: '', posterType: '', buyNowOnly: 'false',
  shippable: '', shippingCarrier: '', sortingField: 'SORTING_DATE' };
var NONE = { location: 'Ganz Deutschland', category: 'Alle Kategorien', price: 'Beliebig', adtype: 'Angebote & Gesuche', postertype: 'Privat & Gewerblich',
  shipping: 'Alle', shippingcarrier: 'Alle' };
function filtered(form) {
  return [].some.call(form.elements, function (e) {
    if (!e.name || e.name === 'q' || e.type === 'number' || e.name === 'categoryId') return false; // (the category alone: greyed, as in the app)
    return !/^(|0|false|SORTING_DATE)$/.test(e.value); // (the site leaves some empty, others 0 or false)
  });
}
function reset(form) {
  var bar = d.getElementById('boltk-pagebar');
  if (!bar) return;
  var b = bar.querySelector('.reset');
  if (!b) {
    b = d.createElement('button'); b.type = 'button'; b.className = 'reset'; b.textContent = tx.reset || 'Reset';
    b.onclick = function () {
      [].forEach.call(form.elements, function (e) {
        if (!e.name || e.name === 'q') return;
        e.value = e.name in BASE ? BASE[e.name] : '';
      });
      Object.keys(NONE).forEach(function (k) { var v = d.getElementById('refine-home-filter-' + k + '-value'); if (v) v.textContent = NONE[k]; });
      var at = d.getElementById('refine-home-attributes-list');
      if (at) at.textContent = ''; // a category's own rows: no category now
      var sr = d.getElementById('boltk-sortrow');
      if (sr) sr.querySelector('.filternav--item--value').textContent = sortName('SORTING_DATE');
      sheet();
    };
    bar.appendChild(b);
  }
  var on = filtered(form);
  if (b.disabled === on) b.disabled = !on;
}
// "Buy now" only or not: a switch in its row, as in the app (the site's field: true or false)
function buyNow() {
  var li = d.getElementById('refine-home-filter-buynow'), inp = d.getElementById('buynowonly-editor-input');
  if (!li || !inp) return;
  var sw = li.querySelector('.boltk-switch');
  if (!sw) {
    li.classList.add('boltk-toggle');
    sw = d.createElement('span'); sw.className = 'boltk-switch'; sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-label', tx.fbuynowonly || 'Buy now only');
    li.querySelector('.filternav--item').appendChild(sw);
    // before the site's own handler (it would open the row's choices)
    li.addEventListener('click', function (e) {
      e.stopImmediatePropagation(); e.stopPropagation(); e.preventDefault();
      inp.value = inp.value === 'true' ? 'false' : 'true';
      sheet();
    }, true);
  }
  var lab = li.querySelector('.filternav--item--label'), want = tx.fbuynowonly || 'Buy now only';
  if (lab && lab.textContent !== want) lab.textContent = want;
  var on = inp.value === 'true';
  li.classList.toggle('on', on);
  if (sw.getAttribute('aria-checked') !== String(on)) sw.setAttribute('aria-checked', String(on));
}
if (boltk.page === 'filters') {
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', sheet); else sheet();
  boltk.once('filter-sheet', function () { addEventListener('hashchange', function () { setTimeout(sheet, 0); }); });
  // The page is whole once the site has its categories (api.kleinanzeigen.de …/s-kategorie-baum):
  // a category's own rows are drawn from them a few ms later. Then it is shown at once, not after
  // holding still for a while.
  if (boltk.whole && window.PerformanceObserver) boltk.once('filter-ready', function () {
    var app = window.boltkApp;
    var go = function () {
      setTimeout(function () { if (d.readyState === 'loading') return d.addEventListener('DOMContentLoaded', go); sheet(); boltk.whole(); }, 20);
      // the app keeps the tree for a day (it answers the page's next requests for it from that copy):
      // once a day it is loaded here again for it, after the page has drawn its rows
      if (app && app.treeFresh && !app.treeFresh()) setTimeout(function () {
        fetch('https://api.kleinanzeigen.de/api/mweb/s-kategorie-baum', { headers: { Accept: 'application/json' } })
          .then(function (r) { return r.ok ? r.text() : null; }).then(function (t) { if (t) app.keepTree(t); }).catch(function () { });
      }, 1500);
    };
    var tree = function (l) { return l.some(function (e) { return /\/s-kategorie-baum/.test(e.name); }); };
    if (tree(performance.getEntriesByType('resource'))) return go();
    var po = new PerformanceObserver(function (l) { if (tree(l.getEntries())) { po.disconnect(); go(); } });
    po.observe({ type: 'resource', buffered: true });
  });
}

// A listing's similar listings and a seller's ads (the same cards): Direkt kaufen as the app's chip there too
if (boltk.page === 'item' || boltk.page === 'member') (function () {
  function chips() {
    [].forEach.call(d.querySelectorAll('#srp-results .adlist--item .simpletag:not(.boltk-buynow)'), function (s) {
      if (/^Direkt kaufen$/.test(s.textContent.trim())) { s.classList.add('boltk-buynow'); s.insertAdjacentHTML('afterbegin', SHIELD); }
    });
  }
  chips();
  if (window.MutationObserver && d.body) {
    var q = 0; // they come in as the page is scrolled
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; chips(); }, 300); }).observe(d.body, { childList: true, subtree: true });
  }
})();

// A seller's page as the app's: their name over the number of their ads in the bar (when the page
// holds them all), and the cards' dates without the comma ("Gestern 22:36")
if (boltk.page === 'member' && /^\/s-bestandsliste/.test(location.pathname)) (function bar(k) {
  var t = d.querySelector('#boltk-pagebar .t'), name = d.querySelector('.userprofile--title');
  if (!t || !name) { if (k < 40) setTimeout(function () { bar(k + 1); }, 150); return; }
  t.setAttribute('data-own', ''); t.textContent = '';
  var s = d.createElement('span'); s.className = 'n';
  var b = d.createElement('b'); b.textContent = name.textContent.trim(); s.appendChild(b);
  var n = d.querySelectorAll('#srp-results > li.adlist--item').length;
  var paged = d.querySelector('#srp-results ~ .pagination, .pagination-pages, [class*="pagination"]');
  if (n && !paged) {
    var sm = d.createElement('small');
    sm.textContent = n === 1 ? (tx.adsonline1 || '1 ad online') : (tx.adsonline || '%d ads online').replace('%d', n);
    s.appendChild(sm);
  }
  t.appendChild(s);
  var since = d.querySelector('.userprofile--usersince'); // "Aktiv seit 11.04.26", as the app writes it
  if (since) since.textContent = since.textContent.replace(/(\d\d\.\d\d\.)\d\d(\d\d)\b/, '$1$2');
  [].forEach.call(d.querySelectorAll('#srp-results .adlist--item--info--date'), function (e) {
    var v = e.textContent.trim(), w = v.replace(/^(Heute|Gestern),\s*/, '$1 ');
    if (w !== v) e.textContent = w;
  });
})(0);

// A business's page (/pro/<name>) as the app's seller page: the logo beside the name and facts, the
// badges and an outlined Follow under them, the tabs, a search field for their ads (the site's filter,
// which has that search), and their ads as the app's rows with a heart. The page's parts get a
// data-boltk-pro name (mod.css lays them out); the site's islands can draw parts again, so it's redone.
if (boltk.page === 'member' && /^\/pro\//.test(location.pathname)) boltk.once('pro-page', function () {
  h.classList.add('boltk-pro');
  var TUNE2 = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3.2 7.8H6m6 0h8.8M3.2 16h9m6 0h2.6"/><circle cx="9" cy="7.8" r="2.9"/><circle cx="15.2" cy="16" r="2.9"/></g></svg>'; // mod.css has it too
  var tag = function (e, n) { if (e && e.getAttribute('data-boltk-pro') !== n) e.setAttribute('data-boltk-pro', n); };
  // the tabs and ads are the site's React island: until it has taken over the page's own copy (its
  // "ssr" mark goes) nothing in it changes but marks, or React finds another page, throws its copy
  // away and draws it again (mod.css shows the field and icon meanwhile, the dates once rewritten)
  var dry = function (e) { var i = e && e.closest('astro-island'); return !!(i && i.hasAttribute('ssr')); };
  // a text as the app writes it (the node is the site's: only its words change)
  var words = function (e, f) {
    if (!e) return;
    var w = d.createTreeWalker(e, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { var v = f(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  };
  var CLEAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.67" fill="currentColor"/><path d="M7.7 7.7l4.6 4.6m0-4.6-4.6 4.6" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var fq = null;
  var site = function () { return d.querySelector('[data-boltk-pro="ads"] input#search-input') || d.getElementById('search-input'); };
  // the site's filter, when it is open (a full-page panel with its own header and "Fertig")
  var open = function () {
    return [].filter.call(d.querySelectorAll('[role="dialog"][data-open="true"]'), function (g) { return g.getBoundingClientRect().height > 100; })[0];
  };
  // their ads searched with these words: the site's own field gets them and its button is pressed, so
  // the site loads the list in place (as the app does)
  function apply(v) {
    var si = site();
    if (!si) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(si, v);
    si.dispatchEvent(new Event('input', { bubbles: true }));
    si.dispatchEvent(new Event('change', { bubbles: true }));
    var w = si.closest('[data-testid="input-label-wrapper"]') || si.parentElement;
    while (w && !w.querySelector('button')) w = w.parentElement;
    var b = w && w.querySelector('button');
    if (b) setTimeout(function () { b.click(); }, 60);
  }
  // the app's search field for a seller's ads: the hint inside it, small above the words once there
  // are words or a cursor; an X clears; while typing, Cancel stands in for the filter icon
  function field(filt, name) {
    var f = d.createElement('form');
    f.id = 'boltk-proq'; f.setAttribute('role', 'search'); f.setAttribute('action', '#');
    f.innerHTML = '<span class="i"></span><label><span class="l"></span><input type="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false"></label><button type="button" class="x">' + CLEAR + '</button>';
    var input = f.querySelector('input'), x = f.querySelector('.x');
    f.querySelector('.l').textContent = (tx.prosearch || 'Search %s’s ads').replace('%s', name);
    x.setAttribute('aria-label', tx.recentclear || 'Clear');
    var tb = d.createElement('button'); tb.type = 'button'; tb.id = 'boltk-protune'; tb.innerHTML = TUNE2;
    tb.setAttribute('aria-label', tx.filters || 'Filters');
    tb.onclick = function () { var g = d.querySelector('[data-boltk-pro="filter"]'); if (g) g.click(); };
    var cb = d.createElement('button'); cb.type = 'button'; cb.id = 'boltk-procancel'; cb.textContent = tx.cancel || 'Cancel';
    fq = { input: input, last: (site() || {}).value || '', mark: function () { f.classList.toggle('v', !!input.value); } };
    input.value = fq.last; fq.mark();
    // the buttons keep the field's cursor (else the field lets go first and Cancel is gone before the tap)
    [x, cb].forEach(function (b) { b.addEventListener('pointerdown', function (e) { e.preventDefault(); }); });
    input.addEventListener('focus', function () { f.classList.add('f'); h.classList.add('boltk-proq-f'); });
    input.addEventListener('blur', function () { f.classList.remove('f'); h.classList.remove('boltk-proq-f'); });
    input.addEventListener('input', fq.mark);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopPropagation();
      fq.last = input.value.trim(); input.value = fq.last; fq.mark(); input.blur();
      apply(fq.last);
    });
    x.onclick = function () {
      input.value = ''; fq.mark();
      if (fq.last) { fq.last = ''; apply(''); }
      if (d.activeElement !== input) input.focus();
    };
    cb.onclick = function () { input.value = fq.last; fq.mark(); input.blur(); };
    filt.insertAdjacentElement('afterend', cb);
    filt.insertAdjacentElement('afterend', tb);
    filt.insertAdjacentElement('afterend', f);
    h.classList.add('boltk-proq-on');
  }
  // Back closes the site's filter (its "Fertig"), then the typing
  if (boltk.onBack) boltk.onBack(function () {
    var g = open();
    if (g) { var b = g.querySelector('button'); if (b) b.click(); return true; }
    if (fq && d.activeElement === fq.input) { d.getElementById('boltk-procancel').click(); return true; }
    return false;
  });
  function pass() {
    var h1 = d.querySelector('main h1, h1');
    if (!h1) return;
    var info = h1.parentElement, head = info && info.parentElement, card = head && head.parentElement && head.parentElement.parentElement;
    tag(d.querySelector('nav ol') && d.querySelector('nav ol').parentElement, 'crumbs');
    tag(card, 'card'); tag(card && card.parentElement, 'wrap'); tag(head, 'head'); tag(head && head.firstElementChild, 'logo'); tag(info, 'info');
    if (card && card.children[1]) tag(card.children[1], 'address'); // the address box (the app has it under Contact)
    [].forEach.call(info.querySelectorAll(':scope > p'), function (p) {
      tag(p, 'fact');
      words(p, function (v) { return v.replace(/Aktiv Seit/, 'Aktiv seit').replace(/\b(\d\d\.\d\d\.)\d\d(\d\d)\b/, '$1$2'); });
    });
    var badges = info.querySelector(':scope > astro-island > .flex'); tag(badges, 'badges');
    var acts = info.querySelector('.grid.grid-cols-2');
    if (acts) { tag(acts, 'actions'); tag(acts.querySelector(':scope > button'), 'follow'); tag(acts.querySelector(':scope > div'), 'sharebtn'); }
    var tabs = d.querySelector('[role=tablist], [role=tab]');
    tabs = tabs && tabs.closest('.flex.flex-col'); tag(tabs, 'tabs');
    var sec = tabs && tabs.nextElementSibling; tag(sec, 'ads');
    var filt = sec && sec.querySelector(':scope > div > button'); tag(filt, 'filter');
    if (filt && !filt.hasAttribute('data-boltk-hint')) filt.setAttribute('data-boltk-hint', (tx.prosearch || 'Search %s’s ads').replace('%s', h1.textContent.trim()));
    var live = sec && !dry(sec);
    if (live && filt && !d.getElementById('boltk-proq')) field(filt, h1.textContent.trim());
    // the site's own search (in its filter) changed while ours wasn't in use: ours shows its words
    var si = site();
    if (si && fq && d.activeElement !== fq.input && !open() && si.value !== fq.last) { fq.last = fq.input.value = si.value; fq.mark(); }
    // (not the copies infinite-scroll keeps above the list as it grows)
    var first = sec && [].filter.call(sec.querySelectorAll('a[href*="/s-anzeige/"]'), function (a) { return !a.closest('#boltk-prohold'); })[0];
    var list = first && first.parentElement && first.parentElement.parentElement;
    tag(list, 'list'); tag(list && list.nextElementSibling, 'pages');
    if (list) [].forEach.call(list.querySelectorAll(':scope > div:not(#boltk-prohold) > a[href*="/s-anzeige/"]'), function (a) {
      tag(a, 'link');
      var m = /\/(\d+)-\d+-\d+\/?$/.exec(a.getAttribute('href') || '');
      if (m && a.getAttribute('data-adid') !== m[1]) a.setAttribute('data-adid', m[1]); // its heart (app-look's)
      var ph = a.firstElementChild, tx2 = ph && ph.nextElementSibling;
      tag(ph, 'ph'); tag(tx2, 'tx');
      if (!tx2) return;
      var meta = tx2.firstElementChild; tag(meta, 'meta');
      tag(tx2.querySelector('p.line-clamp-2'), 'desc');
      tag(tx2.querySelector(':scope > p:not(.line-clamp-2)'), 'ti');
      tag(tx2.querySelector(':scope > div.text-title3'), 'pr');
      tag(tx2.querySelector(':scope > div.flex-row'), 'tags');
      // the district only, the date without the comma and an older one with its weekday, in the site's
      // words as the rest of the line: "Friedrichshain", "Heute 11:30", "Do., 24.12.26"
      if (!live) return;
      if (meta) meta.setAttribute('data-boltk-w', '');
      words(meta, function (v) {
        return v.replace(/^.+\s-\s(?=\S)/, '').replace(/^(Heute|Gestern),\s*/, '$1 ').replace(/^(\s*)(\d{2})\.(\d{2})\.(\d{2})(\d{2})(\s*)$/, function (a, s1, dd, mm, c, yy, s2) {
          var w = ''; // "Do." (some engines leave out the dot)
          try { w = new Date(+(c + yy), +mm - 1, +dd).toLocaleDateString('de-DE', { weekday: 'short' }).replace(/\.?$/, '.') + ', '; } catch (e) { }
          return s1 + w + dd + '.' + mm + '.' + yy + s2;
        });
      });
    });
  }
  pass();
  if (window.MutationObserver && d.body) {
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; pass(); }, 120); })
      .observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['ssr'] }); // ssr: an island went live
  }
});

// A search's words go to the last searches (on this phone only; Home's search screen lists them)
if (boltk.page === 'catalog') (function () {
  var q = d.getElementById('headerbar-search-query'), t = q && q.value.trim();
  if (!t) return;
  var l = [];
  try { l = JSON.parse(localStorage.getItem('boltk-recent') || '[]'); if (!Array.isArray(l)) l = []; } catch (e) { }
  l = l.filter(function (x) { return String(x).toLowerCase() !== t.toLowerCase(); });
  l.unshift(t);
  try { localStorage.setItem('boltk-recent', JSON.stringify(l.slice(0, 10))); } catch (e) { }
})();
