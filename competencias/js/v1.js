/* Piezas traídas de la versión 1 (/estudiocompetencias): carrusel «Cómo te comparan», tarjeta que brilla y presentación de ejemplo. */
(function () {
  'use strict';
  var q = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var one = function (s) { return document.querySelector(s); };
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  function contar(el) {
    var fin = +el.getAttribute('data-cuenta'), t0 = performance.now();
    (function paso(t) { var k = clamp((t - t0) / 1300, 0, 1); el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(paso); })(t0);
  }
  if (!quieto) q('.v1').forEach(function (v) { v.classList.add('fx'); });
  /* ---------- El contraste: carrusel que avanza solo y se deja llevar ---------- */
  (function () {
    var c = one('.carrusel'); if (!c) return;
    var riel = c.querySelector('.fichas'), f = q('.ficha', c), tab = q('.pest button', c), pausa = c.querySelector('.pausa'), n = -1, auto = false, freno = {}, t;
    var meta = function (i) { return Math.min(f[i].offsetLeft - f[0].offsetLeft, riel.scrollWidth - riel.clientWidth); };
    function marca(i) {
      if (i === n) return; n = i;
      f.forEach(function (e, k) { e.classList.toggle('viva', k === i); });
      tab.forEach(function (e, k) { if (k === i) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current'); });
      if (!quieto) q('[data-cuenta]', f[i]).forEach(contar);
    }
    var viaje = 0;
    function soltar() { viaje++; riel.style.scrollSnapType = ''; }
    function ir(i) {
      marca(i); viaje++;
      if (quieto) { riel.scrollLeft = meta(i); return; }
      var yo = viaje, a = riel.scrollLeft, b = meta(i), t0 = performance.now();
      riel.style.scrollSnapType = 'none';
      requestAnimationFrame(function paso(x) {
        if (yo !== viaje) return;
        var k = clamp((x - t0) / 750, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        riel.scrollLeft = a + (b - a) * e;
        if (k < 1) requestAnimationFrame(paso); else soltar();
      });
    }
    function modo(x) { auto = x; c.classList.toggle('auto', x); c.classList.toggle('quieto', !x); pausa.setAttribute('aria-label', x ? 'Pausar' : 'Reproducir'); }
    function frenar(k, x) { freno[k] = x; c.classList.toggle('espera', Object.keys(freno).some(function (z) { return freno[z]; })); }
    c.addEventListener('animationend', function (e) { if (e.animationName === 'v1avanza' && auto) ir((n + 1) % f.length); });
    tab.forEach(function (b, i) { b.setAttribute('aria-label', f[i].querySelector('h3').textContent); b.addEventListener('click', function () { modo(false); ir(i); }); });
    pausa.addEventListener('click', function () { modo(!auto); });
    riel.addEventListener('scroll', function () {
      clearTimeout(t); if (riel.style.scrollSnapType) return;
      t = setTimeout(function () { var m = 0, d = 1e9; f.forEach(function (e, i) { var x = Math.abs(meta(i) - riel.scrollLeft); if (x < d - 1) { d = x; m = i; } }); marca(m); }, 110);
    }, { passive: true });
    riel.addEventListener('touchstart', function () { modo(false); soltar(); }, { passive: true });
    riel.addEventListener('wheel', function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { modo(false); soltar(); } }, { passive: true });
    riel.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); modo(false); ir(clamp(n + d, 0, f.length - 1)); } });
    riel.addEventListener('mouseenter', function () { frenar('cursor', true); }); riel.addEventListener('mouseleave', function () { frenar('cursor', false); });
    addEventListener('resize', function () { if (n >= 0) riel.scrollLeft = meta(n); });
    modo(!quieto);
    if ('IntersectionObserver' in window) {
      frenar('fuera', true);
      new IntersectionObserver(function (e) { var v = e[e.length - 1].isIntersecting; if (v && n < 0) marca(0); frenar('fuera', !v); }, { threshold: 0.45 }).observe(riel);
      if (quieto) marca(0);
    } else marca(0);
  })();

  var gana = one('.gana');
  if (gana && fino && !quieto) {
    var sec = gana.closest('section'), marco = gana.parentNode;
    sec.addEventListener('pointermove', function (e) {
      var b = marco.getBoundingClientRect(), x = e.clientX - b.left, v = e.clientY - b.top;
      var zz = marco.offsetWidth / b.width; marco.style.setProperty('--mx', x * zz + 'px'); marco.style.setProperty('--my', v * zz + 'px');
      gana.style.transform = x > 0 && x < b.width && v > 0 && v < b.height ? 'perspective(1000px) rotateX(' + ((0.5 - v / b.height) * 9).toFixed(2) + 'deg) rotateY(' + ((x / b.width - 0.5) * 11).toFixed(2) + 'deg)' : '';
    });
    sec.addEventListener('pointerleave', function () { gana.style.transform = ''; marco.style.removeProperty('--mx'); marco.style.removeProperty('--my'); });
  }
  // «Cómo te eligen»: profundidad de campo. El paso que cruza el centro de la pantalla se acerca (crece y queda
  // nítido); los demás se alejan: se achican, se inclinan como una rueda, se oscurecen y se desenfocan.
  var pasos = q('.v1 .enfoque > *');
  // Las posiciones se miden una vez, sin el giro propio de cada paso; en cada cuadro solo se usa el scroll
  var SY = 0, VH = 900;
  function ubica() {
    SY = scrollY; VH = innerHeight;
    var ts = pasos.map(function (p) { var t = p.style.transform; p.style.transform = 'none'; return t; });
    pasos.forEach(function (p) { var r = p.getBoundingClientRect(); p._a = r.top + SY; p._b = r.bottom + SY; });
    pasos.forEach(function (p, i) { p.style.transform = ts[i]; });
  }
  function enfoca() {
    var alto = VH, centro = alto * 0.52;
    var ds = pasos.map(function (p) { var a = p._a - SY, b = p._b - SY; return b < -80 || a > alto + 80 ? null : ((a + b) / 2 - centro) / alto; });
    pasos.forEach(function (p, i) {
      var d = ds[i];
      // Fuera de pantalla no se desenfoca nada: el navegador no dibuja capas borrosas que nadie ve
      if (d === null) { if (p._f !== 'x') { p._f = 'x'; p.style.filter = 'none'; } return; }
      var f = Math.round(clamp((Math.abs(d) - 0.04) / 0.3, 0, 1) * 50) / 50, lado = d < 0 ? 1 : -1;
      if (p._f === f * lado) return; p._f = f * lado;
      p.style.transform = 'perspective(900px) translateY(' + (lado * f * f * 18).toFixed(1) + 'px) scale(' + (1.05 - f * 0.27).toFixed(3) + ') rotateX(' + (lado * f * 22).toFixed(1) + 'deg)';
      p.style.opacity = (1 - f * 0.72).toFixed(2);
      var b = fino ? Math.round(Math.pow(f, 1.3) * 16) / 2 : Math.round(f * 5);
      p.style.filter = b > 0 ? 'blur(' + b + 'px)' : 'none';
    });
  }
  if (pasos.length && !quieto) {
    var pend = false, tam = function () { ubica(); enfoca(); };
    addEventListener('scroll', function () { SY = scrollY; if (!pend) { pend = true; requestAnimationFrame(function () { pend = false; enfoca(); }); } }, { passive: true });
    addEventListener('resize', tam); addEventListener('load', tam);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(tam);
    if ('ResizeObserver' in window) new ResizeObserver(tam).observe(document.body);
    tam();
  }
  // Lo que no se ve no se anima: el borde brillante y el carrusel se pausan fuera de pantalla
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('fuera', !e.isIntersecting); }); }, { rootMargin: '120px 0px' });
    q('.v1 section, .tira, .vbox').forEach(function (s) { io.observe(s); });
  }
})();
