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

  /* ---------- Móvil: las 12 áreas se abren al tocar y la barra de compra sale cuando no hay otro botón a la vista ---------- */
  var mas = one('.mas'), barra = one('.barra'), aLaVista = [];
  if (mas) mas.addEventListener('click', function () {
    one('.areas').classList.add('todas'); mas.setAttribute('aria-expanded', 'true'); mas.hidden = true;
    var a = q('.area')[4]; a.tabIndex = -1; a.focus({ preventScroll: true });
  });
  function pintaBarra() { if (barra) barra.classList.toggle('arriba-ya', y > 300 && !aLaVista.length && !(ETAPAS[etapa] && ETAPAS[etapa].id === 'formulario')); }
  if (barra && 'IntersectionObserver' in window) {
    var ib = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var i = aLaVista.indexOf(e.target); if (e.isIntersecting && i < 0) aLaVista.push(e.target); if (!e.isIntersecting && i >= 0) aLaVista.splice(i, 1); });
      pintaBarra();
    });
    q('.botones .btn,.compra .btn,#formulario').forEach(function (e) { ib.observe(e); });
  }

  /* ---------- Fondo claro u oscuro: se recuerda en este navegador ---------- */
  var tema = one('.tema');
  if (tema) {
    var claro = function () { return raiz.getAttribute('data-tema') === 'claro'; };
    var rotula = function () { tema.setAttribute('aria-label', claro() ? 'Cambiar a fondo oscuro' : 'Cambiar a fondo claro'); };
    var pone = function (c) {
      if (c) raiz.setAttribute('data-tema', 'claro'); else raiz.removeAttribute('data-tema');
      one('meta[name=theme-color]').content = c ? '#FFFFFF' : '#000000';
      try { localStorage.setItem('tema', c ? 'claro' : 'oscuro'); } catch (e) {}
      rotula();
    };
    tema.addEventListener('click', function () {
      var c = !claro();
      if (!document.startViewTransition || quieto) { pone(c); return; }
      var b = tema.getBoundingClientRect(), x = b.left + b.width / 2, v = b.top + b.height / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(v, innerHeight - v));
      document.startViewTransition(function () { pone(c); }).ready.then(function () {
        raiz.animate({ clipPath: ['circle(0 at ' + x + 'px ' + v + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + v + 'px)'] }, { duration: 650, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
      }).catch(function () {});
    });
    rotula();
  }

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
    c.addEventListener('animationend', function (e) { if (e.animationName === 'avanza' && auto) ir((n + 1) % f.length); });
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
    addEventListener('resize', function () { riel.scrollLeft = meta(n); });
    modo(!quieto);
    if ('IntersectionObserver' in window) {
      frenar('fuera', true);
      new IntersectionObserver(function (e) { var v = e[e.length - 1].isIntersecting; if (v && n < 0) marca(0); frenar('fuera', !v); }, { threshold: 0.45 }).observe(riel);
      if (quieto) marca(0);
    } else marca(0);
  })();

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
    if (barra) { barra.style.setProperty('--va', clamp(y / Math.max(1, meta - alto * 0.4), 0, 1).toFixed(3)); pintaBarra(); }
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
      duo[0].style.transform = 'translateY(' + (k * 24).toFixed(1) + 'px)';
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
    var gana = one('.gana');
    if (gana) {
      gana.closest('.lista').addEventListener('pointermove', function (e) {
        var b = gana.parentNode.getBoundingClientRect(), x = e.clientX - b.left, v = e.clientY - b.top;
        gana.parentNode.style.setProperty('--mx', x + 'px'); gana.parentNode.style.setProperty('--my', v + 'px');
        gana.style.transform = x > 0 && x < b.width && v > 0 && v < b.height ? 'perspective(1000px) rotateX(' + ((0.5 - v / b.height) * 9).toFixed(2) + 'deg) rotateY(' + ((x / b.width - 0.5) * 11).toFixed(2) + 'deg)' : '';
      });
      gana.closest('.lista').addEventListener('pointerleave', function () { gana.style.transform = ''; gana.parentNode.style.removeProperty('--mx'); gana.parentNode.style.removeProperty('--my'); });
    }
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
  var lista = one('.lista');
  if (lista) {
    if ('IntersectionObserver' in window) {
      var il = new IntersectionObserver(function (e) { var u = e[e.length - 1]; if (u.isIntersecting || u.boundingClientRect.top < 0) { il.disconnect(); lista.classList.add('audita'); } }, { threshold: 0.5 });
      il.observe(lista.querySelector('table'));
    } else lista.classList.add('audita');
  }
  function contar(el) {
    var fin = +el.getAttribute('data-cuenta'), t0 = performance.now();
    (function paso(t) { var k = clamp((t - t0) / 1300, 0, 1); el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(paso); })(t0);
  }
  mover();
})();
