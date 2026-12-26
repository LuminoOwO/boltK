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
// A chat's own page: the bar shows the listing's photo and title (as the app's does), and the
// site's own chat header goes.
if (boltk.page === 'chat') (function title(tries) {
  var d = document, bar = d.getElementById('boltk-pagebar'), t = bar && bar.querySelector('.t');
  var head = d.querySelector('[data-testid="conversation-wrapper"] header');
  if (t && t.querySelector('img')) return;
  var img = head && head.querySelector('img'), a = head && (head.querySelector('.truncate a') || head.querySelector('a[href*="/zur-anzeige/"]:not(.AdImage)'));
  // the chat is drawn by the site's script a moment after the page: try again for a few seconds
  if (!t || !a) { if ((tries || 0) < 40) setTimeout(function () { title((tries || 0) + 1); }, 150); return; }
  t.textContent = ''; t.setAttribute('data-own', '');
  if (img) { var i = d.createElement('img'); i.src = img.src; i.alt = ''; t.appendChild(i); }
  var s = d.createElement('span'); s.textContent = a.textContent.trim(); t.appendChild(s);
  t.onclick = function () { a.click(); };
  d.documentElement.classList.add('boltk-chat-ready');
})(0);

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
