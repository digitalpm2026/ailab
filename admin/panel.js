/* AI Lab · panel de administrador.
   Pide los datos a api.php y los dibuja. Pestañas:
   Suscriptores y Envíos (Brevo), Encuesta y Sitio web (medición propia).
   Todo texto que viene de los datos se inserta con textContent. */
(function () {
  'use strict';

  var panel = document.getElementById('panel');
  if (!panel) return;
  var CSRF = panel.getAttribute('data-csrf');
  var $ = function (id) { return document.getElementById(id); };
  var DIA = 86400000;
  var POR_PAGINA = 100;
  var SITIO = 'https://ailab.pra2media.com';

  var estado = {
    tab: 'sus', listas: [], lista: 0, contactos: [], envios: [], mostrados: POR_PAGINA,
    cargado: {}, sitio: null, encuesta: null
  };

  var ERRORES = {
    not_configured: 'Falta la clave de la API de Brevo en el servidor. Agréguela como secreto BREVO_API_KEY en GitHub y vuelva a publicar.',
    brevo_key: 'Brevo rechazó la clave de la API. Revise que la clave del secreto BREVO_API_KEY sea correcta y esté activa.',
    brevo_ip: 'Brevo bloqueó la conexión porque no reconoce la IP del servidor. En Brevo, vaya a Seguridad › IP autorizadas y desactive el bloqueo o autorice la IP del servidor de IONOS.',
    brevo_unreachable: 'No se pudo conectar con Brevo. Intente de nuevo en unos minutos.',
    no_session: 'Su sesión terminó. Recargue la página para volver a ingresar.',
    csrf: 'Su sesión terminó. Recargue la página para volver a ingresar.',
    sin_listas: 'La cuenta de Brevo no tiene listas de contactos.'
  };

  function api(accion, params) {
    var q = 'accion=' + encodeURIComponent(accion);
    Object.keys(params || {}).forEach(function (k) { q += '&' + k + '=' + encodeURIComponent(params[k]); });
    return fetch('api.php?' + q, { headers: { 'X-CSRF': CSRF }, credentials: 'same-origin' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) {
            var err = new Error(d.error || 'http_' + r.status);
            err.detalle = d.detalle;
            throw err;
          }
          return d;
        });
      });
  }

  function mostrarError(e) {
    var p = $('error');
    if (!e) { p.hidden = true; return; }
    p.textContent = ERRORES[e.message] ? ERRORES[e.message] + (e.detalle && /^brevo_/.test(e.message) ? ' Mensaje de Brevo: ' + e.detalle : '') : ('Ocurrió un error al leer los datos (' + e.message + '). ' + (e.detalle || ''));
    p.hidden = false;
  }

  var fmtFecha = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric' });
  var fmtCorta = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short' });
  var fmtNum = new Intl.NumberFormat('es-EC');
  function fecha(s) { var d = new Date(s); return isNaN(d) ? '–' : fmtFecha.format(d); }
  function pct(a, b) { return b ? (a / b * 100).toFixed(1).replace('.', ',') + ' %' : '–'; }
  function pctEntero(a, b) { return b ? Math.round(a / b * 100) + ' %' : '–'; }
  function segundos(s) {
    if (s == null) return '–';
    return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + ('0' + (s % 60)).slice(-2) + ' s';
  }

  function el(tag, cls, texto) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (texto != null) n.textContent = texto;
    return n;
  }
  function filaVacia(tb, cols, texto) {
    var tr = el('tr'), td = el('td', 'vacio', texto);
    td.colSpan = cols; tr.appendChild(td); tb.appendChild(tr);
  }

  /* ---------- Gráficos (una sola serie, magenta) ---------- */

  // Barras verticales con tooltip. items: [{etq, eje, n, tip}]
  function barrasV(cont, items, unidad) {
    var max = Math.max.apply(null, items.map(function (s) { return s.n; })) || 1;
    var tarjeta = cont.parentNode;
    cont.textContent = '';
    var ejes = cont.nextElementSibling && cont.nextElementSibling.classList.contains('ejes') ? cont.nextElementSibling : null;
    if (!ejes) { ejes = el('div', 'ejes'); tarjeta.insertBefore(ejes, cont.nextSibling); }
    ejes.textContent = '';
    var tip = tarjeta.querySelector('.tooltip');
    if (!tip) { tip = el('div', 'tooltip'); tip.hidden = true; tarjeta.appendChild(tip); }
    var cadaCuanto = Math.ceil(items.length / 12);
    var maxIdx = -1;
    items.forEach(function (s, i) { if (s.n === max && maxIdx < 0) maxIdx = i; });

    items.forEach(function (s, i) {
      var col = el('div', 'col');
      col.tabIndex = 0;
      col.setAttribute('aria-label', s.tip + ': ' + s.n + ' ' + unidad[s.n === 1 ? 0 : 1]);
      if (s.n > 0 && (i === items.length - 1 || i === maxIdx)) col.appendChild(el('span', 'val', fmtNum.format(s.n)));
      var b = el('div', 'barra-g');
      b.style.height = (s.n / max * 85) + '%';
      col.appendChild(b);
      function ver() {
        tip.textContent = '';
        tip.appendChild(el('strong', null, fmtNum.format(s.n) + ' ' + unidad[s.n === 1 ? 0 : 1]));
        tip.appendChild(document.createTextNode(s.tip));
        tip.hidden = false;
        var r = col.getBoundingClientRect(), p = tarjeta.getBoundingClientRect();
        var x = r.left - p.left + r.width / 2 - tip.offsetWidth / 2;
        tip.style.left = Math.max(8, Math.min(x, p.width - tip.offsetWidth - 8)) + 'px';
        tip.style.top = (r.top - p.top + 10) + 'px';
      }
      col.addEventListener('pointerenter', ver);
      col.addEventListener('focus', ver);
      col.addEventListener('pointerleave', function () { tip.hidden = true; });
      col.addEventListener('blur', function () { tip.hidden = true; });
      cont.appendChild(col);
      ejes.appendChild(el('span', null, i % cadaCuanto === 0 || i === items.length - 1 ? s.eje : ''));
    });
  }

  // Barras horizontales: etiqueta, valor y porcentaje del total. items: [{etq, n}]
  function barrasH(cont, items, total, vacio) {
    cont.textContent = '';
    if (!items.length || !total) { cont.appendChild(el('p', 'nota', vacio || 'Todavía no hay datos.')); return; }
    var max = Math.max.apply(null, items.map(function (i) { return i.n; })) || 1;
    items.forEach(function (i) {
      var f = el('div', 'hb');
      var et = el('span', 'hb-et', i.etq); et.title = i.etq;
      f.appendChild(et);
      var n = el('span', 'hb-n', fmtNum.format(i.n));
      n.appendChild(el('span', 'pct', pctEntero(i.n, total)));
      f.appendChild(n);
      var pista = el('div', 'hb-pista'), b = el('div', 'hb-barra');
      b.style.width = (i.n / max * 100) + '%';
      pista.appendChild(b); f.appendChild(pista);
      cont.appendChild(f);
    });
  }

  /* ---------- Suscriptores ---------- */
  function lunes(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }

  function dibujarSuscriptores() {
    var cs = estado.contactos, ahora = Date.now();
    var activos = 0, bajas = 0, n7 = 0, n30 = 0;
    cs.forEach(function (c) {
      if (c.baja) bajas++; else activos++;
      var t = new Date(c.alta).getTime();
      if (!c.baja && ahora - t <= 7 * DIA) n7++;
      if (!c.baja && ahora - t <= 30 * DIA) n30++;
    });
    $('k-activos').textContent = fmtNum.format(activos);
    $('k-7').textContent = fmtNum.format(n7);
    $('k-30').textContent = fmtNum.format(n30);
    $('k-bajas').textContent = fmtNum.format(bajas);

    var semanas = [], inicio = lunes(new Date());
    for (var i = 11; i >= 0; i--) {
      var s = new Date(inicio); s.setDate(s.getDate() - i * 7);
      semanas.push({ desde: s, n: 0 });
    }
    var primera = semanas[0].desde.getTime();
    cs.forEach(function (c) {
      var t = new Date(c.alta);
      if (isNaN(t) || t.getTime() < primera) return;
      var idx = Math.floor((lunes(t).getTime() - primera) / (7 * DIA) + 0.5);
      if (semanas[idx]) semanas[idx].n++;
    });
    barrasV($('g-altas'), semanas.map(function (s) {
      return { n: s.n, eje: fmtCorta.format(s.desde), tip: 'Semana del ' + fmtCorta.format(s.desde) };
    }), ['alta', 'altas']);
    dibujarTabla();
  }

  function filtrados() {
    var q = $('buscar').value.trim().toLowerCase(), f = $('filtro').value;
    return estado.contactos.filter(function (c) {
      if (f === 'activos' && c.baja) return false;
      if (f === 'bajas' && !c.baja) return false;
      return !q || c.email.toLowerCase().indexOf(q) !== -1;
    });
  }

  function dibujarTabla() {
    var lista = filtrados(), tb = $('t-contactos');
    tb.textContent = '';
    $('cuenta').textContent = fmtNum.format(lista.length) + (lista.length === 1 ? ' contacto' : ' contactos');
    if (!lista.length) filaVacia(tb, 3, estado.contactos.length ? 'Ningún correo coincide.' : 'Esta lista todavía no tiene contactos.');
    lista.slice(0, estado.mostrados).forEach(function (c) {
      var tr = el('tr');
      tr.appendChild(el('td', null, c.email));
      tr.appendChild(el('td', null, fecha(c.alta)));
      var td = el('td'); td.appendChild(el('span', 'estado-tag ' + (c.baja ? 'baja' : 'activo'), c.baja ? 'De baja' : 'Activo'));
      tr.appendChild(td);
      tb.appendChild(tr);
    });
    $('mas').hidden = lista.length <= estado.mostrados;
  }

  function exportar() {
    var filas = [['correo', 'fecha_alta', 'estado']].concat(filtrados().map(function (c) {
      return [c.email, c.alta, c.baja ? 'baja' : 'activo'];
    }));
    var csv = filas.map(function (f) {
      return f.map(function (v) {
        v = String(v);
        if (/^[=+\-@]/.test(v)) v = "'" + v;           // evita fórmulas al abrir en Excel
        return '"' + v.replace(/"/g, '""') + '"';
      }).join(',');
    }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'ailab-suscriptores-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- Envíos ---------- */

  // Nombre legible de un enlace del correo
  function nombreEnlace(url) {
    try {
      var u = new URL(url);
      if (u.hostname === 'wa.me' || u.hostname === 'api.whatsapp.com') {
        var t = u.searchParams.get('text');
        return 'WhatsApp' + (t ? ': «' + t + '»' : '');
      }
      if (u.pathname.indexOf('/encuesta') === 0) {
        var r = u.searchParams.get('r');
        return 'Encuesta: ' + (r ? r.charAt(0).toUpperCase() + r.slice(1) : 'abrir');
      }
      if (u.hostname.indexOf('ailab.pra2media.com') !== -1) return u.pathname === '/' ? 'Portada de AI Lab' : u.pathname.replace(/^\//, '').replace(/\.html$/, '');
      return u.hostname.replace(/^www\./, '') + u.pathname;
    } catch (e) { return url; }
  }

  function verClics(e, tr, boton) {
    var sig = tr.nextElementSibling;
    if (sig && sig.classList.contains('fila-det')) { sig.remove(); boton.textContent = 'Ver clics'; return; }
    var det = el('tr', 'fila-det'), td = el('td');
    td.colSpan = 8; det.appendChild(td);
    td.appendChild(el('p', 'nota', 'Consultando Brevo…'));
    tr.parentNode.insertBefore(det, tr.nextSibling);
    boton.textContent = 'Ocultar';
    api('enlaces', { campana: e.id }).then(function (d) {
      td.textContent = '';
      var lista = (d.enlaces || []).filter(function (x) { return x.clics > 0; });
      var total = lista.reduce(function (a, x) { return a + x.clics; }, 0);
      var cont = el('div', 'hbarras');
      td.appendChild(cont);
      barrasH(cont, lista.slice(0, 15).map(function (x) { return { etq: nombreEnlace(x.url), n: x.clics }; }), total, 'Nadie ha hecho clic en los enlaces de este correo todavía.');
    }).catch(function (err) {
      td.textContent = '';
      td.appendChild(el('p', 'nota', ERRORES[err.message] || 'No se pudieron leer los clics de esta campaña.'));
    });
  }

  function dibujarEnvios() {
    var todas = $('todas').checked;
    var lista = estado.envios.filter(function (e) { return todas || e.listas.indexOf(estado.lista) !== -1; });
    var tb = $('t-envios');
    tb.textContent = '';
    $('cuenta-env').textContent = fmtNum.format(lista.length) + (lista.length === 1 ? ' campaña' : ' campañas');
    if (!lista.length) { filaVacia(tb, 8, 'Todavía no hay campañas enviadas a esta lista.'); return; }
    lista.forEach(function (e) {
      var tr = el('tr');
      var td0 = el('td', null, e.asunto || e.nombre);
      if (e.asunto && e.nombre && e.nombre !== e.asunto) { td0.appendChild(el('br')); td0.appendChild(el('span', 'pct', e.nombre)); }
      tr.appendChild(td0);
      tr.appendChild(el('td', null, fecha(e.fecha)));
      tr.appendChild(el('td', null, fmtNum.format(e.entregados)));
      [e.aperturas, e.clics, e.bajas, e.rebotes].forEach(function (v, i) {
        var base = i === 3 ? e.enviados : e.entregados;
        var td = el('td', null, fmtNum.format(v));
        td.appendChild(el('span', 'pct', pct(v, base)));
        tr.appendChild(td);
      });
      var tdb = el('td'), b = el('button', 'boton-mini', 'Ver clics');
      b.type = 'button';
      b.addEventListener('click', function () { verClics(e, tr, b); });
      tdb.appendChild(b); tr.appendChild(tdb);
      tb.appendChild(tr);
    });
  }

  /* ---------- Encuesta ---------- */
  var TEMAS = {
    herramientas: 'Herramientas paso a paso', casos: 'Casos reales de la región', tendencias: 'Tendencias del sector',
    plantillas: 'Plantillas y prompts', datos: 'Datos y cifras del mercado'
  };

  function dibujarEncuesta() {
    var d = estado.encuesta;
    var u = d.util, totalU = u.mucho + u.algo + u.poco;
    $('e-resp').textContent = fmtNum.format(d.respuestas);
    $('e-mucho').textContent = pctEntero(u.mucho, totalU);
    $('e-nps').textContent = d.nps.puntaje == null ? '–' : (d.nps.puntaje > 0 ? '+' : '') + d.nps.puntaje;
    $('e-comp').textContent = fmtNum.format(d.completas);

    barrasH($('h-util'), [{ etq: 'Mucho', n: u.mucho }, { etq: 'Algo', n: u.algo }, { etq: 'Poco', n: u.poco }], totalU, 'Todavía no hay votos.');
    var temas = Object.keys(d.temas).map(function (k) { return { etq: TEMAS[k] || k, n: d.temas[k] }; });
    barrasH($('h-temas'), temas, d.completas, 'Todavía nadie ha completado la encuesta.');

    var n = d.nps;
    $('nps-resumen').textContent = n.n ? fmtNum.format(n.promotores) + ' promotores · ' + fmtNum.format(n.pasivos) + ' pasivos · ' + fmtNum.format(n.detractores) + ' detractores' : '';
    barrasV($('g-nps'), n.distribucion.map(function (c, i) { return { n: c, eje: String(i), tip: 'Pusieron ' + i }; }), ['persona', 'personas']);

    var ul = $('l-com');
    ul.textContent = '';
    $('cuenta-com').textContent = d.comentarios.length ? fmtNum.format(d.comentarios.length) : '';
    if (!d.comentarios.length) ul.appendChild(el('li', 'vacio', 'Todavía no hay comentarios.'));
    d.comentarios.forEach(function (c) {
      var li = el('li');
      li.appendChild(el('p', null, c.texto));
      li.appendChild(el('span', 'meta', fecha(c.ts * 1000) + (c.ed ? ' · edición ' + c.ed : '') + ' · le sirvió: ' + c.util + (c.nps != null ? ' · recomendaría: ' + c.nps : '')));
      ul.appendChild(li);
    });

    var sel = $('f-ed'), actual = sel.value;
    while (sel.options.length > 1) sel.remove(1);
    d.ediciones.forEach(function (e) {
      var o = el('option', null, 'n.º ' + e); o.value = e;
      if (e === actual) o.selected = true;
      sel.appendChild(o);
    });
  }

  function dibujarEnlacesCorreo() {
    var n = Math.max(1, Math.min(999, parseInt($('ed-num').value, 10) || 1));
    var ed = n < 10 ? '0' + n : String(n);
    var cont = $('l-enlaces');
    cont.textContent = '';
    ['mucho', 'algo', 'poco'].forEach(function (r) {
      var url = SITIO + '/encuesta/?ed=' + ed + '&r=' + r + '&utm_source=brevo&utm_medium=email&utm_campaign=ailab_semanal_' + ed + '&utm_content=voto_' + r;
      var f = el('div', 'enlace');
      f.appendChild(el('b', null, r.charAt(0).toUpperCase() + r.slice(1)));
      f.appendChild(el('code', null, url));
      var b = el('button', 'boton-mini', 'Copiar');
      b.type = 'button';
      b.addEventListener('click', function () {
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
          b.textContent = 'Copiado'; setTimeout(function () { b.textContent = 'Copiar'; }, 1500);
        }).catch(function () { b.textContent = 'Selecciónelo'; });
      });
      f.appendChild(b);
      cont.appendChild(f);
    });
  }

  /* ---------- Sitio web ---------- */
  function nombreDestino(h) {
    if (h === 'whatsapp') return 'WhatsApp';
    if (h === 'boton') return 'Acción en la página';
    if (h === 'correo') return 'Correo';
    if (h === '#suscribirse') return 'Suscripción';
    if (h.charAt(0) === '#') return 'Sección ' + h.slice(1);
    if (h === '/') return 'Portada';
    return h.replace(/^\//, '').replace(/\.html/, '');
  }
  function nombrePagina(p) {
    if (p === '/' || p === '/index.html') return 'Portada';
    return p.replace(/^\//, '').replace(/\.html$/, '').replace(/\/$/, '');
  }

  function dibujarSitio() {
    var d = estado.sitio;
    $('s-vistas').textContent = fmtNum.format(d.vistas);
    $('s-vis').textContent = fmtNum.format(d.visitantes);
    $('s-clics').textContent = fmtNum.format(d.clics);
    var tot = d.dispositivos.m + d.dispositivos.e;
    $('s-movil').textContent = pctEntero(d.dispositivos.m, tot);

    barrasV($('g-dias'), d.dias.map(function (x) {
      var f = new Date(x.dia + 'T12:00:00');
      return { n: x.vistas, eje: fmtCorta.format(f), tip: fmtFecha.format(f) + ' · ' + fmtNum.format(x.visitantes) + ' visitantes' };
    }), ['vista', 'vistas']);

    dibujarPaginas();

    var tb = $('t-clics');
    tb.textContent = '';
    if (!d.clics_top.length) filaVacia(tb, 4, 'Todavía no hay clics registrados en este periodo.');
    var maxC = d.clics_top.length ? d.clics_top[0].n : 1;
    d.clics_top.forEach(function (c) {
      var tr = el('tr');
      tr.appendChild(el('td', null, c.etiqueta || '(sin texto)'));
      tr.appendChild(el('td', 'destino', nombreDestino(c.destino)));
      tr.appendChild(el('td', 'destino', nombrePagina(c.pagina) + (c.seccion ? ' › ' + c.seccion : '')));
      var td = el('td', null, fmtNum.format(c.n));
      var barra = el('span', 'celda-barra'); barra.style.width = Math.max(4, c.n / maxC * 100) + '%';
      td.appendChild(barra);
      tr.appendChild(td);
      tb.appendChild(tr);
    });

    var fuentes = Object.keys(d.fuentes).map(function (k) { return { etq: k === 'directo' ? 'Directo o enlace guardado' : k, n: d.fuentes[k] }; });
    barrasH($('h-fuentes'), fuentes, d.vistas);
    var camps = Object.keys(d.campanas).map(function (k) { return { etq: k, n: d.campanas[k] }; });
    barrasH($('h-campanas'), camps, d.vistas, 'Ninguna visita llegó con utm_campaign en este periodo.');
  }

  function dibujarPaginas() {
    var soloArt = $('f-pag').value === 'art';
    var lista = estado.sitio.paginas.filter(function (p) { return !soloArt || p.p.indexOf('/analisis-') === 0; });
    var tb = $('t-paginas');
    tb.textContent = '';
    if (!lista.length) filaVacia(tb, 6, soloArt ? 'Todavía no hay visitas a artículos en este periodo.' : 'Todavía no hay visitas en este periodo.');
    var max = lista.length ? lista[0].vistas : 1;
    lista.forEach(function (p) {
      var tr = el('tr');
      var td0 = el('td', null, (p.titulo || nombrePagina(p.p)).replace(/^AI Lab · /, ''));
      td0.appendChild(el('br'));
      td0.appendChild(el('span', 'destino', nombrePagina(p.p)));
      tr.appendChild(td0);
      var tdv = el('td', null, fmtNum.format(p.vistas));
      var barra = el('span', 'celda-barra'); barra.style.width = Math.max(4, p.vistas / max * 100) + '%';
      tdv.appendChild(barra);
      tr.appendChild(tdv);
      tr.appendChild(el('td', null, fmtNum.format(p.visitantes)));
      tr.appendChild(el('td', null, p.lectura == null ? '–' : p.lectura + ' %'));
      tr.appendChild(el('td', null, p.completas == null ? '–' : p.completas + ' %'));
      tr.appendChild(el('td', null, segundos(p.segundos)));
      tb.appendChild(tr);
    });
  }

  /* ---------- Carga ---------- */
  function trabajando(si) {
    panel.classList.toggle('cargando', si);
    $('actualizar').disabled = si;
    $('estado').textContent = si ? 'Consultando…' : '';
  }
  function listo() {
    $('estado').textContent = 'Actualizado a las ' + new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
  }

  function cargarTab(forzar) {
    var t = estado.tab;
    if (estado.cargado[t] && !forzar) return Promise.resolve();
    mostrarError(null);
    trabajando(true);
    var p;
    if (t === 'sus') p = api('suscriptores', { lista: estado.lista }).then(function (d) {
      estado.contactos = d.contactos || []; estado.mostrados = POR_PAGINA; dibujarSuscriptores();
    });
    else if (t === 'env') p = api('envios').then(function (d) { estado.envios = d.envios || []; dibujarEnvios(); });
    else if (t === 'enc') p = api('encuesta', { dias: $('periodo').value, ed: $('f-ed').value }).then(function (d) { estado.encuesta = d; dibujarEncuesta(); });
    else p = api('sitio', { dias: $('periodo').value }).then(function (d) { estado.sitio = d; dibujarSitio(); });
    return p.then(function () { estado.cargado[t] = true; trabajando(false); listo(); })
      .catch(function (e) { trabajando(false); mostrarError(e); });
  }

  function cambiarTab(t) {
    estado.tab = t;
    Array.prototype.forEach.call(document.querySelectorAll('.pestanas button'), function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-tab') === t ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-panel]'), function (s) {
      s.hidden = s.getAttribute('data-panel') !== t;
    });
    var brevo = t === 'sus' || t === 'env';
    $('f-lista').hidden = !brevo;
    $('f-periodo').hidden = brevo;
    try { localStorage.setItem('ailab_admin_tab', t); } catch (e) {}
    mostrarError(null);
    $('estado').textContent = '';
    if (brevo && !estado.lista) return;   // espera a que carguen las listas
    cargarTab(false);
  }

  function iniciar() {
    var guardadaTab = 'sus';
    try { guardadaTab = localStorage.getItem('ailab_admin_tab') || 'sus'; } catch (e) {}
    if (['sus', 'env', 'enc', 'sitio'].indexOf(guardadaTab) === -1) guardadaTab = 'sus';
    cambiarTab(guardadaTab);
    dibujarEnlacesCorreo();
    cargarListas();
  }

  function cargarListas() {
    trabajando(true);
    mostrarError(null);
    return api('listas').then(function (d) {
      trabajando(false);
      estado.listas = d.listas || [];
      var sel = $('lista');
      sel.textContent = '';
      if (!estado.listas.length) throw new Error('sin_listas');
      var guardada = 0;
      try { guardada = +localStorage.getItem('ailab_admin_lista') || 0; } catch (e) {}
      var ids = estado.listas.map(function (l) { return l.id; });
      estado.lista = ids.indexOf(guardada) !== -1 ? guardada : d.predeterminada;
      estado.listas.forEach(function (l) {
        var o = el('option', null, l.nombre);
        o.value = l.id;
        if (l.id === estado.lista) o.selected = true;
        sel.appendChild(o);
      });
      sel.disabled = false;
      if (estado.tab === 'sus' || estado.tab === 'env') cargarTab(false);
    }).catch(function (e) {
      trabajando(false);
      var sel = $('lista'); sel.textContent = ''; sel.appendChild(el('option', null, 'Sin conexión con Brevo'));
      if (estado.tab === 'sus' || estado.tab === 'env') mostrarError(e);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.pestanas button'), function (b) {
    b.addEventListener('click', function () { cambiarTab(b.getAttribute('data-tab')); });
  });
  $('lista').addEventListener('change', function () {
    estado.lista = +this.value;
    try { localStorage.setItem('ailab_admin_lista', String(estado.lista)); } catch (e) {}
    estado.cargado.sus = estado.cargado.env = false;
    cargarTab(true);
  });
  $('periodo').addEventListener('change', function () {
    estado.cargado.enc = estado.cargado.sitio = false;
    cargarTab(true);
  });
  $('f-ed').addEventListener('change', function () { cargarTab(true); });
  $('actualizar').addEventListener('click', function () {
    // Sin listas todavía (por ejemplo, Brevo rechazó la conexión): reintenta desde las listas
    if ((estado.tab === 'sus' || estado.tab === 'env') && !estado.lista) cargarListas();
    else cargarTab(true);
  });
  $('buscar').addEventListener('input', function () { estado.mostrados = POR_PAGINA; dibujarTabla(); });
  $('filtro').addEventListener('change', function () { estado.mostrados = POR_PAGINA; dibujarTabla(); });
  $('mas').addEventListener('click', function () { estado.mostrados += POR_PAGINA; dibujarTabla(); });
  $('exportar').addEventListener('click', exportar);
  $('todas').addEventListener('change', dibujarEnvios);
  $('f-pag').addEventListener('change', dibujarPaginas);
  $('ed-num').addEventListener('input', dibujarEnlacesCorreo);

  iniciar();
})();
