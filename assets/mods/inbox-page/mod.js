// The site's inbox is a computer layout: the list and the open chat side by side. In the app the
// list fills the screen and a chat opens as its own page: when the list page picks a conversation
// (the site adds ?conversationId= to the address), that address opens as a new page instead.
if (boltk.page === 'inbox' && window.boltkApp && !window.__boltkInbox) {
  window.__boltkInbox = 1;
  var push = history.pushState, app = window.boltkApp;
  history.pushState = function (st, t, url) {
    var u;
    try { u = new URL(url, location.href); } catch (e) { return push.apply(this, arguments); }
    if (/^\/m-nachrichten/.test(u.pathname) && u.searchParams.get('conversationId')) { app.open(u.href); return; }
    return push.apply(this, arguments);
  };
}
// A chat's own page, as the app's: the bar shows the listing's photo and title over the other
// person's name, and a ⋮ menu (report, block, their profile); the site's own chat header goes.
if (boltk.page === 'chat') (function title(tries) {
  var d = document, bar = d.getElementById('boltk-pagebar'), t = bar && bar.querySelector('.t');
  var head = d.querySelector('[data-testid="conversation-wrapper"] header');
  if (t && t.querySelector('img')) return;
  var img = head && head.querySelector('img'), a = head && (head.querySelector('.truncate a') || head.querySelector('a[href*="/zur-anzeige/"]:not(.AdImage)'));
  // the chat is drawn by the site's script a moment after the page: try again for a few seconds
  if (!t || !a) { if ((tries || 0) < 40) setTimeout(function () { title((tries || 0) + 1); }, 150); return; }
  t.textContent = ''; t.setAttribute('data-own', '');
  if (img) { var i = d.createElement('img'); i.src = img.src; i.alt = ''; t.appendChild(i); }
  var s = d.createElement('span'); s.className = 'n';
  var n1 = d.createElement('b'), n2 = d.createElement('small');
  n1.textContent = a.textContent.trim(); s.appendChild(n1); s.appendChild(n2); t.appendChild(s);
  t.onclick = function () { a.click(); };
  d.documentElement.classList.add('boltk-chat-ready');
  (function who(k) { // the name: the site's safety note at the chat's top has it ("Über <name>")
    var u = d.querySelector('[data-testid="conversation-wrapper"] article .text-bodyRegularStrong');
    var m = u && /^(?:Über|About)\s+(.+)$/.exec(u.textContent.trim());
    if (m) { n2.textContent = m[1]; profileLink(u); return; }
    if (k < 40) setTimeout(function () { who(k + 1); }, 150);
  })(0);
  menu(bar, n2);
})(0);

// Their profile: the site links it from their photo by their messages only
function profile() { return document.querySelector('.MessageList li a.rounded-full[href*="userId="]'); }
// "Über <name>" in the safety note: a link to their profile, as in the app
function profileLink(u) {
  if (u.hasAttribute('data-boltk-link')) return;
  u.setAttribute('data-boltk-link', '');
  u.addEventListener('click', function () { var p = profile(); if (p) p.click(); });
  var p = profile();
  if (p) u.classList.add('boltk-link');
  else setTimeout(function () { if (profile()) u.classList.add('boltk-link'); }, 1500);
}

function menu(bar, who) {
  var d = document, tx = boltk.texts || {};
  if (bar.querySelector('.more')) return;
  var b = d.createElement('button'); b.type = 'button'; b.className = 'more';
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="18.5" r="2" fill="currentColor"/></svg>';
  b.setAttribute('aria-label', tx.more || 'More options');
  bar.appendChild(b);
  var m = null;
  function close() { if (!m) return false; m.remove(); m = null; return true; }
  boltk.onBack(close);
  // one of the site's own items (its menu sits in the hidden chat header): its menu opens, the item is tapped
  function site(re) {
    var sb = d.querySelector('[data-testid="conversation-wrapper"] header .DropdownMenu button');
    if (!sb) return;
    sb.click();
    (function pick(k) {
      var it = [].filter.call(d.querySelectorAll('[data-testid="conversation-wrapper"] header [role="menuitem"]'), function (x) { return re.test(x.textContent); })[0];
      if (it) it.click(); else if (k < 20) setTimeout(function () { pick(k + 1); }, 50);
    })(0);
  }
  b.onclick = function () {
    if (close()) return;
    var items = [[tx.chatreport || 'Report user', function () { site(/melden|report/i); }],
                 [tx.chatblock || 'Block user', function () { site(/blockieren|block/i); }]];
    var p = profile(), name = who.textContent;
    if (p && name) items.push([(tx.chatprofile || '%s’s profile').replace('%s', name), function () { p.click(); }]);
    m = d.createElement('div'); m.id = 'boltk-chatmenu'; m.setAttribute('role', 'menu');
    items.forEach(function (x) {
      var e = d.createElement('button'); e.type = 'button'; e.setAttribute('role', 'menuitem'); e.textContent = x[0];
      e.onclick = function () { close(); setTimeout(x[1], 50); }; // after this tap (the site's menu closes on a tap outside it)
      m.appendChild(e);
    });
    d.body.appendChild(m);
  };
  d.addEventListener('click', function (e) { if (m && !m.contains(e.target) && !b.contains(e.target)) close(); }, true);
}

