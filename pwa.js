"use strict";
// Installation is optional. Do not interrupt attendance editing or auto-reload.
(() => {
  const btn = document.getElementById('installApp');
  const status = document.getElementById('installStatus');
  let pending = null;
  const say = text => { status.textContent = text; status.hidden = !text; };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pending = event;
    btn.hidden = false;
  });
  btn.addEventListener('click', async () => {
    if (!pending) return;
    const event = pending;
    pending = null;
    btn.hidden = true;
    try {
      await event.prompt();
      const result = await event.userChoice;
      say(result.outcome === 'accepted' ? 'Installation accepted.' : 'You can install from your browser menu later.');
    } catch (_) { say('Use your browser menu to install the app.'); }
  });
  window.addEventListener('appinstalled', () => { pending = null; btn.hidden = true; say('Teacher App installed.'); });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'}).catch(() => {
        // The regular online portal still works if registration is unavailable.
      });
    });
  }
})();
