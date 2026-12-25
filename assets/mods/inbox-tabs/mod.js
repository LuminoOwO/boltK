// "Messages | Notifications" tabs like the official app (the two are separate web pages).
if (boltk.page === 'inbox' || boltk.page === 'notifications') {
  var d = document, bar = d.getElementById('boltk-tabs'), content = d.getElementById('content');
  if (!bar && content && boltk.ready(content)) {
    bar = d.createElement('div');
    bar.id = 'boltk-tabs';
    bar.innerHTML = '<div class="boltk-tabs-title"></div><div class="boltk-tabs-row">'
      + '<a href="/inbox"></a><a href="/member/notifications"></a></div>';
    bar.firstChild.textContent = boltk.texts.inbox;
    bar.lastChild.children[0].textContent = boltk.texts.messages;
    bar.lastChild.children[1].textContent = boltk.texts.notifications;
    content.insertBefore(bar, content.firstChild);
  }
  if (bar) {
    bar.lastChild.children[0].classList.toggle('on', boltk.page === 'inbox');
    bar.lastChild.children[1].classList.toggle('on', boltk.page === 'notifications');
  }
}
