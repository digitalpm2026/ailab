/* Pra2media Friday · Historial de eliminados.
   Todo lo que alguien elimina (un tablero con sus elementos, una tarea, un cliente, una persona…) queda guardado
   en el servidor. Aquí las cuentas administradoras lo ven, lo recuperan o lo borran para siempre. */
(() => {
  const P = window.P2 || window.P; if (!P) return;
  const $ = s => document.querySelector(s), esc = P.esc;
  const puede = () => !!(P.live && P.canAdmin && P.user && P.user.papelera);
  const q = s => '«' + String(s || 'Sin nombre') + '»';
  const pl = (n, uno, varios) => n === 1 ? uno : n + ' ' + varios;

  /* Qué se eliminó, dicho en una línea y un detalle */
  const describe = l => {
    const n = (c, b) => l.cuenta.filter(x => x.c === c && (b === undefined || x.b === b)).reduce((s, x) => s + x.n, 0);
    const de = c => l.muestra.filter(m => m.c === c), uno = c => (de(c)[0] || {}).t;
    const espejo = n('mi', P.OCULTO), k = { mb: n('mb'), cards: n('cards') || (n('mi') === espejo ? espejo : 0), clients: n('clients'), team: n('team'), mi: n('mi') - espejo, autos: n('autos'), mu: n('mu') + n('updates') };
    const nom = { mb: ['Tablero', 'tableros'], cards: ['Tarea', 'tareas'], clients: ['Cliente', 'clientes'], team: ['Persona', 'personas'], mi: ['Elemento', 'elementos'], autos: ['Automatización', 'automatizaciones'], mu: ['Comentario', 'comentarios'] };
    const tipo = ['mb', 'cards', 'clients', 'team', 'mi', 'autos', 'mu'].find(c => k[c] > 0) || 'mi';
    const nombre = tipo === 'cards' && !n('cards') ? (l.muestra.find(m => m.c === 'mi' && m.b === P.OCULTO) || {}).t : tipo === 'mi' ? (l.muestra.find(m => m.c === 'mi' && m.b !== P.OCULTO) || {}).t : uno(tipo);
    const t = k[tipo] === 1 ? nom[tipo][0] + (nombre ? ' ' + q(nombre) : '') : (k[tipo] || 1) + ' ' + nom[tipo][1];
    const det = [];
    if (tipo === 'mb') { if (k.mi) det.push('con ' + pl(k.mi, '1 elemento', 'elementos')); }
    else if (tipo === 'mi') { const b = l.cuenta.find(x => x.c === 'mi' && x.b !== P.OCULTO); det.push(b && b.bn ? 'del tablero ' + q(b.bn) : 'de un tablero que ya no existe'); }
    else if (k[tipo] > 1) { const v = de(tipo).map(m => m.t).filter(Boolean).slice(0, 2); if (v.length) det.push(v.map(q).join(', ') + (k[tipo] > v.length ? ' y ' + (k[tipo] - v.length) + ' más' : '')); }
    const otros = ['cards', 'clients', 'team', 'autos'].filter(c => c !== tipo && k[c] > 0).map(c => pl(k[c], '1 ' + nom[c][0].toLowerCase(), nom[c][1]));
    if (tipo !== 'mb' && tipo !== 'mi' && k.mi) otros.push(pl(k.mi, '1 elemento', 'elementos'));
    if (otros.length) det.push('junto con ' + otros.join(', '));
    return { t, det: det.join(' · ') };
  };
  const cuando = s => { const d = new Date(s * 1000), h = d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }), hoy = new Date(); hoy.setHours(0, 0, 0, 0); const dias = Math.round((hoy - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
    return (dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : 'el ' + d.toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '')) + ' a las ' + h; };

  let dlg, lotes = [], dias = 90;
  const arma = () => {
    if (dlg) return dlg;
    dlg = document.createElement('dialog'); dlg.id = 'dHist'; dlg.setAttribute('aria-labelledby', 'hzTit');
    dlg.innerHTML = '<div class="dlg"><div class="dhead"><h2 id="hzTit">Historial de eliminados</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div><p class="cap hzint" id="hzInt"></p><div id="hzList" class="hzl" aria-live="polite"></div></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', async e => {
      const r = e.target.closest('[data-hrec]'), b = e.target.closest('[data-hdel]'), id = (r || b || {}).dataset && (r ? r.dataset.hrec : b.dataset.hdel), l = lotes.find(x => x.lote === id);
      if (!l) return;
      const d = describe(l);
      if (r) {
        r.disabled = true; r.textContent = 'Recuperando…';
        const x = await P.user.recuperar(id);
        if (!x) { P.toast('No se pudo recuperar. Revisa tu conexión y vuelve a intentarlo.'); return pinta(); }
        P.toast(x.recuperados ? 'Recuperado: ' + d.t + (x.omitidos ? ' (' + pl(x.omitidos, '1 cosa ya existía', 'cosas ya existían') + ' y no se tocó)' : '') + (x.tableros ? '. Está al final de la lista de su espacio.' : '') : 'No hizo falta: eso ya existe otra vez.');
        carga();
      } else {
        if (!confirm('¿Borrar para siempre ' + d.t + ' del historial?\n\nYa no se podrá recuperar.')) return;
        b.disabled = true;
        P.toast(await P.user.papeleraBorrar(id) ? 'Borrado del historial para siempre' : 'No se pudo borrar. Vuelve a intentarlo.');
        carga();
      }
    });
    return dlg;
  };
  const pinta = estado => {
    const L = $('#hzList'); if (!L) return;
    $('#hzInt').textContent = 'Lo que alguien elimina en Friday queda guardado aquí ' + dias + ' días. Solo los administradores lo ven y pueden recuperarlo.';
    if (estado === 'cargando') { L.innerHTML = '<p class="hzv">Cargando…</p>'; return; }
    if (estado === 'error') { L.innerHTML = '<p class="hzv">No se pudo cargar el historial. Revisa tu conexión y vuelve a abrirlo.</p>'; return; }
    if (!lotes.length) { L.innerHTML = '<p class="hzv"><b>Nada eliminado por ahora.</b>Cuando alguien elimine un tablero, una tarea, un cliente o un elemento, aparecerá aquí para que puedas recuperarlo.</p>'; return; }
    const ahora = Date.now() / 1000;
    L.innerHTML = lotes.map(l => { const d = describe(l), quedan = Math.max(0, dias - Math.floor((ahora - l.en) / 86400));
      return `<div class="hz"><div class="hzn"><b>${esc(d.t)}</b>${d.det ? `<span>${esc(d.det)}</span>` : ''}<small>Lo eliminó ${esc(l.por || 'una cuenta que ya no existe')} ${esc(cuando(l.en))}. ${quedan > 1 ? 'Se guarda ' + quedan + ' días más.' : 'Se borra del historial mañana.'}</small></div><div class="hzb"><button type="button" class="btn main" data-hrec="${esc(l.lote)}">Recuperar</button><button type="button" class="lnk" data-hdel="${esc(l.lote)}">Borrar para siempre</button></div></div>`; }).join('');
  };
  const carga = async () => { const r = await P.user.papelera(); if (!r) return pinta('error'); lotes = r.lotes || []; dias = r.dias || 90; pinta(); };

  P.openHist = () => { if (!puede()) return; arma(); if (!dlg.open) dlg.showModal(); pinta('cargando'); carga(); };
  P.puedeHist = puede;
  /* El botón vive en «Ayuda y ajustes» y solo se muestra a quien administra */
  document.addEventListener('click', e => {
    if (e.target.closest('#bAj')) { const b = $('#bHist'); if (b) b.hidden = !puede(); }
    if (e.target.closest('#bHist')) P.openHist();
  }, true);
})();
