/* Planes y personalizador: cada plan cubre hasta cierto número de áreas, y lo demás viene incluido.
   Para cambiar precios o límites: editar PLANES y los tres botones .pl-plan de index.html. */
(function () {
  'use strict';
  var PLANES = [
    { n: 'Esencial', p: '69,99', areas: 4, comp: 3, mas: '' },
    { n: 'Intermedio', p: '109,99', areas: 8, comp: 5, mas: ' y matriz editable' },
    { n: 'Completo', p: '150', areas: 12, comp: 8, mas: ', matriz editable y sesión de 60 minutos' }
  ];
  var BASE = [[1, 4, 5, 8], [1, 3, 4, 5, 6, 8, 9, 12], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]];
  var caja = document.getElementById('planes'); if (!caja) return;
  var q = function (s) { return Array.prototype.slice.call(caja.querySelectorAll(s)); };
  var uno = function (s) { return caja.querySelector(s); };
  var planes = q('.pl-plan'), areas = q('.pl-a'), luz = uno('.pl-planes'), cifra = uno('.pl-tot b'), desde = uno('.pl-tot small'), ayuda = uno('.pl-q');
  var barra = document.querySelector('.barra'), ele = document.querySelector('.pl-ele');
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var num = function (b) { return +b.getAttribute('data-a'); };
  var marcadas = [], vuelta = 0;
  var plural = function (n) { return n === 1 ? '1 área' : n + ' áreas'; };
  var cual = function () { var n = marcadas.length; return n ? (n <= 4 ? 0 : n <= 8 ? 1 : 2) : -1; };
  var on = function (b, x) { b.setAttribute('aria-pressed', x ? 'true' : 'false'); };

  // El precio corre de un valor al otro y termina siempre en el texto exacto.
  function precio(t) {
    var yo = ++vuelta, v = function (x) { return parseFloat(x.replace(',', '.')); }, a = v(cifra.textContent), b = v(t), t0 = performance.now();
    if (quieto || a === b || document.hidden) { cifra.textContent = t; return; }
    requestAnimationFrame(function paso(x) {
      if (yo !== vuelta) return;
      var k = Math.max(0, Math.min(1, (x - t0) / 450)), e = 1 - Math.pow(1 - k, 3);
      cifra.textContent = k < 1 ? String(Math.round(a + (b - a) * e)) : t;
      if (k < 1) requestAnimationFrame(paso);
    });
    setTimeout(function () { if (yo === vuelta) { vuelta++; cifra.textContent = t; } }, 700);
  }
  function pinta() {
    var n = marcadas.length, i = cual(), P = PLANES[i], libres = P ? P.areas - n : 0, sig = PLANES[i + 1];
    if (i !== pinta.ultimo) { if (pinta.ultimo !== undefined) document.dispatchEvent(new CustomEvent('plan', { detail: P ? { n: P.n, p: P.p } : null })); pinta.ultimo = i; }
    luz.classList.toggle('pl-hay', !!P); if (P) luz.style.setProperty('--p', i);
    planes.forEach(function (b, k) { on(b, k === i); });
    areas.forEach(function (b) { on(b, marcadas.indexOf(num(b)) >= 0); });
    desde.hidden = !!P; precio(P ? P.p : PLANES[0].p);
    uno('.pl-t').textContent = P ? plural(n) + ', hasta ' + P.comp + ' competidores' + P.mas : 'Elige al menos un área';
    uno('.pl-por').textContent = !P ? '' : libres ? (libres === 1 ? 'Puedes sumar 1 área más' : 'Puedes sumar ' + libres + ' áreas más') + ' sin pagar más.' : sig ? 'Con una más pasas al ' + sig.n + '.' : 'Listo en 24 horas hábiles.';
    uno('.pl-ir').textContent = P ? 'Continuar' : 'Que me recomienden';
    if (ele) {
      ele.classList.toggle('pl-on', !!P);
      ele.querySelector('p').innerHTML = P ? '<strong>Plan ' + P.n + '</strong>USD ' + P.p + ' + IVA · ' + plural(n) : '<strong>Aún no eliges un plan</strong>Si prefieres, te recomendamos uno.';
      ele.querySelector('a').textContent = P ? 'Cambiar' : 'Elegir';
    }
    if (barra) {
      barra.querySelector('p').innerHTML = P ? '<strong>USD ' + P.p + '</strong>+ IVA · Plan ' + P.n : '<strong>Desde USD 69,99</strong>+ IVA · 24 h hábiles';
      var a = barra.querySelector('a'); a.textContent = P ? 'Continuar' : 'Adquirir el estudio'; a.setAttribute('href', P ? '#formulario' : '#planes');
    }
  }
  planes.forEach(function (b, k) { b.addEventListener('click', function () { marcadas = BASE[k].slice(); pinta(); }); });
  areas.forEach(function (b) {
    var dice = function () { ayuda.textContent = b.getAttribute('data-q'); };
    b.addEventListener('click', function () { var k = marcadas.indexOf(num(b)); if (k >= 0) marcadas.splice(k, 1); else marcadas.push(num(b)); dice(); pinta(); });
    b.addEventListener('mouseenter', dice); b.addEventListener('focus', dice);
  });

  // Lo usa el formulario para armar el mensaje de WhatsApp.
  window.planElegido = function () {
    var i = cual(), P = PLANES[i];
    if (!P) return ['Hola, quiero mi estudio digital de la competencia. Todavía no elijo plan, ¿cuál me recomiendan?'];
    var t = ['Hola, quiero mi estudio digital de la competencia.', 'Plan: ' + P.n + ' (USD ' + P.p + ' + IVA)',
      'Áreas (' + marcadas.length + '): ' + areas.filter(function (b) { return marcadas.indexOf(num(b)) >= 0; }).map(function (b) { return b.textContent; }).join(', '),
      'Comparar con: hasta ' + P.comp + ' competidores'];
    if (i >= 1) t.push('Incluye: matriz comparativa editable' + (i >= 2 ? ' y sesión de presentación de 60 minutos' : ''));
    return t;
  };
  pinta();
})();
