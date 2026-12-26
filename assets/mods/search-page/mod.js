// Search results like the app: Back, the search as a pill (with ✕ to clear) and the filter button at
// the top; under it chips that open the site's filters; the site's own header and button go.
var d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
var BACK = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M20 12H4.5M11 5l-7 7 7 7"/></svg>';
var SEARCH = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>';
var CLEAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
var TUNE = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"/></svg>';
// the site's filter page (its filter button only has the address); a chip opens it at its own row
function filters(row) {
  var b = d.querySelector('.filterbutton'), u = b && b.getAttribute('data-href');
  if (!u) return;
  u = location.origin + u + (typeof row === 'string' ? '#boltk-row=' + encodeURIComponent(row) : '');
  if (app && app.open) app.open(u); else location.href = u;
}
if (boltk.page === 'catalog' && d.body && !d.getElementById('boltk-searchbar')) {
  if (d.activeElement && d.activeElement.blur) d.activeElement.blur(); // the keyboard from the search before
  var site = d.getElementById('headerbar-search-query'), form = d.getElementById('headerbar-search');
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
  // a new search keeps the filters: the site's own form sends it
  bar.querySelector('form').onsubmit = function (e) {
    e.preventDefault();
    inp.blur();
    if (site && form) { site.value = inp.value; form.submit(); }
  };
  var chips = d.createElement('div'); chips.id = 'boltk-chips';
  [[tx.location || 'Location', 'Ort'], [tx.category || 'Category', 'Kategorie'], [tx.price || 'Price', 'Preis'], [tx.filters || 'Filters']].forEach(function (t) {
    var c = d.createElement('button'); c.type = 'button'; c.textContent = t[0]; c.onclick = function () { filters(t[1]); }; chips.appendChild(c);
  });
  d.body.appendChild(bar);
  d.body.appendChild(chips);
}

// Back on the filter page closes an open row first (the site shows it by the address's #part only),
// unless a chip opened it: then Back goes straight back to the results, like the app's sheet
var chipRow = false;
// a row opens at the top (the site scrolls to where its list was: its search field would sit under the bar)
if (boltk.page === 'filters') addEventListener('hashchange', function () {
  if (/^#refine-editor/.test(location.hash)) setTimeout(function () { scrollTo(0, 0); }, 0);
});
if (boltk.page === 'filters' && boltk.onBack) boltk.onBack(function () {
  if (chipRow || !/^#refine-editor/.test(location.hash)) return false;
  location.hash = '';
  return true;
});

// the filter page opened by a chip: that row opens at once (the site's own row, as if tapped)
if (boltk.page === 'filters' && /#boltk-row=/.test(location.hash)) (function () {
  var arg = (location.hash.split('#boltk-row=')[1] || '').split('&');
  var want = decodeURIComponent(arg[0]), forHome = arg[1] === 'home';
  if (forHome) { // its button only sets the place (app-look made it already, or makes it later)
    h.classList.add('boltk-for-home');
    var lab = d.querySelector('#boltk-sendbar span');
    if (lab) lab.textContent = tx.apply || 'Apply';
  }
  history.replaceState(history.state, '', location.pathname + location.search);
  chipRow = true;
  h.classList.add('boltk-row-opening'); // the list doesn't flash up first
  var shown = function () {
    var ed = /^#refine-editor/.test(location.hash) && d.querySelector(location.hash);
    return ed && getComputedStyle(ed).display !== 'none';
  };
  // the site makes its rows work some time after the page has loaded: until the row shows, tap again
  (function tap(n) {
    var hit = [].filter.call(d.querySelectorAll('form[action="/s-suche-veraendern"] *'), function (e) {
      return e.childElementCount === 0 && e.textContent.trim() === want;
    })[0];
    if (hit && d.readyState === 'complete') {
      if (shown()) { h.classList.remove('boltk-row-opening'); scrollTo(0, 0); return applied(); }
      if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
      (hit.closest('a, button, li, label, [data-href], .j-open-modal') || hit.parentElement).click();
    }
    if (n < 40) setTimeout(function () { tap(n + 1); }, 250);
    else h.classList.remove('boltk-row-opening');
  })(0);
  // the row applied (the site goes back to its list): the results show at once, as from the app's sheet
  function applied() {
    addEventListener('hashchange', function done() {
      if (/^#refine-editor/.test(location.hash)) return;
      removeEventListener('hashchange', done);
      var form = d.querySelector('form[action="/s-suche-veraendern"]');
      if (forHome && form) { // Home's pin: the site keeps the place; Home shows it, no results open
        var q = []; [].forEach.call(form.elements, function (e) {
          if (e.name && e.name !== 'q' && (e.type !== 'checkbox' && e.type !== 'radio' || e.checked)) q.push(encodeURIComponent(e.name) + '=' + encodeURIComponent(e.value));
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
