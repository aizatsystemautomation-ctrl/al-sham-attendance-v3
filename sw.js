"use strict";
// Network-only navigation. No Cache Storage, background sync or offline writes.
// API requests, login, tokens, student records and all other resources are untouched.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  const root = new URL(self.registration.scope);
  if (url.origin !== root.origin || ![root.pathname, new URL('index.html', root).pathname].includes(url.pathname)) return;
  event.respondWith(fetch(request, {cache:'no-store'}).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Al Sham — Offline</title><body style="background:#142749;color:white;font:18px system-ui;padding:32px"><h1 style="color:#d4b16a">Al Sham Teacher</h1><h2>Internet connection required</h2><p>No student records are available offline. Reconnect and reopen or refresh the app.</p><a style="color:#d4b16a" href="./">Try again</a></body></html>',
    {status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
