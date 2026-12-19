/* El informe como producto 3D: acompaña el recorrido y aterriza en el formulario.
   Vive dentro de la página (no fijo a la pantalla): cuando está apoyado en un lugar se desplaza junto con
   el contenido, sin desfase. Solo trabaja mientras algo cambia; quieto, no gasta nada.
   Cada pose dice dónde está (un .slot de la página o un borde de la pantalla), cómo está girado
   y si proyecta sombra. */
(function () {
  'use strict';
  var quieto = matchMedia('(prefers-reduced-motion: reduce)');
  if (quieto.matches || !('CSS' in window) || !CSS.supports('transform-style', 'preserve-3d')) return;
  var raiz = document.documentElement, W = 400, H = 225;
  // En computadora la página va al 80 % (zoom en #raiz). El informe vive dentro de esa hoja y todo se mide
  // en sus propias unidades: las medidas de la pantalla (alto, scroll) se dividen para el zoom «z».
  var hojaP = document.getElementById('raiz') || document.body, z = 1;
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var mezcla = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (t) { return t * t * (3 - 2 * t); };
  var paso = function (a, b, x) { return suave(clamp((x - a) / (b - a), 0, 1)); };
  var one = function (s) { return document.querySelector(s); };

  /* ---------- El objeto ---------- */
  // Cada imagen viene en dos tamaños: el navegador baja el que hace falta para esa pantalla (menos memoria en celular)
  var img = function (n, tam) { return '<img src="img/' + n + '-960.webp" srcset="img/' + n + '-960.webp 960w, img/' + n + '.webp 1600w" sizes="' + tam + '" alt="" decoding="async">'; };
  var prod = document.createElement('div'); prod.id = 'prod'; prod.setAttribute('aria-hidden', 'true');
  // Un folleto: tapa blanda apenas levantada, primera hoja que se asoma, canto de papel y doblez con dos grapas
  prod.innerHTML = '<div class="rebote"><div class="flota"><div class="obj"><div class="caja">' +
    '<div class="lomo"><i></i><i></i><span class="som"></span></div>' +
    '<div class="canto d"><span class="som"></span></div><div class="canto a"><span class="som"></span></div><div class="canto b"><span class="som"></span></div>' +
    '<div class="cara tr"><div><img src="img/ailab-logo.png" alt=""><p>Estudio digital<br>de tu competencia</p></div><span class="som"></span></div>' +
    '<div class="interior b"></div><div class="interior"><img src="img/esencial/02-960.webp" alt="" decoding="async"></div>' +
    '<div class="cara fr">' + img('esencial/01', '(max-width: 860px) 80vw, 560px') + '<i class="brillo"></i><i class="canto-luz"></i><i class="rayo"></i><span class="som"></span></div>' +
    '</div>' +
    '</div></div></div>';
  // La esfera de luz en la que se recoge cuando va a los costados
  var orbe = document.createElement('div'); orbe.id = 'prod-orbe'; orbe.setAttribute('aria-hidden', 'true'); orbe.innerHTML = '<b></b><div class="flo"><u></u><i></i></div>';
  var sombra = document.createElement('div'); sombra.id = 'prod-sombra'; sombra.setAttribute('aria-hidden', 'true'); sombra.innerHTML = '<i></i>';
  hojaP.appendChild(sombra); hojaP.appendChild(orbe); hojaP.appendChild(prod);
  var rebote = prod.querySelector('.rebote'), obj = prod.querySelector('.obj'), caja = prod.querySelector('.caja'), fr = prod.querySelector('.fr');
  var destello = orbe.querySelector('b'), brillo = fr.querySelector('.brillo');
  // Las sombras de cada cara: frente, atrás, canto derecho, doblez y canto de arriba
  var som = { f: fr.querySelector('.som'), t: prod.querySelector('.tr .som'), d: prod.querySelector('.canto.d .som'), i: prod.querySelector('.lomo .som'), a: prod.querySelector('.canto.a .som') };
  raiz.classList.add('p3d');

  /* ---------- Las poses: dos vueltas completas (al salir del video y al aterrizar). A los costados se recoge
     en una esfera de luz (orbe) y vuelve a ser folleto al ir a su siguiente lugar ---------- */
  var POSES = [
    { el: '[data-slot="hero"]', donde: 'slot', r: [10, -22, 0], suelo: 1 },
    { el: '#video', donde: 'der', r: [9, -200, 0], suelo: 0, orbe: 1 },
    { el: '#logras', donde: 'der', r: [9, -300, 0], suelo: 0, orbe: 1 },
    { el: '[data-slot="ejemplo"]', donde: 'slot', r: [8, -382, 0], suelo: 1 },
    { el: '[data-slot="eligen"]', donde: 'slot', r: [8, -340, 0], suelo: 1 },
    { el: '#planes', donde: 'izq', r: [9, -326, 0], suelo: 0, orbe: 1 },
    { el: '[data-slot="como"]', donde: 'slot', r: [8, -340, 0], suelo: 1 },
    { el: '[data-slot="form"]', donde: 'slot', r: [8, -728, 0], suelo: 1, fin: true }
  ].filter(function (p) { p.n = one(p.el); return p.n; });
  if (POSES.length < 2) return;
  var FIN = POSES[POSES.length - 1];

  var alto, ancho, maxY, margen, SY = 0, VW = 1, VH = 1;   // SY, VW, VH: scroll y pantalla, leídos fuera del cuadro de dibujo
  var movil = function () { return ancho * z < 861; };
  var pos = function (e) { var x = 0, y = 0; while (e && e !== hojaP) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y }; };
  function medir() {
    z = parseFloat(getComputedStyle(hojaP).zoom) || 1; SY = scrollY; VW = innerWidth; VH = innerHeight;
    alto = innerHeight / z; ancho = raiz.clientWidth / z; maxY = Math.max(1, (raiz.scrollHeight - innerHeight) / z); margen = (ancho - 1200) / 2;
    var prev = -1;
    POSES.forEach(function (p, i) {
      // Posición en la página sin contar transformaciones (las que usan las animaciones de entrada)
      var o = pos(p.n);
      p.d = { x: o.x + p.n.offsetWidth / 2, y: o.y + p.n.offsetHeight / 2, w: p.n.offsetWidth };
      if (p.donde !== 'slot') {
        // Espacio libre a cada lado del contenido de esa sección
        var l = ancho, rr = 0;
        Array.prototype.forEach.call(p.n.children, function (h) { var w = h.offsetWidth; if (w) { var bx = pos(h).x; l = Math.min(l, bx); rr = Math.max(rr, bx + w); } });
        p.libreI = l; p.libreD = ancho - rr;
      }
      var k = i === 0 ? 0 : p.d.y - alto / 2;
      if (p.fin) k = Math.min(k, maxY);
      k = clamp(k, prev + 40, Infinity); p.k = k; prev = k;
    });
  }
  // Dónde va, en coordenadas de la página, para la pose p
  function lugar(p, y) {
    if (p.donde === 'slot') {
      return { x: p.d.x, y: p.d.y, s: p.d.w / W, o: 1 };
    }
    // A los costados es una esfera de luz: va en el margen libre, cerca del contenido; sin margen
    // (pantallas chicas y celular) se asoma por el borde. El folleto se encoge hasta perderse en ella.
    var der = p.donde === 'der', hueco = der ? p.libreD : p.libreI, d = !movil() && hueco >= 90 ? Math.min(hueco / 2, 130) : -hueco + 15;
    return { x: der ? ancho - hueco + d : hueco - d, y: y + alto * 0.52, s: 0.1, o: 1 };
  }

  /* ---------- Estado ---------- */
  var cur = null, mx = 0, my = 0, smx = 0, smy = 0, giro = 0, giroT = 0, video = false, llego = false, corre = false;
  function objetivo() {
    var y = SY / z, yy = clamp(y, 0, maxY), i = 0;
    while (i < POSES.length - 1 && yy >= POSES[i + 1].k) i++;
    var a = POSES[i], b = POSES[Math.min(i + 1, POSES.length - 1)];
    var u = a === b ? 0 : clamp((yy - a.k) / (b.k - a.k), 0, 1);
    var t = suave(clamp((u - 0.22) / 0.56, 0, 1));
    var A = lugar(a, y), B = a === b ? A : lugar(b, y);
    return {
      x: mezcla(A.x, B.x, t), y: mezcla(A.y, B.y, t), s: mezcla(A.s, B.s, t), o: mezcla(A.o, B.o, t) * (video ? 0 : 1),
      rx: mezcla(a.r[0], b.r[0], t), ry: mezcla(a.r[1], b.r[1], t), rz: mezcla(a.r[2], b.r[2], t),
      suelo: mezcla(a.suelo, b.suelo, t), orbe: mezcla(a.orbe || 0, b.orbe || 0, t)
    };
  }
  function pintar() {
    var g = objetivo(), mueve = false;
    if (!cur) cur = JSON.parse(JSON.stringify(g));
    // Lugar y tamaño siguen al scroll sin retraso; el giro tiene inercia y un tope de velocidad
    cur.x = g.x; cur.y = g.y; cur.s = g.s; cur.orbe = g.orbe;
    ['o', 'rx', 'ry', 'rz', 'suelo'].forEach(function (k) {
      var d = g[k] - cur[k], tope = k === 'ry' || k === 'rx' || k === 'rz' ? 6 : 1;
      if (Math.abs(d) < (tope > 1 ? 0.05 : 0.002)) { cur[k] = g[k]; return; }
      cur[k] += clamp(d * 0.18, -tope, tope); mueve = true;
    });
    var dg = giroT - giro; if (Math.abs(dg) > 0.1) { giro += clamp(dg * 0.09, -9, 9); mueve = true; } else giro = giroT;
    var dmx = mx - smx, dmy = my - smy;
    if (Math.abs(dmx) + Math.abs(dmy) > 0.002) { smx += dmx * 0.08; smy += dmy * 0.08; mueve = true; }
    var rx = cur.rx - smy * 6, ry = cur.ry + giro + smx * 9, rz = cur.rz;
    // Oculto y sin nada que mostrar: no se toca la página
    if (cur.o < 0.01 && g.o < 0.01 && prod.style.visibility === 'hidden') { llegada(); return mueve; }
    dibujar(rx, ry, rz);
    llegada();
    return mueve;
  }
  // Cada parte se redibuja solo si cambió: lugar, giro (con su luz) y sombra
  var U = {};
  function cambio(k, v) { if (U[k] === v) return false; U[k] = v; return true; }
  function dibujar(rx, ry, rz) {
    var e = clamp(cur.orbe, 0, 1), so = clamp(cur.suelo, 0, 1) * cur.o * (1 - e);
    // De folleto a esfera: el folleto se apaga mientras se encoge y la esfera se enciende en su lugar
    var of = cur.o * (1 - paso(0.4, 0.78, e)), oo = cur.o * paso(0.28, 0.66, e);
    var lugarTxt = 'translate3d(' + (cur.x - W / 2).toFixed(1) + 'px,' + (cur.y - H / 2).toFixed(1) + 'px,0) scale(' + cur.s.toFixed(4) + ')';
    if (cambio('o', of.toFixed(3))) { prod.style.opacity = U.o; prod.style.visibility = of < 0.01 ? 'hidden' : ''; if (cambio('pq', of < 0.01)) prod.classList.toggle('quieto', U.pq); }
    if (cambio('orbe', oo.toFixed(3) + '|' + e.toFixed(3) + '|' + cur.x.toFixed(1) + '|' + cur.y.toFixed(1))) {
      orbe.style.opacity = oo.toFixed(3); orbe.style.visibility = oo < 0.01 ? 'hidden' : ''; if (cambio('oq', oo < 0.01)) orbe.classList.toggle('quieto', U.oq);
      orbe.style.transform = 'translate3d(' + cur.x.toFixed(1) + 'px,' + cur.y.toFixed(1) + 'px,0) scale(' + (mezcla(0.3, 1, paso(0.28, 0.9, e)) * (movil() ? 0.72 : 1)).toFixed(3) + ')';
      destello.style.opacity = (Math.sin(Math.PI * e) * 0.9).toFixed(3);
    }
    if (cambio('lugar', lugarTxt)) prod.style.transform = lugarTxt;
    if (cambio('sombra', lugarTxt + so.toFixed(3))) {
      sombra.style.opacity = so.toFixed(3); if (cambio('sq', so < 0.01)) sombra.classList.toggle('quieto', U.sq);
      sombra.style.transform = 'translate3d(' + (cur.x - W / 2).toFixed(1) + 'px,' + (cur.y + H * cur.s * 0.56 - 30).toFixed(1) + 'px,0) scale(' + cur.s.toFixed(4) + ')';
    }
    if (of < 0.01) return;   // hecho esfera: no hace falta girar ni iluminar el folleto
    var giroTxt = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg)';
    if (!cambio('giro', giroTxt)) return;
    obj.style.transform = giroTxt;
    // Luz desde arriba a la izquierda: cada cara se oscurece según cuánto se aleja
    var R = Math.PI / 180, cy = Math.cos(ry * R), sy = Math.sin(ry * R), cx = Math.cos(rx * R);
    var luz = function (n) { return clamp(0.62 - n * 0.62, 0, 0.75).toFixed(3); };
    sombrea('f', luz(cy * cx)); sombrea('t', luz(-cy * cx));
    sombrea('d', luz(-sy * 0.9 + 0.1)); sombrea('i', luz(sy * 0.9 + 0.1));
    sombrea('a', luz(0.55 + Math.sin(rx * R) * 0.4));
    // El reflejo del papel se desplaza con el giro
    if (cambio('bx', (((ry % 360) + 360) % 360 / 3.6).toFixed(1))) brillo.style.backgroundPosition = U.bx + '% 45%';
  }
  function sombrea(k, v) { if (cambio('s' + k, v)) som[k].style.opacity = v; }
  // Al llegar al formulario: se asienta con un rebote y la tarjeta se ilumina
  var tarjeta = one('.tarjeta-form');
  function llegada() {
    var y = SY / z, cerca = y >= FIN.k - 60 && Math.abs(cur.ry - FIN.r[1]) < 40;
    if (cerca && !llego) {
      llego = true;
      rebote.classList.remove('cae'); void rebote.offsetWidth; rebote.classList.add('cae');
      if (tarjeta) { tarjeta.classList.remove('llego'); void tarjeta.offsetWidth; tarjeta.classList.add('llego'); }
    } else if (!cerca && llego && y < FIN.k - 400) llego = false;
  }

  function cuadro() { corre = pintar(); if (corre) requestAnimationFrame(cuadro); }
  function mover() { if (corre) return; corre = true; requestAnimationFrame(cuadro); }
  function remedir() { medir(); mover(); }

  medir(); pintar();

  /* ---------- Entrada: al abrir la página el folleto llega girando, se asienta con un rebote, suelta un
     destello rosado y una luz le cruza la portada. Solo si la página abre arriba; espera a que cargue la portada. ---------- */
  (function () {
    var hero = POSES[0], tapa = fr.querySelector('img'), hecho = false;
    if (hero.donde !== 'slot' || SY > 80) return;
    var luzE = document.createElement('div'); luzE.id = 'prod-luz'; luzE.setAttribute('aria-hidden', 'true'); luzE.innerHTML = '<i></i><b></b>';
    prod.classList.add('espera'); sombra.classList.add('espera');
    var ir = function () {
      if (hecho) return; hecho = true;
      prod.classList.remove('espera'); sombra.classList.remove('espera');
      if (SY > 80) return;
      hero.n.appendChild(luzE);
      cur.o = 0; U.o = null; giro = -340;
      prod.classList.add('entra'); mover();
      setTimeout(function () { prod.classList.remove('entra'); luzE.remove(); }, 2800);
    };
    if (tapa && !tapa.complete) { tapa.addEventListener('load', ir); tapa.addEventListener('error', ir); setTimeout(ir, 1200); }
    else ir();
  })();
  addEventListener('scroll', function () { SY = scrollY; mover(); }, { passive: true });
  addEventListener('resize', remedir); addEventListener('load', remedir);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remedir);
  if ('ResizeObserver' in window) new ResizeObserver(remedir).observe(document.body);
  if (fino) addEventListener('pointermove', function (e) { mx = e.clientX / VW * 2 - 1; my = e.clientY / VH * 2 - 1; mover(); }, { passive: true });

  // Mientras se reproduce el video, el informe se aparta
  var v = document.getElementById('bienvenida');
  if (v) {
    v.addEventListener('play', function () { video = true; mover(); });
    ['pause', 'ended'].forEach(function (e) { v.addEventListener(e, function () { video = false; mover(); }); });
  }
  // Al elegir un plan: la esfera late (o el folleto da una vuelta, si está a la vista)
  document.addEventListener('plan', function (e) {
    if (!e.detail) return;
    orbe.classList.remove('pulso'); void orbe.offsetWidth; orbe.classList.add('pulso');
    giroT += 360; mover();
  });
  // Al enviar: una vuelta de celebración
  document.addEventListener('enviado', function () { giroT -= 360; mover(); });
  quieto.addEventListener('change', function () { if (quieto.matches) { raiz.classList.remove('p3d'); prod.remove(); sombra.remove(); orbe.remove(); } });
})();
