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
  // Encuesta
  var com = [
    ['Me sirvió mucho el caso de Creality, me gustaría ver uno de una empresa ecuatoriana.', 'mucho', 9],
    ['Más plantillas de prompts para el equipo de ventas, por favor.', 'mucho', 10],
    ['El artículo de AWS Quick estuvo bien, pero me faltó saber el precio.', 'algo', 7],
    ['Corto y al grano, así está perfecto.', 'mucho', 9],
    ['Me gustaría algo más aplicado a distribución y logística.', 'algo', 8],
    ['Algunos términos todavía son muy técnicos para mi gerente.', 'poco', 5]
  ];
  R.encuesta = {
    respuestas: 86, completas: 41, util: { mucho: 52, algo: 27, poco: 7 },
    nps: { n: 41, promotores: 22, pasivos: 13, detractores: 6, puntaje: 39, distribucion: [0, 0, 1, 0, 1, 2, 2, 6, 7, 10, 12] },
    temas: { casos: 24, plantillas: 19, herramientas: 15, datos: 9, tendencias: 6 },
    comentarios: com.map(function (c, i) { return { ts: Math.floor((ahora - (i * 0.7 + 0.2) * DIA) / 1000), ed: '01', util: c[1], nps: c[2], texto: c[0] }; }),
    ediciones: ['01']
  };

  // Sitio web
  var dias = [];
  for (var k = 29; k >= 0; k--) {
    var f = new Date(ahora - k * DIA), base = k < 2 ? 210 : k < 6 ? 120 : 45;
    var vistas = Math.round(base + azar() * base * 0.5 + (f.getDay() % 6 === 0 ? -15 : 10));
    dias.push({ dia: f.toISOString().slice(0, 10), vistas: vistas, visitantes: Math.round(vistas * 0.58) });
  }
  var vistasTot = dias.reduce(function (a, x) { return a + x.vistas; }, 0);
  function pag(p, titulo, vistas, lectura, completas, seg) { return { p: p, titulo: titulo, vistas: vistas, visitantes: Math.round(vistas * 0.7), lectura: lectura, completas: completas, segundos: seg }; }
  R.sitio = {
    vistas: vistasTot, visitantes: Math.round(vistasTot * 0.58), clics: 1184,
    dias: dias,
    paginas: [
      pag('/', 'AI Lab · Lo que cambió en IA esta semana', 1420, 46, 18, 52),
      pag('/analisis-black-friday-compradores-desde-ia.html', 'Black Friday: los compradores ya llegan desde la IA', 512, 71, 48, 186),
      pag('/analisis-caso-creality-agentes-ia.html', 'Caso Creality: agentes de IA que triplican el desarrollo', 398, 78, 57, 204),
      pag('/analisis-aws-quick-docs-sheets-slides.html', 'AWS Quick: documentos, hojas y presentaciones con IA', 341, 64, 39, 158),
      pag('/herramienta-ia.html', 'Herramienta IA · Compare su embudo de ventas', 296, 58, 33, 141),
      pag('/analisis-compras-pagadas-por-agentes-ia.html', 'Compras pagadas por agentes de IA', 274, 69, 44, 172),
      pag('/analisis-marketing-ia-contenido-vs-prediccion.html', 'Marketing con IA: de producir contenido a predecir', 221, 61, 35, 149),
      pag('/analisis.html', 'Todos los análisis', 188, 52, 21, 47),
      pag('/encuesta/', '¿Le sirvió esta edición?', 86, 88, 62, 64),
      pag('/analisis-caso-gasco.html', 'Caso Gasco: facturas encontradas en segundos', 74, 66, 41, 133)
    ],
    clics_top: [
      { etiqueta: 'Suscribirse gratis', destino: '#suscribirse', seccion: 'inicio', pagina: '/', n: 214 },
      { etiqueta: 'Leer análisis', destino: '/analisis-black-friday-compradores-desde-ia.html', seccion: 'analisis', pagina: '/', n: 167 },
      { etiqueta: '► Agendar 20 minutos', destino: 'whatsapp', seccion: 'agendar', pagina: '/', n: 92 },
      { etiqueta: 'Ver cómo probarla', destino: '/analisis-aws-quick-docs-sheets-slides.html', seccion: 'herramientas', pagina: '/', n: 88 },
      { etiqueta: 'Hacer el test', destino: '#test-ia', seccion: 'test-ia', pagina: '/', n: 81 },
      { etiqueta: 'Más información', destino: 'whatsapp', seccion: '', pagina: '/analisis-black-friday-compradores-desde-ia.html', n: 57 },
      { etiqueta: 'Ver todos los análisis', destino: '/analisis.html', seccion: 'analisis', pagina: '/', n: 49 },
      { etiqueta: 'Contáctanos', destino: 'whatsapp', seccion: '', pagina: '/analisis-caso-creality-agentes-ia.html', n: 38 },
      { etiqueta: 'Solicitar acceso de 14 días', destino: 'whatsapp', seccion: 'planes', pagina: '/', n: 26 },
      { etiqueta: 'Suscríbete gratis', destino: '#suscribirse', seccion: '', pagina: '/analisis-caso-creality-agentes-ia.html', n: 22 }
    ],
    fuentes: { brevo: 1290, directo: 1105, 'linkedin.com': 512, 'google.com': 388, 'chatgpt.com': 141, whatsapp: 96, 'facebook.com': 44 },
    campanas: { ailab_semanal_01: 1190, bienvenida: 100 },
    dispositivos: { m: Math.round(vistasTot * 0.63), e: Math.round(vistasTot * 0.37) }
  };

  // Clics por enlace de cada campaña
  var WA = 'https://wa.me/593998813569?text=';
  R.enlaces = { enlaces: [
    { url: 'https://ailab.pra2media.com/analisis-black-friday-compradores-desde-ia.html', clics: 61 },
    { url: 'https://ailab.pra2media.com/analisis-caso-creality-agentes-ia.html', clics: 38 },
    { url: 'https://ailab.pra2media.com/encuesta/?ed=01&r=mucho', clics: 31 },
    { url: 'https://ailab.pra2media.com/analisis-aws-quick-docs-sheets-slides.html', clics: 27 },
    { url: WA + 'Quiero%20una%20reuni%C3%B3n%20de%2020%20min%20con%20el%20equipo%20de%20AI%20Lab', clics: 19 },
    { url: 'https://ailab.pra2media.com/encuesta/?ed=01&r=algo', clics: 14 },
    { url: 'https://ailab.pra2media.com/', clics: 11 },
    { url: 'https://ailab.pra2media.com/encuesta/?ed=01&r=poco', clics: 4 }
  ] };

  window.fetch = function (url) {
    var accion = /accion=(\w+)/.exec(url)[1];
    return new Promise(function (ok) {
      setTimeout(function () { ok({ ok: true, status: 200, json: function () { return Promise.resolve(R[accion]); } }); }, 350);
    });
  };
})();
