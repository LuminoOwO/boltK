// Privacy mod: switches its ad-space hiding on (the rest is the app's: inject.js and the blocklist)
if (boltk.settings.slots !== false) document.documentElement.classList.add('boltk-slots');
else document.documentElement.classList.remove('boltk-slots');
