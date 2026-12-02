/* AI Lab · medición propia del sitio, sin cookies ni datos personales.
   Envía a /api/m.php: la página vista, los clics en botones y enlaces, y al
   salir, cuánto de la página se leyó y cuánto tiempo estuvo visible.
   No guarda nada en el navegador. */
(function () {
  'use strict';
  if (location.hostname !== 'ailab.pra2media.com' && !window.AILAB_M_PRUEBA) return;
  var URL_M = '/api/m.php';
  var movil = window.innerWidth < 768 ? 'm' : 'e';
  var pagina = location.pathname;

  function enviar(datos) {
    datos.p = pagina; datos.d = movil;
    var cuerpo = JSON.stringify(datos);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(URL_M, new Blob([cuerpo], { type: 'text/plain' }))) return;
    } catch (e) {}
    try { fetch(URL_M, { method: 'POST', body: cuerpo, keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' } }); } catch (e) {}
  }

  // Página vista: de dónde llega (dominio y parámetros utm), sin la URL completa.
  var q = new URLSearchParams(location.search), ref = '';
  try {
    var r = document.referrer ? new URL(document.referrer) : null;
    if (r && r.hostname !== location.hostname) ref = r.hostname.replace(/^www\./, '');
  } catch (e) {}
  enviar({ t: 'vista', ti: document.title, r: ref,
    us: q.get('utm_source') || '', um: q.get('utm_medium') || '', uc: q.get('utm_campaign') || '', ux: q.get('utm_content') || '' });

  // Clics en enlaces y botones (incluye los que dibuja ailab-runtime.js).
  function destino(a) {
    var h = a.getAttribute('href') || '';
    if (!h) return 'boton';
    if (h.charAt(0) === '#') return h;
    try {
      var u = new URL(h, location.href);
      if (u.hostname === 'wa.me' || u.hostname === 'api.whatsapp.com') return 'whatsapp';
      if (u.protocol === 'mailto:') return 'correo';
      if (u.hostname === location.hostname) return u.pathname + u.hash;
      return u.hostname.replace(/^www\./, '');
    } catch (e) { return 'otro'; }
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('a, button') : null;
    if (!el) return;
    var et = el.getAttribute('data-m') || el.getAttribute('aria-label') || (el.textContent || '').replace(/\s+/g, ' ').trim();
    var sec = el.closest('[id]');
    enviar({ t: 'clic', et: et.slice(0, 80), h: destino(el).slice(0, 160),
      s: sec && sec !== el ? sec.id.slice(0, 40) : (el.closest('footer') ? 'pie' : el.closest('header, nav') ? 'menu' : '') });
  }, true);

  // Lectura: porcentaje máximo de la página que se vio y segundos visibles.
  var maxPct = 0, visible = 0, desde = document.visibilityState === 'visible' ? Date.now() : 0, enviado = false;
  function medir() {
    var alto = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    var pct = Math.round(Math.min(1, (window.scrollY || window.pageYOffset) / alto) * 100);
    if (document.documentElement.scrollHeight <= window.innerHeight) pct = 100;
    if (pct > maxPct) maxPct = pct;
  }
  window.addEventListener('scroll', medir, { passive: true });
  setTimeout(medir, 1500);
  function cerrar() {
    if (desde) { visible += Date.now() - desde; desde = 0; }
    if (enviado || visible < 1000) return;
    enviado = true;
    medir();
    enviar({ t: 'lectura', pr: maxPct, sg: Math.round(visible / 1000) });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') cerrar();
    else { desde = Date.now(); enviado = false; }
  });
  window.addEventListener('pagehide', cerrar);
})();
