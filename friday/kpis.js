/* Friday · KPIs del equipo (solo administradores)
   Borrador de las métricas por persona: se revisan, se editan y se aprueban una por una.
   Los datos no viajan con el resto de Friday: se piden aparte y el servidor solo se los entrega a las cuentas administradoras.
   Las metas se leen como entregables en números («4 de 4», «9 de cada 10», «Todos»); aquí no se muestran porcentajes de cumplimiento. */
(() => {
  const P = window.P2, esc = P.esc;
  const K = { listo: false, cargando: false, error: '', cargado: false, fichas: [], metricas: [], config: {}, ajustes: { aprobar_propias: false, rev: 0 }, propias: [], visto: 0 };
  const E = { vista: 'equipo', persona: '', q: '', fPersona: '', fArea: '', fFrec: '', fEstado: '', arch: false, borr: {}, carga: '' };
  let sucio = true, eraAdmin = null;

  const FREC = [['mensual', 'Cada mes'], ['trimestral', 'Cada trimestre'], ['anual', 'Cada año']];
  const ESTADO = { borrador: 'Borrador', por_cambiar: 'Por cambiar', aprobada: 'Aprobada' };
  const TIPOS = [['cumplidos_de_total', 'Cumplidos de un total'], ['si_o_no', 'Sí o no'], ['suma_de_otra_metrica', 'Suma del año de otra métrica']];
  const REG = [['al_cierre', 'Al cierre del periodo'], ['cada_semana', 'Cada semana'], ['una_vez_al_mes', 'Una vez al mes']];
  const VENC = [['ultimo_dia_habil_del_mes', 'Fin de mes'], ['ultimo_dia_habil_del_trimestre', 'Fin de trimestre'], ['dia_del_mes', 'Un día del mes'], ['cada_semana', 'Cada semana'], ['fecha_del_anio', 'Una fecha del año'], ['fin_de_pasantia', 'Fin de la pasantía']];
  const DIAS = [['lunes', 'lunes'], ['martes', 'martes'], ['miercoles', 'miércoles'], ['jueves', 'jueves'], ['viernes', 'viernes']];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const SECC = [['metas_de_la_agencia', 'Metas de la agencia'], ['escenarios_economicos', 'Escenarios económicos'], ['plan_por_trimestre', 'Plan por trimestre'], ['niveles', 'Niveles'], ['reglas', 'Reglas'], ['glosario', 'Glosario'], ['ritmo_del_mes', 'Ritmo del mes']];
  const CAMPO = { nombre: 'Nombre', que_debe_cumplir: 'Qué debe cumplir', tipo_calculo: 'Tipo de cálculo', que_se_cuenta: 'Qué se cuenta', que_forma_el_total: 'Qué forma el total', meta_cumplir: 'Meta: cuántos cumplir', meta_de_cada: 'Meta: de cuántos', total_fijo: 'Total fijo', meta_texto: 'Meta', puntos: 'Puntos', se_registra: 'Cuándo se registra', fecha_limite_texto: 'Fecha límite', vencimiento: 'Regla de la fecha límite', codigo_origen: 'Métrica que se suma', revisor_id: 'Revisor', nota: 'Nota', persona_id: 'Persona', frecuencia: 'Frecuencia', archivada: 'Archivada', estado: 'Estado', comentario: 'Comentario', creada: 'Creada', cargo: 'Cargo', area: 'Área', objetivo_clave: 'Objetivo clave', miembro: 'Cuenta de Friday', aprobar_propias: 'Aprobar las propias' };
  const DATOS = ['nombre', 'que_debe_cumplir', 'tipo_calculo', 'que_se_cuenta', 'que_forma_el_total', 'meta_cumplir', 'meta_de_cada', 'total_fijo', 'meta_texto', 'puntos', 'se_registra', 'fecha_limite_texto', 'vencimiento', 'codigo_origen', 'revisor_id', 'nota'];

  const llano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const num = n => String(Math.round(n * 100) / 100).replace('.', ',');
  const pl = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
  const fecha = t => t ? new Date(t * 1000).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '') : '';
  const hora = t => t ? new Date(t * 1000).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '') : '';
  const opts = (lista, v) => lista.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const esAdmin = () => !!(P.live && P.uidMe && P.canAdmin && P.user && P.user.kpis);
  const ficha = id => K.fichas.find(f => f.id === id);
  const nomF = id => (ficha(id) || {}).nombre || '';
  const activas = () => K.metricas.filter(m => !m.archivada);
  const deP = (id, arch) => K.metricas.filter(m => m.persona_id === id && !!m.archivada === !!arch).sort((a, b) => a.orden - b.orden || a.codigo.localeCompare(b.codigo));
  const sumaMes = (id, sin) => Math.round(deP(id).filter(m => m.frecuencia === 'mensual' && m.codigo !== sin).reduce((s, m) => s + (+m.puntos || 0), 0) * 100) / 100;
  const miembro = f => f && f.miembro ? P.mem(f.miembro) : null;

  /* Las mismas reglas del servidor, para mostrar cómo se leerá mientras se escribe. El servidor decide el texto final. */
  const metaTexto = m => m.tipo_calculo === 'si_o_no' ? '1 de 1' : m.total_fijo ? Math.ceil(m.total_fijo * m.meta_cumplir / m.meta_de_cada) + ' de ' + m.total_fijo : m.meta_cumplir === m.meta_de_cada ? (m.meta_texto === 'Todas' ? 'Todas' : 'Todos') : m.meta_cumplir + ' de cada ' + m.meta_de_cada;
  const vencTexto = (v, propio) => { switch (v.tipo) {
    case 'ultimo_dia_habil_del_mes': return 'Fin de mes'; case 'ultimo_dia_habil_del_trimestre': return 'Fin de trimestre';
    case 'dia_del_mes': return 'Día ' + v.dia; case 'fecha_del_anio': return v.dia + ' de ' + MESES[v.mes_numero - 1];
    case 'fin_de_pasantia': return 'Último día de la pasantía o ' + v.respaldo.dia + ' de ' + MESES[v.respaldo.mes_numero - 1];
    default: return propio || 'Cada ' + (DIAS.find(d => d[0] === v.dia) || [0, v.dia])[1]; } };
  const vencDetalle = v => v.tipo === 'dia_del_mes' ? 'Día ' + v.dia + (v.mes === 'mes_siguiente' ? ' del mes siguiente al medido' : ' del mismo mes') : v.tipo === 'cada_semana' ? 'Se registra cada ' + (DIAS.find(d => d[0] === v.dia) || [0, v.dia])[1] : vencTexto(v, '');

  /* ---------- datos ---------- */
  const pedir = (a, o) => P.user.kpis(a, o);
  const traer = async () => {
    if (K.cargando || !esAdmin()) return; K.cargando = true;
    const r = await pedir('kpis'); K.cargando = false;
    if (r.s !== 200) { K.error = r.s === 403 ? 'permiso' : 'red'; K.listo = true; repinta(); return; }
    Object.assign(K, { listo: true, error: '', cargado: !!r.d.cargado, fichas: r.d.fichas || [], metricas: r.d.metricas || [], config: r.d.config || {}, ajustes: r.d.ajustes || K.ajustes, propias: r.d.propias || [], visto: Date.now() });
    repinta();
  };
  const aplica = d => {
    (d.metricas || []).forEach(m => { const i = K.metricas.findIndex(x => x.codigo === m.codigo); if (i < 0) K.metricas.push(m); else K.metricas[i] = m; });
    (d.fichas || []).forEach(f => { const i = K.fichas.findIndex(x => x.id === f.id); if (i >= 0) K.fichas[i] = f; });
    if (d.config) Object.assign(K.config, d.config);
    if (d.ajustes) K.ajustes = d.ajustes;
    if (d.propias) K.propias = d.propias;
  };
  const guardar = async cuerpo => { const r = await pedir('kpis_guardar', { body: cuerpo }); if (r.s === 200) aplica(r.d); return r; };
  const ERR = r => r.s === 0 ? 'No hay conexión. No se guardó nada: inténtalo otra vez.' : r.s === 401 ? 'Tu sesión terminó. Vuelve a entrar para seguir.' : r.d.error === 'permiso' ? 'Solo las cuentas administradoras pueden cambiar los KPIs.'
    : r.d.error === 'propia' ? 'Estas son tus métricas: debe aprobarlas otro administrador.' : r.d.error === 'bloqueada' ? 'Esta métrica ya está aprobada. Para cambiarla, reábrela.'
    : r.d.error === 'suma' ? `Las métricas del mes suman ${num(r.d.suma)} puntos. Deben sumar 100 para aprobarlas todas juntas.` : r.d.error === 'comentario' ? 'Escribe qué hay que cambiar.'
    : r.d.error === 'ocupada' ? `Esa cuenta ya está vinculada a la ficha de ${nomF(r.d.ficha) || 'otra persona'}.` : r.d.error === 'archivada' ? 'Está archivada. Restáurala antes de aprobarla.' : r.d.error === 'estado' ? 'Otra persona ya cambió el estado de esta métrica. Cierra y vuelve a abrirla.'
    : r.d.error === 'formato' ? `Revisa «${CAMPO[r.d.campo] || r.d.campo || 'los datos'}»${r.d.en ? ' en ' + r.d.en : ''}: ese valor no es válido.` : r.d.error === 'no_esta' ? 'Eso ya no existe. Recarga la página.' : 'No se pudo guardar. Inténtalo otra vez.';

  /* ---------- piezas ---------- */
  const ico = d => `<svg class="kz-i" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = { lapiz: ico('<path d="M10.8 2.7a1.45 1.45 0 0 1 2.05 0l.45.45a1.45 1.45 0 0 1 0 2.05L6 12.5l-3.2.7.7-3.2z"/><path d="M9.6 3.9l2.5 2.5"/>'), candado: ico('<rect x="3.2" y="7.2" width="9.6" height="6.2" rx="1.6"/><path d="M5.5 7.2V5.3a2.5 2.5 0 0 1 5 0v1.9"/>'),
    ir: ico('<path d="M6 3.5l4.5 4.5L6 12.5"/>'), mas: ico('<path d="M8 3.2v9.6M3.2 8h9.6"/>'), orden: ico('<path d="M5 12.5v-9M2.6 5.6L5 3.2l2.4 2.4M11 3.5v9M8.6 10.4l2.4 2.4 2.4-2.4"/>'),
    persona: ico('<circle cx="8" cy="5.4" r="2.6"/><path d="M2.9 13.4a5.1 5.1 0 0 1 10.2 0"/>'), hoja: ico('<rect x="3" y="2.2" width="10" height="11.6" rx="1.8"/><path d="M5.6 5.6h4.8M5.6 8h4.8M5.6 10.4h2.8"/>'), ayuda: ico('<circle cx="8" cy="8" r="6"/><path d="M6.3 6.3a1.8 1.8 0 1 1 2.6 1.6c-.6.3-.9.7-.9 1.3"/><path d="M8 11.4v.1"/>') };
  /* La guía se muestra hasta que la persona pulsa «Entendido»; se vuelve a abrir con «Cómo editar». En el teléfono empieza cerrada, para no tapar la lista. */
  const GK = 'friday.kpis.guia';
  let guia = (() => { try { const g = localStorage.getItem(GK); return g === null ? innerWidth > 760 : g !== '0'; } catch (e) { return true; } })();
  const guiaHtml = () => `<section class="kz-card kz-gu" id="kzGuia" aria-label="Cómo editar"><div class="kz-gh"><div><h2>Cómo editar</h2><p class="cap">Duplicar, archivar, pedir un cambio y aprobar están dentro de cada métrica.</p></div><button type="button" class="btn kz-b" data-kz="guia">Entendido</button></div>
      <ul class="kz-gl">
        <li><span class="kz-gi">${IC.lapiz}</span><div><b>Una métrica</b><p>Abre a la persona y toca el lápiz de la fila, o directamente el dato que quieres cambiar: meta, fecha límite o puntos. Cambia lo que necesites y pulsa «Guardar».</p></div></li>
        <li><span class="kz-gi">${IC.mas}</span><div><b>Agregar una métrica</b><p>Con «Agregar métrica», en el grupo que corresponda: cada mes, cada trimestre o cada año.</p></div></li>
        <li><span class="kz-gi">${IC.orden}</span><div><b>Cambiar el orden</b><p>Con las flechas ↑ ↓ de cada fila. Se guarda al momento.</p></div></li>
        <li><span class="kz-gi">${IC.candado}</span><div><b>Una métrica aprobada</b><p>Está bloqueada. Ábrela y pulsa «Reabrir»: vuelve a borrador y ya se puede editar.</p></div></li>
        <li><span class="kz-gi">${IC.persona}</span><div><b>Los datos de la persona</b><p>Con «Editar ficha»: cargo, área, objetivo, quién la revisa y su cuenta de Friday.</p></div></li>
        <li><span class="kz-gi">${IC.hoja}</span><div><b>Metas y reglas de la agencia</b><p>En «Agencia y reglas» se escribe directo en las casillas. Cada sección tiene su «Guardar».</p></div></li>
      </ul></section>`;
  const pill = m => m.archivada ? '<span class="kz-p x">Archivada</span>' : `<span class="kz-p ${m.estado === 'aprobada' ? 'a' : m.estado === 'por_cambiar' ? 'c' : 'b'}">${ESTADO[m.estado] || m.estado}</span>`;
  const barra = (a, t) => `<span class="kz-bar" aria-hidden="true"><i style="width:${t ? Math.round(a / t * 100) : 0}%"></i></span>`;
  const avance = ms => { const a = ms.filter(m => m.estado === 'aprobada').length; return { a, t: ms.length, txt: `${a} de ${ms.length} aprobadas` }; };
  const cabecera = () => {
    const av = avance(activas()), todo = av.t > 0 && av.a === av.t;
    return `<div class="kz-top"><div><h1>KPIs del equipo</h1><p class="cap">Las métricas de cada persona para ${esc(String((K.config.anio || {}).v || 'el año'))}. Solo las ven y las cambian las cuentas administradoras.</p></div>
      <div class="kz-tr"><div class="kz-seg" role="group" aria-label="Sección"><a href="#kpis" ${E.vista !== 'agencia' ? 'aria-current="page"' : ''}>Equipo</a><a href="#kpis/agencia" ${E.vista === 'agencia' ? 'aria-current="page"' : ''}>Agencia y reglas</a></div>
        ${K.cargado ? `<button type="button" class="btn kz-b" data-kz="guia" aria-expanded="${guia}" aria-controls="kzGuia">${IC.ayuda}Cómo editar</button>` : ''}</div></div>
      ${K.cargado ? `<div class="kz-card kz-av"><span class="kz-p ${todo ? 'a' : 'c'} g">${todo ? 'Todo aprobado' : 'Borrador, por aprobar'}</span><div class="kz-avt"><b>${av.a} de ${av.t}</b> métricas aprobadas${barra(av.a, av.t)}</div></div>${guia ? guiaHtml() : ''}` : ''}`;
  };
  const filaMetrica = (m, conPersona, i, n) => {
    const bloq = m.estado === 'aprobada' || m.archivada, c = esc(m.codigo), nom = esc(m.nombre), ed = (k, que) => bloq ? '' : ` data-foco="${k}" title="Editar ${que}"`;
    return `<tr class="kz-row${m.archivada ? ' arch' : ''}${bloq ? ' bloq' : ''}" data-c="${c}">
      ${conPersona ? `<td data-l="Persona"><a href="#kpis/p/${esc(m.persona_id)}">${esc(nomF(m.persona_id))}</a></td>` : ''}
      <td data-l="Métrica" class="kz-n"${ed('nombre', 'el nombre')}><button type="button" class="kz-lnk" data-kz="abrir" data-c="${c}">${nom}</button><small>${c}${m.estado === 'por_cambiar' && m.comentario ? ' · Por cambiar: ' + esc(m.comentario) : ''}</small></td>
      <td data-l="Qué debe cumplir" class="kz-q"${ed('que_debe_cumplir', 'qué debe cumplir')}>${esc(m.que_debe_cumplir)}</td>
      <td data-l="Meta" class="kz-m"${ed('meta_cumplir', 'la meta')}>${esc(m.meta_texto)}</td>
      <td data-l="Fecha límite"${ed('v.tipo', 'la fecha límite')}>${esc(m.fecha_limite_texto)}</td>
      <td data-l="Puntos" class="kz-pt"${ed('puntos', 'los puntos')}>${num(m.puntos)}</td>
      <td data-l="Estado">${pill(m)}</td>
      <td class="kz-ac">${m.archivada ? (conPersona ? '' : `<button type="button" class="btn" data-kz="restaurar" data-c="${c}">Restaurar</button>`)
        : `<button type="button" class="kz-eb" data-kz="abrir" data-c="${c}" title="${bloq ? 'Aprobada: ábrela y pulsa «Reabrir» para cambiarla' : 'Editar esta métrica'}" aria-label="${bloq ? 'Ver' : 'Editar'} «${nom}»">${bloq ? IC.candado : IC.lapiz}<span>${bloq ? 'Ver' : 'Editar'}</span></button>${conPersona ? '' : `<button type="button" class="kz-ib" data-kz="subir" data-c="${c}" title="Subir" aria-label="Subir «${nom}»" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="kz-ib" data-kz="bajar" data-c="${c}" title="Bajar" aria-label="Bajar «${nom}»" ${i === n - 1 ? 'disabled' : ''}>↓</button>`}`}</td></tr>`; };
  const tabla = (ms, conPersona) => `<div class="kz-tw"><table class="kz-t"><thead><tr>${conPersona ? '<th>Persona</th>' : ''}<th>Métrica</th><th>Qué debe cumplir</th><th>Meta</th><th>Fecha límite</th><th>Puntos</th><th>Estado</th><th><span class="sr">${conPersona ? 'Editar' : 'Editar y ordenar'}</span></th></tr></thead><tbody>${ms.map((m, i) => filaMetrica(m, conPersona, i, ms.length)).join('')}</tbody></table></div>`;

  /* ---------- Equipo ---------- */
  const vistaEquipo = () => {
    const areas = [...new Set(K.fichas.map(f => f.area).filter(Boolean))];
    const fs = K.fichas.filter(f => (!E.fPersona || f.id === E.fPersona) && (!E.fArea || f.area === E.fArea));
    const buscando = !!(E.q.trim() || E.fFrec || E.fEstado), q = llano(E.q);
    const filtros = `<div class="kz-fil" role="search"><label class="kz-q1"><span class="sr">Buscar una métrica</span><input type="search" data-kz-f="q" value="${esc(E.q)}" placeholder="Buscar una métrica" autocomplete="off"></label>
      <label><span class="sr">Persona</span><select data-kz-f="fPersona"><option value="">Todas las personas</option>${opts(K.fichas.map(f => [f.id, f.nombre]), E.fPersona)}</select></label>
      <label><span class="sr">Área</span><select data-kz-f="fArea"><option value="">Todas las áreas</option>${opts(areas.map(a => [a, a]), E.fArea)}</select></label>
      <label><span class="sr">Frecuencia</span><select data-kz-f="fFrec"><option value="">Toda frecuencia</option>${opts(FREC, E.fFrec)}</select></label>
      <label><span class="sr">Estado</span><select data-kz-f="fEstado"><option value="">Todo estado</option>${opts(Object.entries(ESTADO), E.fEstado)}</select></label>
      ${buscando || E.fPersona || E.fArea ? '<button type="button" class="btn" data-kz="limpiar">Quitar filtros</button>' : ''}</div>`;
    if (buscando) {
      const ids = fs.map(f => f.id), ms = activas().filter(m => ids.includes(m.persona_id) && (!E.fFrec || m.frecuencia === E.fFrec) && (!E.fEstado || m.estado === E.fEstado)
        && (!q || llano([m.nombre, m.que_debe_cumplir, m.codigo, m.que_se_cuenta, m.nota].join(' ')).includes(q))).sort((a, b) => ids.indexOf(a.persona_id) - ids.indexOf(b.persona_id) || a.orden - b.orden);
      return filtros + `<section class="kz-card"><h2>${pl(ms.length, 'métrica coincide', 'métricas coinciden')}</h2>${ms.length ? tabla(ms, true) : '<p class="kz-vac">Ninguna métrica coincide. Prueba con otra palabra o quita un filtro.</p>'}</section>`;
    }
    const filas = fs.map(f => { const ms = deP(f.id), av = avance(ms), s = sumaMes(f.id), mb = miembro(f), ok = Math.abs(s - 100) < 0.005;
      return `<tr class="kz-row" data-ir="#kpis/p/${esc(f.id)}" title="Abrir las métricas de ${esc(f.nombre)}"><td data-l="Persona" class="kz-n"><a class="kz-lnk" href="#kpis/p/${esc(f.id)}">${esc(f.nombre)}</a><small>${esc(f.cargo)}</small></td>
        <td data-l="Área">${esc(f.area)}</td><td data-l="La revisa">${esc(nomF(f.revisor_id)) || '<span class="dim">Sin revisor</span>'}</td>
        <td data-l="Métricas" class="kz-pt">${ms.length}</td>
        <td data-l="Puntos del mes"><span class="${ok ? '' : 'kz-al'}">${num(s)} de 100</span>${ok ? '' : `<small class="kz-al">${s < 100 ? 'Faltan ' + num(100 - s) : 'Sobran ' + num(s - 100)}</small>`}</td>
        <td data-l="Aprobación" class="kz-avc">${esc(av.txt)}${barra(av.a, av.t)}</td>
        <td data-l="Cuenta de Friday">${mb ? esc(mb.name) : '<span class="kz-al">Sin vincular</span>'}</td>
        <td class="kz-ac"><a class="kz-eb" href="#kpis/p/${esc(f.id)}" aria-label="Abrir las métricas de ${esc(f.nombre)}"><span>Abrir métricas</span>${IC.ir}</a></td></tr>`; }).join('');
    return filtros + `<section class="kz-card"><h2>Equipo</h2><p class="cap">${pl(fs.length, 'ficha', 'fichas')}. Toca una persona para revisar, editar y aprobar sus métricas.</p>
      <div class="kz-tw"><table class="kz-t kz-eq"><thead><tr><th>Persona</th><th>Área</th><th>La revisa</th><th>Métricas</th><th>Puntos del mes</th><th>Aprobación</th><th>Cuenta de Friday</th><th><span class="sr">Abrir</span></th></tr></thead><tbody>${filas}</tbody></table></div></section>`;
  };

  /* ---------- Una persona ---------- */
  const vistaPersona = () => {
    const f = ficha(E.persona);
    if (!f) return `<section class="kz-card"><h2>Esa ficha no existe</h2><p class="cap"><a href="#kpis">Volver al equipo</a></p></section>`;
    const ms = deP(f.id), av = avance(ms), s = sumaMes(f.id), ok = Math.abs(s - 100) < 0.005, mia = K.propias.includes(f.id) && !K.ajustes.aprobar_propias, mb = miembro(f), arch = deP(f.id, true);
    const falta = av.t - av.a, porQue = mia ? 'Son tus métricas: las aprueba otro administrador.' : !ok ? `Las métricas del mes suman ${num(s)} puntos. Deben sumar 100.` : !falta ? 'Ya están todas aprobadas.' : '';
    const grupos = FREC.map(([k, t]) => { const g = ms.filter(m => m.frecuencia === k), sg = Math.round(g.reduce((x, m) => x + (+m.puntos || 0), 0) * 100) / 100;
      const nota = k === 'mensual' ? (ok ? `<span class="kz-ok">Suman 100 puntos</span>` : `<span class="kz-al" role="status">Suman ${num(sg)} puntos: ${sg < 100 ? 'faltan ' + num(100 - sg) : 'sobran ' + num(sg - 100)} para llegar a 100</span>`) : `<span class="dim">Suman ${num(sg)} puntos</span>`;
      return `<section class="kz-card"><div class="kz-gh"><div><h2>${t}</h2><p class="cap">${pl(g.length, 'métrica', 'métricas')} · ${nota}</p></div><button type="button" class="btn kz-b" data-kz="nueva" data-f="${k}">${IC.mas}Agregar métrica</button></div>
        ${g.length ? tabla(g, false) : '<p class="kz-vac">Todavía no hay métricas aquí.</p>'}</section>`; }).join('');
    return `<nav class="kz-volver" aria-label="Ruta"><a href="#kpis">Equipo</a><span aria-hidden="true">/</span><span>${esc(f.nombre)}</span></nav>
      <section class="kz-card kz-fi"><div class="kz-gh"><div><h2 class="kz-nom">${esc(f.nombre)}</h2><p class="cap">${esc([f.cargo, f.area].filter(Boolean).join(' · '))}</p></div><button type="button" class="btn kz-b" data-kz="ficha">${IC.lapiz}Editar ficha</button></div>
        <dl class="kz-dl"><div data-fi="objetivo_clave" title="Editar el objetivo clave"><dt>Objetivo clave</dt><dd>${esc(f.objetivo_clave) || '<span class="dim">Sin definir</span>'}</dd></div>
        <div data-fi="revisor_id" title="Cambiar quién la revisa"><dt>La revisa</dt><dd>${esc(nomF(f.revisor_id)) || '<span class="dim">Sin revisor</span>'}</dd></div>
        <div data-fi="miembro" title="Cambiar la cuenta de Friday"><dt>Cuenta de Friday</dt><dd>${mb ? esc(mb.name) : '<span class="kz-al">Sin vincular</span>'}</dd></div></dl>
        <div class="kz-ap"><div class="kz-avt"><b>${av.a} de ${av.t}</b> métricas aprobadas${barra(av.a, av.t)}</div>
          <div class="kz-apb"><button type="button" class="btn main" data-kz="aprobar-todas" ${porQue ? 'disabled aria-describedby="kzPq"' : ''}>Aprobar todas las de ${esc(f.nombre.split(' ')[0])}</button>${porQue ? `<p class="cap" id="kzPq">${esc(porQue)}</p>` : ''}</div></div></section>
      ${grupos}
      ${arch.length ? `<section class="kz-card"><div class="kz-gh"><div><h2>Archivadas</h2><p class="cap">${pl(arch.length, 'métrica archivada', 'métricas archivadas')}. No cuentan ni suman puntos; se pueden restaurar.</p></div><button type="button" class="btn kz-b" data-kz="ver-arch" aria-expanded="${E.arch}">${E.arch ? 'Ocultar' : 'Mostrar'}</button></div>${E.arch ? tabla(arch, false) : ''}</section>` : ''}`;
  };

  /* ---------- Agencia y reglas ---------- */
  const borrador = k => E.borr[k] || ((K.config[k] || {}).v || []);
  const vistaAgencia = () => {
    const pj = (K.config.puntaje || {}).v, pm = (K.config.primer_mes_con_puntaje || {}).v, en = (K.config.enero || {}).v;
    const mesTxt = pm && /^\d{4}-\d{2}$/.test(pm) ? MESES[+pm.slice(5) - 1] + ' de ' + pm.slice(0, 4) : '';
    const secciones = SECC.map(([k, t]) => { const v = borrador(k), frases = k === 'reglas' || (v.length && typeof v[0] === 'string'), cols = frases ? [] : Object.keys(v[0] || ((K.config[k] || {}).v || [])[0] || {}), dif = !!E.borr[k];
      const cuerpo = frases ? `<ol class="kz-fr">${v.map((x, i) => `<li><textarea rows="2" data-kz-c="${k}|${i}|" aria-label="Regla ${i + 1}">${esc(x)}</textarea><button type="button" class="kz-ib" data-kz="quitar-fila" data-k="${k}" data-i="${i}" aria-label="Quitar la regla ${i + 1}">×</button></li>`).join('')}</ol>`
        : `<div class="kz-tw"><table class="kz-t kz-ed"><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}<th><span class="sr">Quitar</span></th></tr></thead><tbody>${v.map((fila, i) => `<tr>${cols.map(c => `<td data-l="${esc(c)}"><textarea rows="2" data-kz-c="${k}|${i}|${esc(c)}" aria-label="${esc(c)}, fila ${i + 1}">${esc(fila[c] ?? '')}</textarea></td>`).join('')}<td class="kz-ac"><button type="button" class="kz-ib" data-kz="quitar-fila" data-k="${k}" data-i="${i}" aria-label="Quitar la fila ${i + 1}">×</button></td></tr>`).join('')}</tbody></table></div>`;
      return `<section class="kz-card" data-sec="${k}"><div class="kz-gh"><div><h2>${t}</h2></div><div class="kz-gb"><button type="button" class="btn kz-b" data-kz="mas-fila" data-k="${k}">${frases ? 'Agregar regla' : 'Agregar fila'}</button>${dif ? `<button type="button" class="btn" data-kz="deshacer-sec" data-k="${k}">Descartar</button>` : ''}<button type="button" class="btn main" data-kz="guardar-sec" data-k="${k}" ${dif ? '' : 'disabled'}>Guardar</button></div></div>
        ${v.length ? cuerpo : '<p class="kz-vac">Sin contenido todavía.</p>'}<p class="kz-msg" role="status" data-msg="${k}"></p></section>`; }).join('');
    return `${pj ? `<section class="kz-card"><h2>Cómo se calcula el puntaje</h2><ul class="kz-li"><li>Cada mes: ${esc(typeof pj.mensual === 'string' ? pj.mensual : 'puntos logrados ÷ puntos posibles × 100')}. Los puntos de cada métrica salen de cuántas entregas se cumplieron de las exigidas.</li>
        ${pj.trimestral ? `<li>Cada trimestre: ${esc(String(pj.trimestral.promedio_mensual))} de cada 100 puntos salen del promedio de sus meses y ${esc(String(pj.trimestral.metricas_trimestrales))} de las métricas trimestrales.</li>` : ''}
        ${pj.anual ? `<li>Cada año: ${esc(String(pj.anual.promedio_trimestral))} de cada 100 puntos salen del promedio de sus trimestres y ${esc(String(pj.anual.metricas_anuales))} de las métricas anuales.</li>` : ''}
        ${mesTxt ? `<li>El primer mes con puntaje es ${esc(mesTxt)}${en ? '; enero es ' + esc(String(en)) : ''}.</li>` : ''}</ul></section>` : ''}
      <p class="cap kz-ay">${IC.lapiz}Escribe directamente en las casillas. Cada sección se guarda con su botón «Guardar».</p>
      ${secciones}
      <section class="kz-card"><h2>Aprobación</h2><label class="kz-ck"><input type="checkbox" data-kz-aj="aprobar_propias" ${K.ajustes.aprobar_propias ? 'checked' : ''}><span>Permitir que un administrador apruebe sus propias métricas<small>Apagado, las métricas de cada administrador las aprueba otro administrador.</small></span></label><p class="kz-msg" role="status" data-msg="ajustes"></p></section>
      ${cargaHtml(false)}`;
  };
  const cargaHtml = vacio => `<section class="kz-card kz-cg"><h2>${vacio ? 'Todavía no hay métricas' : 'Carga del borrador'}</h2>
      <p class="cap">${vacio ? 'Carga el borrador para empezar a revisarlo. ' : ''}Elige los tres archivos de la carpeta <b>datos</b>: personas.json, metricas.json y configuracion.json. ${vacio ? 'Todo entra como borrador.' : 'Repetir la carga no duplica nada ni cambia lo que ya editaste: solo agrega lo que falte.'}</p>
      <div class="kz-cgr"><input type="file" id="kzArch" accept=".json,application/json" multiple aria-label="Archivos del borrador"><button type="button" class="btn main" data-kz="cargar">Cargar borrador</button></div>
      <p class="kz-msg" role="status" data-msg="carga">${esc(E.carga)}</p></section>`;

  const html = () => {
    if (!P.live || !P.user || !P.user.kpis) return `<section class="kz"><div class="kz-top"><div><h1>KPIs del equipo</h1></div></div><div class="kz-card"><h2>Disponible con Friday en vivo</h2><p class="cap">Los KPIs se guardan en el servidor de Friday y solo los ven las cuentas administradoras.</p></div></section>`;
    if (!esAdmin() && P.uidMe) return `<section class="kz"><div class="kz-top"><div><h1>KPIs del equipo</h1></div></div><div class="kz-card"><h2>Solo para administradores</h2><p class="cap">Esta sección la ven únicamente las cuentas administradoras.</p></div></section>`;
    if (!esAdmin() || !K.listo) return `<section class="kz"><div class="kz-top"><div><h1>KPIs del equipo</h1></div></div><div class="kz-card"><p class="kz-vac" role="status">Cargando los KPIs…</p></div></section>`;
    if (K.error) return `<section class="kz"><div class="kz-top"><div><h1>KPIs del equipo</h1></div></div><div class="kz-card"><h2>${K.error === 'permiso' ? 'Solo para administradores' : 'No se pudieron cargar los KPIs'}</h2><p class="cap">${K.error === 'permiso' ? 'Tu cuenta no es administradora.' : 'Revisa tu conexión.'}</p>${K.error === 'permiso' ? '' : '<button type="button" class="btn main" data-kz="reintentar">Reintentar</button>'}</div></section>`;
    return `<section class="kz">${cabecera()}${!K.cargado ? cargaHtml(true) : E.vista === 'agencia' ? vistaAgencia() : E.vista === 'persona' ? vistaPersona() : vistaEquipo()}</section>`;
  };

  const pintar = v => {
    const ad = esAdmin();
    if (P.live && P.uidMe && !P.canAdmin && P.user) { if (location.hash.slice(1, 5) === 'kpis') { location.replace('#mi-dia'); P.toast('Los KPIs son solo para administradores', null); } return; }
    if (ad && !K.listo && !K.cargando) traer();
    if (ad !== eraAdmin) { eraAdmin = ad; sucio = true; }
    if (!sucio && v.querySelector('.kz')) return;
    const a = document.activeElement, clave = a && v.contains(a) ? (a.dataset.kzF ? `[data-kz-f="${a.dataset.kzF}"]` : a.dataset.kzC ? `[data-kz-c="${CSS.escape(a.dataset.kzC)}"]` : '') : '', pos = clave && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
    v.innerHTML = html(); sucio = false;
    if (clave) { const n = v.querySelector(clave); if (n) { n.focus({ preventScroll: true }); if (pos) try { n.setSelectionRange(pos[0], pos[1]); } catch (e) {} } }
  };
  const repinta = () => { sucio = true; const v = document.querySelector('#view'); if (v && P.V.board === 'kpis') pintar(v); };
  const ruta = h => { const p = h.split('/'); E.vista = p[1] === 'agencia' ? 'agencia' : p[1] === 'p' && p[2] ? 'persona' : 'equipo'; E.persona = E.vista === 'persona' ? decodeURIComponent(p[2]) : ''; sucio = true;
    if (K.listo && esAdmin() && Date.now() - K.visto > 20000) traer();
    /* Friday pospone el repintado mientras el cursor está en un campo de la vista; al cambiar de pantalla dentro de KPIs se pinta igual. */
    setTimeout(() => { if (sucio && document.querySelector('#view .kz')) repinta(); }, 0); };
  P.kpis = { pintar, ruta, visible: esAdmin, titulo: () => 'KPIs del equipo' };

  /* ---------- ventana: una métrica ---------- */
  let dlg, W = null, O = null, modo = '', pedirCambio = false, conflicto = null, ocupado = false, hist = null;
  const ventana = () => { if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'dKpi'; dlg.className = 'kz-d'; document.body.appendChild(dlg);
    dlg.addEventListener('close', () => { if (dlg.open) return;   /* el aviso de cierre puede llegar cuando ya se abrió otra métrica */ W = O = null; modo = ''; hist = null; conflicto = null; pedirCambio = false; }); } return dlg; };
  const cambios = () => { const c = {}; DATOS.concat(['persona_id', 'frecuencia']).forEach(k => { if (JSON.stringify(W[k] ?? null) !== JSON.stringify(O[k] ?? null)) c[k] = W[k]; }); return c; };
  const sumaCon = () => W.frecuencia === 'mensual' && !W.archivada ? Math.round((sumaMes(W.persona_id, W.codigo) + (+W.puntos || 0)) * 100) / 100 : null;
  const pieMetrica = () => {
    const s = sumaCon(), nf = nomF(W.persona_id).split(' ')[0];
    return { meta: 'La persona lee: <b>' + esc(metaTexto(W)) + '</b>', venc: 'La persona lee: <b>' + esc(vencTexto(W.vencimiento, W.vencimiento.tipo === 'cada_semana' ? W.fecha_limite_texto : '')) + '</b> · ' + esc(vencDetalle(W.vencimiento)),
      suma: s === null ? '' : Math.abs(s - 100) < 0.005 ? `<span class="kz-ok">Con esta, las métricas del mes de ${esc(nf)} suman 100 puntos.</span>` : `<span class="kz-al">Con esta, las métricas del mes de ${esc(nf)} suman ${num(s)} puntos: ${s < 100 ? 'faltan ' + num(100 - s) : 'sobran ' + num(s - 100)}. Puedes guardar el borrador igual.</span>` };
  };
  const formMetrica = () => {
    const nueva = modo === 'nueva', bloq = !nueva && (W.estado === 'aprobada' || W.archivada), dis = bloq ? 'disabled' : '', v = W.vencimiento, pie = pieMetrica(), mia = K.propias.includes(W.persona_id) && !K.ajustes.aprobar_propias;
    const origen = K.metricas.filter(m => m.persona_id === W.persona_id && !m.archivada && m.codigo !== W.codigo).map(m => [m.codigo, m.codigo + ' · ' + m.nombre]);
    const dm = (id, val, max) => `<input type="number" inputmode="numeric" min="1" max="${max}" data-w="${id}" value="${esc(String(val ?? ''))}" ${dis}>`;
    const venc = v.tipo === 'dia_del_mes' ? `<label class="kz-fl"><span>Día</span>${dm('v.dia', v.dia, 31)}</label><label class="kz-fl"><span>De qué mes</span><select data-w="v.mes" ${dis}>${opts([['mismo_mes', 'El mismo mes que se mide'], ['mes_siguiente', 'El mes siguiente']], v.mes)}</select></label>`
      : v.tipo === 'cada_semana' ? `<label class="kz-fl"><span>Se registra cada</span><select data-w="v.dia" ${dis}>${opts(DIAS, v.dia)}</select></label><label class="kz-fl"><span>Plazo que lee la persona</span><input type="text" maxlength="80" data-w="fecha_limite_texto" value="${esc(W.fecha_limite_texto || '')}" placeholder="Cada ${esc((DIAS.find(d => d[0] === v.dia) || [0, ''])[1])}" ${dis}></label>`
      : v.tipo === 'fecha_del_anio' || v.tipo === 'fin_de_pasantia' ? (o => `<label class="kz-fl"><span>${v.tipo === 'fin_de_pasantia' ? 'O, como muy tarde, el día' : 'Día'}</span>${dm('v.fdia', o.dia, 31)}</label><label class="kz-fl"><span>Mes</span><select data-w="v.fmes" ${dis}>${opts(MESES.map((m, i) => [String(i + 1), m]), String(o.mes_numero))}</select></label>`)(v.tipo === 'fecha_del_anio' ? v : v.respaldo) : '';
    const aviso = W.archivada ? '<p class="kz-nt">Está archivada: no cuenta ni suma puntos. Restáurala para volver a usarla.</p>' : W.estado === 'aprobada' ? `<p class="kz-nt a">Aprobada${W.aprobada_por ? ' por ' + esc(W.aprobada_por) : ''}${W.aprobada_en ? ' el ' + esc(fecha(W.aprobada_en)) : ''}. Está bloqueada: para cambiarla, reábrela. Volverá a borrador y habrá que aprobarla de nuevo.</p>`
      : W.estado === 'por_cambiar' ? `<p class="kz-nt c">Por cambiar: ${esc(W.comentario || '')}</p>` : '';
    const acciones = nueva ? `<button type="button" class="btn" data-kd="cerrar">Cancelar</button><button type="submit" class="btn main">Crear métrica</button>`
      : W.archivada ? `<button type="button" class="btn" data-kd="cerrar">Cerrar</button><button type="button" class="btn main" data-kd="restaurar">Restaurar</button>`
      : W.estado === 'aprobada' ? `<button type="button" class="btn" data-kd="duplicar">Duplicar</button><span class="kz-sp"></span><button type="button" class="btn" data-kd="cerrar">Cerrar</button><button type="button" class="btn main" data-kd="reabrir">Reabrir</button>`
      : `<button type="button" class="btn" data-kd="duplicar">Duplicar</button><button type="button" class="btn" data-kd="archivar">Archivar</button><span class="kz-sp"></span><button type="button" class="btn" data-kd="pedir">Pedir cambio</button><button type="button" class="btn" data-kd="aprobar" ${mia ? 'disabled aria-describedby="kzMia"' : ''}>Aprobar</button><button type="submit" class="btn main">Guardar</button>`;
    return `<form class="dlg kz-f" novalidate>
      <div class="dhead"><div><h2>${nueva ? 'Nueva métrica' : esc(O.nombre)}</h2><p class="cap" style="margin:4px 0 0">${nueva ? esc(nomF(W.persona_id)) : `${esc(W.codigo)} · ${esc(nomF(O.persona_id))} · versión ${W.version} · ${pill(W)}`}</p></div><button type="button" class="x" data-kd="cerrar" aria-label="Cerrar">×</button></div>
      ${aviso}
      <label class="kz-fl"><span>Nombre</span><input type="text" maxlength="160" data-w="nombre" value="${esc(W.nombre || '')}" required ${dis}></label>
      <label class="kz-fl"><span>Qué debe cumplir</span><textarea rows="3" maxlength="600" data-w="que_debe_cumplir" ${dis}>${esc(W.que_debe_cumplir || '')}</textarea></label>
      <div class="kz-g2"><label class="kz-fl"><span>Persona</span><select data-w="persona_id" ${dis}>${opts(K.fichas.map(f => [f.id, f.nombre]), W.persona_id)}</select></label>
        <label class="kz-fl"><span>Frecuencia</span><select data-w="frecuencia" ${dis}>${opts(FREC, W.frecuencia)}</select></label></div>
      <div class="kz-g2"><label class="kz-fl"><span>Tipo de cálculo</span><select data-w="tipo_calculo" ${dis}>${opts(TIPOS, W.tipo_calculo)}</select></label>
        ${W.tipo_calculo === 'suma_de_otra_metrica' ? `<label class="kz-fl"><span>Métrica que se suma en el año</span><select data-w="codigo_origen" ${dis}><option value="">Elige una métrica</option>${opts(origen, W.codigo_origen || '')}</select></label>` : `<label class="kz-fl"><span>Cuándo se registra</span><select data-w="se_registra" ${dis}>${opts(REG, W.se_registra)}</select></label>`}</div>
      ${W.tipo_calculo === 'suma_de_otra_metrica' ? `<label class="kz-fl"><span>Cuándo se registra</span><select data-w="se_registra" ${dis}>${opts(REG, W.se_registra)}</select></label>` : ''}
      <div class="kz-g2"><label class="kz-fl"><span>Qué se cuenta</span><input type="text" maxlength="300" data-w="que_se_cuenta" value="${esc(W.que_se_cuenta || '')}" ${dis}></label>
        <label class="kz-fl"><span>Qué forma el total</span><input type="text" maxlength="300" data-w="que_forma_el_total" value="${esc(W.que_forma_el_total || '')}" ${dis}></label></div>
      <fieldset class="kz-fs"><legend>Meta</legend>
        ${W.tipo_calculo === 'si_o_no' ? '<p class="cap">Sí o no: se cumple o no se cumple.</p>' : `<div class="kz-g3"><label class="kz-fl"><span>Cumplir</span>${dm('meta_cumplir', W.meta_cumplir, 1000)}</label><label class="kz-fl"><span>De cada</span>${dm('meta_de_cada', W.meta_de_cada, 1000)}</label>
          <label class="kz-fl"><span>Total fijo (opcional)</span><input type="number" inputmode="numeric" min="1" max="100000" data-w="total_fijo" value="${esc(String(W.total_fijo ?? ''))}" placeholder="Cambia cada periodo" ${dis}></label></div>
          ${W.meta_cumplir === W.meta_de_cada && !W.total_fijo ? `<label class="kz-fl kz-ch"><span>Cómo se lee</span><select data-w="meta_texto" ${dis}>${opts([['Todos', 'Todos'], ['Todas', 'Todas']], W.meta_texto === 'Todas' ? 'Todas' : 'Todos')}</select></label>` : ''}`}
        <p class="cap" data-pie="meta">${pie.meta}</p></fieldset>
      <fieldset class="kz-fs"><legend>Fecha límite</legend>
        <div class="kz-g3"><label class="kz-fl"><span>Vence</span><select data-w="v.tipo" ${dis}>${opts(VENC, v.tipo)}</select></label>${venc}</div>
        <p class="cap" data-pie="venc">${pie.venc}</p></fieldset>
      <div class="kz-g2"><label class="kz-fl"><span>Puntos</span><input type="number" inputmode="decimal" min="0" max="100" step="0.1" data-w="puntos" value="${esc(String(W.puntos ?? ''))}" ${dis}></label>
        <label class="kz-fl"><span>Revisor</span><select data-w="revisor_id" ${dis}><option value="">Sin revisor</option>${opts(K.fichas.map(f => [f.id, f.nombre]), W.revisor_id || '')}</select></label></div>
      <p class="cap" data-pie="suma" role="status">${pie.suma}</p>
      <label class="kz-fl"><span>Nota</span><textarea rows="2" maxlength="600" data-w="nota" ${dis}>${esc(W.nota || '')}</textarea></label>
      ${pedirCambio ? `<div class="kz-pc"><label class="kz-fl"><span>Qué hay que cambiar</span><textarea rows="3" maxlength="600" id="kzCom" required></textarea></label><div class="kz-gb"><button type="button" class="btn" data-kd="no-pedir">Cancelar</button><button type="button" class="btn main" data-kd="enviar-pedido">Marcar como «Por cambiar»</button></div></div>` : ''}
      ${conflicto ? `<div class="kz-cf" role="alert"><p><b>Otra persona cambió esta métrica mientras la editabas.</b> No se guardó nada.</p><div class="kz-gb"><button type="button" class="btn" data-kd="ver-actual">Ver la versión actual</button><button type="button" class="btn main" data-kd="encima">Guardar mis cambios encima</button></div></div>` : ''}
      ${mia && !nueva && W.estado !== 'aprobada' && !W.archivada ? '<p class="cap" id="kzMia">Estas son tus métricas: las aprueba otro administrador.</p>' : ''}
      <p class="kz-msg" role="status" id="kzMsg"></p>
      <div class="nfoot kz-ft">${acciones}</div>
      ${nueva ? '' : `<details class="kz-hi"><summary>Historial de cambios</summary><div id="kzHist">${hist ? histHtml(hist) : '<p class="cap">Cargando…</p>'}</div></details>`}
    </form>`;
  };
  const valor = (campo, v) => v === null || v === undefined || v === '' ? 'vacío' : campo === 'vencimiento' ? vencDetalle(v) : campo === 'estado' ? (ESTADO[v] || v) : campo === 'persona_id' || campo === 'revisor_id' ? (nomF(v) || v) : campo === 'frecuencia' ? (FREC.find(f => f[0] === v) || [0, v])[1]
    : campo === 'tipo_calculo' ? (TIPOS.find(f => f[0] === v) || [0, v])[1] : campo === 'se_registra' ? (REG.find(f => f[0] === v) || [0, v])[1] : campo === 'miembro' ? ((P.mem(v) || {}).name || 'una persona del equipo') : v === true ? 'sí' : v === false ? 'no' : typeof v === 'number' ? num(v) : typeof v === 'object' ? pl(Array.isArray(v) ? v.length : Object.keys(v).length, 'elemento', 'elementos') : String(v);
  const histHtml = h => h.length ? `<ol class="kz-hl">${h.map(x => `<li><span>${esc(x.por || 'Alguien')} · ${esc(hora(x.en))}${x.version ? ' · versión ' + x.version : ''}</span><b>${esc(CAMPO[x.campo] || x.campo)}</b>${x.campo === 'creada' ? ' · ' + esc(String(x.despues || '')) : `: <s>${esc(valor(x.campo, x.antes))}</s> <span aria-hidden="true">→</span><span class="sr"> cambió a </span> ${esc(valor(x.campo, x.despues))}`}</li>`).join('')}</ol>` : '<p class="cap">Todavía no hay cambios.</p>';
  const pintaDlg = foco => { const d = ventana(), y = d.scrollTop; d.innerHTML = formMetrica(); d.scrollTop = y; if (foco) { const n = d.querySelector(`[data-w="${foco}"]`); if (n) n.focus({ preventScroll: true }); } };
  const msg = (t, mal) => { const m = dlg && dlg.querySelector('#kzMsg'); if (m) { m.textContent = t || ''; m.classList.toggle('mal', !!mal); if (t) m.scrollIntoView({ block: 'nearest' }); } };
  /* Al tocar un dato de la fila, la ventana se abre con ese campo a la vista. En pantallas táctiles no se enfoca, para no levantar el teclado sin pedirlo. */
  const enfoca = (raiz, ...sels) => { const n = sels.map(q => raiz.querySelector(q)).find(Boolean); if (!n) return; n.scrollIntoView({ block: 'center' }); if (matchMedia('(hover:hover)').matches) { n.focus({ preventScroll: true }); if (n.type === 'number') try { n.select(); } catch (e) {} } };
  const abrir = (m, nueva, foco) => {
    O = JSON.parse(JSON.stringify(m)); W = JSON.parse(JSON.stringify(m)); modo = nueva ? 'nueva' : 'editar'; pedirCambio = false; conflicto = null; hist = null;
    pintaDlg(); const d = ventana(); if (!d.open) d.showModal(); d.scrollTop = 0;
    if (foco) enfoca(d, `[data-w="${foco}"]:not([disabled])`, '[data-w="tipo_calculo"]:not([disabled])');
    if (!nueva) pedir('kpis_historial', { q: '&tipo=metrica&ref=' + encodeURIComponent(m.codigo) }).then(r => { if (!W || W.codigo !== m.codigo) return; hist = r.s === 200 ? (r.d.historial || []) : []; const n = dlg.querySelector('#kzHist'); if (n) n.innerHTML = histHtml(hist); });
  };
  const nuevaMetrica = frec => abrir({ codigo: '', persona_id: E.persona, frecuencia: frec, estado: 'borrador', version: 1, archivada: false, nombre: '', que_debe_cumplir: '', tipo_calculo: 'cumplidos_de_total', que_se_cuenta: '', que_forma_el_total: null, meta_cumplir: 1, meta_de_cada: 1, total_fijo: null, meta_texto: 'Todos', puntos: 0, se_registra: 'al_cierre', fecha_limite_texto: '',
    vencimiento: { tipo: frec === 'mensual' ? 'ultimo_dia_habil_del_mes' : frec === 'trimestral' ? 'ultimo_dia_habil_del_trimestre' : 'fecha_del_anio', dia: 31, mes_numero: 12 }, codigo_origen: null, revisor_id: (ficha(E.persona) || {}).revisor_id || null, nota: null }, true);
  const ponW = (k, raw) => {
    const n = raw === '' ? null : Number(String(raw).replace(',', '.')), v = W.vencimiento;
    if (k === 'v.tipo') W.vencimiento = raw === 'dia_del_mes' ? { tipo: raw, dia: 15, mes: 'mes_siguiente' } : raw === 'cada_semana' ? { tipo: raw, dia: 'viernes' } : raw === 'fecha_del_anio' ? { tipo: raw, dia: 31, mes_numero: 12 } : raw === 'fin_de_pasantia' ? { tipo: raw, respaldo: { dia: 15, mes_numero: 12 } } : { tipo: raw };
    else if (k === 'v.dia') v.dia = v.tipo === 'cada_semana' ? raw : (n || 1);
    else if (k === 'v.mes') v.mes = raw;
    else if (k === 'v.fdia') (v.tipo === 'fecha_del_anio' ? v : v.respaldo).dia = n || 1;
    else if (k === 'v.fmes') (v.tipo === 'fecha_del_anio' ? v : v.respaldo).mes_numero = n || 12;
    else if (['meta_cumplir', 'meta_de_cada'].includes(k)) W[k] = n || 1;
    else if (k === 'total_fijo') W[k] = n || null;
    else if (k === 'puntos') W[k] = n === null || isNaN(n) ? 0 : n;
    else if (['que_forma_el_total', 'nota', 'revisor_id', 'codigo_origen'].includes(k)) W[k] = raw === '' ? null : raw;
    else W[k] = raw;
    if (k === 'tipo_calculo') { if (raw === 'si_o_no') { W.meta_cumplir = 1; W.meta_de_cada = 1; W.total_fijo = 1; } else if (O.tipo_calculo === 'si_o_no' || W.total_fijo === 1 && W.meta_de_cada === 1) W.total_fijo = null; if (raw !== 'suma_de_otra_metrica') W.codigo_origen = null; }
    if (W.vencimiento.tipo !== 'cada_semana' || k === 'v.tipo') { if (k === 'v.tipo') W.fecha_limite_texto = ''; if (W.vencimiento.tipo !== 'cada_semana') W.fecha_limite_texto = vencTexto(W.vencimiento, ''); }
    if (k !== 'meta_texto') W.meta_texto = metaTexto(W); 
  };
  const refrescaPies = () => { const p = pieMetrica(); ['meta', 'venc', 'suma'].forEach(k => { const n = dlg.querySelector(`[data-pie="${k}"]`); if (n) n.innerHTML = p[k]; }); };
  const valida = () => { if (!String(W.nombre || '').trim()) return ['nombre', 'Escribe el nombre de la métrica.']; if (W.tipo_calculo !== 'si_o_no' && W.meta_de_cada < W.meta_cumplir) return ['meta_de_cada', '«De cada» no puede ser menor que «Cumplir».'];
    if (W.tipo_calculo === 'suma_de_otra_metrica' && !W.codigo_origen) return ['codigo_origen', 'Elige la métrica que se suma en el año.']; if (!(W.puntos >= 0 && W.puntos <= 100)) return ['puntos', 'Los puntos van de 0 a 100.']; return null; };
  const guardaMetrica = async encima => {
    if (ocupado) return false; const mal = valida(); if (mal) { msg(mal[1], true); const n = dlg.querySelector(`[data-w="${mal[0]}"]`); if (n) n.focus(); return false; }
    let r; ocupado = true; msg('Guardando…');
    if (modo === 'nueva') r = await guardar({ op: 'nueva', persona_id: W.persona_id, frecuencia: W.frecuencia, datos: Object.fromEntries(DATOS.map(k => [k, W[k]])) });
    else { const c = cambios(); if (!Object.keys(c).length && !encima) { ocupado = false; msg(''); return true; } r = await guardar({ op: 'editar', codigo: W.codigo, rev: encima ? conflicto.rev : O.rev, cambios: c }); }
    ocupado = false;
    if (r.s === 409 && r.d.error === 'conflicto') { conflicto = r.d.actual; aplica({ metricas: [r.d.actual] }); repinta(); pintaDlg(); return false; }
    if (r.s !== 200) { msg(ERR(r), true); return false; }
    const m = r.d.metricas[0]; conflicto = null; repinta();
    if (modo === 'nueva') { dlg.close(); P.toast('Métrica creada en borrador', null); return true; }
    O = JSON.parse(JSON.stringify(m)); W = JSON.parse(JSON.stringify(m)); return true;
  };
  const cambiaEstado = async (a, comentario) => {
    if (ocupado) return; if (a !== 'reabrir' && !(await guardaMetrica(false))) return;
    ocupado = true; msg('Guardando…'); const r = await guardar({ op: 'estado', codigo: W.codigo, rev: O.rev, a, comentario }); ocupado = false;
    if (r.s === 409 && r.d.error === 'conflicto') { conflicto = r.d.actual; aplica({ metricas: [r.d.actual] }); repinta(); pintaDlg(); return; }
    if (r.s !== 200) { msg(ERR(r), true); return; }
    repinta(); const m = r.d.metricas[0];
    if (a === 'reabrir') { abrir(m); msg('Volvió a borrador. Ya puedes editarla.'); return; }
    dlg.close(); P.toast(a === 'aprobar' ? 'Métrica aprobada' : 'Marcada como «Por cambiar»', null);
  };
  document.addEventListener('input', e => { if (!dlg || !W || !dlg.contains(e.target)) return; const k = e.target.dataset.w; if (!k || e.target.tagName === 'SELECT') return; ponW(k, e.target.value); refrescaPies();
    if (['meta_cumplir', 'meta_de_cada', 'total_fijo'].includes(k) && !!dlg.querySelector('[data-w="meta_texto"]') !== (W.meta_cumplir === W.meta_de_cada && !W.total_fijo && W.tipo_calculo !== 'si_o_no')) pintaDlg(k); });
  document.addEventListener('change', e => { if (!dlg || !W || !dlg.contains(e.target)) return; const k = e.target.dataset.w; if (!k || e.target.tagName !== 'SELECT') return; ponW(k, e.target.value); pintaDlg(k); });
  document.addEventListener('submit', e => { if (!dlg || e.target.parentNode !== dlg || !W || e.target.dataset.ficha || e.target.dataset.conf) return; e.preventDefault(); const habia = modo === 'editar' && Object.keys(cambios()).length > 0; guardaMetrica(false).then(ok => { if (ok && W && modo === 'editar') { dlg.close(); if (habia) P.toast('Cambios guardados', null); } }); });
  document.addEventListener('click', async e => {
    const t = e.target.closest?.('#dKpi [data-kd]'); if (!t || !W) return; const k = t.dataset.kd;
    if (k === 'cerrar') dlg.close();
    else if (k === 'pedir') { pedirCambio = true; pintaDlg(); const n = dlg.querySelector('#kzCom'); if (n) { n.scrollIntoView({ block: 'nearest' }); n.focus(); } }
    else if (k === 'no-pedir') { pedirCambio = false; pintaDlg(); }
    else if (k === 'enviar-pedido') { const c = (dlg.querySelector('#kzCom').value || '').trim(); if (c.length < 3) { msg('Escribe qué hay que cambiar.', true); dlg.querySelector('#kzCom').focus(); return; } cambiaEstado('cambiar', c); }
    else if (k === 'aprobar') cambiaEstado('aprobar');
    else if (k === 'reabrir') cambiaEstado('reabrir');
    else if (k === 'ver-actual') { const m = conflicto; conflicto = null; abrir(m); }
    else if (k === 'encima') guardaMetrica(true).then(ok => { if (ok && W) { dlg.close(); P.toast('Cambios guardados', null); } });
    else if (k === 'duplicar') { if (ocupado) return; ocupado = true; const r = await guardar({ op: 'duplicar', codigo: W.codigo }); ocupado = false; if (r.s !== 200) { msg(ERR(r), true); return; } repinta(); abrir(r.d.metricas[0]); msg('Esta es la copia, en borrador.'); }
    else if (k === 'archivar' || k === 'restaurar') { if (ocupado) return; ocupado = true; const r = await guardar({ op: 'editar', codigo: W.codigo, rev: O.rev, cambios: { archivada: k === 'archivar' } }); ocupado = false;
      if (r.s === 409 && r.d.error === 'conflicto') { conflicto = r.d.actual; aplica({ metricas: [r.d.actual] }); repinta(); pintaDlg(); return; } if (r.s !== 200) { msg(ERR(r), true); return; } repinta(); dlg.close(); P.toast(k === 'archivar' ? 'Métrica archivada. Puedes restaurarla desde «Archivadas».' : 'Métrica restaurada', null); }
  });

  /* ---------- ventana: la ficha ---------- */
  const abrirFicha = (f, foco) => { const d = ventana(), ocup = K.fichas.filter(x => x.id !== f.id && x.miembro).map(x => x.miembro); W = null; modo = 'ficha';
    d.innerHTML = `<form class="dlg kz-f" data-ficha="${esc(f.id)}" data-rev="${f.rev}" novalidate><div class="dhead"><div><h2>Editar ficha</h2><p class="cap" style="margin:4px 0 0">${esc(f.nombre)}</p></div><button type="button" class="x" data-kf="cerrar" aria-label="Cerrar">×</button></div>
      <label class="kz-fl"><span>Nombre</span><input type="text" name="nombre" maxlength="80" value="${esc(f.nombre)}" required></label>
      <div class="kz-g2"><label class="kz-fl"><span>Cargo</span><input type="text" name="cargo" maxlength="120" value="${esc(f.cargo || '')}"></label><label class="kz-fl"><span>Área</span><input type="text" name="area" maxlength="60" value="${esc(f.area || '')}"></label></div>
      <label class="kz-fl"><span>Objetivo clave</span><textarea name="objetivo_clave" rows="3" maxlength="600">${esc(f.objetivo_clave || '')}</textarea></label>
      <div class="kz-g2"><label class="kz-fl"><span>La revisa</span><select name="revisor_id"><option value="">Sin revisor</option>${opts(K.fichas.filter(x => x.id !== f.id).map(x => [x.id, x.nombre]), f.revisor_id || '')}</select></label>
        <label class="kz-fl"><span>Cuenta de Friday</span><select name="miembro"><option value="">Sin vincular</option>${P.members().map(m => `<option value="${esc(m.id)}"${m.id === f.miembro ? ' selected' : ''}${ocup.includes(m.id) ? ' disabled' : ''}>${esc(m.name)}${ocup.includes(m.id) ? ' (ya vinculada)' : ''}</option>`).join('')}</select></label></div>
      <p class="cap">La cuenta vinculada sirve para que nadie apruebe sus propias métricas.</p>
      <p class="kz-msg" role="status" id="kzMsg"></p><div class="nfoot kz-ft"><span class="kz-sp"></span><button type="button" class="btn" data-kf="cerrar">Cancelar</button><button type="submit" class="btn main">Guardar ficha</button></div></form>`;
    if (!d.open) d.showModal(); d.scrollTop = 0; if (foco) enfoca(d, `[name="${foco}"]`); };
  document.addEventListener('click', e => { if (e.target.closest?.('#dKpi [data-kf="cerrar"]')) dlg.close(); });
  let alConfirmar = null;
  const confirmar = (titulo, texto, boton, fn) => { const d = ventana(); W = null; modo = 'confirma'; alConfirmar = fn;
    d.innerHTML = `<form class="dlg kz-f kz-cn" data-conf="1" novalidate><div class="dhead"><div><h2>${esc(titulo)}</h2></div><button type="button" class="x" data-kf="cerrar" aria-label="Cerrar">×</button></div><p>${esc(texto)}</p><p class="kz-msg" role="status" id="kzMsg"></p><div class="nfoot kz-ft"><span class="kz-sp"></span><button type="button" class="btn" data-kf="cerrar">Cancelar</button><button type="submit" class="btn main">${esc(boton)}</button></div></form>`;
    if (!d.open) d.showModal(); };
  document.addEventListener('submit', async e => { const f = e.target; if (!dlg || f.parentNode !== dlg || !f.dataset.conf) return; e.preventDefault(); if (ocupado || !alConfirmar) return; ocupado = true; msg('Guardando…'); const r = await alConfirmar(); ocupado = false; if (r) msg(r, true); else dlg.close(); });
  document.addEventListener('submit', async e => { const f = e.target; if (!dlg || f.parentNode !== dlg || !f.dataset.ficha) return; e.preventDefault(); e.stopImmediatePropagation(); if (ocupado) return;
    const c = {}; ['nombre', 'cargo', 'area', 'objetivo_clave', 'revisor_id', 'miembro'].forEach(k => { c[k] = f.elements[k].value.trim() || (k === 'revisor_id' || k === 'miembro' ? null : ''); });
    if (!c.nombre) { msg('Escribe el nombre.', true); f.elements.nombre.focus(); return; }
    ocupado = true; msg('Guardando…'); const r = await guardar({ op: 'ficha', id: f.dataset.ficha, rev: +f.dataset.rev, cambios: c }); ocupado = false;
    if (r.s === 409 && r.d.error === 'conflicto') { aplica({ fichas: [r.d.actual] }); repinta(); f.dataset.rev = r.d.actual.rev; msg('Otra persona cambió esta ficha mientras la editabas. Revisa los datos y pulsa «Guardar ficha» otra vez para guardar los tuyos encima.', true); return; }
    if (r.s !== 200) { msg(ERR(r), true); return; } repinta(); dlg.close(); P.toast('Ficha guardada', null); }, true);

  /* ---------- acciones de la página ---------- */
  const secMsg = (k, t, mal) => { const n = document.querySelector(`.kz [data-msg="${k}"]`); if (n) { n.textContent = t || ''; n.classList.toggle('mal', !!mal); } };
  const copiaSec = k => { if (!E.borr[k]) E.borr[k] = JSON.parse(JSON.stringify((K.config[k] || {}).v || [])); return E.borr[k]; };
  const leer = f => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => { try { ok(JSON.parse(r.result)); } catch (e) { mal(e); } }; r.onerror = mal; r.readAsText(f); });
  const cargarBorrador = async () => {
    const inp = document.querySelector('#kzArch'), fs = [...(inp ? inp.files : [])], d = {};
    if (fs.length < 3) { secMsg('carga', 'Elige los tres archivos: personas.json, metricas.json y configuracion.json.', true); return; }
    try { for (const f of fs) { const j = await leer(f); if (Array.isArray(j) && j[0] && 'codigo' in j[0]) d.metricas = j; else if (Array.isArray(j) && j[0] && 'cargo' in j[0]) d.personas = j; else if (j && !Array.isArray(j) && (j.niveles || j.reglas || j.metas_de_la_agencia)) d.configuracion = j; } }
    catch (e) { secMsg('carga', 'Uno de los archivos no se pudo leer. Deben ser los .json de la carpeta datos.', true); return; }
    if (!d.metricas || !d.personas || !d.configuracion) { secMsg('carga', `Falta ${!d.personas ? 'personas.json' : !d.metricas ? 'metricas.json' : 'configuracion.json'}. Elige los tres archivos a la vez.`, true); return; }
    secMsg('carga', 'Cargando…'); const r = await pedir('kpis_cargar', { body: d });
    if (r.s !== 200) { secMsg('carga', ERR(r), true); return; }
    E.carga = r.d.fichas.nuevas || r.d.metricas.nuevas || r.d.secciones ? `Se cargaron ${pl(r.d.fichas.nuevas, 'ficha', 'fichas')} y ${pl(r.d.metricas.nuevas, 'métrica', 'métricas')} en borrador. Ahora hay ${r.d.fichas.total} fichas y ${r.d.metricas.total} métricas.` : `Ya estaba todo cargado: no se cambió nada. Hay ${r.d.fichas.total} fichas y ${r.d.metricas.total} métricas.`;
    K.listo = false; await traer();
  };
  document.addEventListener('click', async e => {
    const t = e.target.closest?.('.kz [data-kz]'); if (!t) return; const k = t.dataset.kz, m = t.dataset.c ? K.metricas.find(x => x.codigo === t.dataset.c) : null;
    if (k === 'abrir' && m) abrir(m);
    else if (k === 'guia') { guia = !guia; try { localStorage.setItem(GK, guia ? '1' : '0'); } catch (err) {} repinta(); const b = document.querySelector('.kz-tr [data-kz="guia"]'); if (b) b.focus({ preventScroll: true }); if (guia) document.querySelector('#kzGuia')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    else if (k === 'nueva') nuevaMetrica(t.dataset.f);
    else if (k === 'ficha') abrirFicha(ficha(E.persona));
    else if (k === 'limpiar') { Object.assign(E, { q: '', fPersona: '', fArea: '', fFrec: '', fEstado: '' }); repinta(); }
    else if (k === 'ver-arch') { E.arch = !E.arch; repinta(); }
    else if (k === 'reintentar') { K.listo = false; K.error = ''; repinta(); }
    else if (k === 'cargar') cargarBorrador();
    else if (k === 'restaurar' && m) { const r = await guardar({ op: 'editar', codigo: m.codigo, rev: m.rev, cambios: { archivada: false } }); if (r.s === 409 && r.d.actual) aplica({ metricas: [r.d.actual] }); repinta(); P.toast(r.s === 200 ? 'Métrica restaurada' : ERR(r), null); }
    else if ((k === 'subir' || k === 'bajar') && m) { const g = deP(m.persona_id).filter(x => x.frecuencia === m.frecuencia), i = g.indexOf(m), j = k === 'subir' ? i - 1 : i + 1; if (j < 0 || j >= g.length) return;
      [g[i], g[j]] = [g[j], g[i]]; g.forEach((x, n) => { x.orden = n + 1; }); repinta(); const b = document.querySelector(`.kz [data-kz="${k}"][data-c="${CSS.escape(m.codigo)}"]`); (b && !b.disabled ? b : document.querySelector(`.kz [data-kz="${k === 'subir' ? 'bajar' : 'subir'}"][data-c="${CSS.escape(m.codigo)}"]`))?.focus();
      const r = await guardar({ op: 'orden', persona_id: m.persona_id, frecuencia: m.frecuencia, codigos: g.map(x => x.codigo) }); if (r.s !== 200) { P.toast(ERR(r), null); K.listo = false; traer(); } }
    else if (k === 'aprobar-todas') { const f = ficha(E.persona), n = deP(f.id).filter(x => x.estado !== 'aprobada').length;
      confirmar(`Aprobar todas las de ${f.nombre}`, `Vas a aprobar ${pl(n, 'métrica', 'métricas')}. Quedarán bloqueadas: para cambiar una habrá que reabrirla y aprobarla de nuevo.`, `Aprobar ${pl(n, 'métrica', 'métricas')}`,
        async () => { const r = await guardar({ op: 'aprobar_persona', persona_id: f.id }); if (r.s !== 200) return ERR(r); repinta(); P.toast(pl(r.d.metricas.length, 'métrica aprobada', 'métricas aprobadas'), null); return ''; }); }
    else if (k === 'mas-fila') { const s = t.dataset.k, v = copiaSec(s), base = v[0] ?? ((K.config[s] || {}).v || [])[0]; v.push(s === 'reglas' || typeof base === 'string' ? '' : Object.fromEntries(Object.keys(base || { Texto: '' }).map(c => [c, '']))); repinta(); const ult = document.querySelectorAll(`.kz [data-kz-c^="${s}|${v.length - 1}|"]`)[0]; if (ult) ult.focus(); }
    else if (k === 'quitar-fila') { copiaSec(t.dataset.k).splice(+t.dataset.i, 1); repinta(); }
    else if (k === 'deshacer-sec') { delete E.borr[t.dataset.k]; repinta(); }
    else if (k === 'guardar-sec') { const s = t.dataset.k, v = E.borr[s]; if (!v) return; secMsg(s, 'Guardando…'); const r = await guardar({ op: 'config', k: s, rev: (K.config[s] || {}).rev || 0, v });
      if (r.s === 409 && r.d.error === 'conflicto') { K.config[s] = r.d.actual; secMsg(s, 'Otra persona cambió esta sección mientras la editabas. No se guardó nada: pulsa «Guardar» otra vez para guardar la tuya encima, o «Descartar» para ver la suya.', true); return; }
      if (r.s !== 200) { secMsg(s, ERR(r), true); return; } delete E.borr[s]; repinta(); secMsg(s, 'Guardado.'); }
  });
  /* Toda la fila abre lo suyo: es un atajo para el ratón y el dedo. El teclado y los lectores de pantalla usan los botones de la fila. */
  document.addEventListener('click', e => {
    if (e.target.closest?.('a,button,input,select,textarea,label,summary')) return;
    const t = e.target.closest?.('.kz tr[data-c],.kz tr[data-ir],.kz [data-fi]'); if (!t || String(getSelection()).trim()) return;
    if (t.dataset.ir) { location.hash = t.dataset.ir; return; }
    if (t.dataset.fi) { abrirFicha(ficha(E.persona), t.dataset.fi); return; }
    const m = K.metricas.find(x => x.codigo === t.dataset.c), celda = e.target.closest('td[data-foco]'); if (m) abrir(m, false, celda ? celda.dataset.foco : '');
  });
  document.addEventListener('input', e => { const t = e.target; if (!t.closest?.('.kz')) return;
    if (t.dataset.kzF === 'q') { E.q = t.value; repinta(); return; }
    if (t.dataset.kzC) { const [k, i, c] = t.dataset.kzC.split('|'), v = copiaSec(k); if (c) v[+i][c] = t.value; else v[+i] = t.value; const s = t.closest('[data-sec]'), b = s && s.querySelector('[data-kz="guardar-sec"]'); if (b) b.disabled = false; } });
  document.addEventListener('change', async e => { const t = e.target; if (!t.closest?.('.kz')) return;
    if (t.dataset.kzF && t.dataset.kzF !== 'q') { E[t.dataset.kzF] = t.value; repinta(); return; }
    if (t.dataset.kzAj) { const r = await guardar({ op: 'config', k: 'ajustes', rev: K.ajustes.rev, v: { aprobar_propias: t.checked } }); if (r.s === 409 && r.d.actual) K.ajustes = r.d.actual; repinta(); secMsg('ajustes', r.s === 200 ? 'Guardado.' : r.s === 409 ? 'Otra persona cambió este ajuste. Revísalo y vuelve a intentarlo.' : ERR(r), r.s !== 200); } });
})();
