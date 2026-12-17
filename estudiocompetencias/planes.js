/* Planes y personalizador: lo que el cliente marca enciende el plan que lo cubre.
   Para cambiar precios o límites basta con editar PLANES (y el texto de las tarjetas en index.html). */
(function () {
  'use strict';
  var PLANES = [
    { n: 'Esencial', p: '69,99', areas: 4, comp: 3 },
    { n: 'Intermedio', p: '109,99', areas: 8, comp: 5 },
    { n: 'Completo', p: '150', areas: 12, comp: 8 }
  ];
  var BASE = [[1, 4, 5, 8], [1, 3, 4, 5, 6, 8, 9, 12], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]];
  var caja = document.getElementById('planes'); if (!caja) return;
  var q = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var planes = q('.pl-plan', caja), areas = q('.pl-a', caja), extras = q('.pl-x', caja), nums = q('.pl-n button', caja);
  var res = caja.querySelector('.pl-res'), barra = document.querySelector('.barra'), ele = document.querySelector('.pl-ele');
  var marcadas = {}, pide = {}, comp = 0;   // lo que eligió el cliente
  var cuantas = function () { return Object.keys(marcadas).length; };
  var on = function (b, x) { b.setAttribute('aria-pressed', x ? 'true' : 'false'); };
  var plural = function (n) { return n === 1 ? '1 área' : n + ' áreas'; };

  function calcula() {
    var n = cuantas(), porAreas = n ? (n <= 4 ? 0 : n <= 8 ? 1 : 2) : -1, motivo = '', i = porAreas;
    var porComp = comp ? PLANES.map(function (p) { return p.comp; }).indexOf(comp) : -1;
    if (porComp > i) { i = porComp; motivo = 'comparar con hasta ' + comp + ' competidores'; }
    extras.forEach(function (x) { var k = x.getAttribute('data-x'), d = +x.getAttribute('data-desde'); if (pide[k] && d > i) { i = d; motivo = k; } });
    return { i: i, n: n, motivo: motivo };
  }
  function razon(r) {
    if (r.i < 0) return 'Marca lo que quieres saber de tu competencia y aquí aparece tu precio.';
    var P = PLANES[r.i], libres = P.areas - r.n, sig = PLANES[r.i + 1], t;
    if (!r.n) return 'Este plan se activó por ' + r.motivo + '. Ahora elige hasta ' + plural(P.areas) + '.';
    t = r.motivo ? 'Este plan se activó por ' + r.motivo + '. ' : '';
    if (libres > 0) return t + (libres === 1 ? 'Te queda 1 área' : 'Te quedan ' + plural(libres)) + ' por elegir al mismo precio.';
    return t + (sig ? 'Usaste las ' + P.areas + ' áreas de este plan. Con una más pasas al ' + sig.n + ', USD ' + sig.p + '.' : 'Tienes las 12 áreas. Es el estudio con todo.');
  }
  function pinta() {
    var r = calcula(), P = PLANES[r.i];
    planes.forEach(function (b, k) { on(b, k === r.i); });
    areas.forEach(function (b) { on(b, marcadas[b.getAttribute('data-a')]); });
    nums.forEach(function (b) { on(b, P && +b.getAttribute('data-n') === P.comp); });
    extras.forEach(function (x) {
      var d = +x.getAttribute('data-desde'), va = r.i >= d;
      on(x, va); x.querySelector('small').textContent = va ? 'Incluida en tu plan' : 'Activa el plan ' + PLANES[d].n;
    });
    q('.pl-med i', res).forEach(function (e, k) { e.className = k < r.n ? 's' : ''; });
    caja.querySelector('.pl-cta').textContent = r.n + ' de 12';
    res.classList.toggle('pl-on', !!P);
    res.querySelector('.pl-t').textContent = P ? 'Tu plan: ' + P.n : 'Tu precio';
    res.querySelector('.pl-tot').innerHTML = P ? 'USD ' + P.p + ' <small>+ IVA</small>' : 'USD –';
    res.querySelector('.pl-por').textContent = razon(r);
    var li = P ? [r.n ? plural(r.n) + ' en tu informe' : 'Hasta ' + P.areas + ' áreas', 'Hasta ' + P.comp + ' competidores', 'Resumen ejecutivo de una página'] : [];
    if (r.i >= 1) li.push('Matriz comparativa editable');
    if (r.i >= 2) li.push('Sesión de presentación de 60 minutos');
    var ul = res.querySelector('ul'); ul.hidden = !P; ul.innerHTML = li.map(function (x) { return '<li>' + x + '</li>'; }).join('');
    res.querySelector('.pl-ir').textContent = P ? 'Continuar' : 'Que me recomienden';
    if (ele) {
      ele.classList.toggle('pl-on', !!P);
      ele.querySelector('p').innerHTML = P ? '<strong>' + P.n + ' · USD ' + P.p + '</strong>+ IVA · ' + (r.n ? plural(r.n) + ' · hasta ' + P.comp + ' competidores' : 'aún no eliges tus áreas') : '<strong>Aún no eliges un plan</strong>Si prefieres, te recomendamos uno.';
      ele.querySelector('a').textContent = P ? 'Cambiar' : 'Elegir';
    }
    if (barra) {
      barra.querySelector('p').innerHTML = P ? '<strong>USD ' + P.p + '</strong> + IVA · ' + P.n : '<strong>USD 69,99</strong> Desde, + IVA';
      var a = barra.querySelector('a'); a.textContent = P ? 'Continuar' : 'Elegir mi plan'; a.setAttribute('href', P ? '#formulario' : '#planes');
    }
  }
  planes.forEach(function (b, k) { b.addEventListener('click', function () {
    marcadas = {}; pide = {}; comp = 0; BASE[k].forEach(function (a) { marcadas[a] = 1; }); pinta();
  }); });
  areas.forEach(function (b) { b.addEventListener('click', function () {
    var a = b.getAttribute('data-a'); if (marcadas[a]) delete marcadas[a]; else marcadas[a] = 1; pinta();
  }); });
  nums.forEach(function (b) { b.addEventListener('click', function () { var n = +b.getAttribute('data-n'); comp = comp === n ? 0 : n; pinta(); }); });
  extras.forEach(function (x) { x.addEventListener('click', function () { var k = x.getAttribute('data-x'); if (pide[k]) delete pide[k]; else pide[k] = 1; pinta(); }); });

  // Lo usa el formulario para armar el mensaje de WhatsApp.
  window.planElegido = function () {
    var r = calcula(), P = PLANES[r.i];
    if (!P) return ['Hola, quiero mi estudio digital de la competencia. Todavía no elijo plan, ¿cuál me recomiendan?'];
    var t = ['Hola, quiero mi estudio digital de la competencia.', 'Plan: ' + P.n + ' (USD ' + P.p + ' + IVA)'];
    t.push(r.n ? 'Áreas (' + r.n + '): ' + areas.filter(function (b) { return marcadas[b.getAttribute('data-a')]; }).map(function (b) { return b.querySelector('b').textContent; }).join(', ') : 'Áreas: por definir');
    t.push('Comparar con: hasta ' + P.comp + ' competidores');
    if (r.i >= 1) t.push('Incluye: matriz comparativa editable' + (r.i >= 2 ? ' y sesión de presentación de 60 minutos' : ''));
    return t;
  };
  pinta();
})();
