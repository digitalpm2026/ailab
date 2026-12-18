/* Informe de ejemplo como un libro: cada página se pasa con una hoja que se levanta, se curva y cae,
   y suena a papel. Se pasa con las flechas, el teclado, un clic en la mitad derecha o izquierda,
   o deslizando el dedo. Con «reducir movimiento» la página cambia sin animación.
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
  function animar(h, atras, dur) {
    var op = { duration: dur, easing: 'cubic-bezier(.4,.04,.4,1)', fill: 'both', direction: atras ? 'reverse' : 'normal' };
    var fin = null;
    h._tiras.forEach(function (x, k) {
      if (k === 0) {
        // Primero se levanta la punta; el lomo gira después, hasta quedar de canto y perderse en el lomo
        fin = x.t.animate([{ transform: 'rotateY(0deg)', offset: 0 }, { transform: 'rotateY(-3deg)', offset: 0.14 }, { transform: 'rotateY(-34deg)', offset: 0.46 }, { transform: 'rotateY(-70deg)', offset: 0.76 }, { transform: 'rotateY(-96deg)', offset: 1 }], op);
      } else {
        var c = 5 + k * 1.4;   // la hoja se curva más hacia la punta
        x.t.animate([{ transform: 'rotateY(0deg)', offset: 0 }, { transform: 'rotateY(' + (-c) + 'deg)', offset: 0.22 }, { transform: 'rotateY(' + (-c * 0.5) + 'deg)', offset: 0.5 }, { transform: 'rotateY(' + (-c * 0.18) + 'deg)', offset: 0.8 }, { transform: 'rotateY(0deg)', offset: 1 }], op);
      }
      // Cada tira se oscurece según cuánto se aleja de la luz
      x.luz.animate([{ opacity: 0, offset: 0 }, { opacity: 0.06 + k * 0.035, offset: 0.35 }, { opacity: 0.2 + k * 0.03, offset: 0.7 }, { opacity: 0.6, offset: 1 }], op);
    });
    // Al quedar de canto, la hoja se funde con el lomo
    h.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.86 }, { opacity: 0, offset: 1 }], op);
    // Sombra de la hoja sobre la página que queda debajo
    if (sombra) sombra.animate([{ opacity: 0, transform: 'scaleX(1)', offset: 0 }, { opacity: 0.7, transform: 'scaleX(.98)', offset: 0.28 }, { opacity: 0.6, transform: 'scaleX(.6)', offset: 0.62 }, { opacity: 0.25, transform: 'scaleX(.18)', offset: 0.9 }, { opacity: 0, transform: 'scaleX(.05)', offset: 1 }], op);
    return fin.finished;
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
        var listo = animar(h, atras, dur);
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
  // Un clic en la mitad derecha pasa a la siguiente; en la izquierda, vuelve. Deslizar el dedo hace lo mismo.
  var x0 = null, y0 = 0;
  libro.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
  libro.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0, r = libro.getBoundingClientRect(); x0 = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.3) { ir(dx < 0 ? 1 : -1); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) ir(e.clientX - r.left > r.width / 2 ? 1 : -1);
  });
  libro.addEventListener('pointercancel', function () { x0 = null; });

  pintaSon(); ver(0); marca();
})();
