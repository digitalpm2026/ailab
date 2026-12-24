/* Pra2media Friday · vistas de un tablero: tabla, kanban, calendario, cronograma, carga de trabajo, progreso y archivos. */
(() => {
'use strict';
const F = window.F, I = F.I, esc = F.esc;
const DW = { status: 140, people: 99, date: 140, timeline: 180, text: 140, long: 200, link: 160, num: 120, file: 140, id: 110, drop: 180 };
const esMini = c => (F.vs().mini || []).includes(c.id);
F.cw = c => esMini(c) ? 34 : c.w || DW[c.k] || 140;
const KICON = { status: '▤', people: '☺', date: '◷', timeline: '▭', text: 'T', long: '¶', link: '↗', num: '#', file: '⎘', id: 'ID', drop: '▾' };
F.KNAME = { status: 'Estado', people: 'Personas', date: 'Fecha', timeline: 'Cronograma', text: 'Texto', long: 'Texto largo', link: 'Enlace', num: 'Números', file: 'Archivos', drop: 'Menú desplegable', id: 'ID del elemento' };

/* ---------- celdas ---------- */
/* La parte llena del cronograma es el tiempo ya transcurrido (F.avance) */
const pill = (v, color, x) => v ? `<span class="tl" style="--c:${color};--p:${F.avance(v[0], v[1])}%"><b>${esc(F.fRange(v))}</b><em>${F.dias(v[0], v[1])}d</em>${x ? `<button type="button" data-tlx title="Quitar fechas" aria-label="Quitar fechas">${I.x}</button>` : ''}</span>` : '<span class="tl nil">-</span>';
F.cell = (it, c, gc) => {
  const v = it.v[c.id];
  switch (c.k) {
    case 'status': { const L = F.lab(c, v), nil = v == null || (L[1].toLowerCase() === '#c4c4c4' && !L[0]); return `<div class="st${nil ? ' nil' : ''}" style="--c:${L[1]}"><span>${esc(L[0])}</span></div>`; }
    case 'people': return `<div class="pp">${F.avs(v)}</div>`;
    case 'date': return v ? `<span class="dt">${c.dl && v.slice(0, 10) < F.hoy() ? '<i class="late" title="Vencido">!</i>' : ''}${esc(F.fDate(v))}</span>` : '';
    case 'timeline': return (c.dl && v && v[1] < F.hoy() ? '<i class="late" title="Vencido">!</i>' : '') + pill(v, gc, true);
    case 'link': return v ? `<a class="lk" href="${esc(/^https?:\/\//i.test(v.u) ? v.u : 'https://' + v.u)}" target="_blank" rel="noopener noreferrer">${esc(v.t || v.u)}</a>` : '';
    case 'num': return v == null ? '' : `<span class="tx">${esc(Number(v).toLocaleString('es'))}</span>`;
    case 'file': return v ? `<span class="fl" title="${esc(v.map(f => f.n).join('\n'))}">${I.file}${v.length > 1 ? '<b>' + v.length + '</b>' : ''}</span>` : '';
    case 'drop': return v ? `<span class="dd">${v.map(x => `<i>${esc((c.opts.find(o => o[0] === x) || [])[1] || '')}</i>`).join('')}</span>` : '';
    case 'id': return `<span class="tx dim">${it.m || ''}</span>`;
    case 'long': return v ? `<span class="tx" title="${esc(v.slice(0, 600))}">${esc(v.slice(0, 140))}</span>` : '';
    default: return v ? `<span class="tx" title="${esc(v)}">${esc(v)}</span>` : '';
  }
};
/* Resumen al pie de cada grupo */
const foot = (c, items, gc) => {
  if (c.nf || esMini(c)) return '';
  if (c.k === 'status') { const n = {}; items.forEach(i => { const k = String(i.v[c.id] ?? '5'); n[k] = (n[k] || 0) + 1; }); const t = items.length || 1; return '<div class="bat">' + c.o.filter(k => n[k]).map(k => { const L = c.L[k], nil = L[1].toLowerCase() === '#c4c4c4' && !L[0]; return `<i class="${nil ? 'nil' : ''}" style="--c:${L[1]};width:${n[k] / t * 100}%" title="${esc(L[0] || 'Sin etiqueta')} ${n[k]}/${items.length} · ${Math.round(n[k] / t * 100)}%"></i>`; }).join('') + '</div>'; }
  if (c.k === 'timeline') { const vs = items.map(i => i.v[c.id]).filter(Boolean); if (!vs.length) return '<span class="tl nil">-</span>'; return pill([vs.map(v => v[0]).sort()[0], vs.map(v => v[1]).sort().pop()], gc); }
  if (c.k === 'num') { const vs = items.map(i => i.v[c.id]).filter(v => v != null); return vs.length ? `<span class="sum"><b>${esc((Math.round(vs.reduce((a, b) => a + b, 0) * 100) / 100).toLocaleString('es'))}</b><small>suma</small></span>` : ''; }
  if (c.k === 'people') { const s = new Set(); items.forEach(i => (i.v[c.id] || []).forEach(p => s.add(p))); return s.size ? `<div class="pp">${F.avs([...s], 3)}</div>` : ''; }
  if (c.k === 'file') { const n = items.reduce((a, i) => a + (i.v[c.id] || []).length, 0); return n ? `<span class="sum"><b>${n}</b><small>archivos</small></span>` : ''; }
  return '';
};

/* ---------- tabla ---------- */
const PAGE = 120;
const rowHtml = (it, cols, nameW, gc, sub, b) => {
  const kids = sub ? [] : (F.ix.kids[it.id] || []), t = F.vt(), open = !!t.open[it.id], nu = (F.ix.upd[it.id] || []).length;
  return `<div class="row${F.sel.has(it.id) ? ' on' : ''}${F.cur.item === it.id ? ' cur' : ''}" data-id="${it.id}">`
    + `<div class="c cfix" style="width:${nameW}px"><button type="button" class="rdots" data-rmenu="${it.id}" title="Opciones" aria-label="Opciones">${I.dots}</button><label class="chk"><input type="checkbox" data-sel="${it.id}"${F.sel.has(it.id) ? ' checked' : ''}></label>`
    + (b.sub && !sub ? `<button type="button" class="exp${open ? ' open' : ''}${kids.length ? '' : ' none'}" data-exp="${it.id}" title="Subelementos">${I.chev}</button>` : '')
    + `<div class="nm" data-name="${it.id}"><span>${esc(it.n)}</span>${kids.length ? `<em>${kids.length}</em>` : ''}</div>`
    + `<button type="button" class="opn" data-open="${it.id}">Abrir</button><button type="button" class="chat${nu ? ' has' : ''}" data-open="${it.id}" title="Actualizaciones">${I.chat}${nu ? `<b>${nu}</b>` : ''}</button></div>`
    + cols.map(c => esMini(c) ? `<div class="c mini" style="width:${F.cw(c)}px"></div>` : `<div class="c k-${c.k}" style="width:${F.cw(c)}px" data-cell="${c.id}">${F.cell(it, c, gc)}</div>`).join('') + '<div class="c cend"></div></div>'
    + (open && !sub ? subHtml(it, kids, b, gc) : '');
};
const headHtml = (cols, nameW, label, sub) => `<div class="row hrow"><div class="c cfix" style="width:${nameW}px"><label class="chk"><input type="checkbox" data-selall></label><div class="nm hn">${esc(label)}</div><b class="rz rzn" data-rzn="${sub ? 'sub' : 'main'}" title="Arrastra para cambiar el ancho"></b></div>`
  + cols.map(c => esMini(c) ? `<div class="c mini" style="width:${F.cw(c)}px" data-mini="${c.id}" title="Expandir ${esc(c.t)}">${I.chev}</div>` : `<div class="c" style="width:${F.cw(c)}px" data-col="${c.id}"${sub ? ' data-sub="1"' : ''} title="${esc(c.d || '')}"><span>${esc(c.t)}</span>${c.d ? '<i class="inf">i</i>' : ''}<i class="cdots">${I.dots}</i><b class="rz" data-rz="${c.id}"></b></div>`).join('')
  + `<div class="c cend"><button type="button" class="addcol" data-addcol="${sub ? 'sub' : 'main'}" title="Agregar columna">${I.plus}</button></div></div>`;
const subHtml = (it, kids, b, gc) => {
  const cols = b.sub || [], nameW = b.subName || 420;
  return `<div class="subs" data-parent="${it.id}"><div class="gtable">${headHtml(cols, nameW, (b.subNick || ['Subelemento'])[0], true)}`
    + kids.map(k => rowHtml(k, cols, nameW, gc, true, b)).join('')
    + `<div class="row addrow"><div class="c cfix" style="width:${nameW}px"><input placeholder="+ Agregar ${esc((b.subNick || ['subelemento'])[0].toLowerCase())}" data-addsub="${it.id}" maxlength="200"></div><div class="c cend"></div></div></div></div>`;
};
F.vTable = b => {
  const s = F.vs(), t = F.vt(), cols = b.cols.filter(c => !(s.hide || []).includes(c.id)), nameW = b.nameW || 360, nick = b.nick || ['Elemento', 'Elementos'];
  const items = F.visibles(b), gs = F.grupos(b, items), filtering = F.filtrando();
  if (!b.groups.length && !items.length) return '<div class="empty"><h3>Este tablero está vacío</h3><p>Agrega un grupo para empezar.</p><button type="button" class="btn pri" data-act="addgroup">Agregar grupo nuevo</button></div>';
  return gs.filter(g => !filtering || g.items.length).map(g => {
    const shut = F.cerrado(g.id), lim = t.lim[g.id] || PAGE, shown = g.items.slice(0, lim), nk = g.items.reduce((a, i) => a + (F.ix.kids[i.id] || []).length, 0);
    const count = b.nc ? '' : `${g.items.length} ${esc(g.items.length === 1 ? nick[0] : nick[1])}${nk ? ` / ${nk} Subelementos` : ''}`;
    if (shut) return `<section class="grp shut" style="--gc:${g.c}" data-g="${g.id}"><div class="gshut"><button type="button" class="gtog" data-gtog="${g.id}">${I.chev}</button><div><h3 data-gname="${g.virtual ? '' : g.id}">${esc(g.t)}</h3><small>${count}</small></div>`
      + cols.filter(c => !c.nf && !esMini(c)).filter(c => c.k === 'status' || c.k === 'timeline' || c.k === 'num').slice(0, 6).map(c => `<div class="gsum" style="width:${F.cw(c)}px"><label>${esc(c.t)}</label>${foot(c, g.items, g.c)}</div>`).join('') + '</div></section>';
    return `<section class="grp" style="--gc:${g.c}" data-g="${g.id}"><div class="ghead"><button type="button" class="gdots" data-gmenu="${g.virtual ? '' : g.id}"${g.virtual ? ' hidden' : ''}>${I.dots}</button><button type="button" class="gtog open" data-gtog="${g.id}">${I.chev}</button><h3 data-gname="${g.virtual ? '' : g.id}">${esc(g.t)}</h3><small>${count}</small></div>`
      + `<div class="gtable">${headHtml(cols, nameW, nick[0])}` + shown.map(i => rowHtml(i, cols, nameW, g.c, false, b)).join('')
      + (g.items.length > lim ? `<div class="row more"><div class="c cfix" style="width:${nameW}px"><button type="button" data-more="${g.id}">Mostrar ${Math.min(PAGE * 4, g.items.length - lim)} más · faltan ${(g.items.length - lim).toLocaleString('es')}</button></div><div class="c cend"></div></div>` : '')
      + (g.virtual && !g.de ? '' : `<div class="row addrow"><div class="c cfix" style="width:${nameW}px"><input placeholder="+ Agregar ${esc(nick[0].toLowerCase())}" data-additem="${g.de || g.id}" maxlength="200"></div><div class="c cend"></div></div>`)
      + `<div class="row frow"><div class="c cfix" style="width:${nameW}px"></div>` + cols.map(c => `<div class="c" style="width:${F.cw(c)}px">${foot(c, g.items, g.c)}</div>`).join('') + '<div class="c cend"></div></div></div></section>';
  }).join('') + (filtering && !items.length ? '<div class="empty"><h3>No se encontraron resultados</h3><p>Prueba con otra búsqueda o quita los filtros.</p></div>' : '')
    + (filtering || s.gb ? '' : `<button type="button" class="btn ghost addg" data-act="addgroup">${I.plus} Agregar grupo nuevo</button>`);
};

/* ---------- utilidades de las demás vistas ---------- */
const pickCol = (b, kinds, key) => { const s = F.vs(), cs = b.cols.filter(c => kinds.includes(c.k)), sel = cs.find(c => c.id === s[key]); if (sel || cs.length < 2) return sel || cs[0];
  const its = (F.ix.top[b.id] || []).slice(0, 600), n = c => its.reduce((a, i) => a + (i.v[c.id] != null ? 1 : 0), 0), sc = new Map(cs.map(c => [c.id, n(c)]));   // sin elegir: la columna del primer tipo que tenga datos, y entre ellas la más usada
  return cs.sort((x, y) => (kinds.indexOf(x.k) - kinds.indexOf(y.k)) * (sc.get(x.id) && sc.get(y.id) ? 1 : 0) || sc.get(y.id) - sc.get(x.id))[0]; };
const colSel = (b, kinds, key, cur, label) => { const cs = b.cols.filter(c => kinds.includes(c.k)); return cs.length > 1 ? `<label class="vsel">${label}<select data-vs="${key}">${cs.map(c => `<option value="${c.id}"${cur && c.id === cur.id ? ' selected' : ''}>${esc(c.t)}</option>`).join('')}</select></label>` : ''; };
const dOf = (it, c) => { const v = it.v[c.id]; if (!v) return null; return c.k === 'timeline' ? [v[0], v[1]] : [v.slice(0, 10), v.slice(0, 10)]; };
const gcol = (b, it) => (b.groups.find(g => g.id === it.g) || {}).c || '#579bfc';
const card = (it, b, extra = '') => { const pc = b.cols.find(c => c.k === 'people'); return `<button type="button" class="kcard" data-open="${it.id}" draggable="true" data-drag="${it.id}"><span>${esc(it.n)}</span>${extra}${pc && it.v[pc.id] ? `<div class="pp">${F.avs(it.v[pc.id])}</div>` : ''}</button>`; };

/* ---------- kanban ---------- */
F.vKanban = b => {
  const c = pickCol(b, ['status'], 'col'); if (!c) return '<div class="empty"><h3>Falta una columna de estado</h3><p>El kanban agrupa los elementos por una columna de estado.</p></div>';
  const t = F.vt(), items = F.visibles(b), m = {}; items.forEach(i => (m[String(i.v[c.id] ?? '5')] = m[String(i.v[c.id] ?? '5')] || []).push(i));
  const dc = b.cols.find(x => x.k === 'date' || x.k === 'timeline');
  return `<div class="vbar">${colSel(b, ['status'], 'col', c, 'Columna de kanban')}</div><div class="kan">` + c.o.filter(k => !(c.off || []).includes(k) || m[k]).map(k => { const L = c.L[k], l = m[k] || [], lim = t.lim['k' + k] || 40, nil = L[1].toLowerCase() === '#c4c4c4' && !L[0];
    return `<div class="kcol${nil ? ' nil' : ''}" style="--c:${L[1]}" data-drop="${k}"><header>${esc(L[0] || 'Sin etiqueta')} / ${l.length}</header><div class="klist">` + l.slice(0, lim).map(i => card(i, b, dc && i.v[dc.id] ? `<small>${esc(dc.k === 'timeline' ? F.fRange(i.v[dc.id]) : F.fDate(i.v[dc.id]))}</small>` : '')).join('')
      + (l.length > lim ? `<button type="button" class="kmore" data-more="k${k}">Mostrar más · faltan ${l.length - lim}</button>` : '') + '</div></div>'; }).join('') + '</div>';
};

/* ---------- calendario ---------- */
F.vCalendar = b => {
  const c = pickCol(b, ['date', 'timeline'], 'dcol'); if (!c) return '<div class="empty"><h3>Falta una columna de fecha</h3><p>El calendario necesita una columna de fecha o de cronograma.</p></div>';
  const t = F.vt(); if (!t.cal) t.cal = F.hoy().slice(0, 7);
  const [y, m] = t.cal.split('-').map(Number), first = new Date(y, m - 1, 1), start = new Date(y, m - 1, 1 - ((first.getDay() + 6) % 7)), by = {};
  F.visibles(b).forEach(i => { const d = dOf(i, c); if (!d) return; let a = F.pd(d[0]); const z = F.pd(d[1]); for (let n = 0; a <= z && n < 62; n++, a = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1)) (by[F.iso(a)] = by[F.iso(a)] || []).push(i); });
  let h = `<div class="vbar"><button type="button" class="btn" data-cal="0">Hoy</button><button type="button" class="ic" data-cal="-1">${I.chev}</button><button type="button" class="ic" data-cal="1">${I.chev}</button><b class="calt">${F.MESL[m - 1]} ${y}</b>${colSel(b, ['date', 'timeline'], 'dcol', c, 'Fecha')}</div><div class="cal"><div class="cdow">${['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(d => `<span>${d}</span>`).join('')}</div><div class="cgrid">`;
  for (let n = 0; n < 42; n++) { const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n), k = F.iso(d), l = by[k] || [], open = t.open['d' + k];
    h += `<div class="cday${d.getMonth() !== m - 1 ? ' out' : ''}${k === F.hoy() ? ' today' : ''}${n % 7 > 4 ? ' we' : ''}"><i>${d.getDate()}</i>` + l.slice(0, open ? 200 : 3).map(i => `<button type="button" class="cev" style="--c:${gcol(b, i)}" data-open="${i.id}" title="${esc(i.n)}">${esc(i.n)}</button>`).join('') + (l.length > 3 && !open ? `<button type="button" class="cmore" data-dayopen="${k}">+${l.length - 3} más</button>` : '') + '</div>'; }
  return h + '</div></div>';
};

