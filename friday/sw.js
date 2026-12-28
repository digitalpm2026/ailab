/* Pra2media Friday · avisos con Friday cerrado (notificaciones push).
   No guarda páginas ni datos: solo muestra el aviso que manda el servidor y, al tocarlo, abre Friday en ese aviso. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const destino = u => { try { const x = new URL(u || './', self.registration.scope); return x.origin === self.location.origin && x.pathname.startsWith(new URL(self.registration.scope).pathname) ? x.href : self.registration.scope; } catch (e) { return self.registration.scope; } };

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  const o = { body: String(d.b || 'Tienes un aviso nuevo en Friday').slice(0, 300), data: { u: destino(d.u) }, icon: 'icono-192.png', badge: 'icono-insignia.png' };
  if (d.g) o.tag = String(d.g).slice(0, 80);
  e.waitUntil(self.registration.showNotification(String(d.t || 'Pra2media Friday').slice(0, 80), o));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = destino(e.notification.data && e.notification.data.u);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => x.url.startsWith(self.registration.scope) && !/creativos\.html/.test(x.url));
    if (!c) return self.clients.openWindow(u);
    // Friday ya está abierto: se trae al frente y la propia página abre el aviso
    c.postMessage({ friday: 'aviso', u });
    return c.focus().catch(() => self.clients.openWindow(u));
  }));
});
