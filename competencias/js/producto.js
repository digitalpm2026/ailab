/* El informe como producto 3D: está siempre a la vista, gira al bajar, se acomoda junto a cada sección,
   se abre en abanico en «Qué trae» y termina dentro de la tarjeta del formulario.
   Cada pose dice dónde está (un lugar marcado con .slot o un borde de la pantalla), cómo está girado,
   cuánto se abre y si proyecta sombra. Entre una pose y la siguiente todo se mezcla con suavidad. */
(function () {
  'use strict';
  var quieto = matchMedia('(prefers-reduced-motion: reduce)');
  if (quieto.matches || !('CSS' in window) || !CSS.supports('transform-style', 'preserve-3d')) return;
  var raiz = document.documentElement, W = 400, H = 225;
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var mezcla = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (t) { return t * t * (3 - 2 * t); };
  var one = function (s) { return document.querySelector(s); };

  /* ---------- El objeto ---------- */
  var hojas = ['diapo1', 'diapo2', 'diapo3', 'diapo4', 'diapo5', 'diapo6', 'diapo7'];
  var prod = document.createElement('div'); prod.id = 'prod'; prod.setAttribute('aria-hidden', 'true');
  prod.innerHTML = '<div class="obj"><div class="caja">' +
    '<div class="cara fr"><img src="img/informe/01.webp" alt="" decoding="async"><i class="brillo"></i><i class="canto-luz"></i></div>' +
    '<div class="cara tr"><div><img src="img/ailab-logo.png" alt=""><p>Estudio digital<br>de tu competencia</p></div></div>' +
    '<div class="canto d"></div><div class="canto i"></div><div class="canto a"></div><div class="canto b"></div>' +
    '</div>' + hojas.map(function (h) { return '<div class="hoja"><img src="img/' + h + '.webp" alt="" decoding="async"></div>'; }).join('') + '</div>';
  var sombra = document.createElement('div'); sombra.id = 'prod-sombra'; sombra.setAttribute('aria-hidden', 'true');
  document.body.appendChild(sombra); document.body.appendChild(prod);
  var obj = prod.querySelector('.obj'), caja = prod.querySelector('.caja'), fr = prod.querySelector('.fr');
  var cantos = { d: prod.querySelector('.canto.d'), i: prod.querySelector('.canto.i'), a: prod.querySelector('.canto.a'), b: prod.querySelector('.canto.b') };
  var hojaEls = Array.prototype.slice.call(prod.querySelectorAll('.hoja'));
  raiz.classList.add('p3d');

  /* ---------- Las poses ---------- */
  // donde: 'slot' sigue a un lugar de la página; 'der' / 'izq' lo deja de canto en el borde de la pantalla.
  // r: giro [x, y, z] en grados. El giro en y se acumula para que dé vueltas completas al bajar.
  var movil = function () { return innerWidth < 861; };
  var POSES = [
    { el: '[data-slot="hero"]', donde: 'slot', r: [10, -22, 0], suelo: 1 },
    { el: '#video', donde: 'der', r: [8, -440, -6], suelo: 0 },
    { el: '[data-slot="eligen"]', donde: 'slot', r: [8, -700, 0], suelo: 1 },
    { el: '#contraste', donde: 'izq', r: [8, -1000, 6], suelo: 0 },
    { el: '[data-slot="fan"]', donde: 'slot', r: [6, -1080, 0], abre: 1, suelo: 0 },
    { el: '#ejemplo', donde: 'der', r: [8, -1160, -6], suelo: 0 },
    { el: '[data-slot="como"]', donde: 'slot', r: [8, -1420, 0], suelo: 1 },
    { el: '#planes', donde: 'izq', r: [8, -1720, 6], suelo: 0 },
    { el: '[data-slot="faq"]', donde: 'slot', r: [8, -2140, 0], suelo: 1 },
    { el: '[data-slot="form"]', donde: 'slot', r: [8, -2538, 0], suelo: 1, fin: true }
  ].filter(function (p) { p.n = one(p.el); return p.n; });
  if (POSES.length < 2) return;

  var alto, ancho, maxY;
  function medir() {
    alto = innerHeight; ancho = raiz.clientWidth; maxY = Math.max(1, raiz.scrollHeight - alto);
    var y0 = scrollY, prev = -1;
    POSES.forEach(function (p, i) {
      var b = p.n.getBoundingClientRect();
      var k = i === 0 ? 0 : b.top + y0 + b.height / 2 - alto / 2;
      if (p.fin) k = Math.min(k, maxY);
      k = clamp(k, prev + 40, Infinity); p.k = k; prev = k;
    });
  }
  // Dónde y de qué tamaño va en la pantalla, para la pose p, en este momento
  function lugar(p) {
    if (p.donde === 'slot') {
      var b = p.n.getBoundingClientRect();
      var s = p.abre ? Math.min(1, ancho / 1500) * (movil() ? 1 : 1) : b.width / W;
      if (p.abre && movil()) s = Math.min(1, ancho / 1450);
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, s: s, o: 1 };
    }
    if (movil()) return { x: p.donde === 'der' ? ancho + 160 : -160, y: alto * 0.55, s: 0.35, o: 0 };
    var margen = Math.max(40, (ancho - 1200) / 2);
    return { x: p.donde === 'der' ? ancho - margen / 2 - 8 : margen / 2 + 8, y: alto * 0.52, s: 0.62, o: 1 };
  }

  /* ---------- Dibujo ---------- */
  var cur = null, mx = 0, my = 0, smx = 0, smy = 0, t0 = performance.now();
  function objetivo() {
    var y = clamp(scrollY, 0, maxY), i = 0;
    while (i < POSES.length - 1 && y >= POSES[i + 1].k) i++;
    var a = POSES[i], b = POSES[Math.min(i + 1, POSES.length - 1)];
    var u = a === b ? 0 : clamp((y - a.k) / (b.k - a.k), 0, 1);
    var t = suave(clamp((u - 0.22) / 0.56, 0, 1));
    var A = lugar(a), B = a === b ? A : lugar(b);
    var abreA = a.abre || 0, abreB = b.abre || 0;
    return {
      x: mezcla(A.x, B.x, t), y: mezcla(A.y, B.y, t), s: mezcla(A.s, B.s, t), o: mezcla(A.o, B.o, t),
      rx: mezcla(a.r[0], b.r[0], t), ry: mezcla(a.r[1], b.r[1], t), rz: mezcla(a.r[2], b.r[2], t),
      abre: mezcla(abreA, abreB, t), suelo: mezcla(a.suelo, b.suelo, t), quieto: (u < 0.22 || u > 0.78) ? 1 : 0
    };
  }
  function pintar(now) {
    var g = objetivo();
    if (!cur) cur = g;
    var f = 0.16;
    ['x', 'y', 's', 'o', 'rx', 'ry', 'rz', 'abre', 'suelo'].forEach(function (k) { cur[k] += (g[k] - cur[k]) * (k === 'x' || k === 'y' ? 0.22 : f); });
    smx += (mx - smx) * 0.06; smy += (my - smy) * 0.06;
    var tt = (now - t0) / 1000, flota = Math.sin(tt * 1.1) * 6 * cur.suelo, mece = Math.sin(tt * 0.7) * 3;
    var rx = cur.rx - smy * 6, ry = cur.ry + smx * 9 + mece, rz = cur.rz;
    prod.style.opacity = cur.o.toFixed(3);
    prod.style.transform = 'translate3d(' + (cur.x - W / 2).toFixed(1) + 'px,' + (cur.y - H / 2 + flota).toFixed(1) + 'px,0) scale(' + cur.s.toFixed(4) + ')';
    obj.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg)';
    // Luz: viene de arriba a la izquierda; cada cara se oscurece según cuánto se aleja de ella
    var R = Math.PI / 180, cy = Math.cos(ry * R), sy = Math.sin(ry * R), cx = Math.cos(rx * R);
    var luz = function (n) { return clamp(0.62 - n * 0.62, 0, 0.75).toFixed(3); };
    fr.style.setProperty('--o', luz(cy * cx));
    fr.style.setProperty('--bx', (50 + ((ry % 360) + 360) % 360 / 360 * 100 - 50) + '%');
    cantos.d.style.setProperty('--o', luz(-sy * 0.9 + 0.1));
    cantos.i.style.setProperty('--o', luz(sy * 0.9 + 0.1));
    cantos.a.style.setProperty('--o', luz(0.55 + Math.sin(rx * R) * 0.4));
    cantos.b.style.setProperty('--o', 0.6);
    // Abanico: la caja se desvanece y las hojas se reparten como en la sección original
    var ab = clamp(cur.abre, 0, 1);
    caja.style.opacity = (1 - clamp(ab * 1.6, 0, 1)).toFixed(3);
    hojaEls.forEach(function (h, k) {
      var n = k - 3;
      h.style.opacity = clamp(ab * 2, 0, 1).toFixed(3);
      h.style.transform = 'translate3d(' + (n * ab * 200) + 'px,' + (Math.abs(n) * ab * 14) + 'px,' + (ab * (80 - Math.abs(n) * 40) - k * 0.5) + 'px) rotateY(' + (n * ab * 9) + 'deg) rotateZ(' + (n * (1 - ab) * 2) + 'deg)';
    });
    // Sombra en el suelo: solo cuando el informe está apoyado en la página
    var so = clamp(cur.suelo, 0, 1) * cur.o * (1 - ab);
    sombra.style.opacity = (so * (0.9 - flota / 40)).toFixed(3);
    sombra.style.transform = 'translate3d(' + (cur.x - W / 2).toFixed(1) + 'px,' + (cur.y + H * cur.s * 0.56 - 30).toFixed(1) + 'px,0) scale(' + (cur.s * (1 - flota / 90)).toFixed(4) + ',' + cur.s.toFixed(4) + ')';
    requestAnimationFrame(pintar);
  }

  medir();
  addEventListener('resize', medir); addEventListener('load', medir);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(medir);
  if ('ResizeObserver' in window) new ResizeObserver(medir).observe(document.body);
  if (fino) addEventListener('pointermove', function (e) { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  quieto.addEventListener('change', function () { if (quieto.matches) { raiz.classList.remove('p3d'); prod.remove(); sombra.remove(); } });
  requestAnimationFrame(pintar);
})();
