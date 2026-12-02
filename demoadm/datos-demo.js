/* Datos inventados para la demo del panel. Reemplaza fetch para que el panel
   real (../admin/panel.js) los dibuje sin consultar Brevo. */
(function () {
  'use strict';
  var ahora = Date.now(), DIA = 86400000;
  var nombres = ['ana.torres', 'carlos.mena', 'lucia.paredes', 'diego.salazar', 'maria.vega', 'jorge.andrade',
    'sofia.cevallos', 'andres.mora', 'valeria.rios', 'pablo.ortiz', 'camila.ruiz', 'fernando.lopez',
    'daniela.castro', 'ricardo.naranjo', 'gabriela.flores', 'esteban.vera'];
  var empresas = ['distribuidora-andina', 'grupo-pacifico', 'textiles-sierra', 'farmacorp-demo', 'agro-litoral',
    'logistica-norte', 'inmobiliaria-quito', 'alimentos-del-valle', 'ferreteria-central', 'seguros-demo'];
  // Siembra fija: la demo muestra siempre las mismas cifras
  var semilla = 7;
  function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
  var contactos = [];
  for (var i = 0; i < 412; i++) {
    // Más altas en las semanas recientes (crecimiento tras la edición n.º 01)
    var dias = Math.pow(azar(), 1.8) * 84;
    contactos.push({
      email: nombres[i % nombres.length] + (i >= nombres.length ? Math.floor(i / nombres.length) : '') + '@' + empresas[Math.floor(azar() * empresas.length)] + '.example',
      alta: new Date(ahora - dias * DIA - azar() * DIA).toISOString(),
      baja: azar() < 0.045
    });
  }
  contactos.sort(function (a, b) { return a.alta < b.alta ? 1 : -1; });

  function envio(id, asunto, nombre, hace, enviados, ap, cl, ba, re, listas) {
    var entregados = enviados - re;
    return { id: id, asunto: asunto, nombre: nombre, fecha: new Date(ahora - hace * DIA).toISOString(), listas: listas || [7],
      enviados: enviados, entregados: entregados, aperturas: Math.round(entregados * ap), clics: Math.round(entregados * cl), bajas: ba, rebotes: re };
  }
  var R = {
    listas: { listas: [{ id: 7, nombre: 'AI Lab · Suscripción newsletter' }, { id: 2, nombre: 'Clientes · Reporte de competencia' }], predeterminada: 7 },
    suscriptores: { contactos: contactos },
    envios: { envios: [
      envio(14, 'Edición n.º 01: compradores que llegan desde la IA en Black Friday', 'AI Lab · Edición 01', 1, 389, 0.54, 0.142, 2, 6),
      envio(13, 'Ya es parte de AI Lab: así funciona su resumen semanal', 'AI Lab · Bienvenida (automática)', 6, 214, 0.71, 0.233, 0, 2),
      envio(12, 'Reporte mensual de competencia digital · noviembre', 'Reporte clientes nov', 9, 58, 0.62, 0.31, 0, 1, [2]),
      envio(11, 'Edición 00 (piloto): agentes de IA listos para su equipo comercial', 'AI Lab · Piloto', 15, 121, 0.49, 0.118, 1, 3)
    ] }
  };
  window.fetch = function (url) {
    var accion = /accion=(\w+)/.exec(url)[1];
    return new Promise(function (ok) {
      setTimeout(function () { ok({ ok: true, status: 200, json: function () { return Promise.resolve(R[accion]); } }); }, 350);
    });
  };
})();