/* ---------- cronograma ---------- */
F.vTimeline = b => {
  const c = pickCol(b, ['timeline', 'date'], 'dcol'); if (!c) return '<div class="empty"><h3>Falta una columna de fecha</h3><p>El cronograma necesita una columna de fecha o de cronograma.</p></div>';
  const t = F.vt(); if (!t.cal) t.cal = F.hoy().slice(0, 7);
  const [y, m] = t.cal.split('-').map(Number), a = new Date(y, m - 2, 1), z = new Date(y, m + 1, 0), days = Math.round((z - a) / 864e5) + 1, DW2 = 22, x = d => Math.round((F.pd(d) - a) / 864e5);
  const items = F.visibles(b).filter(i => { const d = dOf(i, c); return d && F.pd(d[1]) >= a && F.pd(d[0]) <= z; }), gs = F.grupos(b, items).filter(g => g.items.length);
  let months = '', cur = new Date(a); while (cur <= z) { const n = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate(); months += `<span style="width:${n * DW2}px">${F.MESL[cur.getMonth()]} ${cur.getFullYear()}</span>`; cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1); }
  const tx = x(F.hoy()), lim = t.lim.tl || 150; let n = 0;
  return `<div class="vbar"><button type="button" class="btn" data-cal="0">Hoy</button><button type="button" class="ic" data-cal="-1">${I.chev}</button><button type="button" class="ic" data-cal="1">${I.chev}</button><b class="calt">${F.MESL[(m + 10) % 12]} – ${F.MESL[m % 12]}</b>${colSel(b, ['timeline', 'date'], 'dcol', c, 'Fecha')}<small class="dim">${items.length} en este periodo</small></div>`
    + `<div class="gan"><div class="ginner" style="width:${260 + days * DW2}px"><div class="gmon"><span class="gl"></span>${months}</div>${tx >= 0 && tx < days ? `<i class="gnow" style="left:${260 + tx * DW2 + DW2 / 2}px"></i>` : ''}`
    + gs.map(g => `<div class="ggrp" style="--gc:${g.c}"><div class="gl gt">${esc(g.t)} <small>${g.items.length}</small></div></div>` + g.items.map(i => { if (n++ >= lim) return ''; const d = dOf(i, c), l = Math.max(0, x(d[0])), r = Math.min(days - 1, x(d[1])); return `<div class="grow"><button type="button" class="gl" data-open="${i.id}" title="${esc(i.n)}">${esc(i.n)}</button><button type="button" class="gbar" data-open="${i.id}" style="--gc:${g.c};left:${260 + l * DW2}px;width:${Math.max(1, r - l + 1) * DW2 - 2}px" title="${esc(i.n + ' · ' + (c.k === 'timeline' ? F.fRange(i.v[c.id]) : F.fDate(i.v[c.id])))}">${r - l > 3 ? esc(i.n) : ''}</button></div>`; }).join('')).join('')
    + (items.length > lim ? `<div class="grow"><button type="button" class="kmore" data-more="tl">Mostrar más · faltan ${items.length - lim}</button></div>` : '') + (items.length ? '' : '<div class="empty"><p>No hay elementos con fecha en estos tres meses.</p></div>') + '</div></div>';
};

