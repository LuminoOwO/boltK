// Search results like the app: Back, the search as a pill (with ✕ to clear) and the filter button at
// the top; under it chips that open the site's filters; the site's own header and button go.
var d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
var BACK = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M20 12H4.5M11 5l-7 7 7 7"/></svg>';
var SEARCH = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>';
var CLEAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
var TUNE = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"/></svg>';
function filters() { var b = d.querySelector('.filterbutton'); if (b) b.click(); }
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
  bar.querySelector('.tune').onclick = filters;
  // a new search keeps the filters: the site's own form sends it
  bar.querySelector('form').onsubmit = function (e) {
    e.preventDefault();
    inp.blur();
    if (site && form) { site.value = inp.value; form.submit(); }
  };
  var chips = d.createElement('div'); chips.id = 'boltk-chips';
  [tx.location || 'Location', tx.category || 'Category', tx.price || 'Price', tx.filters || 'Filters'].forEach(function (t) {
    var c = d.createElement('button'); c.type = 'button'; c.textContent = t; c.onclick = filters; chips.appendChild(c);
  });
  d.body.appendChild(bar);
  d.body.appendChild(chips);
}
