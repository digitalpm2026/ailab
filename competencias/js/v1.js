/* Piezas traídas de la versión 1 (/estudiocompetencias): el enfoque de «Cómo te eligen» y la pausa de lo que no se ve. */
(function () {
  'use strict';
  var q = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!quieto) q('.v1').forEach(function (v) { v.classList.add('fx'); });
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
  // Lo que no se ve no se anima: cada pieza con animación continua se pausa sola al salir de pantalla.
  // Se marca la pieza y no su sección: así el navegador no recalcula la sección entera al entrar o salir.
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('nover', !e.isIntersecting); }); }, { rootMargin: '120px 0px' });
    q('.tira, .vplay, .btn.cta, .pl-sug, .float').forEach(function (s) { io.observe(s); });
  }
})();
