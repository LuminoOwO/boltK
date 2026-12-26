// Infinite scroll: the next result page joins the list as you near its end, as in the app, in place
// of the site's "Weiter" button. Not spammy: one page at a time, only while the end is near on the
// page on screen, a pause between pages, and after a number of pages (a setting) a button to go on.
// Sorted results (search-page mod) come from the site's desktop pages, through the app, in their order.
var S = boltk.settings || {}, d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
boltk.once('infinite-scroll', function () {
  var LIMIT = +(S.limit == null ? 10 : S.limit) || 0;
  var st, lastScroll = 0, seq = 0;
  function fresh() {
    if (st && st.end) st.end.remove();
    h.classList.remove('boltk-inf');
    st = { href: location.href, loads: 0, busy: false, done: false, paused: false, next: null, last: 0, end: null };
  }
  fresh();
  function resting() { return Date.now() - lastScroll > 300; }
  // three screens ahead while the list rests between flings, at once when about a screen away
  function near(el) {
    var r = el.getBoundingClientRect();
    if (!(r.width || r.height)) return false;
    return r.top < innerHeight * 1.2 || (r.top < innerHeight * 3 && resting());
  }
  function atRest(fn, t0) {
    t0 = t0 || Date.now();
    if (resting() || Date.now() - t0 > 1500) fn();
    else setTimeout(function () { atRest(fn, t0); }, 100);
  }
  function list() { return d.getElementById('srp-results'); }
  function sortNow() { var m = /[?&]sortingField=([A-Z_]+)/.exec(location.search); return m && m[1] !== 'SORTING_DATE' ? m[1] : null; }
  function nextLink(doc) {
    var a = doc.querySelector('#paging-next[href], #srp-pagination .pagination--next a[href]');
    if (!a) return null;
    var u = new URL(a.getAttribute('href'), location.href), s = sortNow();
    if (s) u.search = '?sortingField=' + s; // the order goes on
    return u.href;
  }
  function endRow() {
    if (!st.end) { st.end = d.createElement('li'); st.end.className = 'boltk-inf-end'; }
    var l = list();
    if (l && st.end.parentNode !== l) l.appendChild(st.end);
    return st.end;
  }
  function spinner(on) { endRow().innerHTML = on ? '<div class="boltk-inf-spin"></div>' : ''; }
  function pause() {
    st.paused = true;
    var e = endRow(), b = d.createElement('button');
    b.type = 'button';
    b.textContent = tx.showmore || 'Show more';
    b.onclick = function () { st.paused = false; st.loads = 0; spinner(false); tick(); };
    e.innerHTML = '';
    e.appendChild(b);
  }
  // the phone page's own cards from a fetched page, or (sorted) cards built from the desktop page
  function phoneCards(t) {
    var doc = new DOMParser().parseFromString(t, 'text/html'), out = d.createDocumentFragment();
    [].forEach.call(doc.querySelectorAll('#srp-results > li[data-adid]'), function (li) { out.appendChild(d.importNode(li, true)); });
    return { cards: out, next: nextLink(doc) };
  }
  function getPage(url) {
    if (sortNow() && app && app.sortedResultsTo && window.__boltkSrp) {
      return new Promise(function (ok, no) {
        var cb = '__boltkInf' + (++seq);
        window[cb] = function (html) {
          delete window[cb];
          if (html === null) return no(new Error('no page'));
          // a desktop page tells nothing of a page after it: there is one as long as this was full
          var cards = window.__boltkSrp.desktopCards(html), n = cards.childNodes.length;
          var u = new URL(url), m = /^\/s-seite:(\d+)\//.exec(u.pathname);
          var next = n >= 20 ? location.origin + u.pathname.replace(/^\/s-(seite:\d+\/)?/, '/s-seite:' + ((m ? +m[1] : 1) + 1) + '/') + u.search : null;
          ok({ cards: cards, next: next });
        };
        app.sortedResultsTo(url, cb);
        setTimeout(function () { if (window[cb]) { delete window[cb]; no(new Error('timeout')); } }, 30000);
      });
    }
    return (boltk.fetchPage ? boltk.fetchPage(url) : fetch(url, { credentials: 'include' })).then(function (r) {
      if (!r.ok || new URL(r.url).pathname !== new URL(url).pathname) throw new Error('not a result page');
      return r.text();
    }).then(phoneCards);
  }
  function load() {
    var l = list();
    if (!l || !l.querySelector('li[data-adid]')) return;
    if (h.classList.contains('boltk-sorting')) return; // the sorted list isn't in yet
    var mark = st.end && st.end.parentNode ? st.end : d.getElementById('srp-pagination') || l.lastElementChild;
    if (!mark || !near(mark)) return;
    if (!st.next && !st.loads && !(st.next = nextLink(d))) { st.done = true; return; }
    if (!st.next) { st.done = true; return; }
    if (LIMIT && st.loads >= LIMIT) return pause();
    h.classList.add('boltk-inf');
    var href = st.href;
    st.busy = true;
    st.loads++;
    spinner(true);
    getPage(st.next).then(function (p) {
      return new Promise(function (ok) { atRest(function () { ok(p); }); });
    }).then(function (p) {
      if (location.href !== href) return;
      var have = {};
      [].forEach.call(list().querySelectorAll('li[data-adid]'), function (li) { have[li.getAttribute('data-adid')] = 1; });
      var add = d.createDocumentFragment(), got = p.cards.childNodes.length;
      [].slice.call(p.cards.childNodes).forEach(function (li) {
        var id = li.getAttribute && li.getAttribute('data-adid');
        if (!id || have[id]) return; // new listings push others to the next page: no doubles
        have[id] = 1;
        [].forEach.call(li.querySelectorAll('img'), function (im) { im.loading = 'lazy'; });
        add.appendChild(li);
      });
      list().insertBefore(add, endRow());
      if (window.__boltkSrp) window.__boltkSrp.cards(); // TOP badges and short dates, as on the rest
      st.next = p.next;
      if (!st.next || !got) st.done = true;
      spinner(false);
    }).catch(function () {
      if (location.href !== href) return;
      pause();
      st.loads = LIMIT || 1e9; // stays paused until the button
    }).then(function () {
      st.busy = false;
      st.last = Date.now();
    });
  }
  function tick() {
    if (location.href !== st.href) fresh(); // a new search, filter or order: start over
    if (st.busy || st.done || st.paused || d.hidden || Date.now() - st.last < 1200) return;
    if (h.getAttribute('data-boltk-page') === 'catalog') load();
  }
  var queued = false, rest = 0;
  addEventListener('scroll', function () {
    lastScroll = Date.now();
    clearTimeout(rest);
    rest = setTimeout(tick, 350);
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; tick(); }, 150);
  }, { passive: true });
  setInterval(tick, 1500);
});
// A business's page (/pro/, laid out by search-page): their ads go on as you near the end, as in the
// app. The list is the site's (React) and isn't added to: the rows on screen are copied above it, and
// the site's own next-page button loads the next ones in their place (its own request, a page at a
// time, with the same pause and limit). The page stays where it is: the site's rows hide until the
// next ones are laid out, and its scroll to the list's top is held back meanwhile.
if (/^\/pro\//.test(location.pathname)) boltk.once('infinite-pro', function () {
  var LIMIT = +(S.limit == null ? 10 : S.limit) || 0;
  var ps = { loads: 0, busy: false, done: false, paused: false, last: 0, hold: 0, list: null, seen: '' }, lastScroll = 0;
  var siv = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function () {
    if (Date.now() - ps.hold < 4000 && ps.list && this.contains(ps.list)) return;
    return siv.apply(this, arguments);
  };
  var list = function () { return d.querySelector('[data-boltk-pro="list"]'); };
  var rows = function (l) { return [].filter.call(l.children, function (c) { return c.id !== 'boltk-prohold'; }); };
  var ids = function (l) { return rows(l).map(function (r) { var a = r.querySelector('a[href*="/s-anzeige/"]'); return a ? a.getAttribute('href') : ''; }).join(' '); };
  var ready = function (l) { // tagged by search-page, with app-look's hearts (signed in)
    var heart = !!d.querySelector('meta[name="_csrf"]');
    return rows(l).every(function (r) { return r.hasAttribute('data-boltk-dup') || (r.querySelector('[data-boltk-w]') && (!heart || r.querySelector('.boltk-heart'))); });
  };
  function nextBtn(l) {
    var b = l.nextElementSibling && l.nextElementSibling.querySelector('nav li:last-child button');
    return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' ? b : null;
  }
  function holder(l) {
    var o = d.getElementById('boltk-prohold');
    if (!o) { o = d.createElement('div'); o.id = 'boltk-prohold'; }
    if (o.parentNode !== l) l.insertBefore(o, l.firstChild);
    return o;
  }
  function endBtn(on) {
    var e = d.getElementById('boltk-promore');
    if (!on) { if (e) e.remove(); return; }
    if (!e) {
      e = d.createElement('div'); e.id = 'boltk-promore'; e.className = 'boltk-inf-end';
      var b = d.createElement('button'); b.type = 'button'; b.textContent = tx.showmore || 'Show more';
      b.onclick = function () { ps.paused = false; ps.loads = 0; endBtn(false); tick(); };
      e.appendChild(b);
    }
    var l = list();
    if (l && l.nextElementSibling) l.nextElementSibling.insertAdjacentElement('afterend', e);
  }
  function fresh(l) { // a search or filter of theirs: a new list
    var o = d.getElementById('boltk-prohold');
    if (o) o.remove();
    rows(l).forEach(function (r) { r.removeAttribute('data-boltk-dup'); });
    endBtn(false);
    ps.loads = 0; ps.done = false; ps.paused = false;
    ps.seen = ids(l);
  }
  function near(el) {
    var r = el.getBoundingClientRect();
    return r.top < innerHeight * 1.2 || (r.top < innerHeight * 3 && Date.now() - lastScroll > 300);
  }
  function load(l) {
    var end = l.nextElementSibling;
    if (!end || !near(end)) return;
    var b = nextBtn(l);
    if (!b) { ps.done = true; return; }
    if (LIMIT && ps.loads >= LIMIT) { ps.paused = true; return endBtn(true); }
    ps.busy = true; ps.loads++; ps.list = l;
    var o = holder(l), before = ids(l), batch = [];
    rows(l).forEach(function (r) {
      if (r.hasAttribute('data-boltk-dup')) return;
      var c = r.cloneNode(true);
      [].forEach.call(c.querySelectorAll('.boltk-heart'), function (x) { x.remove(); }); // app-look gives the copies theirs
      o.appendChild(c); batch.push(c);
    });
    h.classList.add('boltk-pro-wait');
    ps.hold = Date.now();
    b.click();
    var t0 = Date.now(), changed = 0;
    (function wait() {
      var now = Date.now(), cur = list();
      if (cur && ids(cur) !== before && !changed) changed = now;
      if (changed && (ready(cur) || now - changed > 1500)) {
        // listings new since push others on: the ones already there stay where they were
        var have = {};
        [].forEach.call(o.querySelectorAll('a[href*="/s-anzeige/"]'), function (a) { have[a.getAttribute('href')] = 1; });
        rows(cur).forEach(function (r) {
          var a = r.querySelector('a[href*="/s-anzeige/"]');
          if (a && have[a.getAttribute('href')]) r.setAttribute('data-boltk-dup', ''); else r.removeAttribute('data-boltk-dup'); // (React reuses rows)
        });
        h.classList.remove('boltk-pro-wait');
        ps.seen = ids(cur); ps.busy = false; ps.last = Date.now(); ps.hold = 0;
        if (!nextBtn(cur)) ps.done = true;
        return;
      }
      if (now - t0 > 15000) { // not to be had: as it was, with the button to try again
        batch.forEach(function (c) { c.remove(); });
        h.classList.remove('boltk-pro-wait');
        ps.busy = false; ps.last = Date.now(); ps.hold = 0; ps.paused = true; ps.loads = LIMIT || 1e9;
        return endBtn(true);
      }
      setTimeout(wait, 80);
    })();
  }
  function tick() {
    var l = list();
    if (!l || ps.busy) return;
    h.classList.add('boltk-pro-inf');
    if (ps.seen && ids(l) !== ps.seen) fresh(l);
    else if (!ps.seen) ps.seen = ids(l);
    if (ps.done || ps.paused || d.hidden || Date.now() - ps.last < 1200) return;
    load(l);
  }
  var queued = false, rest = 0;
  addEventListener('scroll', function () {
    lastScroll = Date.now();
    clearTimeout(rest);
    rest = setTimeout(tick, 350);
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; tick(); }, 150);
  }, { passive: true });
  setInterval(tick, 1500);
});
