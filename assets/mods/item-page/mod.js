// The listing like the official app: the photo reaches the top, with Back, the heart (the site's
// watchlist button) and share over it; once the photo has scrolled away the bar turns solid and
// shows the title.
if (boltk.page === 'item') (function () {
  var d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
  var BACK = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M20 12H4.5M11 5l-7 7 7 7"/></svg>';
  var HEART = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 20.3 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 0 1 6.8 6.8z"/></svg>';
  var HEART_ON = '<svg viewBox="0 0 24 24"><path fill="currentColor" stroke="currentColor" stroke-width="2" d="M12 20.3 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 0 1 6.8 6.8z"/></svg>';
  var SHARE = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.3-2.9-2.8-2.9z"/></svg>';
  function btn(cls, svg, label, fn) {
    var b = d.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = svg;
    b.setAttribute('aria-label', label); b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); fn(); };
    return b;
  }
  function watch() { return d.getElementById('vip-action-watchlist'); }
  function saved() { var w = watch(); return !!w && (w.getAttribute('data-is-on-watchlist') === 'true' || w.classList.contains('is-on-watchlist')); }
  function build() {
    if (d.getElementById('boltk-itembar') || !d.body || !d.getElementById('vip-ad-title')) return;
    var bar = d.createElement('div'); bar.id = 'boltk-itembar';
    bar.appendChild(btn('back', BACK, tx.back || 'Back', function () { if (app && app.back) app.back(); else history.back(); }));
    var t = d.createElement('div'); t.className = 't'; t.textContent = d.getElementById('vip-ad-title').textContent.trim();
    bar.appendChild(t);
    var heart = btn('heart', HEART, tx.save || 'Save', function () { var w = watch(); if (w) w.click(); setTimeout(paint, 400); setTimeout(paint, 1500); });
    bar.appendChild(heart);
    bar.appendChild(btn('share', SHARE, tx.share || 'Share', function () {
      if (app && app.share) app.share(location.href.split('#')[0], t.textContent);
    }));
    d.body.appendChild(bar);
    function paint() { var on = saved(); heart.innerHTML = on ? HEART_ON : HEART; heart.classList.toggle('on', on); }
    paint();
    var w = watch();
    if (w && window.MutationObserver) new MutationObserver(paint).observe(w, { attributes: true });
    var pics = d.getElementById('vip-ad-pictures');
    function scrolled() {
      var edge = pics ? pics.getBoundingClientRect().bottom : 0;
      bar.classList.toggle('solid', !pics || edge < 60);
    }
    d.addEventListener('scroll', scrolled, { passive: true, capture: true }); scrolled();
    // the location goes above the title, as in the app
    var head = d.getElementById('vip-ad-header'), addr = d.getElementById('vip-ad-address');
    if (head && addr && head.firstElementChild !== addr) head.insertBefore(addr, head.firstElementChild);
    // shipping as a chip next to the price, without the leading "+"
    var ship = d.querySelector('.ad-keydetails--shipping-header');
    if (ship) ship.textContent = ship.textContent.trim().replace(/^\+\s*/, '');
    h.classList.add('boltk-item-ready');
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', build); else build();
})();
