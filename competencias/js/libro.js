/* Informe de ejemplo como un libro: cada página se pasa con una hoja que se levanta, se curva y cae,
   y suena a papel. La hoja se puede agarrar con el mouse o el dedo y girarla a mano: sigue al puntero
   y, al soltarla, termina de pasar o vuelve a su lugar. También se pasa con las flechas, el teclado
   o un clic en la mitad derecha o izquierda. Con «reducir movimiento» la página cambia sin animación.
   El sonido se fabrica en el navegador (no hay archivo de audio) y se puede apagar con el botón. */
(function () {
  'use strict';
  var libro = document.querySelector('.libro'); if (!libro) return;
  var one = function (s) { return document.querySelector(s); };
  var pags = Array.prototype.slice.call(libro.querySelectorAll('.lb-p')), N = pags.length;
  var sombra = libro.querySelector('.lb-sombra');
  var elN = one('.ej-n'), elT = one('.ej-t'), av = one('.ej-av i'), son = one('.ej-son');
  var bs = Array.prototype.slice.call(document.querySelectorAll('.ej-b[data-d]'));
  var quieto = matchMedia('(prefers-reduced-motion: reduce)');
  var puede = 'animate' in document.documentElement && window.CSS && CSS.supports('transform-style', 'preserve-3d');
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var TIRAS = 8, DUR = 900, n = 0, ocupado = false, pendiente = 0;

  /* ---------- Estado visible ---------- */
  function marca() {
    if (elN) elN.textContent = (n + 1) + ' / ' + N;
    if (elT) elT.textContent = pags[n].alt.replace(/^Página \d+: /, '');
    if (av) av.style.transform = 'scaleX(' + (n + 1) / N + ')';
    bs.forEach(function (b) { var d = +b.getAttribute('data-d'); b.disabled = d < 0 ? n === 0 : n === N - 1; });
    // Las páginas vecinas se cargan antes de que hagan falta
    [n - 1, n + 1, n + 2].forEach(function (k) { if (pags[k]) pags[k].loading = 'eager'; });
  }
  function ver(i) { pags.forEach(function (p, k) { p.classList.toggle('on', k === i); }); }
  function lista(img) {
    img.loading = 'eager';
    if (img.complete && img.naturalWidth) return Promise.resolve();
    return new Promise(function (ok) { img.addEventListener('load', ok, { once: true }); img.addEventListener('error', ok, { once: true }); setTimeout(ok, 2500); });
  }

  /* ---------- La hoja que se pasa: tiras encadenadas que se curvan ---------- */
  function hoja(src) {
    var h = document.createElement('div'); h.className = 'lb-hoja'; h.setAttribute('aria-hidden', 'true');
    var padre = h, tiras = [];
    for (var k = 0; k < TIRAS; k++) {
      var t = document.createElement('div'); t.className = 'lb-t';
      if (k === 0) t.style.width = (100 / TIRAS) + '%';
      var f = document.createElement('i'); f.className = 'lb-f';
      f.style.backgroundImage = 'url("' + src + '")';
      f.style.backgroundSize = (TIRAS * 100) + '% 100%';
      f.style.backgroundPosition = (k / (TIRAS - 1) * 100) + '% 0';
      var luz = document.createElement('b'); f.appendChild(luz);
      var d = document.createElement('i'); d.className = 'lb-d';
      if (k === 0) { f.style.borderRadius = '5px 0 0 5px'; }
      if (k === TIRAS - 1) { f.style.borderRadius = '0 12px 12px 0'; f.style.width = '100%'; d.style.borderRadius = '12px 0 0 12px'; d.style.width = '100%'; }
      t.appendChild(f); t.appendChild(d); padre.appendChild(t); padre = t; tiras.push({ t: t, luz: luz });
    }
    h._tiras = tiras; return h;
  }
  // Hacia adelante: la hoja sale de la derecha y cae a la izquierda. Hacia atrás, el mismo movimiento al revés.
  // Devuelve todas las animaciones (la primera es el giro de la hoja); con easing «linear» se pueden llevar a mano.
  function animar(h, atras, dur, easing) {
    var op = { duration: dur, easing: easing || 'cubic-bezier(.4,.04,.4,1)', fill: 'both', direction: atras ? 'reverse' : 'normal' };
    var L = [];
    h._tiras.forEach(function (x, k) {
      if (k === 0) {
        // Primero se levanta la punta; el lomo gira después, hasta quedar de canto y perderse en el lomo
        L.push(x.t.animate([{ transform: 'rotateY(0deg)', offset: 0 }, { transform: 'rotateY(-3deg)', offset: 0.14 }, { transform: 'rotateY(-34deg)', offset: 0.46 }, { transform: 'rotateY(-70deg)', offset: 0.76 }, { transform: 'rotateY(-96deg)', offset: 1 }], op));
      } else {
        var c = 6 + k * 1.8;   // la hoja se curva más hacia la punta
        L.push(        x.t.animate([{ transform: 'rotateY(0deg)', offset: 0 }, { transform: 'rotateY(' + (-c) + 'deg)', offset: 0.22 }, { transform: 'rotateY(' + (-c * 0.5) + 'deg)', offset: 0.5 }, { transform: 'rotateY(' + (-c * 0.18) + 'deg)', offset: 0.8 }, { transform: 'rotateY(0deg)', offset: 1 }], op));
      }
      // Cada tira se oscurece según cuánto se aleja de la luz
      L.push(      x.luz.animate([{ opacity: 0, offset: 0 }, { opacity: 0.06 + k * 0.035, offset: 0.35 }, { opacity: 0.2 + k * 0.03, offset: 0.7 }, { opacity: 0.6, offset: 1 }], op));
    });
    // Al quedar de canto, la hoja se funde con el lomo
    L.push(    h.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.86 }, { opacity: 0, offset: 1 }], op));
    // Sombra de la hoja sobre la página que queda debajo
    if (sombra) L.push(sombra.animate([{ opacity: 0, transform: 'scaleX(1)', offset: 0 }, { opacity: 0.7, transform: 'scaleX(.98)', offset: 0.28 }, { opacity: 0.6, transform: 'scaleX(.6)', offset: 0.62 }, { opacity: 0.25, transform: 'scaleX(.18)', offset: 0.9 }, { opacity: 0, transform: 'scaleX(.05)', offset: 1 }], op));
    return L;
  }

  function ir(d, rapido) {
    var a = n + d; if (a < 0 || a >= N) return;
    if (ocupado) { pendiente = d; return; }
    suena(d < 0);
    if (quieto.matches || !puede) { n = a; ver(n); marca(); return; }
    ocupado = true;
    var desde = n, dur = rapido ? DUR * 0.7 : DUR;
    n = a; marca();
    lista(pags[a]).then(function () {
      var atras = d < 0, cara = atras ? pags[a] : pags[desde];
      var h = hoja(cara.currentSrc || cara.src);
      // Hacia atrás la hoja empieza ya pasada (fuera de vista) y vuelve a cubrir la página
      if (atras) h.style.visibility = 'hidden';
      libro.appendChild(h);
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        if (!atras) ver(a);             // debajo queda la página siguiente
        var listo = animar(h, atras, dur)[0].finished;
        h.style.visibility = '';
        var cerrar = function () {
          if (atras) ver(a);
          h.remove(); ocupado = false;
          if (pendiente) { var p = pendiente; pendiente = 0; ir(p, true); }
        };
        listo.then(cerrar, cerrar);
      }); });
    });
  }

  /* ---------- Sonido de hoja: ruido con textura de papel, hecho en el navegador ---------- */
  var ctx = null, ruido = null, mudo = false;
  try { mudo = localStorage.getItem('libro-sonido') === '0'; } catch (e) {}
  function audio() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    var sr = ctx.sampleRate, L = Math.floor(sr * 0.9), buf = ctx.createBuffer(1, L, sr), d = buf.getChannelData(0), g = 0.3, meta = 0.3;
    for (var i = 0; i < L; i++) {
      if (i % 70 === 0) meta = Math.random();          // crujido irregular
      g += (meta - g) * 0.08;
      d[i] = (Math.random() * 2 - 1) * (0.22 + 1.2 * g * g);
    }
    ruido = buf; return ctx;
  }
  function suena(atras) {
    if (mudo) return;
    var c = audio(); if (!c) return;
    if (c.state === 'suspended' && c.resume) c.resume();
    var t = c.currentTime + 0.02, D = 0.56, v = 0.85 + Math.random() * 0.3;
    // El roce de la hoja al levantarse y cruzar
    var s = c.createBufferSource(); s.buffer = ruido; s.playbackRate.value = v;
    var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.65;
    bp.frequency.setValueAtTime(atras ? 3000 : 1300, t);
    bp.frequency.exponentialRampToValueAtTime(atras ? 1500 : 3800, t + D * 0.75);
    var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.24);
    g.gain.exponentialRampToValueAtTime(0.46, t + 0.38);
    g.gain.exponentialRampToValueAtTime(0.0001, t + D);
    s.connect(bp); bp.connect(hp); hp.connect(g); g.connect(c.destination);
    s.start(t, Math.random() * 0.2, D + 0.05);
    // El golpe suave cuando la hoja cae sobre las demás
    var s2 = c.createBufferSource(); s2.buffer = ruido;
    var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    var g2 = c.createGain(), t2 = t + D * 0.9;
    g2.gain.setValueAtTime(0.0001, t2);
    g2.gain.exponentialRampToValueAtTime(0.7, t2 + 0.012);
    g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.1);
    s2.connect(lp); lp.connect(g2); g2.connect(c.destination);
    s2.start(t2, 0.3, 0.13);
  }
  window.__sonidoHoja = suena;   // para probarlo desde la consola
  function pintaSon() { if (son) son.setAttribute('aria-pressed', mudo ? 'false' : 'true'); }
  if (son) son.addEventListener('click', function () {
    mudo = !mudo; pintaSon();
    try { localStorage.setItem('libro-sonido', mudo ? '0' : '1'); } catch (e) {}
    if (!mudo) suena(false);
  });

  /* ---------- Cómo se pasa ---------- */
  bs.forEach(function (b) { b.addEventListener('click', function () { ir(+b.getAttribute('data-d')); }); });
  libro.addEventListener('keydown', function (e) {
    var d = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
    if (d) { e.preventDefault(); ir(d); }
  });

  /* ---------- Agarrar la hoja y girarla a mano ----------
     Una «sesión» es una hoja a medio pasar: t va de 0 (sin pasar) a 1 (pasada) y persigue a «meta».
     Al arrastrar, meta sale del puntero: el punto agarrado de la hoja sigue al mouse o al dedo. */
  var KF = [[0, 0], [0.14, 3], [0.46, 34], [0.76, 70], [1, 96]];   // giro de la hoja (grados) en cada momento
  function tDe(g) {
    g = clamp(g, 0, 96);
    for (var i = 1; i < KF.length; i++) if (g <= KF[i][1]) return KF[i - 1][0] + (g - KF[i - 1][1]) / (KF[i][1] - KF[i - 1][1]) * (KF[i][0] - KF[i - 1][0]);
    return 1;
  }
  var tDeU = function (u) { return tDe(Math.acos(clamp(u, -0.12, 1)) * 180 / Math.PI); };
  var S = null, rafS = 0, P = null;
  function abre(d, modo) {
    var a = n + d; if (a < 0 || a >= N || ocupado || S || quieto.matches || !puede) return null;
    ocupado = true;
    var cara = d > 0 ? pags[n] : pags[a];
    var h = hoja(cara.currentSrc || cara.src); h.style.visibility = 'hidden'; libro.appendChild(h);
    var s = { d: d, a: a, h: h, L: animar(h, false, DUR, 'linear'), t: d > 0 ? 0 : 1, modo: modo, u0: 1 };
    s.meta = s.t;
    s.L.forEach(function (x) { x.pause(); x.currentTime = s.t * DUR; });
    pags[a].loading = 'eager';
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (S !== s) return;
      if (d > 0) ver(a);            // debajo queda la página siguiente
      h.style.visibility = '';
    }); });
    S = s; return s;
  }
  function cierra(s) {
    var hecho = s.d > 0 ? s.t >= 1 : s.t <= 0;
    if (hecho) n = s.a;
    ver(n); marca();
    s.L.forEach(function (x) { x.cancel(); }); s.h.remove();
    S = null; ocupado = false; libro.classList.remove('lb-arr');
    if (pendiente) { var p = pendiente; pendiente = 0; ir(p, true); }
  }
  function sigue() { if (!rafS && S) rafS = requestAnimationFrame(cuadro); }
  function cuadro() {
    rafS = 0; var s = S; if (!s) return;
    var d = s.meta - s.t, m = Math.abs(d);
    // Arrastrando sigue al puntero casi al instante; al soltar termina con calma
    var k = s.modo === 'arrastra' ? 0.45 : 0.17, min = s.modo === 'arrastra' ? 0.004 : s.modo === 'suelta' ? 0.014 : 0.006;
    var paso = Math.min(m, Math.max(min, Math.min(m * k, s.modo === 'arrastra' ? 0.22 : 0.06)));
    s.t = m < 0.002 ? s.meta : s.t + (d > 0 ? paso : -paso);
    s.L.forEach(function (x) { x.currentTime = s.t * DUR; });
    if (s.t === s.meta) { if (s.modo === 'suelta') cierra(s); return; }
    sigue();
  }
  function suelta(s, pasa) {
    s.modo = 'suelta'; s.meta = (s.d > 0) === pasa ? 1 : 0;
    if (pasa) suena(s.d < 0);
    sigue();
  }
  var uDe = function (e, r) { return (e.clientX - r.left) / r.width; };
  libro.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    var r = libro.getBoundingClientRect();
    P = { id: e.pointerId, x: e.clientX, y: e.clientY, r: r, lx: e.clientX, lt: e.timeStamp, v: 0, arr: false };
    // Si la punta ya estaba asomada, se agarra de una vez
    if (S && S.modo === 'asoma') { S.modo = 'arrastra'; S.u0 = Math.max(uDe(e, r), 0.3); P.arr = true; P.asomo = true; libro.classList.add('lb-arr'); try { libro.setPointerCapture(e.pointerId); } catch (x) {} }
  });
  libro.addEventListener('pointermove', function (e) {
    if (!P) {
      // Con mouse: al acercarse al borde derecho, la punta de la hoja se levanta para invitar a agarrarla
      if (!fino || e.pointerType !== 'mouse') return;
      var zona = uDe(e, libro.getBoundingClientRect()) > 0.84 && n < N - 1;
      if (zona && !S) { var s0 = abre(1, 'asoma'); if (s0) { s0.meta = 0.12; sigue(); } }
      else if (S && S.modo === 'asoma') { S.meta = zona ? 0.12 : 0; if (!zona) S.modo = 'suelta'; sigue(); }
      else if (zona && S && S.modo === 'suelta' && S.d > 0 && S.meta === 0 && !S.firme) { S.modo = 'asoma'; S.meta = 0.12; sigue(); }
      return;
    }
    if (P.id !== e.pointerId) return;
    var dx = e.clientX - P.x, dy = e.clientY - P.y, u = uDe(e, P.r);
    if (!P.arr) {
      if (P.no || Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      var s = abre(dx < 0 ? 1 : -1, 'arrastra');
      if (!s) { P.no = true; return; }
      s.u0 = Math.max((P.x - P.r.left) / P.r.width, 0.3);
      P.arr = true; libro.classList.add('lb-arr');
      try { libro.setPointerCapture(e.pointerId); } catch (x) {}
    }
    if (!S || S.modo !== 'arrastra') return;
    P.v = (e.clientX - P.lx) / Math.max(1, e.timeStamp - P.lt); P.lx = e.clientX; P.lt = e.timeStamp;
    S.meta = tDeU(S.d > 0 ? u / S.u0 : u);
    sigue();
  });
  function alza(e, cancela) {
    if (!P || P.id !== e.pointerId) return;
    var p = P, dx = e.clientX - p.x, dy = e.clientY - p.y, u = uDe(e, p.r); P = null;
    var toque = !cancela && Math.abs(dx) < 8 && Math.abs(dy) < 8;
    if (p.arr && S && S.modo === 'arrastra') {
      // Pasa si se soltó más allá de la mitad, con un impulso, o si fue un clic sobre la punta asomada
      var pasa = !cancela && (toque ? !!p.asomo : S.d > 0 ? (u / S.u0 < 0.6 || p.v < -0.45) : (u > 0.4 || p.v > 0.45));
      S.firme = true; suelta(S, pasa); return;
    }
    if (toque && !p.no) ir(u > 0.5 ? 1 : -1);
  }
  libro.addEventListener('pointerup', function (e) { alza(e, false); });
  libro.addEventListener('pointercancel', function (e) { alza(e, true); });
  libro.addEventListener('pointerleave', function () { if (!P && S && S.modo === 'asoma') { S.modo = 'suelta'; S.meta = 0; sigue(); } });
  libro.addEventListener('dragstart', function (e) { e.preventDefault(); });

  pintaSon(); ver(0); marca();
})();
