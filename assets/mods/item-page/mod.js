// The listing like the official app: the photo reaches the top, with Back, the heart (the site's
// watchlist button) and share over it; once the photo has scrolled away the bar turns solid and
// shows the title.
if (boltk.page === 'item') (function () {
  var d = document, h = d.documentElement, app = window.boltkApp, tx = boltk.texts || {};
  var OFFER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l7.9 7.9a1.4 1.4 0 0 1 0 2l-6.2 6.2a1.4 1.4 0 0 1-2 0z"/><circle cx="8.2" cy="8.2" r="1.5" fill="currentColor"/></svg>';
  var CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 5h16v11H9l-5 4z"/><path stroke="currentColor" stroke-width="1.8" d="M8 9.5h8M8 12.5h5"/></svg>';
  var SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm0 2.2 6 2.25V11c0 3.9-2.5 7.6-6 8.9-3.5-1.3-6-5-6-8.9V6.45l6-2.25Zm1.7 4.3c-1.9 0-3.3 1.1-3.8 2.7H9v1.3h.7v.5H9v1.3h.9c.5 1.6 1.9 2.7 3.8 2.7.7 0 1.3-.1 1.8-.4l-.4-1.3c-.4.2-.9.3-1.4.3-1 0-1.9-.5-2.3-1.3h2.6V13h-2.9v-.5h2.9v-1.3h-2.6c.4-.8 1.3-1.3 2.3-1.3.5 0 1 .1 1.4.3l.4-1.3c-.5-.3-1.1-.4-1.8-.4Z" fill="currentColor"/></svg>';
  var BACK = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M5.06 12H19.67M12.36 4.71 5.06 12l7.3 7.29"/></svg>';
  var HEART = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 20.3 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 0 1 6.8 6.8z"/></svg>';
  var HEART_ON = '<svg viewBox="0 0 24 24"><path fill="currentColor" stroke="currentColor" stroke-width="2" d="M12 20.3 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 0 1 6.8 6.8z"/></svg>';
  var SHARE = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.3-2.9-2.8-2.9z"/></svg>';
  var CAR_ORDER = ['Marke', 'Modell', 'Kilometerstand', 'Kraftstoffart', 'Getriebe', 'Leistung', 'Erstzulassung', 'HU bis', 'Fahrzeugtyp',
    'Anzahl Türen', 'Umweltplakette', 'Schadstoffklasse', 'Außenfarbe', 'Material Innenausstattung', 'Fahrzeugzustand'];
  function btn(cls, svg, label, fn) {
    var b = d.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = svg;
    b.setAttribute('aria-label', label); b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); fn(); };
    return b;
  }
  // The photos as in the app, by the breadcrumb's top category: clothes and the like (Mode & Beauty,
  // Familie, Kind & Baby) 3:4 and most others square, the card over the photo's lower edge; vehicles
  // (Auto, Rad & Boot), homes and jobs 4:3 with the card 16 px under it, whatever the photo's own
  // shape. The app's cover on a tap takes the same box (Placeholder.photoBox, pageBox).
  var told = '';
  function fitPhoto(shape) {
    var sb = app && app.statusInset ? app.statusInset() : 0, w = innerWidth || 448, wide = shape === 'wide';
    var ph = wide ? w * 0.75 : Math.min(shape === 'tall' ? w * 4 / 3 : w, (innerHeight || 800) * 0.7 + sb), pb = wide ? ph + 36 : ph;
    h.setAttribute('data-boltk-shape', shape); // (its similar listings open in the same shape)
    h.style.setProperty('--boltk-ph', ph.toFixed(1) + 'px');
    h.style.setProperty('--boltk-pb', pb.toFixed(1) + 'px');
    var now = ph.toFixed(1) + ',' + pb.toFixed(1);
    if (now !== told && app && app.photoBox) { told = now; app.photoBox(ph, pb); }
  }
  // The photo viewer's photo on the page too, as in the app (back from the viewer, the listing shows the
  // photo last seen): the site's gallery is moved as a finger would, one photo at a time, under the viewer
  var galleryTarget = -1, galleryBusy = false;
  window.__boltkGalleryTo = function (i) { galleryTarget = i; if (!galleryBusy) galleryStep(); };
  function galleryStep() {
    var l = d.getElementById('vip-ad-picture-list'), kids = l ? [].slice.call(l.children) : [];
    var cur = kids.indexOf(l && l.querySelector('.active'));
    if (cur < 0 || galleryTarget < 0 || galleryTarget >= kids.length || cur === galleryTarget || !window.TouchEvent) { galleryBusy = false; return; }
    galleryBusy = true;
    var t = kids[cur], dir = galleryTarget > cur ? -1 : 1, x = 224;
    var ev = function (type, cx) {
      var tc = new Touch({ identifier: 71, target: t, clientX: cx, clientY: 200, pageX: cx, pageY: 200 });
      t.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [tc],
        targetTouches: type === 'touchend' ? [] : [tc], changedTouches: [tc] }));
    };
    ev('touchstart', x);
    var n = 0, move = setInterval(function () {
      x += dir * 40; ev('touchmove', x);
      if (++n >= 8) { clearInterval(move); ev('touchend', x); setTimeout(galleryStep, 350); }
    }, 16);
  }
  function shapePhotos() {
    var ids = [].map.call(d.querySelectorAll('.breadcrump-link, .breadcrumbs a'), function (a) {
      var m = /\/c(\d+)$/.exec(a.getAttribute('href') || ''); return m ? m[1] : '';
    });
    fitPhoto(window.__boltkPhotoShape(ids));
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', shapePhotos); else shapePhotos();
  function watch() { return d.getElementById('vip-action-watchlist'); }
  function saved() { var w = watch(); return !!w && (w.getAttribute('data-is-on-watchlist') === 'true' || w.classList.contains('is-on-watchlist')); }
  // The listing's date as the app writes it, by its age ("Vor 3 Tagen"): the site gives only the day,
  // so today and yesterday stay words, where the app counts hours
  function age() {
    var e = d.getElementById('vip-ad-creationdate'), ago = (tx.ago || '').split('|');
    if (!e || ago.length !== 9 || e.hasAttribute('data-boltk-date')) return;
    var m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(e.textContent.trim()); if (!m) return;
    var now = new Date(), day = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(+m[3], m[2] - 1, +m[1])) / 864e5);
    if (day < 0) return;
    var n = function (i, k) { return k === 1 ? ago[i] : ago[i + 1].replace('%d', k); };
    e.setAttribute('data-boltk-date', m[0]); e.title = m[0];
    e.textContent = day < 2 ? ago[day] : day < 7 ? ago[2].replace('%d', day) : day < 30 ? n(3, Math.floor(day / 7))
      : day < 365 ? n(5, Math.floor(day / 30)) : n(7, Math.floor(day / 365));
  }
  function build() {
    age();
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
    var was = null;
    function paint() {
      var on = saved();
      heart.innerHTML = on ? HEART_ON : HEART; heart.classList.toggle('on', on);
      // saved or no longer: Favourites, if open in its tab, loads again when next shown (app-look)
      if (was !== null && was !== on) try { localStorage.setItem('boltk-fav-at', String(Date.now())); } catch (e) { }
      was = on;
    }
    paint();
    var w = watch();
    if (w && window.MutationObserver) new MutationObserver(paint).observe(w, { attributes: true });
    var pics = d.getElementById('vip-ad-pictures');
    function scrolled() {
      var edge = pics ? pics.getBoundingClientRect().bottom : 0;
      var solid = !pics || edge < (bar.offsetHeight || 60);
      if (solid !== bar.classList.contains('solid') || !bar.hasAttribute('data-told')) {
        bar.classList.toggle('solid', solid);
        bar.setAttribute('data-told', '');
        if (app && app.barSolid) app.barSolid(solid); // the status bar's icons follow (dark on a light bar)
      }
    }
    d.addEventListener('scroll', scrolled, { passive: true, capture: true }); scrolled();
    // the details as the app has them: without the category (also the section, if that was all)
    var dl = d.querySelector('#vip-ad-attributes .definition-list-addetails');
    if (dl) {
      [].forEach.call(dl.querySelectorAll('dt'), function (dt) {
        if (dt.textContent.trim() !== 'Kategorie') return;
        dt.classList.add('boltk-cat');
        var dd = dt.nextElementSibling;
        if (dd && dd.tagName === 'DD') dd.classList.add('boltk-cat');
      });
      if (!dl.querySelector('dt:not(.boltk-cat)')) d.getElementById('vip-ad-attributes').classList.add('boltk-empty');
      // a car's in the app's order (the site has the condition fourth, the app last)
      var cat = (location.pathname.match(/\/\d+-(\d+)-\d+\/?$/) || [])[1];
      var pairs = [].filter.call(dl.querySelectorAll('dt:not(.boltk-cat)'), function (dt) { return dt.nextElementSibling && dt.nextElementSibling.tagName === 'DD'; })
        .map(function (dt) { return [dt, dt.nextElementSibling]; });
      if (cat === '216') {
        var at = function (p) { var i = CAR_ORDER.indexOf(p[0].textContent.trim()); return i < 0 ? 99 : i; };
        pairs.sort(function (x, y) { return at(x) - at(y); }).forEach(function (p) { dl.appendChild(p[0]); dl.appendChild(p[1]); });
      }
      // eight, then "More details", as in the app (it shows the rest in place)
      if (pairs.length > 8 && !d.getElementById('boltk-moredetails') && !dl.hasAttribute('data-boltk-all')) { // (once shown, for good: mods run on every pass)
        pairs.slice(8).forEach(function (p) { p[0].classList.add('boltk-later'); p[1].classList.add('boltk-later'); });
        var allRows = d.createElement('button'); allRows.type = 'button'; allRows.id = 'boltk-moredetails';
        allRows.textContent = tx.moredetails || 'More details';
        allRows.onclick = function () {
          dl.setAttribute('data-boltk-all', '');
          [].forEach.call(dl.querySelectorAll('.boltk-later'), function (e) { e.classList.remove('boltk-later'); });
          if (allRows.parentNode) allRows.parentNode.removeChild(allRows);
        };
        dl.parentNode.insertBefore(allRows, dl.nextSibling);
      }
    }
    // the description: three lines and "Show more" (only when there is more)
    var desc = d.getElementById('viewad-description-text');
    if (desc && !d.getElementById('boltk-more')) {
      desc.classList.add('boltk-clamp');
      if (desc.scrollHeight > desc.clientHeight + 2) {
        var more = d.createElement('button'); more.type = 'button'; more.id = 'boltk-more';
        more.textContent = tx.showmore || 'Show more';
        more.onclick = function () { desc.classList.remove('boltk-clamp'); more.remove(); };
        desc.parentNode.insertBefore(more, desc.nextSibling);
      } else desc.classList.remove('boltk-clamp');
    }
    var mail0 = d.getElementById('vip-contact-mail');
    if (mail0) sellerMessage(mail0);
    // a business's "Rechtliche Angaben" (its imprint; the site's dialog) as the app has it: a link at the seller card's foot
    // (a stand-in that clicks the site's section, now hidden: the card itself is a link to the seller's page)
    var imp = d.getElementById('vip-ad-imprint'), up = d.getElementById('vip-userprofile');
    if (imp && up && !d.getElementById('boltk-imprint')) {
      var il = d.createElement('div'); il.id = 'boltk-imprint'; il.setAttribute('role', 'link'); il.tabIndex = 0;
      var it = d.createElement('span'); it.textContent = (imp.querySelector('h2') || imp).textContent.trim(); il.appendChild(it);
      il.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); imp.click(); }, true);
      up.appendChild(il); h.classList.add('boltk-imprint');
    }
    // the seller's type and rating as the app words them: "Privater Anbieter", a "TOP Zufriedenheit" badge
    var pt = d.querySelector('#vip-userprofile .userprofile-teaser--postertype');
    if (pt && /\sNutzer$/.test(pt.textContent.trim())) pt.textContent = pt.textContent.trim().replace(/Nutzer$/, 'Anbieter');
    var rt = d.querySelector('#vip-userprofile .userprofile-teaser--ratings:not([data-boltk-badge])');
    var rm = rt && /^Zufriedenheit:\s*(.+)$/.exec(rt.textContent.trim());
    if (rm) { rt.setAttribute('data-boltk-badge', ''); rt.textContent = rm[1] + ' Zufriedenheit';
      var ac = d.getElementById('vip-ad-counter'); if (ac) ac.parentNode.insertBefore(rt, ac.nextSibling); } // (under the chips)
    // the related listings under the app's heading
    [].forEach.call(d.querySelectorAll('.bordered-section > .bordered-section--headline'), function (e) {
      if (/^Das k.nnte dich auch interessieren$/.test(e.textContent.trim()) && tx.similar) e.textContent = tx.similar;
    });
    // the location goes above the title, as in the app
    var head = d.getElementById('vip-ad-header'), addr = d.getElementById('vip-ad-address');
    if (head && addr && head.firstElementChild !== addr) head.insertBefore(addr, head.firstElementChild);
    // shipping as a chip next to the price, without the leading "+"
    var ship = d.querySelector('.ad-keydetails--shipping-header');
    if (ship) {
      ship.textContent = ship.textContent.trim().replace(/^\+\s*/, '');
      if (!ship.textContent) ship.classList.add('boltk-empty'); // the site leaves it empty without shipping
    }
    // "Direkt kaufen": on phones the site only offers its app there (/direkt-kaufen); its own web
    // checkout (the one its chat opens) needs the seller's name and id, which this page has
    d.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-href^="/direkt-kaufen"]');
      var cfg = window.Belen && Belen.Config, who = d.querySelector('#vip-userprofile .userprofile-teaser--title');
      if (!b || !cfg || !cfg.adId || !cfg.sellerId || !who) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      var u = '/checkout.html?adId=' + encodeURIComponent(cfg.adId) + '&sellerName=' + encodeURIComponent(who.textContent.trim())
        + '&sellerId=' + encodeURIComponent(cfg.sellerId);
      if (app && app.open) app.open(location.origin + u); else location.href = u;
    }, true);
    // The buyer protection box, as in the app: the fee comes from the site's desktop page (its
    // mobile page leaves it out). No fee known: no box, and no space kept for one.
    window.__boltkFacts = function (f) {
      if (f && f.since) sellerSince(f.since);
      if (f && f.buy) buyBar(f);
      if (f && f.offer) offerButtons();
      if (!f || !f.buy || !f.fee || d.getElementById('boltk-protect')) return;
      var line = d.querySelector('.ad-keydetails--ad-line') || d.getElementById('vip-ad-header');
      if (!line) return;
      var fee = (f.fee / 100).toFixed(2).replace('.', ',') + '\u00a0€';
      var box = d.createElement('div'); box.id = 'boltk-protect';
      var p = d.createElement('div'); p.className = 't';
      var parts = String(tx.protect || 'Buyer protection for {fee} extra').split('{fee}');
      p.appendChild(d.createTextNode(parts[0]));
      var b = d.createElement('strong'); b.textContent = fee; p.appendChild(b);
      p.appendChild(d.createTextNode(parts[1] || ''));
      box.appendChild(p);
      box.insertAdjacentHTML('beforeend', SHIELD);
      line.parentNode.insertBefore(box, line.nextSibling);
    };
    // Listings that take offers, as in the app: "Preis vorschlagen" next to "Direkt kaufen" at the
    // bottom, and "Nachricht" as a wide button in the card. On the website an offer is made in the
    // chat: an existing chat about this listing opens and starts the site's offer step; without one,
    // the first message comes first (the contact page).
    // the seller's listings count as "1 Anzeigen" (as in the app; the page has the bare number, which
    // its script fills in later): the word comes after it (CSS)
    var ads = d.getElementById('vip-userprofile-activeads');
    if (ads) ads.setAttribute('data-boltk-after', String(tx.adcount || '{n} listings').split('{n}')[1] || '');
    // the seller's "active since" next to their listings count, as in the app (11.04.2026 -> 11.04.26)
    function sellerSince(day) {
      var chip = d.querySelector('#vip-userprofile .adcounter');
      if (!chip || d.getElementById('boltk-since')) return;
      var c = d.createElement('div'); c.id = 'boltk-since'; c.className = 'adcounter';
      c.textContent = (tx.since || 'Active since {date}').replace('{date}', day.replace(/\.(\d{2})(\d{2})$/, '.$2'));
      chip.parentNode.insertBefore(c, chip.nextSibling);
    }
    // a listing to buy, as in the app: its price at the left of the bottom bar ("plus buyer protection")
    function buyBar(f) {
      var bar = d.querySelector('.ctacontainer'), price = d.getElementById('vip-ad-price');
      if (!bar || !price || !d.getElementById('vip-buy-now') || d.getElementById('boltk-barprice')) return;
      var b = d.createElement('div'); b.id = 'boltk-barprice';
      var p = d.createElement('strong'); p.textContent = price.textContent.replace(/\s+/g, ' ').trim(); b.appendChild(p);
      if (f.fee) { var n = d.createElement('span'); n.textContent = tx.plusprotect || 'Plus buyer protection'; b.appendChild(n); }
      bar.insertBefore(b, bar.firstChild);
      // as in the app: once the price in the card has scrolled away, the bar shows it
      if (window.IntersectionObserver) new IntersectionObserver(function (es) {
        h.classList.toggle('boltk-buybar', !es[0].isIntersecting);
      }).observe(price);
      else h.classList.add('boltk-buybar');
    }
    function offerButtons() {
      var bar = d.querySelector('.ctacontainer'), mail = d.getElementById('vip-contact-mail'), buy = d.getElementById('vip-buy-now');
      if (!bar || !mail || !buy || d.getElementById('boltk-offer')) return;
      var off = d.createElement('button'); off.type = 'button'; off.id = 'boltk-offer';
      off.className = 'ctacontainer--cta button-secondary fullsize';
      off.innerHTML = OFFER + '<span>' + (tx.offer || 'Make an offer') + '</span>';
      off.setAttribute('aria-label', tx.offer || 'Make an offer'); // a round icon next to the price (CSS)
      off.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); offer(mail); }, true);
      bar.insertBefore(off, buy);
      h.classList.add('boltk-offers');
      var wide = d.createElement('button'); wide.type = 'button'; wide.id = 'boltk-message';
      wide.innerHTML = CHAT + '<span>' + (tx.message || 'Message') + '</span>';
      wide.addEventListener('click', function () { mail.click(); });
      // under the card, as in the app
      var card = d.getElementById('vip-ad-header');
      if (card) card.parentNode.insertBefore(wide, card.nextSibling);
    }
    // the seller's card has its own "Message" button, as in the app
    function sellerMessage(mail) {
      var card = d.getElementById('vip-userprofile');
      if (!card || d.getElementById('boltk-sellermsg')) return;
      var b = d.createElement('button'); b.type = 'button'; b.id = 'boltk-sellermsg';
      b.innerHTML = CHAT + '<span>' + (tx.message || 'Message') + '</span>';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mail.click(); }, true);
      card.appendChild(b);
    }
    function offer(mail) {
      var cfg = window.Belen && Belen.Config;
      var ad = cfg && String(cfg.adId);
      fetch('/m-access-token.json', { credentials: 'include' }).then(function (t) {
        var a = t.headers.get('authorization');
        if (!a) throw 0;
        var p = JSON.parse(atob(a.split(' ')[1].split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return fetch('https://gateway.kleinanzeigen.de/messagebox/api/users/' + p['https://www.kleinanzeigen.de/user_id'] + '/conversations?page=0&size=50',
          { headers: { authorization: a } }).then(function (r) { return r.json(); });
      }).then(function (j) {
        var c = (j.conversations || []).filter(function (x) { return String(x.adId) === ad; })[0];
        if (!c) throw 0;
        var u = location.origin + '/m-nachrichten.html?conversationId=' + encodeURIComponent(c.id) + '#boltk-offer';
        if (app && app.open) app.open(u); else location.href = u;
      }).catch(function () { mail.click(); });
    }
    if (app && app.listingFacts) app.listingFacts(location.href.split('#')[0].split('?')[0]);
    h.classList.add('boltk-item-ready');
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', build); else build();
  // The features (Ausstattung) as the app's: in the category's groups ("Außenausstattung",
  // "Innenausstattung", "Sicherheit"), each a bold title over its features in rows that wrap, a tick
  // before each. The groups are in the site's category tree (the app keeps it for a day); the site's
  // own list stays, hidden, and shows again if the tree can't be read.
  var TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M3.5 10.6 7 14l7.6-7.1"/></svg>';
  function features() {
    var ul = d.querySelector('ul.checktaglist'), cat = +((location.pathname.match(/\/\d+-(\d+)-\d+\/?$/) || [])[1] || 0);
    if (!ul || !cat || ul.hasAttribute('data-boltk-grouped')) return;
    ul.setAttribute('data-boltk-grouped', '');
    fetch('https://api.kleinanzeigen.de/api/mweb/s-kategorie-baum', { headers: { Accept: 'application/json' } }).then(function (r) {
      if (!r.ok) throw 0;
      return r.json();
    }).then(function (t) {
      var found = null;
      (function walk(l) { for (var i = 0; i < l.length && !found; i++) { if (l[i].id === cat) found = l[i]; else if (l[i].children) walk(l[i].children); } })(t);
      var copts = ((found && found.attr) || []).filter(function (x) { return x.type === 'ENUM_COPTS' && x.options && x.options.length; })[0];
      if (!copts) return;
      var groups = copts.options.map(function (g) { return { name: g.value, names: (g.options || []).map(function (o) { return o.value; }), items: [] }; });
      var rest = { name: '', names: [], items: [] };
      [].forEach.call(ul.querySelectorAll('.checktag'), function (li) {
        var n = li.textContent.trim().replace(/\s+/g, ' ');
        (groups.filter(function (g) { return g.names.indexOf(n) >= 0; })[0] || rest).items.push(n);
      });
      if (rest.items.length && !groups.some(function (g) { return g.items.length; })) return; // nothing the tree knows
      var box = d.createElement('div'); box.className = 'boltk-features';
      groups.concat([rest]).forEach(function (g) {
        if (!g.items.length) return;
        var gd = d.createElement('div'); gd.className = 'g';
        if (g.name) { var gt = d.createElement('div'); gt.className = 'gt'; gt.textContent = g.name; gd.appendChild(gt); }
        var gi = d.createElement('div'); gi.className = 'gi';
        g.items.forEach(function (n) { var f = d.createElement('span'); f.className = 'f'; f.innerHTML = TICK; f.appendChild(d.createTextNode(n)); gi.appendChild(f); });
        gd.appendChild(gi);
        box.appendChild(gd);
      });
      ul.parentNode.insertBefore(box, ul.nextSibling);
      ul.classList.add('boltk-grouped');
    }).catch(function () { });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', features); else features();
})();
