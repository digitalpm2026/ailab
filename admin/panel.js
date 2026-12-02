/* AI Lab · panel de administrador.
   Pide los datos a api.php (que consulta Brevo desde el servidor) y los dibuja.
   Todo texto que viene de Brevo se inserta con textContent. */
(function () {
  'use strict';

  var panel = document.getElementById('panel');
  if (!panel) return;
  var CSRF = panel.getAttribute('data-csrf');
  var $ = function (id) { return document.getElementById(id); };
  var DIA = 86400000;
  var POR_PAGINA = 100;

  var estado = { listas: [], lista: 0, contactos: [], envios: [], mostrados: POR_PAGINA };

  var ERRORES = {
    not_configured: 'Falta la clave de la API de Brevo en el servidor. Agréguela como secreto BREVO_API_KEY en GitHub y vuelva a publicar.',
    brevo_key: 'Brevo rechazó la clave de la API. Revise que la clave del secreto BREVO_API_KEY sea correcta y esté activa.',
    brevo_ip: 'Brevo bloqueó la conexión porque no reconoce la IP del servidor. En Brevo, vaya a Seguridad › IP autorizadas y desactive el bloqueo o autorice la IP del servidor de IONOS.',
    brevo_unreachable: 'No se pudo conectar con Brevo. Intente de nuevo en unos minutos.',
    no_session: 'Su sesión terminó. Recargue la página para volver a ingresar.',
    csrf: 'Su sesión terminó. Recargue la página para volver a ingresar.'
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
    p.textContent = ERRORES[e.message] || ('Ocurrió un error al leer Brevo (' + e.message + '). ' + (e.detalle || ''));
    p.hidden = false;
  }

  var fmtFecha = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric' });
  var fmtCorta = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short' });
  var fmtNum = new Intl.NumberFormat('es-EC');
  function fecha(s) { var d = new Date(s); return isNaN(d) ? '–' : fmtFecha.format(d); }
  function pct(a, b) { return b ? (a / b * 100).toFixed(1).replace('.', ',') + ' %' : '–'; }

  function el(tag, cls, texto) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (texto != null) n.textContent = texto;
    return n;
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
    dibujarGrafico();
    dibujarTabla();
  }

  function dibujarGrafico() {
    var cont = $('grafico');
    var semanas = [], inicio = lunes(new Date());
    for (var i = 11; i >= 0; i--) {
      var s = new Date(inicio); s.setDate(s.getDate() - i * 7);
      semanas.push({ desde: s, n: 0 });
    }
    var primera = semanas[0].desde.getTime();
    estado.contactos.forEach(function (c) {
      var t = new Date(c.alta);
      if (isNaN(t) || t.getTime() < primera) return;
      var idx = Math.floor((lunes(t).getTime() - primera) / (7 * DIA) + 0.5);
      if (semanas[idx]) semanas[idx].n++;
    });
    var max = Math.max.apply(null, semanas.map(function (s) { return s.n; })) || 1;

    cont.textContent = '';
    var ejes = cont.nextElementSibling && cont.nextElementSibling.classList.contains('ejes') ? cont.nextElementSibling : null;
    if (!ejes) { ejes = el('div', 'ejes'); cont.parentNode.insertBefore(ejes, cont.nextSibling); }
    ejes.textContent = '';

    var tip = $('tooltip');
    semanas.forEach(function (s, i) {
      var col = el('div', 'col');
      col.tabIndex = 0;
      var etiqueta = 'Semana del ' + fmtCorta.format(s.desde);
      col.setAttribute('aria-label', etiqueta + ': ' + s.n + ' altas');
      // Etiqueta directa solo en la última semana y en el máximo
      if (s.n > 0 && (i === semanas.length - 1 || s.n === max)) col.appendChild(el('span', 'val', String(s.n)));
      var b = el('div', 'barra-g');
      b.style.height = (s.n / max * 85) + '%';
      col.appendChild(b);
      function ver() {
        tip.textContent = '';
        tip.appendChild(el('strong', null, fmtNum.format(s.n) + (s.n === 1 ? ' alta' : ' altas')));
        tip.appendChild(document.createTextNode(etiqueta));
        tip.hidden = false;
        var r = col.getBoundingClientRect(), p = tip.parentNode.getBoundingClientRect();
        var x = r.left - p.left + r.width / 2 - tip.offsetWidth / 2;
        tip.style.left = Math.max(8, Math.min(x, p.width - tip.offsetWidth - 8)) + 'px';
        tip.style.top = (r.top - p.top + 10) + 'px';
      }
      col.addEventListener('pointerenter', ver);
      col.addEventListener('focus', ver);
      col.addEventListener('pointerleave', function () { tip.hidden = true; });
      col.addEventListener('blur', function () { tip.hidden = true; });
      cont.appendChild(col);
      ejes.appendChild(el('span', null, fmtCorta.format(s.desde)));
    });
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
    if (!lista.length) {
      var tr = el('tr'), td = el('td', 'vacio', estado.contactos.length ? 'Ningún correo coincide.' : 'Esta lista todavía no tiene contactos.');
      td.colSpan = 3; tr.appendChild(td); tb.appendChild(tr);
    }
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
  function dibujarEnvios() {
    var todas = $('todas').checked;
    var lista = estado.envios.filter(function (e) { return todas || e.listas.indexOf(estado.lista) !== -1; });
    var tb = $('t-envios');
    tb.textContent = '';
    $('cuenta-env').textContent = fmtNum.format(lista.length) + (lista.length === 1 ? ' campaña' : ' campañas');
    if (!lista.length) {
      var tr = el('tr'), td = el('td', 'vacio', 'Todavía no hay campañas enviadas a esta lista.');
      td.colSpan = 7; tr.appendChild(td); tb.appendChild(tr);
      return;
    }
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
      tb.appendChild(tr);
    });
  }

  /* ---------- Carga ---------- */
  function cargar() {
    mostrarError(null);
    panel.classList.add('cargando');
    $('estado').textContent = 'Consultando Brevo…';
    $('actualizar').disabled = true;
    return Promise.all([
      api('suscriptores', { lista: estado.lista }).then(function (d) {
        estado.contactos = d.contactos || [];
        estado.mostrados = POR_PAGINA;
        dibujarSuscriptores();
      }),
      api('envios').then(function (d) { estado.envios = d.envios || []; dibujarEnvios(); })
    ]).then(function () {
      $('estado').textContent = 'Actualizado a las ' + new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
    }).catch(function (e) {
      $('estado').textContent = '';
      mostrarError(e);
    }).then(function () {
      panel.classList.remove('cargando');
      $('actualizar').disabled = false;
    });
  }

  function iniciar() {
    $('estado').textContent = 'Consultando Brevo…';
    api('listas').then(function (d) {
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
      return cargar();
    }).catch(function (e) {
      $('estado').textContent = '';
      if (e.message === 'sin_listas') { ERRORES.sin_listas = 'La cuenta de Brevo no tiene listas de contactos.'; }
      mostrarError(e);
    });
  }

  $('lista').addEventListener('change', function () {
    estado.lista = +this.value;
    try { localStorage.setItem('ailab_admin_lista', String(estado.lista)); } catch (e) {}
    cargar();
  });
  $('actualizar').addEventListener('click', cargar);
  $('buscar').addEventListener('input', function () { estado.mostrados = POR_PAGINA; dibujarTabla(); });
  $('filtro').addEventListener('change', function () { estado.mostrados = POR_PAGINA; dibujarTabla(); });
  $('mas').addEventListener('click', function () { estado.mostrados += POR_PAGINA; dibujarTabla(); });
  $('exportar').addEventListener('click', exportar);
  $('todas').addEventListener('change', dibujarEnvios);

  iniciar();
})();