/* ---------- carga de trabajo ---------- */
F.vWorkload = b => {
  const pc = pickCol(b, ['people', 'status'], 'col'), dc = pickCol(b, ['date', 'timeline'], 'dcol');
  if (!pc || !dc) return '<div class="empty"><h3>Faltan columnas</h3><p>La carga de trabajo necesita una columna de personas (o de estado) y una de fecha.</p></div>';
  const t = F.vt(); if (!t.cal) t.cal = F.hoy().slice(0, 7);
  const base = F.pd(t.cal + '-01'), mon = new Date(base.getFullYear(), base.getMonth(), base.getDate() - ((base.getDay() + 6) % 7)), weeks = [...Array(8)].map((_, n) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + n * 7));
  const rows = {}, wk = d => Math.floor((F.pd(d) - mon) / 6048e5);
  F.visibles(b).forEach(i => { const d = dOf(i, dc); if (!d) return; const w = wk(d[0]); if (w < 0 || w > 7) return; const who = pc.k === 'people' ? (i.v[pc.id] || ['']) : [String(i.v[pc.id] ?? '5')]; who.forEach(p => { rows[p] = rows[p] || weeks.map(() => []); rows[p][w].push(i); }); });
  const keys = Object.keys(rows).sort((x, y) => rows[y].flat().length - rows[x].flat().length), max = Math.max(1, ...keys.flatMap(k => rows[k].map(l => l.length)));
  const who = k => pc.k === 'people' ? (k ? F.av(k) + `<span>${esc(F.nm(k))}</span>` : '<span class="av none">' + I.person + '</span><span>Sin asignar</span>') : `<i class="dot" style="background:${F.lab(pc, k)[1]}"></i><span>${esc(F.lab(pc, k)[0] || 'Sin etiqueta')}</span>`;
  return `<div class="vbar"><button type="button" class="btn" data-cal="0">Hoy</button><button type="button" class="ic" data-cal="-1">${I.chev}</button><button type="button" class="ic" data-cal="1">${I.chev}</button><b class="calt">8 semanas desde el ${weeks[0].getDate()} de ${F.MESL[weeks[0].getMonth()].toLowerCase()} de ${weeks[0].getFullYear()}</b>${colSel(b, ['people', 'status'], 'col', pc, 'Por')}${colSel(b, ['date', 'timeline'], 'dcol', dc, 'Fecha')}</div>`
    + `<div class="wl"><div class="wrow wh"><div class="ww"></div>${weeks.map(w => `<div class="wc">${w.getDate()} ${F.MESL[w.getMonth()].slice(0, 3).toLowerCase()}</div>`).join('')}<div class="wt">Total</div></div>`
    + (keys.length ? keys.map(k => `<div class="wrow"><div class="ww">${who(k)}</div>${rows[k].map((l, n) => `<div class="wc"><button type="button" class="wb${l.length ? '' : ' z'}" style="--s:${24 + Math.round(l.length / max * 40)}px" data-wl="${esc(k)}|${n}" title="${esc(l.slice(0, 12).map(i => i.n).join('\n'))}">${l.length || ''}</button></div>`).join('')}<div class="wt">${rows[k].flat().length}</div></div>`).join('') : '<div class="empty"><p>No hay elementos con fecha en estas 8 semanas.</p></div>') + '</div>';
};

