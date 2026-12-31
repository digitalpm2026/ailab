/* Friday · Desempeño (solo administradores)
   Tablero de análisis: indicadores del periodo, lecturas clave, avance de las tareas,
   una tarjeta por persona, carga del equipo, tareas que piden atención y salud por cliente.
   Todo sale de las tareas y los puntos que Friday ya guarda; aquí no se escribe ningún dato. */
(() => {
  const P = window.P2, esc = P.esc, D = 864e5;
  const E = { per: 'mes', ord: 'pts', area: '', who: '', cli: '', todos: false };
  try { const g = JSON.parse(localStorage.getItem('fr-desemp') || '{}'); if (['sem', 'mes', '30', '90'].includes(g.per)) E.per = g.per; if (['pts', 'ot', 'carga', 'atr'].includes(g.ord)) E.ord = g.ord; } catch (e) {}
  const guardar = () => { try { localStorage.setItem('fr-desemp', JSON.stringify({ per: E.per, ord: E.ord })); } catch (e) {} };

  P.esAdmin = () => !(P.live && P.uidMe) || !!P.canAdmin;

  const PER = { sem: ['Semana', 'vs. la semana pasada'], mes: ['Mes', 'vs. el mes pasado'], 30: ['30 días', 'vs. los 30 días anteriores'], 90: ['90 días', 'vs. los 90 días anteriores'] };
  const llano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const marca = c => ((c.client || '').trim() || P.partes(c).marca || '').trim();
  const fin = c => c.st === 'approved';
  const pct = r => Math.round(r * 100);
  const pl = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

  /* Periodo elegido y el tramo anterior con el que se compara. */
  const rango = () => {
    const now = Date.now(), d0 = new Date(); d0.setHours(0, 0, 0, 0);
    if (E.per === 'sem') { const l = new Date(d0); l.setDate(d0.getDate() - ((d0.getDay() + 6) % 7)); const a = l.getTime(); return { a, b: now, pa: a - 7 * D, pb: now - 7 * D }; }
    if (E.per === 'mes') { const a = new Date(d0.getFullYear(), d0.getMonth(), 1).getTime(), pa = new Date(d0.getFullYear(), d0.getMonth() - 1, 1).getTime(); return { a, b: now, pa, pb: Math.min(a, pa + (now - a)) }; }
    const n = +E.per * D; return { a: now - n, b: now, pa: now - 2 * n, pb: now - n };
  };
  const semanas = n => { const l = new Date(); l.setHours(0, 0, 0, 0); l.setDate(l.getDate() - ((l.getDay() + 6) % 7)); return [...Array(n)].map((_, i) => l.getTime() - (n - 1 - i) * 7 * D); };
  const fSem = t => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '');

  /* ---------- piezas ---------- */
  const spark = (vals, cls = '') => { const mx = Math.max(1, ...vals), n = vals.length; if (n < 2) return '';
    const pts = vals.map((v, i) => [(i / (n - 1)) * 100, 22 - (v / mx) * 20]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    return `<svg class="dz-sp ${cls}" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="${d}L100 24L0 24Z"/><path class="ln" d="${d}"/></svg>`; };
  const num = (v, suf = '') => Number.isFinite(v) ? `<span data-n="${v}" data-suf="${esc(suf)}">${P.fmtNum(v)}${esc(suf)}</span>` : '—';
  const delta = (d, masEsBueno, suf, txt) => { if (!Number.isFinite(d)) return `<small class="dl">${esc(txt)}: sin datos</small>`;
    if (!d) return `<small class="dl">Igual ${esc(txt.replace('vs. ', 'que '))}</small>`;
    const bien = (d > 0) === masEsBueno; return `<small class="dl ${bien ? 'up' : 'dn'}"><b>${d > 0 ? '▲' : '▼'} ${P.fmtNum(Math.abs(d))}${esc(suf)}</b> ${esc(txt)}</small>`; };
  const salud = s => s == null ? ['nd', 'Sin datos'] : s >= 80 ? ['ok', 'Al día'] : s >= 60 ? ['mid', 'Atención'] : ['bad', 'En riesgo'];
  const pill = (k, n) => `<span class="dz-h h-${k}"><i aria-hidden="true"></i>${esc(n)}</span>`;
  const vacio = t => `<p class="dz-vac">${esc(t)}</p>`;

  P.views.desempeno = () => {
    if (!P.esAdmin()) return `<section class="dz"><div class="dz-top"><h1>Desempeño</h1></div><div class="dz-card dz-no"><h2>Solo para administradores</h2><p>Esta vista reúne el desempeño de todo el equipo y solo la ven las cuentas administradoras.</p></div></section>`;
    const now = Date.now(), hoy = P.today(), R = rango(), en = (t, a, b) => t >= a && t < b;
    /* Lo que está en el pool y sin fecha todavía no es una tarea oficial de nadie: no cuenta en ningún indicador. */
    const conPool = P.cards().filter(c => !c.off), todas = conPool.filter(c => !P.enPool(c));
    const areas = [...new Set(P.members().map(m => m.area).filter(Boolean))];
    const enAmbito = c => (!E.area || P.areaOf(c) === E.area) && (!E.who || P.isOf(c, E.who)) && (!E.cli || llano(marca(c)) === E.cli);
    const cs = todas.filter(enAmbito), nPool = conPool.filter(c => P.enPool(c) && enAmbito(c)).length;
    const abiertas = cs.filter(c => !fin(c));
    const atrasada = c => !fin(c) && !!c.due && c.due < hoy && !P.sinCerrar(c, now);
    const ent = (l, a, b) => l.filter(c => c.scored && en(c.okAt, a, b));
    const eA = ent(cs, R.a, R.b), eP = ent(cs, R.pa, R.pb);
    const ot = l => l.length ? l.filter(c => c.ok).length / l.length : null;
    const otA = ot(eA), otP = ot(eP);
    const atr = abiertas.filter(atrasada), probs = abiertas.map(c => ({ c, i: P.issue(c, now) })).filter(x => x.i);
    const rondas = l => l.length ? l.reduce((s, c) => s + (+c.rounds || 0), 0) / l.length : null;
    const rA = rondas(eA), rP = rondas(eP);
    const nS = E.per === '90' ? 13 : 8, W = semanas(nS);
    const porSem = (l, campo) => W.map(s => l.filter(c => en(c[campo], s, s + 7 * D) && (campo !== 'okAt' || c.scored)).length);
    const sEnt = porSem(cs, 'okAt'), sCre = porSem(cs, 'created');
    const sOt = W.map(s => { const l = ent(cs, s, s + 7 * D); return l.length ? pct(ot(l)) : 0; });
    const txt = PER[E.per][1];

    /* ---------- filtros ---------- */
    const cliOpts = [...new Map(todas.map(c => marca(c)).filter(Boolean).map(n => [llano(n), n])).entries()].sort((x, y) => x[1].localeCompare(y[1]));
    const sel = (f, v, vac, ops) => `<label class="dz-sel"><span class="sr">${esc(vac)}</span><select data-dz-f="${f}" aria-label="${esc(vac)}"><option value="">${esc(vac)}</option>${ops.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
    const filtros = `<div class="dz-fil"><div class="dz-seg" role="group" aria-label="Periodo">${Object.entries(PER).sort((x, y) => ['sem', 'mes', '30', '90'].indexOf(x[0]) - ['sem', 'mes', '30', '90'].indexOf(y[0])).map(([k, v]) => `<button type="button" data-dz="per" data-v="${k}" aria-pressed="${E.per === k}">${v[0]}</button>`).join('')}</div>
      ${sel('area', E.area, 'Todos los departamentos', areas.map(a => [a, P.areaN(a)]))}${sel('who', E.who, 'Todo el equipo', P.members().map(m => [m.id, m.name]))}${sel('cli', E.cli, 'Todos los clientes', cliOpts)}
      ${E.area || E.who || E.cli ? '<button type="button" class="dz-x" data-dz="limpiar">Quitar filtros</button>' : ''}</div>`;

    /* ---------- indicadores ---------- */
    const tile = (lab, val, extra, sp = '') => `<div class="dz-card dz-k"><span class="lb">${esc(lab)}</span><b class="vl">${val}</b>${extra}${sp}</div>`;
    const kpis = `<div class="dz-ks">
      ${tile('Entregas aprobadas', num(eA.length), delta(eA.length - eP.length, true, '', txt), spark(sEnt))}
      ${tile('Entregas a tiempo', otA == null ? '—' : num(pct(otA), ' %'), otA == null ? '<small class="dl">Sin entregas en el periodo</small>' : (otP == null ? `<small class="dl">${esc(txt)}: sin datos</small>` : pct(otA) === pct(otP) ? `<small class="dl">Igual ${esc(txt.replace('vs. ', 'que '))}</small>` : `<small class="dl ${otA > otP ? 'up' : 'dn'}"><b>${otA > otP ? '▲ Subió' : '▼ Bajó'}</b> desde ${pct(otP)} % ${esc(txt.replace('vs. el ', 'del ').replace('vs. la ', 'de la ').replace('vs. los ', 'de los '))}</small>`), spark(sOt))}
      ${tile('Tareas abiertas', num(abiertas.length), `<small class="dl">${pl(abiertas.filter(c => c.st === 'doing').length, 'en curso', 'en curso')} · ${abiertas.filter(c => c.st === 'review' || c.st === 'client').length} esperando a alguien${nPool ? '<br>' + nPool + ' en el pool sin fecha, no ' + (nPool === 1 ? 'cuenta' : 'cuentan') : ''}</small>`)}
      ${tile('Atrasadas', `<span class="${atr.length ? 'neg' : ''}">${num(atr.length)}</span>`, `<small class="dl">${abiertas.length ? pct(atr.length / abiertas.length) + ' % de las abiertas' : 'Sin tareas abiertas'}</small>`)}
      ${tile('Trabadas', `<span class="${probs.length ? 'neg' : ''}">${num(probs.length)}</span>`, `<small class="dl">Bloqueadas, sin movimiento o con revisión atrasada</small>`)}
      ${tile('Rondas de cambios por entrega', rA == null ? '—' : num(Math.round(rA * 10) / 10), rA == null ? '<small class="dl">Sin entregas en el periodo</small>' : delta(rP == null ? NaN : Math.round((rA - rP) * 10) / 10, false, '', txt))}
    </div>`;

    /* ---------- por persona ---------- */
    const pts = {}; Object.values(P.S.events).forEach(e => { if (en(e.at, R.a, R.b)) pts[e.who] = (pts[e.who] || 0) + e.pts; });
    const gente = P.members(E.area || undefined).map(m => { const mias = todas.filter(c => c.owner === m.id && (!E.cli || llano(marca(c)) === E.cli));
      const ab = mias.filter(c => !fin(c)), e = ent(mias, R.a, R.b);
      return { m, ab: ab.length, curso: ab.filter(c => c.st === 'doing').length, atr: ab.filter(atrasada).length, e: e.length, ok: e.filter(c => c.ok).length, ot: ot(e), pts: pts[m.id] || 0, ron: e.reduce((s, c) => s + (+c.rounds || 0), 0), sp: porSem(mias, 'okAt') }; });
    const ORD = { pts: (a, b) => b.pts - a.pts || b.e - a.e, ot: (a, b) => (b.ot ?? -1) - (a.ot ?? -1) || b.e - a.e, carga: (a, b) => b.ab - a.ab, atr: (a, b) => b.atr - a.atr || b.ab - a.ab };
    const orden = [...gente].sort((a, b) => ORD[E.ord](a, b) || a.m.name.localeCompare(b.m.name));
    const tarjeta = (x, i) => { const s = x.ot == null ? 'nd' : x.ot >= .8 ? 'ok' : x.ot >= .6 ? 'mid' : 'bad';
      const chips = [x.curso > P.WIP ? ['mid', 'Carga alta'] : null, !x.ab ? ['nd', 'Libre'] : null, x.atr ? ['bad', pl(x.atr, 'atrasada', 'atrasadas')] : null, x.e && x.ron / x.e >= 1 ? ['mid', 'Mucho retrabajo'] : null].filter(Boolean);
      return `<button type="button" class="dz-card dz-p${E.who === x.m.id ? ' on' : ''}" data-dz="who" data-id="${esc(x.m.id)}" aria-pressed="${E.who === x.m.id}" style="--i:${i}">
        <span class="hd">${P.av(x.m.id)}<span class="nm"><b>${esc(x.m.name)}</b><small>${esc(P.areaN(x.m.area) || 'Sin departamento')}${x.m.role === 'jefe' ? ' · Lidera' : ''}</small></span><span class="pos" aria-hidden="true">${i + 1}</span></span>
        <span class="big"><b>${x.ot == null ? '—' : num(pct(x.ot), ' %')}</b><small>${x.ot == null ? 'Sin entregas en el periodo' : `a tiempo · ${x.ok} de ${pl(x.e, 'entrega', 'entregas')}`}</small></span>
        <span class="dz-m m-${s}" role="img" aria-label="${x.ot == null ? 'Sin entregas' : pct(x.ot) + ' % a tiempo'}"><i style="--w:${x.ot == null ? 0 : pct(x.ot)}%"></i></span>
        <span class="st4"><span><b>${num(x.e)}</b><small>Entregas</small></span><span><b>${num(x.ab)}</b><small>Abiertas</small></span><span><b class="${x.atr ? 'neg' : ''}">${num(x.atr)}</b><small>Atrasadas</small></span><span><b>${num(x.pts)}</b><small>Puntos</small></span></span>
        ${spark(x.sp, 'p')}<span class="cap2">Entregas por semana, últimas ${nS}</span>
        ${chips.length ? `<span class="chs">${chips.map(([k, n]) => pill(k, n)).join('')}</span>` : ''}</button>`; };
    const ORDN = { pts: 'Puntos', ot: 'A tiempo', carga: 'Carga', atr: 'Atrasadas' };
    const personas = `<section class="dz-sec"><div class="dz-sh"><div><h2>Desempeño por persona</h2><p class="cap">Toca una tarjeta para ver todo el tablero solo con sus tareas.</p></div>
      <div class="dz-seg" role="group" aria-label="Ordenar por">${Object.entries(ORDN).map(([k, n]) => `<button type="button" data-dz="ord" data-v="${k}" aria-pressed="${E.ord === k}">${n}</button>`).join('')}</div></div>
      ${orden.length ? `<div class="dz-ps">${orden.map(tarjeta).join('')}</div>` : vacio('No hay personas en este departamento.')}</section>`;

    /* ---------- avance ---------- */
    const mx = Math.max(1, ...sEnt, ...sCre), paso = mx <= 4 ? 2 : mx <= 10 ? 5 : mx <= 20 ? 10 : Math.ceil(mx / 20) * 10, tope = Math.ceil(mx / paso) * paso;
    const X = i => ((i + .5) / nS) * 100, Y = v => 100 - (v / tope) * 100;
    const linea = v => v.map((n, i) => (i ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(n).toFixed(2)).join('');
    const hay = sEnt.some(Boolean) || sCre.some(Boolean);
    const graf = hay ? `<div class="dz-plot"><div class="yg">${[tope, tope / 2, 0].map(v => `<span style="bottom:${(v / tope) * 100}%"><em>${P.fmtNum(v)}</em></span>`).join('')}</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="a1" d="${linea(sEnt)}L${X(nS - 1).toFixed(2)} 100L${X(0).toFixed(2)} 100Z"/><path class="l2" d="${linea(sCre)}"/><path class="l1" d="${linea(sEnt)}"/></svg>
        ${W.map((s, i) => `<div class="bd" tabindex="0" role="img" aria-label="Semana del ${esc(fSem(s))}: ${sEnt[i]} entregadas, ${sCre[i]} creadas" data-tip="Semana del ${esc(fSem(s))}|${sEnt[i]} entregadas|${sCre[i]} creadas" style="left:${(i / nS) * 100}%;width:${100 / nS}%"><i class="d2" style="bottom:${(sCre[i] / tope) * 100}%"></i><i class="d1" style="bottom:${(sEnt[i] / tope) * 100}%"></i></div>`).join('')}</div>
        <div class="xg">${W.map((s, i) => `<span>${i === nS - 1 ? 'En curso' : nS > 8 && i % 2 ? '' : esc(fSem(s))}</span>`).join('')}</div>
        <div class="dz-lg"><span><i class="k1"></i>Entregadas <b>${sEnt[nS - 1]}</b> esta semana</span><span><i class="k2"></i>Creadas <b>${sCre[nS - 1]}</b> esta semana</span></div>
        <table class="sr"><caption>Tareas creadas y entregadas por semana</caption><tr><th>Semana</th><th>Entregadas</th><th>Creadas</th></tr>${W.map((s, i) => `<tr><td>${esc(fSem(s))}</td><td>${sEnt[i]}</td><td>${sCre[i]}</td></tr>`).join('')}</table>` : vacio('Todavía no hay tareas creadas ni entregadas en estas semanas.');
    const EST = ['todo', 'doing', 'review', 'changes', 'client', 'hold', 'none'], cEst = EST.map(k => abiertas.filter(c => c.st === k).length), mE = Math.max(1, ...cEst);
    const estados = abiertas.length ? `<div class="dz-ml">${EST.map((k, i) => `<div class="r" data-tip="${esc(P.ST[k].n)}|${pl(cEst[i], 'tarea', 'tareas')}|${pct(cEst[i] / abiertas.length)} % de las abiertas"><span class="n"><i class="e-${k}" aria-hidden="true"></i>${esc(P.ST[k].n)}</span><span class="t"><i style="--w:${(cEst[i] / mE) * 100}%"></i></span><b>${cEst[i]}</b></div>`).join('')}</div>` : vacio('No hay tareas abiertas.');
    const avance = `<div class="dz-2"><section class="dz-card"><h2>Creadas y entregadas por semana</h2><p class="cap">Si se crean más de las que se entregan varias semanas seguidas, el pendiente crece. La última semana va en curso.</p>${graf}</section>
      <section class="dz-card"><h2>Dónde están las tareas abiertas</h2><p class="cap">${pl(abiertas.length, 'tarea abierta', 'tareas abiertas')}, por estado.</p>${estados}</section></div>`;

    /* ---------- carga y atención ---------- */
    const cg = [...gente].sort((a, b) => b.ab - a.ab || a.m.name.localeCompare(b.m.name)), mC = Math.max(1, ...cg.map(x => x.ab));
    const carga = cg.length ? `<div class="dz-cg">${cg.map(x => `<div class="r" tabindex="0" role="img" aria-label="${esc(x.m.name)}: ${x.ab} abiertas, ${x.atr} atrasadas" data-tip="${esc(x.m.name)}|${pl(x.ab, 'tarea abierta', 'tareas abiertas')}|${x.atr} atrasadas · ${x.curso} en curso"><span class="n">${P.av(x.m.id)}${esc(P.first(x.m.id) || x.m.name)}</span><span class="t">${x.ab - x.atr ? `<i class="ok" style="--w:${((x.ab - x.atr) / mC) * 100}%"></i>` : ''}${x.atr ? `<i class="bad" style="--w:${(x.atr / mC) * 100}%"></i>` : ''}</span><b>${x.ab}</b></div>`).join('')}</div>
      <div class="dz-lg"><span><i class="q ok"></i>Al día</span><span><i class="q bad"></i>Atrasadas</span></div>` : vacio('No hay personas en este departamento.');
    const PRI = { Critica: 0, Alta: 1, Media: 2, Baja: 3 }, lim = P.ymd(new Date(now + 2 * D));
    const KIND = { 4: 'Revisión atrasada', 3: 'Bloqueada', 2.5: 'Cliente sin responder', 2: 'Vencida', 1: 'Sin movimiento' };
    const crit = abiertas.map(c => ({ c, i: P.issue(c, now) })).filter(x => x.i || ((x.c.prio === 'Critica' || x.c.prio === 'Alta') && x.c.due && x.c.due <= lim))
      .sort((a, b) => ((b.i?.s || 0) - (a.i?.s || 0)) || ((PRI[a.c.prio] ?? 9) - (PRI[b.c.prio] ?? 9)) || P.byDue(a.c, b.c));
    const atencion = crit.length ? `<div class="dz-at">${crit.slice(0, 7).map(({ c, i }) => { const p = P.partes(c);
      return `<button type="button" class="r" data-act="open" data-id="${esc(c.id)}"><span class="tg ${i ? (i.s >= 3 ? 'bad' : 'mid') : 'pri'}">${esc(i ? KIND[i.s] : 'Prioridad ' + P.prioN(c.prio).replace(/[^\p{L}\s]/gu, '').trim().toLowerCase())}</span><span class="tx"><b>${esc(p.tarea)}</b><small>${esc(p.marca || 'Sin marca')}${c.due ? ' · ' + (c.due === hoy ? 'vence hoy' : (c.due < hoy ? 'venció el ' : 'vence el ') + esc(P.fmtDate(c.due))) : ''}</small></span>${P.av(c.owner)}</button>`; }).join('')}</div>${crit.length > 7 ? `<p class="cap">Y ${crit.length - 7} más. El detalle completo está en Resumen general.</p>` : ''}` : '<p class="dz-okm">Nada pide atención urgente.</p>';
    const medio = `<div class="dz-2"><section class="dz-card"><h2>Carga del equipo</h2><p class="cap">Tareas abiertas de cada persona. Sirve para repartir antes de asignar algo nuevo.</p>${carga}</section>
      <section class="dz-card"><h2>Piden atención${crit.length ? ` <span class="dz-c">${crit.length}</span>` : ''}</h2><p class="cap">Tareas trabadas, y las de prioridad alta que vencen en los próximos dos días.</p>${atencion}</section></div>`;

    /* ---------- clientes ---------- */
    const mapa = new Map(); todas.filter(c => (!E.area || P.areaOf(c) === E.area) && (!E.who || P.isOf(c, E.who))).forEach(c => { const n = marca(c); if (!n) return; const k = llano(n); if (!mapa.has(k)) mapa.set(k, { k, n, l: [] }); mapa.get(k).l.push(c); });
    const manual = Object.fromEntries(P.clientList().filter(c => c.st).map(c => [llano(c.name), P.CLI.find(x => x.k === c.st)?.n || '']));
    const cls = [...mapa.values()].map(o => { const ab = o.l.filter(c => !fin(c)), e = ent(o.l, R.a, R.b), at = ab.filter(atrasada).length, blq = ab.filter(c => c.blk).length,
        esp = ab.filter(c => c.st === 'client' && P.waitH(c) > P.CWAIT).length, ron = e.reduce((s, c) => s + (+c.rounds || 0), 0) + ab.reduce((s, c) => s + (+c.rounds || 0), 0), o2 = ot(e);
      let s = null; if (ab.length || e.length) { s = 100; if (ab.length) s -= 50 * (at / ab.length); s -= Math.min(30, blq * 15); s -= Math.min(20, esp * 10); s -= Math.min(20, (ron / Math.max(1, e.length + ab.length)) * 20); if (e.length >= 3 && o2 < .8) s -= (0.8 - o2) * 50; s = Math.max(0, Math.round(s)); }
      const porq = [at ? pl(at, 'atrasada', 'atrasadas') : '', blq ? pl(blq, 'bloqueada', 'bloqueadas') : '', esp ? esp + ' sin respuesta del cliente' : '', ron ? pl(ron, 'ronda de cambios', 'rondas de cambios') : ''].filter(Boolean);
      return { ...o, ab: ab.length, e: e.length, at, ron, esp, ot: o2, s, porq, kam: P.kamOf({ client: o.n }) }; })
      .filter(o => o.ab || o.e).sort((a, b) => (a.s ?? 101) - (b.s ?? 101) || b.ab - a.ab || a.n.localeCompare(b.n));
    const cuenta = { bad: 0, mid: 0, ok: 0 }; cls.forEach(o => { const k = salud(o.s)[0]; if (cuenta[k] != null) cuenta[k]++; });
    const verCls = E.todos ? cls : cls.slice(0, 8);
    const clientes = `<section class="dz-card dz-cl"><div class="dz-sh"><div><h2>Salud por cliente</h2><p class="cap">Friday la calcula con las tareas atrasadas, las bloqueadas, las esperas del cliente y las rondas de cambios. Primero, los que más atención piden.</p></div>
        ${cls.length ? `<div class="dz-lg sm">${pill('bad', pl(cuenta.bad, 'en riesgo', 'en riesgo'))}${pill('mid', cuenta.mid + ' en atención')}${pill('ok', cuenta.ok + ' al día')}</div>` : ''}</div>
      ${cls.length ? `<div class="dz-tw"><table class="dz-t"><thead><tr><th>Cliente</th><th>Salud</th><th class="nu">Abiertas</th><th class="nu">Atrasadas</th><th class="nu">Entregas</th><th class="nu">A tiempo</th><th class="nu">Rondas</th><th>KAM</th></tr></thead><tbody>
        ${verCls.map((o, i) => { const [k, n] = salud(o.s); return `<tr class="${E.cli === o.k ? 'on' : ''}" style="--i:${i}"><th scope="row"><button type="button" data-dz="cli" data-k="${esc(o.k)}" aria-pressed="${E.cli === o.k}">${esc(o.n)}</button></th>
          <td><span class="sl">${pill(k, n)}<span class="dz-m m-${k} mini" aria-hidden="true"><i style="--w:${o.s ?? 0}%"></i></span><em>${o.s ?? '—'}</em></span><small>${esc(o.porq.join(' · ') || 'Sin alertas')}${manual[o.k] ? ` · marcado a mano: ${esc(manual[o.k].toLowerCase())}` : ''}</small></td>
          <td class="nu">${o.ab}</td><td class="nu${o.at ? ' neg' : ''}">${o.at}</td><td class="nu">${o.e}</td><td class="nu">${o.ot == null ? '—' : pct(o.ot) + ' %'}</td><td class="nu">${o.ron}</td><td>${o.kam ? P.av(o.kam) : '<span class="dim">—</span>'}</td></tr>`; }).join('')}</tbody></table></div>
        ${cls.length > 8 ? `<button type="button" class="dz-mas" data-dz="todos" aria-expanded="${E.todos}">${E.todos ? 'Ver menos' : `Ver los ${cls.length} clientes`}</button>` : ''}` : vacio('No hay tareas con cliente en este periodo.')}</section>`;

    /* ---------- lecturas clave ---------- */
    const L = [], nom = id => P.first(id) || P.nm(id), lista = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a[0] || '';
    if (eA.length || eP.length) { const d = eA.length - eP.length; L.push([d < 0 ? 'mid' : d > 0 ? 'ok' : 'nd', d ? `Las entregas ${d > 0 ? 'subieron' : 'bajaron'} de <b>${eP.length}</b> a <b>${eA.length}</b> ${esc(txt.replace('vs. ', 'frente a '))}.` : `Se entregó lo mismo que en el tramo anterior: <b>${eA.length}</b>.`]); }
    if (otA != null && eA.length >= 3) L.push([otA >= .8 ? 'ok' : otA >= .6 ? 'mid' : 'bad', `<b>${pct(otA)} %</b> de las entregas llegó a tiempo (${eA.filter(c => c.ok).length} de ${eA.length}). ${otA >= .8 ? 'Está sobre la meta del 80 %.' : 'La meta es 80 %.'}`]);
    if (!E.who) { const top = [...gente].sort((a, b) => b.atr - a.atr)[0]; if (top && top.atr >= 2 && atr.length && top.atr / atr.length >= .3) L.push(['bad', `<b>${esc(nom(top.m.id))}</b> concentra ${top.atr} de las ${atr.length} tareas atrasadas.`]);
      const sobre = gente.filter(x => x.curso > P.WIP); if (sobre.length) L.push(['mid', `${esc(lista(sobre.map(x => nom(x.m.id))))} ${sobre.length > 1 ? 'tienen' : 'tiene'} más de ${P.WIP} tareas en curso a la vez.`]);
      const libres = gente.filter(x => !x.ab); if (libres.length && abiertas.length) L.push(['nd', `${esc(lista(libres.slice(0, 4).map(x => nom(x.m.id))))}${libres.length > 4 ? ' y ' + (libres.length - 4) + ' más' : ''} no ${libres.length > 1 ? 'tienen' : 'tiene'} tareas abiertas.`]); }
    const esperan = abiertas.filter(c => c.st === 'client' && P.waitH(c) > P.CWAIT); if (esperan.length) L.push(['mid', `${pl(esperan.length, 'tarea lleva', 'tareas llevan')} más de 3 días hábiles esperando respuesta del cliente${esperan.length ? ' (' + esc(lista([...new Set(esperan.map(c => marca(c) || 'sin marca'))].slice(0, 3))) + ')' : ''}.`]);
    const rw = [...cls].sort((a, b) => b.ron - a.ron)[0]; if (rw && rw.ron >= 3) L.push(['mid', `<b>${esc(rw.n)}</b> es el cliente con más retrabajo: ${rw.ron} rondas de cambios.`]);
    if (cuenta.bad) L.push(['bad', `${pl(cuenta.bad, 'cliente está', 'clientes están')} en riesgo: ${esc(lista(cls.filter(o => salud(o.s)[0] === 'bad').slice(0, 3).map(o => o.n)))}${cuenta.bad > 3 ? ' y otros' : ''}.`]);
    if (sCre.slice(-3).every((v, i) => v > sEnt.slice(-3)[i]) && sCre.slice(-3).some(Boolean)) L.push(['mid', 'En las últimas tres semanas se crearon más tareas de las que se entregaron: el pendiente está creciendo.']);
    const PESO = { bad: 0, mid: 1, ok: 2, nd: 3 }; L.sort((a, b) => PESO[a[0]] - PESO[b[0]]);
    /* Lo que frena: lo que cada persona escribió en su check-in dentro del periodo, agrupado por persona. */
    const dms = d => new Date(d + 'T00:00').getTime();
    const fDia = d => { const s = new Date(d + 'T00:00').toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''); return d === hoy ? 'Hoy' : s.charAt(0).toUpperCase() + s.slice(1); };
    const fr = Object.values(P.S.checkins || {}).filter(x => x.day && String(x.block || '').trim() && P.mem(x.who) && en(dms(x.day), R.a, R.b) && (!E.area || P.mem(x.who).area === E.area) && (!E.who || x.who === E.who));
    const frP = {}; fr.forEach(x => (frP[x.who] = frP[x.who] || []).push(x));
    const frG = Object.entries(frP).sort((a, b) => b[1].length - a[1].length || P.nm(a[0]).localeCompare(P.nm(b[0])));
    const frF = x => `<li><time datetime="${esc(x.day)}">${esc(fDia(x.day))}</time><p>${P.mn(esc(x.block))}</p></li>`;
    const frenos = `<section class="dz-card dz-fr"><h2>Lo que frena al equipo${fr.length ? ` <span class="dz-c">${fr.length}</span>` : ''}</h2><p class="cap">Lo que cada persona escribió en su check-in, día por día. Primero, quien más días reportó algo.</p>${frG.length ? `<div class="dz-frg">${frG.map(([id, l]) => { l.sort((a, b) => a.day < b.day ? 1 : -1);
      return `<article class="dz-frp"><header>${P.av(id, 'sm')}<b>${esc(P.nm(id))}</b><small>${pl(l.length, 'día', 'días')}</small></header><ol>${l.slice(0, 3).map(frF).join('')}</ol>${l.length > 3 ? `<details><summary>Ver ${pl(l.length - 3, 'día más', 'días más')}</summary><ol>${l.slice(3).map(frF).join('')}</ol></details>` : ''}</article>`; }).join('')}</div>` : vacio('Nadie reportó algo que le frene en este periodo.')}</section>`;

    const lecturas = L.length ? `<section class="dz-card dz-le"><h2>Lecturas clave</h2><ul>${L.slice(0, 5).map(([k, h], i) => `<li class="h-${k}" style="--i:${i}"><i aria-hidden="true"></i><span>${h}</span></li>`).join('')}</ul></section>` : '';

    const viendo = [E.area && P.areaN(E.area), E.who && P.nm(E.who), E.cli && (cliOpts.find(x => x[0] === E.cli) || [])[1]].filter(Boolean);
    const clave = [E.per, E.ord, E.area, E.who, E.cli].join('|'), entra = !document.querySelector('.dz-ks') || E._k !== clave; E._k = clave;
    if (entra) requestAnimationFrame(contar);
    return `<section class="dz${entra ? ' dz-in' : ''}"><div class="dz-top"><div><h1>Desempeño</h1><p class="cap">${viendo.length ? 'Viendo: ' + esc(viendo.join(' · ')) : 'Todo el equipo'} · ${esc(PER[E.per][0] === 'Semana' ? 'esta semana' : PER[E.per][0] === 'Mes' ? 'este mes' : 'últimos ' + PER[E.per][0])}</p></div>${filtros}</div>
      ${conPool.length ? '' : '<div class="dz-card dz-no"><h2>Aún no hay tareas</h2><p>Los indicadores se llenan solos cuando el equipo cree y entregue tareas en la Semana del equipo.</p></div>'}
      ${kpis}${lecturas}${avance}${personas}${frenos}${medio}${clientes}</section>`;
  };

  /* Los números suben desde cero al entrar (no cuando solo llega un dato nuevo). */
  const contar = () => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = [...document.querySelectorAll('.dz-in [data-n]')], t0 = performance.now(), dur = 750;
    const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); els.forEach(el => { if (!el.isConnected) return; const v = +el.dataset.n; el.textContent = P.fmtNum(Number.isInteger(v) ? Math.round(v * e) : Math.round(v * e * 10) / 10) + (el.dataset.suf || ''); }); if (k < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso); };

  /* ---------- acciones ---------- */
  document.addEventListener('click', e => { const t = e.target.closest?.('.dz [data-dz]'); if (!t) return; const k = t.dataset.dz;
    if (k === 'per') E.per = t.dataset.v; else if (k === 'ord') E.ord = t.dataset.v; else if (k === 'who') E.who = E.who === t.dataset.id ? '' : t.dataset.id;
    else if (k === 'cli') E.cli = E.cli === t.dataset.k ? '' : t.dataset.k; else if (k === 'limpiar') { E.area = ''; E.who = ''; E.cli = ''; } else if (k === 'todos') E.todos = !E.todos;
    guardar(); ocultar(); P.onChange(); if (k === 'who' || k === 'cli') document.querySelector('#main')?.scrollTo?.({ top: 0, behavior: 'smooth' }); });
  document.addEventListener('change', e => { const t = e.target.closest?.('.dz [data-dz-f]'); if (!t) return; E[t.dataset.dzF] = t.value; if (t.dataset.dzF === 'area' && E.who && P.mem(E.who)?.area !== E.area && E.area) E.who = ''; P.onChange(); });

  /* ---------- globo con el dato (al pasar el cursor o con el teclado) ---------- */
  let tip, tMostrado = 0; const ocultar = () => { if (tip) tip.hidden = true; };
  const mostrar = (el, mover) => { if (!tip) { tip = document.createElement('div'); tip.className = 'dz-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
    const [h, ...ls] = el.dataset.tip.split('|'); tip.textContent = ''; ls.forEach((l, i) => { const b = document.createElement(i ? 'span' : 'b'); b.textContent = l; tip.appendChild(b); }); const s = document.createElement('small'); s.textContent = h; tip.appendChild(s);
    tip.hidden = false; tip._el = el; if (!mover) tMostrado = performance.now(); const r = el.getBoundingClientRect(), w = tip.offsetWidth, hh = tip.offsetHeight; let x = r.left + r.width / 2 - w / 2, y = r.top - hh - 8; if (el.classList.contains('bd')) y = r.top + 6;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; tip.style.top = (y < 8 ? r.bottom + 8 : y) + 'px'; };
  document.addEventListener('pointerover', e => { const t = e.target.closest?.('.dz [data-tip]'); if (t) mostrar(t); else ocultar(); });
  document.addEventListener('focusin', e => { const t = e.target.closest?.('.dz [data-tip]'); if (t) mostrar(t); else ocultar(); });
  // Al llegar con el teclado la página se desplaza sola: en ese instante el globo se recoloca en vez de cerrarse.
  addEventListener('scroll', e => { const w = e.target; if (w.classList && w.classList.contains('dz-tw')) w.classList.toggle('mov', w.scrollLeft > 2); if (!tip || tip.hidden) return; if (performance.now() - tMostrado < 400 && tip._el && tip._el.isConnected) mostrar(tip._el, true); else ocultar(); }, true); addEventListener('hashchange', ocultar);
})();