// The messages as the app's: one sender's messages of the same minute in a group, with the time and
// their photo once, under its last; the time as the app writes it (01:06 today, else
// 22:46, Dez. 25, 2026); "Aktiv seit" with a two-digit year.
if (boltk.page === 'chat') (function () {
  var d = document;
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function day(dt, hm) {
    var mo = '';
    try { // the month as written next to a day ("Dez.", "Dec")
      new Intl.DateTimeFormat(navigator.language || 'de', { day: 'numeric', month: 'short' }).formatToParts(dt).forEach(function (x) { if (x.type === 'month') mo = x.value; });
    } catch (e) { }
    return mo ? hm + ', ' + mo + ' ' + dt.getDate() + ', ' + dt.getFullYear() : '';
  }
  function when(s) {
    var m = /^(Heute|Gestern|Today|Yesterday),?\s+(\d{1,2}):(\d\d)$/.exec(s);
    if (m) {
      var hm = two(+m[2]) + ':' + m[3];
      if (/^(Heute|Today)$/.test(m[1])) return hm;
      var y = new Date(); y.setDate(y.getDate() - 1); return day(y, hm);
    }
    m = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4}),?\s+(\d{1,2}):(\d\d)$/.exec(s);
    if (m) { var yr = +m[3]; if (yr < 100) yr += 2000; return day(new Date(yr, m[2] - 1, +m[1]), two(+m[4]) + ':' + m[5]); }
    return '';
  }
  // A link or an address in a message breaks where the app's text breaks it (Android follows the
  // Chicago Manual of Style: after // : @, before / . , - _ ~ ? # %, either side of = &), not at
  // whichever letter ends the line. The site's own text node keeps the start, so its script still
  // has it.
  function breaks(el) {
    if (el.boltkBreaks) return;
    el.boltkBreaks = 1;
    var t = el.firstChild;
    if (el.childNodes.length !== 1 || t.nodeType !== 3 || !/:\/\/|@/.test(t.nodeValue)) return;
    var cut = [], re = /\S*(?::\/\/|@)\S*/g, m;
    while ((m = re.exec(t.nodeValue))) {
      var w = m[0];
      for (var i = 1; i < w.length; i++) {
        var a = w[i - 1], c = w[i];
        if ((a === '/' && w[i - 2] === '/' && c !== '/') || (a === ':' && c !== '/') || /[@=&]/.test(a) ||
            (c === '/' && a !== '/' && a !== ':' && w[i + 1] !== '/') || /[.,\-_~?#%=&]/.test(c)) cut.push(m.index + i);
      }
    }
    for (var k = cut.length - 1; k >= 0; k--) el.insertBefore(d.createElement('wbr'), t.splitText(cut[k]));
  }
  function pass() {
    [].forEach.call(d.querySelectorAll('.MessageList .whitespace-pre-wrap'), breaks);
    var info = [];
    [].forEach.call(d.querySelectorAll('.MessageList > li'), function (li) {
      var dir = li.querySelector('[data-testid="INBOUND"]') ? 1 : li.querySelector('[data-testid="OUTBOUND"]') ? 2 : 0;
      var box = li.querySelector('.relative[class*="max-w-"]'), tm = box && box.lastElementChild;
      if (tm && !tm.classList.contains('leading-[18px]')) tm = null;
      var s = tm ? tm.textContent.trim() : '', f = s && when(s);
      if (tm) { if (f) { if (tm.getAttribute('data-boltk-time') !== f) tm.setAttribute('data-boltk-time', f); } else tm.removeAttribute('data-boltk-time'); }
      info.push([li, dir, s]);
    });
    info.forEach(function (x, i) {
      var n = info[i + 1];
      x[0].classList.toggle('boltk-more', !!(n && x[1] && x[2] && n[1] === x[1] && n[2] === x[2]));
    });
    // "Aktiv seit 11.04.2026" → 11.04.26 (the text node itself, so the site's script keeps it)
    [].forEach.call(d.querySelectorAll('[data-testid="conversation-wrapper"] article span'), function (sp) {
      [].forEach.call(sp.childNodes, function (n) {
        if (n.nodeType === 3 && /^\d\d\.\d\d\.\d{4}$/.test(n.nodeValue.trim())) n.nodeValue = n.nodeValue.replace(/(\d\d\.\d\d\.)\d\d(\d\d)/, '$1$2');
      });
    });
  }
  (function wait(k) {
    var w = d.querySelector('[data-testid="conversation-wrapper"]');
    if (!w || !w.querySelector('.MessageList')) { if (k < 60) setTimeout(function () { wait(k + 1); }, 150); return; }
    pass();
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; pass(); }, 50); }).observe(w, { childList: true, subtree: true });
  })(0);
})();

// Opened by a listing's "Preis vorschlagen" (#boltk-offer): the chat starts the site's own offer
// step, as tapping its "Preis vorschlagen" button would. Once only.
if (boltk.page === 'chat' && location.hash === '#boltk-offer') (function offer(tries) {
  var b = [].filter.call(document.querySelectorAll('button'), function (x) { return /Preis vorschlagen|Make an offer/.test(x.textContent); })[0];
  if (!b) { if ((tries || 0) < 60) setTimeout(function () { offer((tries || 0) + 1); }, 150); return; }
  history.replaceState(history.state, '', location.pathname + location.search);
  b.click();
})();

// The keyboard makes the chat shorter: a chat read down to its newest message stays there, as in
// the app (the browser keeps the old scroll position, which hides the newest messages).
if (boltk.page === 'chat' && window.ResizeObserver) (function pin(tries) {
  var l = document.querySelector('[data-testid="conversation-wrapper"] .overflow-y-scroll');
  if (!l) { if ((tries || 0) < 40) setTimeout(function () { pin((tries || 0) + 1); }, 150); return; }
  var end = true;
  l.addEventListener('scroll', function () { end = l.scrollHeight - l.scrollTop - l.clientHeight < 48; }, {passive: true});
  new ResizeObserver(function () { if (end) l.scrollTop = l.scrollHeight; }).observe(l);
})(0);