/* ---------- progreso ---------- */
F.vChart = b => {
  const items = F.visibles(b), cs = b.cols.filter(c => c.k === 'status'), nick = b.nick || ['Elemento', 'Elementos'];
  if (!cs.length) return '<div class="empty"><h3>Falta una columna de estado</h3></div>';
  return `<div class="charts"><div class="kpi"><b>${items.length.toLocaleString('es')}</b><span>${esc(nick[1])}</span></div>` + cs.map(c => { const n = {}; items.forEach(i => { const k = String(i.v[c.id] ?? '5'); n[k] = (n[k] || 0) + 1; }); const ks = c.o.filter(k => n[k]).sort((x, y) => n[y] - n[x]), max = Math.max(1, ...ks.map(k => n[k]));
    return `<div class="chart"><h4>${esc(c.t)}</h4>` + ks.map(k => { const L = c.L[k], nil = L[1].toLowerCase() === '#c4c4c4' && !L[0]; return `<div class="cb"><span>${esc(L[0] || 'Sin etiqueta')}</span><div><i class="${nil ? 'nil' : ''}" style="--c:${L[1]};width:${Math.max(1, n[k] / max * 100)}%"></i></div><b>${n[k].toLocaleString('es')}</b><small>${Math.round(n[k] / (items.length || 1) * 100)}%</small></div>`; }).join('') + '</div>'; }).join('') + '</div>';
};

