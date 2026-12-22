/* Friday · respuesta al toque.
   Lo que se aprieta se hunde un poco y vuelve con resorte; al cambiar de vista, el contenido entra con suavidad.
   Usa la propiedad «scale» (no «transform») para no chocar con los movimientos que ya tiene cada elemento.
   Con «reducir movimiento» activado en el sistema no hace nada. */
(function () {
  if (!window.matchMedia || !Element.prototype.animate || !window.CSS || !CSS.supports || !CSS.supports('scale', '1')) return;
  var quieto = matchMedia('(prefers-reduced-motion: reduce)');
  var RESORTE = 'cubic-bezier(.3,1.5,.5,1)';
  try {
    var L = 'linear(0, .009, .035 2.1%, .141 4.4%, .723 12.9%, .938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, .991, .977 51%, .974 53.8%, .975 57.1%, .997 69.8%, 1.003 76.9%, 1.004 83.8%, 1)';
    if (CSS.supports('transition-timing-function', L)) RESORTE = L;
  } catch (e) {}

  var SI = 'button,.btn,a[href],summary,[role=button],[role=tab],.mrow,.sem-t,.kcard,.fcard,.wellink';
  var NO = '.trow,.cs-row,.cal,.gan,[data-quieto]';
  var el = null, baja = null, fac = 1, t0 = 0, espera = 0;

  function factor(e) {
    var r = e.getBoundingClientRect(), m = Math.max(r.width, r.height) || 1;
    return 1 - Math.min(.1, Math.max(.012, 5 / m));
  }
  function hundir(e) {
    if (el !== e) return;
    baja = e.animate({ scale: ['1', String(fac)] }, { duration: 120, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' });
  }
  function marca(e) {
    e.classList.add('fr-toque');
    setTimeout(function () { e.classList.remove('fr-toque'); }, 700);
  }
  function abajo(ev) {
    if (quieto.matches || ev.button > 0) return;
    var t = ev.target;
    if (!t || !t.closest || t.closest('input,select,textarea,[contenteditable=""],[contenteditable=true]')) return;
    var e = t.closest(SI);
    if (e && e.classList.contains('tt') && e.closest('.sem-t')) e = e.closest('.sem-t');   /* en la Semana se hunde la tarjeta entera */
    if (!e || e.disabled || e.getAttribute('aria-disabled') === 'true' || e.closest(NO)) return;
    el = e; baja = null; fac = factor(e); t0 = performance.now();
    clearTimeout(espera);
    /* con el dedo se espera un instante: si era para desplazar la lista, no se hunde nada */
    if (ev.pointerType === 'touch') espera = setTimeout(function () { hundir(e); }, 80);
    else hundir(e);
  }
  function arriba(ev) {
    if (!el) return;
    clearTimeout(espera);
    var e = el, a = baja, f = fac, solto = !ev || ev.type === 'pointerup';
    el = null; baja = null;
    if (!a) {
      if (!solto || !e.isConnected) return;
      e.animate({ scale: ['1', String(f), '1'], offset: [0, .3, 1] }, { duration: 460, easing: 'ease-out' });
      marca(e);
      return;
    }
    setTimeout(function () {
      try { a.cancel(); } catch (_) {}
      if (!e.isConnected) return;
      e.animate({ scale: [String(f), '1'] }, { duration: 520, easing: RESORTE });
      if (solto) marca(e);
    }, Math.max(0, 90 - (performance.now() - t0)));
  }
  document.addEventListener('pointerdown', abajo, true);
  ['pointerup', 'pointercancel', 'dragstart'].forEach(function (n) { window.addEventListener(n, arriba, true); });
  window.addEventListener('blur', function () { arriba({ type: 'blur' }); });

  /* al cambiar de vista, el contenido entra subiendo unos píxeles */
  window.addEventListener('hashchange', function () {
    if (quieto.matches) return;
    requestAnimationFrame(function () {
      var v = document.querySelector('#view') || document.querySelector('.bview');
      if (v) v.animate({ opacity: [0, 1], translate: ['0 10px', '0 0'] }, { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  });
})();
