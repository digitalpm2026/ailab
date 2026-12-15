(function () {
  'use strict';
  var q = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var one = function (s) { return document.querySelector(s); };
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var raiz = document.documentElement;

  /* ---------- Guía de Agus, menú y buscador: funcionan siempre ---------- */
  var ETAPAS = [
    ['inicio', 'Agus empieza a buscar'], ['incluye', 'Agus se fija en 12 cosas'], ['recorrido', 'Agus investiga sin avisarte'],
    ['contraste', 'Agus te compara'], ['decision', 'Agus está por decidir'], ['metodo', 'Así seguimos sus pasos'],
    ['entregables', 'Esto es lo que recibes'], ['preguntas', '¿Te queda alguna duda?'], ['formulario', '']
  ].map(function (e) { return { el: document.getElementById(e[0]), id: e[0], txt: e[1] }; }).filter(function (e) { return e.el; });
  var guia = document.createElement('button'), etapa = -1, cierra;
  guia.type = 'button'; guia.className = 'guia';
  guia.innerHTML = '<i aria-hidden="true"><svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20.5"/><circle cx="22" cy="22" r="20.5" pathLength="1"/></svg><b>A</b></i><u><span></span><em aria-hidden="true">↓</em></u>';
  document.body.appendChild(guia);
  var guiaTxt = guia.querySelector('span'), aro = guia.querySelectorAll('circle')[1];
  guia.addEventListener('click', function () {
    var s = ETAPAS[Math.min(etapa + 1, ETAPAS.length - 1)];
    if (s) s.el.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' });
  });
  var cabeza = one('.cabeza'), menu = q('.navl a'), alto = innerHeight, largo = 1;

  var campo = one('[data-industry]'), eco = one('.eco span'), busca = one('[data-query]');
  if (campo && eco && busca) {
    var pintaEco = function () { var v = campo.value.trim(); eco.textContent = v ? v.toLowerCase() + ' cerca de mí' : busca.textContent; };
    campo.addEventListener('input', pintaEco);
    new MutationObserver(function () { if (!campo.value.trim()) pintaEco(); }).observe(busca, { childList: true, characterData: true, subtree: true });
    pintaEco();
  }

  /* ---------- Medidas: se toman una vez y al cambiar el tamaño ---------- */
  var arriba = function (el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; };
  var capas = q('.bq').map(function (el) { return { el: el, z: +el.getAttribute('data-z') }; });
  var pasos = q('.enfoque > *').map(function (el) { return { el: el }; });
  var hojas = one('.hojas'), esc = one('.esc'), duo = q('#decision .duo > *'), hero = one('.hero');
  function medir() {
    alto = innerHeight; largo = Math.max(1, raiz.scrollHeight - alto);
    ETAPAS.forEach(function (e) { e.y = arriba(e.el); });
    pasos.forEach(function (p) { p.y = arriba(p.el) + p.el.offsetHeight / 2; });
    if (hojas) hojas._y = arriba(hojas) + hojas.offsetHeight / 2;
    if (duo[0]) duo._y = arriba(duo[0].parentNode);
    if (hero) hero._h = arriba(hero) + hero.offsetHeight;
  }

  /* ---------- Movimiento ---------- */
  var y = scrollY, yy = y, mx = 0, my = 0, sx = 0, sy = 0, vivo = false, video = document.getElementById('bienvenida');
  function estado() {
    var n = 0, linea = y + alto * 0.45;
    ETAPAS.forEach(function (e, i) { if (linea >= e.y) n = i; });
    if (y >= largo - 4) n = ETAPAS.length - 1;
    if (n !== etapa) {
      etapa = n; guiaTxt.textContent = ETAPAS[n].txt || guiaTxt.textContent;
      guia.setAttribute('aria-label', guiaTxt.textContent + '. Ir a la siguiente sección');
      guia.classList.add('abre'); clearTimeout(cierra); cierra = setTimeout(function () { guia.classList.remove('abre'); }, 3600);
      menu.forEach(function (a) { a.classList.toggle('aqui', a.getAttribute('href') === '#' + ETAPAS[n].id); });
    }
    guia.classList.toggle('sale', y > alto * 0.35 && ETAPAS[n].id !== 'formulario');
    var meta = ETAPAS[ETAPAS.length - 1].y || largo;
    aro.style.strokeDashoffset = 1 - clamp(y / Math.max(1, meta - alto * 0.4), 0, 1);
    if (cabeza) cabeza.classList.toggle('baja', y > 24);
  }
  function dibujar() {
    if (hero && yy < hero._h) {
      capas.forEach(function (c) { c.el.style.transform = 'translate3d(' + (-sx * 46 * c.z).toFixed(2) + 'px,' + (-sy * 30 * c.z + yy * (c.z < 1 ? 0.3 * (1 - c.z) : -0.28 * c.z)).toFixed(2) + 'px,0)'; });
      if (esc && fino) {
        var t = video && !video.paused ? 0 : 1;
        esc.style.transform = 'perspective(1300px) rotateY(' + (sx * 5 * t).toFixed(2) + 'deg) rotateX(' + (-sy * 4 * t).toFixed(2) + 'deg)';
      }
    }
    var centro = yy + alto * 0.52, mejor = null, md = 1e9;
    pasos.forEach(function (p) {
      var d = Math.abs(p.y - centro); if (d < md) { md = d; mejor = p; }
      var f = clamp((d / alto - 0.1) / 0.42, 0, 1);
      if (f === p.f) return; p.f = f;
      p.el.style.transform = 'scale(' + (1 - f * 0.1).toFixed(3) + ')';
      p.el.style.opacity = (1 - f * 0.62).toFixed(3);
      p.el.style.filter = f > 0.02 ? 'blur(' + (f * 5).toFixed(1) + 'px)' : 'none';
    });
    pasos.forEach(function (p) { p.el.classList.toggle('foco', p === mejor && md < alto * 0.3); });
    if (hojas) {
      var h = clamp((hojas._y - (yy + alto * 0.5)) / (alto * 0.6), 0, 1);
      hojas.style.transform = 'perspective(1400px) rotateX(' + (h * 22).toFixed(2) + 'deg) rotateY(' + (h * -18).toFixed(2) + 'deg) scale(' + (1 - h * 0.1).toFixed(3) + ')';
    }
    if (duo[1] && innerWidth > 860) {
      var k = clamp(1 - (yy + alto * 0.86 - duo._y) / (alto * 0.55), 0, 1);
      duo[0].style.transform = 'translateY(' + (k * 24).toFixed(1) + 'px) scale(' + (0.97 + k * 0.03).toFixed(3) + ')';
      duo[1].style.transform = 'translateY(' + (k * 110).toFixed(1) + 'px)';
    } else if (duo[1]) { duo[0].style.transform = duo[1].style.transform = ''; }
  }
  function ciclo() {
    yy += (y - yy) * 0.16; sx += (mx - sx) * 0.07; sy += (my - sy) * 0.07;
    if (Math.abs(y - yy) < 0.3) yy = y;
    dibujar();
    if (yy !== y || Math.abs(mx - sx) > 0.002 || Math.abs(my - sy) > 0.002) requestAnimationFrame(ciclo); else vivo = false;
  }
  function mover() { if (!vivo && !quieto) { vivo = true; requestAnimationFrame(ciclo); } }

  var pend = false;
  addEventListener('scroll', function () {
    y = scrollY; mover();
    if (!pend) { pend = true; requestAnimationFrame(function () { pend = false; estado(); }); }
  }, { passive: true });
  var remedir = function () { medir(); y = scrollY; estado(); mover(); };
  addEventListener('resize', remedir); addEventListener('load', remedir);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remedir);
  if ('ResizeObserver' in window) new ResizeObserver(remedir).observe(document.body);
  medir(); estado();
  if (quieto) return;

  raiz.classList.add('fx');
  if (fino) {
    addEventListener('pointermove', function (e) { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / alto * 2 - 1; if (y < (hero ? hero._h : 0)) mover(); }, { passive: true });
    q('.luz').forEach(function (c) {
      c.addEventListener('pointermove', function (e) {
        var b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height;
        c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', v * 100 + '%');
        c.style.transform = 'perspective(800px) rotateX(' + ((0.5 - v) * 7).toFixed(2) + 'deg) rotateY(' + ((x - 0.5) * 7).toFixed(2) + 'deg)';
      });
      c.addEventListener('pointerleave', function () { c.style.transform = ''; });
    });
    q('.btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.08).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.16).toFixed(1) + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* Solo se esconde lo que aún no se ha visto; así nada parpadea al cargar */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
        var el = e.target; io.unobserve(el); el.classList.add('ya');
        el.querySelectorAll('[data-cuenta]').forEach(contar);
        setTimeout(function () { el.classList.remove('rev', 'ya'); }, 1900);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    q('[data-rev]').forEach(function (g) {
      var hijos = g.getAttribute('data-rev') === 'hijos' ? Array.prototype.slice.call(g.children) : [g];
      hijos.forEach(function (el, i) {
        if (arriba(el) < scrollY + alto) return;
        el.style.setProperty('--i', hijos.length > 8 ? i % 4 : i); el.classList.add('rev'); io.observe(el);
      });
    });
  }
  function contar(el) {
    var fin = +el.getAttribute('data-cuenta'), t0 = performance.now();
    (function paso(t) { var k = clamp((t - t0) / 1300, 0, 1); el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(paso); })(t0);
  }
  mover();
})();
