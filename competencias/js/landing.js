(function () {
  'use strict';
  var C = window.CONFIG || {};
  var raiz = document.getElementById('raiz');
  var quieto = matchMedia('(prefers-reduced-motion: reduce)');
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var q = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };

  /* ---------- Contacto del pie ---------- */
  var pie = document.getElementById('contacto');
  if (pie) {
    var partes = [];
    if (C.EMAIL) partes.push('<a href="mailto:' + C.EMAIL + '" style="color:var(--t3)">' + C.EMAIL + '</a>');
    if (C.WHATSAPP) partes.push('<a href="https://wa.me/' + C.WHATSAPP.replace(/\D/g, '') + '" target="_blank" rel="noopener" style="color:var(--t3)">WhatsApp</a>');
    if (partes.length) pie.innerHTML = partes.join(' · '); else pie.hidden = true;
  }

  /* ---------- Video ---------- */
  var video = document.getElementById('bienvenida'), caja = document.querySelector('.vbox');
  if (video && caja) {
    // Toda la portada reproduce el video, no solo el botón
    (caja.querySelector('.vcover') || caja.querySelector('.vplay')).addEventListener('click', function () { video.controls = true; video.play(); });
    video.addEventListener('play', function () { caja.classList.add('play'); caja.style.transform = ''; });
    video.addEventListener('pause', function () { if (video.ended || video.currentTime === 0) caja.classList.remove('play'); });
    video.addEventListener('ended', function () { caja.classList.remove('play'); video.controls = false; });
    video.addEventListener('error', function () { caja.querySelector('.vplay').hidden = true; });
  }

  /* ---------- Formulario ---------- */
  var form = document.getElementById('form-estudio'), err = document.getElementById('form-error'), gracias = document.getElementById('gracias');
  if (form) {
    var listo = function () { form.hidden = true; gracias.hidden = false; };
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = '';
      if (!form.checkValidity()) {
        var mal = form.querySelector(':invalid');
        err.textContent = mal && mal.type === 'email' && mal.value ? 'Revisa tu correo.' : 'Completa los campos obligatorios.';
        if (mal) mal.focus(); return;
      }
      if (form._gotcha.value) { listo(); return; }
      var datos = new FormData(form); datos.delete('_gotcha');
      if (C.FORM_ENDPOINT) {
        var b = form.querySelector('[type=submit]'); b.disabled = true;
        fetch(C.FORM_ENDPOINT, { method: 'POST', body: datos, headers: { Accept: 'application/json' } })
          .then(function (r) { if (!r.ok) throw new Error(r.status); listo(); })
          .catch(function () { err.textContent = 'No pudimos enviar tus datos. Intenta de nuevo' + (C.EMAIL ? ' o escríbenos a ' + C.EMAIL : '') + '.'; })
          .then(function () { b.disabled = false; });
        return;
      }
      if (C.WHATSAPP) {
        var et = { nombre: 'Nombre', correo: 'Correo', sitio: 'Sitio web', industria: 'Industria', competidores: 'Competidores' }, m = (window.planElegido ? window.planElegido() : ['Hola, quiero mi estudio digital de competencia.']).concat(['']);
        datos.forEach(function (v, k) { if (v) m.push((et[k] || k) + ': ' + v); });
        document.dispatchEvent(new CustomEvent('enviado'));
        window.open('https://wa.me/' + C.WHATSAPP.replace(/\D/g, '') + '?text=' + encodeURIComponent(m.join('\n')), '_blank', 'noopener');
        listo(); return;
      }
      if (C.EMAIL) {
        var l = []; datos.forEach(function (v, k) { l.push(k + ': ' + v); });
        location.href = 'mailto:' + C.EMAIL + '?subject=' + encodeURIComponent('Quiero adquirir el estudio digital de competencia') + '&body=' + encodeURIComponent(l.join('\n'));
        setTimeout(listo, 800); return;
      }
      err.textContent = 'El formulario todavía no está conectado: configura FORM_ENDPOINT o EMAIL en js/config.js.';
    });
  }

  /* ---------- Celular: barra de compra, solo cuando no hay otro botón de compra a la vista ---------- */
  var barra = document.querySelector('.barra');
  if (barra && 'IntersectionObserver' in window) {
    var aLaVista = [], ojo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var k = aLaVista.indexOf(e.target); if (e.isIntersecting && k < 0) aLaVista.push(e.target); else if (!e.isIntersecting && k >= 0) aLaVista.splice(k, 1); });
      barra.classList.toggle('ve', !aLaVista.length);
    });
    q('#raiz > section:first-of-type, .cta-fila, #planes .pl-panel, #formulario').forEach(function (e) { ojo.observe(e); });
  }

  /* ---------- Movimiento ---------- */
  var t = { mx: 0, my: 0, sy: 0 }, c = { mx: 0, my: 0, sy: 0 }, raf = 0, pasos = q('.paso'), vars = null;
  // Las posiciones se miden una vez (y al cambiar el tamaño de la página); en cada cuadro solo se usa el scroll.
  // Así el navegador calcula estilos una vez por cuadro, no una por cada lectura.
  var SY = 0, VH = 900;
  function ubicar() {
    SY = scrollY || 0; VH = innerHeight || 900;
    pasos.forEach(function (p) { var r = p.getBoundingClientRect(); p._c = r.top + r.height / 2 + SY; });
  }
  function medir() {
    SY = scrollY || 0;
    t.sy = Math.min(SY, 1600);
  }
  // Corta un estilo en línea en sus declaraciones, sin partir lo que va entre paréntesis
  function declaraciones(txt) {
    var out = [], d = 0, ini = 0, i, ch;
    for (i = 0; i <= txt.length; i++) { ch = txt.charAt(i); if (ch === '(') d++; else if (ch === ')') d--; else if ((ch === ';' && !d) || i === txt.length) { out.push(txt.slice(ini, i)); ini = i + 1; } }
    return out;
  }
  var RE_VAR = /var\(--(mx|my|sy)\)/g;
  function pintar() {
    // Paralaje de la portada. Cada elemento guarda su estilo como plantilla y en cada cuadro recibe el valor ya
    // resuelto: así el navegador recalcula ese elemento y nada más. (Con una variable CSS heredada recalculaba
    // también a todos sus hijos.) El encabezado sí usa la variable, porque su regla para celular la necesita,
    // pero solo cambia en los primeros 120 px de scroll.
    if (!vars) vars = q('[style*="var(--"]').filter(function (el) { return el !== raiz && !(document.documentElement.classList.contains('p3d') && el.closest('.stage')); })
      .map(function (el) {
        var cab = el.tagName === 'HEADER', decl = [];
        if (!cab) declaraciones(el.getAttribute('style') || '').forEach(function (d) { var i = d.indexOf(':'); if (i > 0 && d.search(RE_VAR) >= 0) decl.push({ p: d.slice(0, i).trim(), t: d.slice(i + 1).trim(), u: '' }); });
        return { el: el, cab: cab, decl: decl, u: '' };
      }).filter(function (v) { return v.cab || v.decl.length; });
    var val = { mx: c.mx.toFixed(4), my: c.my.toFixed(4), sy: c.sy.toFixed(1) }, tope = Math.min(c.sy, 120).toFixed(1);
    vars.forEach(function (v) {
      if (v.cab) { if (v.u !== tope) { v.u = tope; v.el.style.setProperty('--sy', tope); } return; }
      v.decl.forEach(function (d) { var txt = d.t.replace(RE_VAR, function (m, k) { return val[k]; }); if (d.u !== txt) { d.u = txt; v.el.style.setProperty(d.p, txt); } });
    });
    if (quieto.matches) return;
    var vh = VH, medio = vh * 0.52;
    var fs = pasos.map(function (p) { return clamp((Math.abs(p._c - SY - medio) / vh - 0.1) / 0.42, 0, 1); });
    pasos.forEach(function (p, i) {
      var f = fs[i]; if (p._f === f) return; p._f = f;
      p.style.opacity = (1 - f * 0.6).toFixed(3); if (fino) p.style.filter = f > 0.02 ? 'blur(' + (f * 4).toFixed(1) + 'px)' : 'none';
    });
  }
  function paso() {
    var mueve = false;
    ['mx', 'my', 'sy'].forEach(function (k) { var d = t[k] - c[k]; if (Math.abs(d) > 0.001) { c[k] += d * 0.09; mueve = true; } else c[k] = t[k]; });
    pintar(); raf = mueve ? requestAnimationFrame(paso) : 0;
  }
  function mover() { if (!raf) raf = requestAnimationFrame(paso); }
  var onMove = function (e) { t.mx = e.clientX / innerWidth * 2 - 1; t.my = e.clientY / innerHeight * 2 - 1; mover(); };
  var onScroll = function () { medir(); mover(); };
  var onTam = function () { ubicar(); onScroll(); };

  function encender() {
    if (quieto.matches) {
      removeEventListener('pointermove', onMove); removeEventListener('scroll', onScroll);
      c = { mx: 0, my: 0, sy: 0 }; pintar(); pasos.forEach(function (p) { p.style.opacity = ''; p.style.filter = ''; }); return;
    }
    if (fino) addEventListener('pointermove', onMove, { passive: true });
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onTam, { passive: true }); addEventListener('load', onTam);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(onTam);
    if ('ResizeObserver' in window && !encender.ro) { encender.ro = new ResizeObserver(onTam); encender.ro.observe(document.body); }
    ubicar(); medir(); mover();
  }
  quieto.addEventListener('change', encender);
  encender();

  if (fino) {
    q('.btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { if (quieto.matches) return; var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.1).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.18).toFixed(1) + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
    q('.luz').forEach(function (k) {
      k.addEventListener('pointermove', function (e) {
        if (quieto.matches || k.classList.contains('play')) return;
        var r = k.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        k.style.setProperty('--lx', x * 100 + '%'); k.style.setProperty('--ly', y * 100 + '%');
        k.style.transform = 'perspective(1000px) rotateX(' + ((0.5 - y) * 6).toFixed(2) + 'deg) rotateY(' + ((x - 0.5) * 8).toFixed(2) + 'deg)';
      });
      k.addEventListener('pointerleave', function () { k.style.transform = ''; });
    });
  }

  /* ---------- Aparecer al bajar ---------- */
  if (!quieto.matches && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target); e.target.classList.add('ya');
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    q('[data-rev]').forEach(function (g) {
      var hijos = g.getAttribute('data-rev') === 'hijos' ? Array.prototype.slice.call(g.children) : [g];
      hijos.forEach(function (el, i) {
        if (el.getBoundingClientRect().top < innerHeight) return;
        el.style.setProperty('--i', i); el.classList.add('rev'); io.observe(el);
      });
    });
  }

  /* ---------- La imagen de fondo de la tarjeta del formulario se pide al acercarse, no al abrir la página ---------- */
  var tf = document.querySelector('.tarjeta-form');
  if (tf) {
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es, o) { if (es.some(function (e) { return e.isIntersecting; })) { tf.classList.add('cerca'); o.disconnect(); } }, { rootMargin: '1400px 0px' }).observe(tf);
    else tf.classList.add('cerca');
  }

  /* ---------- Menú: marca la sección en la que estás ---------- */
  var links = q('header nav a'), mapa = {};
  links.forEach(function (a) { var s = document.querySelector(a.getAttribute('href')); if (s) mapa[s.id] = a; });
  if ('IntersectionObserver' in window) {
    var visto = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle('aqui', a === mapa[e.target.id]); }); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(mapa).forEach(function (id) { visto.observe(document.getElementById(id)); });
  }
})();