/* ---------- archivos ---------- */
F.vFiles = b => {
  const fc = b.cols.filter(c => c.k === 'file'), out = [];
  F.visibles(b).forEach(i => fc.forEach(c => (i.v[c.id] || []).forEach(f => out.push([f, i]))));
  if (!out.length) return '<div class="empty"><h3>Sin archivos</h3><p>Aquí aparecen los archivos de las columnas de archivos de este tablero.</p></div>';
  const ext = n => n.includes('.') ? n.split('.').pop().slice(0, 4).toUpperCase() : 'ARCH';
  return `<div class="vbar"><small class="dim">${out.length} archivos · se copió el nombre de cada archivo; el archivo en sí sigue guardado en monday</small></div><div class="files">` + out.map(([f, i]) => `<button type="button" class="fcard" data-open="${i.id}"><i>${esc(ext(f.n))}</i><b title="${esc(f.n)}">${esc(f.n)}</b><small>${esc(i.n)}</small></button>`).join('') + '</div>';
};

F.VIEWS = { table: F.vTable, kanban: F.vKanban, calendar: F.vCalendar, timeline: F.vTimeline, workload: F.vWorkload, chart: F.vChart, files: F.vFiles };
F.VNAME = { table: 'Tabla', kanban: 'Kanban', calendar: 'Calendario', timeline: 'Cronograma', workload: 'Carga de trabajo', chart: 'Gráfico', files: 'Archivos' };
})();
