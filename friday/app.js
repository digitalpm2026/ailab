/* Pra2media Friday · pantalla: menú de espacios y tableros, cabecera, pestañas, herramientas, edición y panel del elemento. */
(() => {
'use strict';
const F = window.F, I = F.I, esc = F.esc, uid = F.uid;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const folds = LS.get('fr-folds', {});
const wsList = () => Object.values(F.S.mw).sort((a, b) => (a.pos || 0) - (b.pos || 0));
const ws = () => F.S.mw[F.cur.ws];

/* ---------- menú lateral ---------- */
const bLink = id => { const b = F.S.mb[id]; return b ? `<a class="bl${id === F.cur.b ? ' on' : ''}" href="#b/${id}/main" data-b="${id}">${I.board}<span>${esc(b.name)}</span><button type="button" class="bdots" data-bmenu="${id}" title="Opciones">${I.dots}</button></a>` : ''; };
const renderSide = () => {
  const w = ws(), el = $('#side'), sc = $('.tree', el)?.scrollTop || 0;
  el.innerHTML = `<div class="shead"><span>Espacio de trabajo</span></div><div class="wsrow"><button type="button" class="wsbtn" ${F.only ? 'tabindex="-1"' : 'data-wsmenu'}><i class="wsico" style="background:${w?.color || '#00c875'}">${esc((w?.name || 'F').replace(/^ÁREA\s+/i, '').charAt(0))}</i><span>${esc(w?.name || 'Sin espacios')}</span>${I.folder}</button><button type="button" class="wsadd" data-wsadd title="Agregar tablero o carpeta">${I.plus}</button></div>`
    + `<div class="tree"><div class="tlabel">Contenido</div>` + (w?.tree || []).map(n => n.f != null ? `<div class="fold${folds[n.id] ? ' shut' : ''}"><div class="fbtn" data-fold="${n.id}">${I.folder}<span>${esc(n.f)}</span><button type="button" class="bdots" data-fmenu="${n.id}" title="Opciones">${I.dots}</button></div><div class="kids">${n.kids.map(bLink).join('') || '<small class="dim">Carpeta vacía</small>'}</div></div>` : bLink(n.b)).join('')
    + (w && !(w.tree || []).length ? '<small class="dim pad">Este espacio no tiene tableros.</small>' : '') + '</div>';
  $('.tree', el).scrollTop = sc; const on = $('.bl.on', el); if (on && !renderSide.done) { on.scrollIntoView({ block: 'center' }); renderSide.done = 1; }
};

/* ---------- cabecera, pestañas y herramientas ---------- */
const tool = (k, ic, t, on) => `<button type="button" class="tb${on ? ' on' : ''}" data-tool="${k}">${ic}<span>${t}</span></button>`;
const renderMain = () => {
  const b = F.board(), el = $('#main');
  if (!b) { el.innerHTML = `<div class="empty big"><h3>${Object.keys(F.S.mb).length ? 'Elige un tablero' : 'Todavía no hay tableros'}</h3><p>Usa el botón + del menú para crear un tablero.</p></div>`; return; }
  const s = F.vs(), t = F.vt(), v = b.views.find(x => x.id === F.cur.v) || b.views[0], nick = b.nick || ['Elemento', 'Elementos'];
  const ppl = new Set(); (F.ix.top[b.id] || []).slice(0, 400).forEach(i => b.cols.filter(c => c.k === 'people').forEach(c => (i.v[c.id] || []).forEach(p => F.S.team[p] && ppl.add(p))));
  const nf = (s.fil || []).reduce((a, f) => a + (f.vals?.length || 0), 0);
  el.innerHTML = `<div class="bhead"><h1 data-brename="${b.id}" title="Cambiar nombre">${esc(b.name)}</h1><div class="bright">${ppl.size ? `<div class="pp">${F.avs([...ppl], 4)}</div>` : ''}<button type="button" class="ic" data-bmenu="${b.id}" title="Opciones del tablero">${I.dots}</button></div></div>`
    + (b.desc ? `<p class="bdesc">${esc(b.desc)}</p>` : '')
    + `<nav class="tabs">${b.views.map(x => `<a class="tab${x.id === v.id ? ' on' : ''}" href="#b/${b.id}/${x.id}"><span>${esc(x.n)}</span>${x.id === v.id && x.id !== 'main' ? `<button type="button" class="tdots" data-vmenu="${x.id}">${I.dots}</button>` : ''}</a>`).join('')}<button type="button" class="ic" data-addview title="Agregar vista">${I.plus}</button></nav>`
    + `<div class="tools"><div class="addw"><button type="button" class="btn pri" data-act="additem">Agregar ${esc(nick[0].toLowerCase())}</button><button type="button" class="btn pri sq" data-act="addmenu">${I.folder}</button></div>`
    + `<label class="tb srch${t.q ? ' on' : ''}">${I.search}<input id="q" placeholder="Buscar" value="${esc(t.q || '')}" autocomplete="off"></label>`
    + tool('per', I.person, s.per ? esc(F.nm(s.per).split(' ')[0]) : 'Persona', s.per) + tool('fil', I.filter, 'Filtrar' + (nf ? ' / ' + nf : ''), nf)
    + (v.k === 'table' ? tool('sort', I.sort, 'Ordenar', s.sort) + tool('hide', I.hide, 'Ocultar' + (s.hide?.length ? ' / ' + s.hide.length : ''), s.hide?.length) + tool('gb', I.group, 'Agrupar por', s.gb) : '') + '</div>'
    + `<div class="bview v-${v.k}" id="bview"></div>`;
  F.renderView();
};
F.renderView = () => {
  const b = F.board(), el = $('#bview'); if (!b || !el) return;
  const v = b.views.find(x => x.id === F.cur.v) || b.views[0], x = el.scrollLeft, y = el.scrollTop;
  el.innerHTML = (F.VIEWS[v.k] || F.vTable)(b); el.scrollLeft = x; el.scrollTop = y; renderSel();
};
const renderSel = () => {
  let bar = $('#selbar'); const n = F.sel.size;
  if (!n) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'selbar'; document.body.appendChild(bar); }
  bar.innerHTML = `<b>${n}</b><span>${n === 1 ? 'elemento seleccionado' : 'elementos seleccionados'}</span><button type="button" data-selact="dup">Duplicar</button><button type="button" data-selact="move">Mover a</button><button type="button" data-selact="del">Eliminar</button><button type="button" class="ic" data-selact="x">${I.x}</button>`;
};

/* ---------- panel del elemento ---------- */
let ptab = 'upd';
const renderPanel = () => {
  const el = $('#panel'), it = F.S.mi[F.cur.item], b = F.board();
  document.body.classList.toggle('haspanel', !!it);
  if (!it || !b) { el.hidden = true; el.innerHTML = ''; return; }
  const sub = !!it.p, cols = F.colsOf(b, sub), ups = F.ix.upd[it.id] || [], gc = (b.groups.find(g => g.id === (sub ? F.S.mi[it.p]?.g : it.g)) || {}).c || '#579bfc';
  const keep = $('#utext', el)?.value || '';
  el.hidden = false;
  el.innerHTML = `<header><button type="button" class="ic" data-pclose title="Cerrar">${I.x}</button><h2 data-prename="${it.id}">${esc(it.n)}</h2>${sub && F.S.mi[it.p] ? `<small class="dim">Subelemento de ${esc(F.S.mi[it.p].n)}</small>` : ''}</header>`
    + `<nav class="tabs"><button type="button" class="tab${ptab === 'upd' ? ' on' : ''}" data-ptab="upd"><span>Actualizaciones${ups.length ? ' / ' + ups.length : ''}</span></button><button type="button" class="tab${ptab === 'inf' ? ' on' : ''}" data-ptab="inf"><span>Información</span></button></nav>`
    + (ptab === 'upd' ? `<div class="pbody"><form class="uform"><textarea id="utext" rows="3" placeholder="Escribe una actualización…" maxlength="8000">${esc(keep)}</textarea><button class="btn pri">Actualizar</button></form>`
      + (ups.length ? ups.map(u => `<article class="upd"><div class="uh">${F.av(u.by || '')}<b>${esc(F.S.team[u.by] ? F.nm(u.by) : (u.n || 'Miembro eliminado'))}</b><time title="${esc(u.at)}">${F.ago(u.at)}</time>${u.by === F.me || F.admin ? `<button type="button" class="ic" data-udel="${u.id}" title="Eliminar">${I.x}</button>` : ''}</div><p>${esc(u.text)}</p>`
        + (u.f || []).map(f => `<span class="ufile">${I.file}${esc(f.name || f.n || 'archivo')}</span>`).join('')
        + (u.r || []).map(r => `<div class="rep"><div class="uh">${F.av(r.by || '')}<b>${esc(F.S.team[r.by] ? F.nm(r.by) : (r.n || 'Miembro eliminado'))}</b><time>${F.ago(r.at)}</time></div><p>${esc(r.text)}</p></div>`).join('')
        + `<form class="rform" data-reply="${u.id}"><input placeholder="Responder…" maxlength="4000"></form></article>`).join('') : '<div class="empty"><p>Aún no hay actualizaciones en este elemento.</p></div>') + '</div>'
      : `<div class="pbody info row" data-id="${it.id}">` + cols.map(c => `<div class="irow"><label>${esc(c.t)}</label><div class="c k-${c.k}" data-cell="${c.id}">${F.cell(it, c, gc) || '<span class="dim">—</span>'}</div></div>`).join('')
        + `<div class="irow"><label>Creado</label><div class="dim">${it.at ? esc(F.fDate(String(it.at).slice(0, 10))) : '—'}${it.by ? ' · ' + esc(F.nm(it.by)) : ''}</div></div></div>`);
};

F.render = () => { if (window.Fotos) Fotos.css(F.S.team); renderSide(); renderMain(); renderPanel(); const m = F.S.team[F.me]; $('#meAv').innerHTML = m ? F.av(F.me) : ''; };

/* ---------- acciones sobre datos ---------- */
const lastPos = (b, g) => Math.max(0, ...(F.ix.top[b] || []).filter(i => i.g === g).map(i => i.pos || 0));
const addItem = (b, g, name, top) => { const l = (F.ix.top[b.id] || []).filter(i => i.g === g); return F.put('mi', { id: 'i' + uid(), b: b.id, g, n: name, pos: top ? Math.min(0, ...l.map(i => i.pos || 0)) - 65536 : lastPos(b.id, g) + 65536, v: {}, at: new Date().toISOString(), by: F.me }); };
const addSub = (p, name) => F.put('mi', { id: 'i' + uid(), b: p.b, p: p.id, n: name, pos: Math.max(-1, ...(F.ix.kids[p.id] || []).map(i => i.pos || 0)) + 1, v: {}, at: new Date().toISOString(), by: F.me });
const delItems = ids => { const gone = []; ids.forEach(id => { const it = F.S.mi[id]; if (!it) return; [it, ...(F.ix.kids[id] || [])].forEach(x => { gone.push(['mi', { ...x }]); (F.ix.upd[x.id] || []).forEach(u => gone.push(['mu', { ...u }])); }); });
  gone.forEach(([c, o]) => F.del(c, o.id)); F.sel.clear(); if (ids.includes(F.cur.item)) F.go(F.cur.b, F.cur.v);
  F.toast(gone.filter(g => g[0] === 'mi').length + ' eliminados', () => gone.forEach(([c, o]) => F.put(c, o))); };
const addGroup = (b, top) => { const g = { id: 'g' + uid(), t: 'Grupo nuevo', c: F.PAL[(b.groups.length * 3 + 7) % 20] }; F.put('mb', { ...b, groups: top ? [g, ...b.groups] : [...b.groups, g] }); setTimeout(() => { const h = $(`[data-gname="${g.id}"]`); if (h) rename(h, g.t, v => saveGroup(F.board(), g.id, { t: v })); }, 80); };
const saveGroup = (b, id, ch) => F.put('mb', { ...b, groups: b.groups.map(g => g.id === id ? { ...g, ...ch } : g) });
const saveTree = (w, tree) => F.put('mw', { ...w, tree });
const newBoard = (name, folder) => { const w = ws(); if (!w) return; const id = 'b' + uid(), g = 'g' + uid();
  F.put('mb', { id, ws: w.id, name, desc: '', nick: ['Elemento', 'Elementos'], nameW: 360, groups: [{ id: g, t: 'Grupo nuevo', c: '#579bfc' }], cols: [{ id: 'c' + uid(), t: 'Persona', k: 'people' }, { id: 'c' + uid() + 's', t: 'Estado', k: 'status', L: { 0: ['En curso', '#fdab3d'], 1: ['Listo', '#00c875'], 2: ['Detenido', '#df2f4a'], 5: ['', '#c4c4c4'] }, o: ['0', '1', '2', '5'] }, { id: 'c' + uid() + 'd', t: 'Fecha', k: 'date' }], views: [{ id: 'main', n: 'Tabla principal', k: 'table' }] });
  saveTree(w, folder ? w.tree.map(n => n.id === folder ? { ...n, kids: [...n.kids, id] } : n) : [...(w.tree || []), { b: id }]); F.go(id); };
const delBoard = id => { const b = F.S.mb[id]; if (!b) return; const w = F.S.mw[b.ws];
  Object.values(F.S.mi).filter(i => i.b === id).forEach(i => { (F.ix.upd[i.id] || []).forEach(u => { delete F.S.mu[u.id]; F.db.doc('mu/' + u.id).delete(); }); delete F.S.mi[i.id]; F.db.doc('mi/' + i.id).delete(); });
  if (w) saveTree(w, w.tree.filter(n => n.b !== id).map(n => n.kids ? { ...n, kids: n.kids.filter(k => k !== id) } : n)); F.del('mb', id); F.toast('Tablero eliminado'); location.hash = ''; F.ruta(); F.render(); };

/* ---------- edición en línea ---------- */
const rename = (el, val, fn, multi) => {
  if (el.querySelector('input')) return;
  const inp = document.createElement('input'); inp.className = 'inl'; inp.value = val || ''; inp.maxLength = multi || 200; const old = el.innerHTML; el.innerHTML = ''; el.appendChild(inp); inp.focus(); inp.select();
  let done = false; const end = ok => { if (done) return; done = true; const v = inp.value.trim(); el.innerHTML = old; if (ok && v !== (val || '')) fn(v); else F.pintar(); };
  inp.onkeydown = e => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); e.stopPropagation(); }; inp.onblur = () => end(true); inp.onclick = e => e.stopPropagation();
};
const LABELS = (c, cur) => `<div class="labs">${c.o.filter(k => !(c.off || []).includes(k) || k === String(cur)).map(k => { const L = c.L[k], nil = L[1].toLowerCase() === '#c4c4c4' && !L[0]; return `<button type="button" class="st${nil ? ' nil' : ''}" style="--c:${L[1]}" data-lab="${k}"><span>${esc(L[0])}</span></button>`; }).join('')}</div><button type="button" class="link" data-editlabs>✎ Editar etiquetas</button>`;
const editLabels = (anchor, b, sub, c) => {
  let L = c.o.map(k => ({ k, t: c.L[k][0], c: c.L[k][1] }));
  const draw = () => { const p = F.pop(anchor, `<div class="ledit"><h4>Etiquetas de «${esc(c.t)}»</h4>${L.map((l, n) => `<div class="lrow"><button type="button" class="sw" style="background:${l.c}" data-sw="${n}"></button><input value="${esc(l.t)}" data-lt="${n}" maxlength="60" placeholder="${l.k === '5' ? 'Etiqueta vacía' : 'Nombre'}"></div>`).join('')}<button type="button" class="link" data-ladd>+ Etiqueta nueva</button><div class="prow"><button type="button" class="btn pri" data-lsave>Aplicar</button></div></div>`);
    p.oninput = e => { const n = e.target.dataset.lt; if (n != null) L[+n].t = e.target.value; };
    p.onclick = e => { const sw = e.target.closest('[data-sw]');
      if (sw) { const n = +sw.dataset.sw; const g = document.createElement('div'); g.className = 'pal'; g.innerHTML = F.PAL.map(x => `<button type="button" style="background:${x}" data-pc="${x}"></button>`).join(''); const ex = $('.pal', p); if (ex) ex.remove(); sw.parentElement.after(g); g.onclick = ev => { const pc = ev.target.dataset.pc; if (pc) { L[n].c = pc; draw(); } ev.stopPropagation(); }; return; }
      if (e.target.closest('[data-ladd]')) { const nk = String(Math.max(5, ...L.map(l => +l.k)) + 1); L.push({ k: nk, t: '', c: F.PAL[L.length % F.PAL.length] }); draw(); const ins = $$('[data-lt]', $('#pop')); ins[ins.length - 1]?.focus(); return; }
      if (e.target.closest('[data-lsave]')) { F.closePop(); F.saveCol(b, sub, { ...c, L: Object.fromEntries(L.map(l => [l.k, [l.t.trim(), l.c]])), o: L.map(l => l.k) }); } }; };
  draw();
};
const editCell = (cellEl, it, c, b) => {
  const sub = !!it.p, v = it.v[c.id], set = val => { F.closePop(); F.setVal(F.S.mi[it.id], c.id, val); };
  if (c.k === 'status') { const p = F.pop(cellEl, LABELS(c, v), 'plabs'); p.onclick = e => { const l = e.target.closest('[data-lab]'); if (l) return set(l.dataset.lab === '5' ? null : +l.dataset.lab); if (e.target.closest('[data-editlabs]')) editLabels(cellEl, b, sub, c); }; return; }
  if (c.k === 'people') { let cur = [...(v || [])]; const draw = q => F.team().filter(m => !q || m.name.toLowerCase().includes(q)).map(m => `<button type="button" class="prow2${cur.includes(m.id) ? ' on' : ''}" data-p="${m.id}">${F.av(m.id)}<span>${esc(m.name)}</span>${cur.includes(m.id) ? '<b>✓</b>' : ''}</button>`).join('') || '<small class="dim">Nadie con ese nombre</small>';
    const p = F.pop(cellEl, `<div class="ppick"><input autofocus placeholder="Buscar nombres"><div class="plist">${draw('')}</div></div>`); p.oninput = e => { $('.plist', p).innerHTML = draw(e.target.value.trim().toLowerCase()); };
    p.onclick = e => { const x = e.target.closest('[data-p]'); if (!x) return; const id = x.dataset.p; cur = cur.includes(id) ? cur.filter(y => y !== id) : [...cur, id]; F.setVal(F.S.mi[it.id], c.id, cur); $('.plist', p).innerHTML = draw($('input', p).value.trim().toLowerCase()); }; return; }
  if (c.k === 'date') { const p = F.pop(cellEl, `<form class="ask"><label>${esc(c.t)}</label><input type="date" autofocus value="${esc((v || '').slice(0, 10))}"><input type="time" value="${esc((v || '').slice(11, 16))}"><div class="prow"><button type="button" class="btn" data-clear>Quitar</button><button class="btn pri">Guardar</button></div></form>`);
    $('form', p).onsubmit = e => { e.preventDefault(); const [d, t] = $$('input', p).map(x => x.value); set(d ? d + (t ? 'T' + t : '') : null); }; $('[data-clear]', p).onclick = () => set(null); return; }
  if (c.k === 'timeline') { const p = F.pop(cellEl, `<form class="ask"><label>${esc(c.t)}</label><div class="two"><input type="date" autofocus value="${esc(v?.[0] || '')}"><input type="date" value="${esc(v?.[1] || '')}"></div><div class="prow"><button type="button" class="btn" data-clear>Quitar</button><button class="btn pri">Guardar</button></div></form>`);
    $('form', p).onsubmit = e => { e.preventDefault(); let [a, z] = $$('input', p).map(x => x.value); if (!a && !z) return set(null); a = a || z; z = z || a; if (z < a) [a, z] = [z, a]; set([a, z]); }; $('[data-clear]', p).onclick = () => set(null); return; }
  if (c.k === 'link') { const p = F.pop(cellEl, `<form class="ask"><label>Dirección web</label><input autofocus value="${esc(v?.u || '')}" placeholder="www.ejemplo.com" maxlength="2000"><label>Texto a mostrar</label><input value="${esc(v?.t || '')}" maxlength="200"><div class="prow"><button type="button" class="btn" data-clear>Quitar</button><button class="btn pri">Guardar</button></div></form>`);
    $('form', p).onsubmit = e => { e.preventDefault(); const [u, t] = $$('input', p).map(x => x.value.trim()); set(u ? { u, t } : null); }; $('[data-clear]', p).onclick = () => set(null); return; }
  if (c.k === 'long') { const p = F.pop(cellEl, `<form class="ask wide"><label>${esc(c.t)}</label><textarea autofocus rows="8" maxlength="20000">${esc(v || '')}</textarea><div class="prow"><button class="btn pri">Guardar</button></div></form>`); $('form', p).onsubmit = e => { e.preventDefault(); set($('textarea', p).value.trim() || null); }; return; }
  if (c.k === 'drop') { let cur = [...(v || [])]; const p = F.pop(cellEl, `<div class="ppick"><div class="plist">${c.opts.map(o => `<label class="prow2"><input type="checkbox" value="${o[0]}"${cur.includes(o[0]) ? ' checked' : ''}><span>${esc(o[1])}</span></label>`).join('')}</div><form class="ask"><input placeholder="+ Opción nueva" maxlength="60"></form></div>`);
    p.onchange = e => { if (e.target.type !== 'checkbox') return; const n = +e.target.value; cur = e.target.checked ? [...cur, n] : cur.filter(x => x !== n); F.setVal(F.S.mi[it.id], c.id, cur); };
    $('form', p).onsubmit = e => { e.preventDefault(); const t = $('form input', p).value.trim(); if (!t) return; const n = Math.max(0, ...c.opts.map(o => o[0])) + 1; F.closePop(); F.saveCol(b, sub, { ...c, opts: [...c.opts, [n, t]] }); F.setVal(F.S.mi[it.id], c.id, [...cur, n]); }; return; }
  if (c.k === 'file') { F.pop(cellEl, `<div class="ppick"><h4>${esc(c.t)}</h4>${(v || []).map(f => `<div class="prow2">${I.file}<span>${esc(f.n)}</span></div>`).join('') || '<small class="dim">Sin archivos</small>'}<small class="dim note">Friday guarda el nombre de cada archivo. Los archivos que venían de monday siguen allá.</small></div>`); return; }
  if (c.k === 'id') return;
  rename(cellEl, v == null ? '' : String(v), val => F.setVal(F.S.mi[it.id], c.id, c.k === 'num' ? (isNaN(parseFloat(val.replace(',', '.'))) ? null : parseFloat(val.replace(',', '.'))) : val), 2000);
};

/* ---------- menús ---------- */
const colMenu = (el, b, sub, c) => { const s = F.vs(), st = c.k === 'status';
  F.menu(el, [{ t: 'Cambiar nombre', k: 'ren' }, ...(sub ? [] : [{ t: 'Ordenar A → Z', k: 'asc' }, { t: 'Ordenar Z → A', k: 'desc' }, { t: 'Ocultar columna', k: 'hide' }]), ...(st ? [{ t: 'Editar etiquetas', k: 'labs' }, ...(sub ? [] : [{ t: s.gb === c.id ? 'Quitar agrupación' : 'Agrupar por esta columna', k: 'gb' }])] : []), '-', { t: 'Eliminar columna', k: 'del', danger: true }], m => {
    if (m.k === 'ren') return rename($('span', el), c.t, v => F.saveCol(F.board(), sub, { ...c, t: v }));
    if (m.k === 'asc' || m.k === 'desc') { s.sort = { c: c.id, d: m.k === 'asc' ? 1 : -1 }; F.saveVs(); return F.render(); }
    if (m.k === 'hide') { s.hide = [...(s.hide || []), c.id]; F.saveVs(); return F.render(); }
    if (m.k === 'gb') { s.gb = s.gb === c.id ? '' : c.id; F.saveVs(); return F.render(); }
    if (m.k === 'labs') return editLabels(el, b, sub, c);
    if (m.k === 'del') { const key = sub ? 'sub' : 'cols', before = b[key]; F.put('mb', { ...b, [key]: before.filter(x => x.id !== c.id) }); F.toast('Columna «' + c.t + '» eliminada', () => F.put('mb', { ...F.board(), [key]: before })); } }); };
const addColMenu = (el, b, sub) => F.menu(el, ['status', 'people', 'date', 'timeline', 'text', 'long', 'num', 'link', 'drop', 'file'].map(k => ({ t: F.KNAME[k], k })), m => F.ask(el, 'Nombre de la columna', F.KNAME[m.k], name => { const c = { id: 'c' + uid(), t: name, k: m.k }; if (m.k === 'status') { c.L = { 0: ['En curso', '#fdab3d'], 1: ['Listo', '#00c875'], 2: ['Detenido', '#df2f4a'], 5: ['', '#c4c4c4'] }; c.o = ['0', '1', '2', '5']; } if (m.k === 'drop') c.opts = []; const bb = F.board(), key = sub ? 'sub' : 'cols'; F.put('mb', { ...bb, [key]: [...(bb[key] || []), c] }); }));
const groupMenu = (el, b, g) => F.menu(el, [{ t: 'Cambiar nombre', k: 'ren' }, { t: 'Cambiar color', k: 'col' }, { t: 'Agregar grupo arriba', k: 'add' }, { t: 'Mover al inicio', k: 'top' }, '-', { t: 'Eliminar grupo', k: 'del', danger: true }], m => {
  if (m.k === 'ren') { const h = $(`[data-gname="${g.id}"]`); return h && rename(h, g.t, v => saveGroup(F.board(), g.id, { t: v })); }
  if (m.k === 'col') { const p = F.pop(el, `<div class="pal big">${F.PAL.map(x => `<button type="button" style="background:${x}" data-pc="${x}"></button>`).join('')}</div>`); p.onclick = e => { const pc = e.target.dataset.pc; if (pc) { F.closePop(); saveGroup(F.board(), g.id, { c: pc }); } }; return; }
  if (m.k === 'add') return addGroup(b, true);
  if (m.k === 'top') return F.put('mb', { ...b, groups: [g, ...b.groups.filter(x => x.id !== g.id)] });
  if (m.k === 'del') { const its = (F.ix.top[b.id] || []).filter(i => i.g === g.id); if (its.length && !confirm(`El grupo «${g.t}» tiene ${its.length} elementos. ¿Eliminar el grupo con todo su contenido?`)) return; const before = b.groups; F.put('mb', { ...b, groups: b.groups.filter(x => x.id !== g.id) }); if (its.length) delItems(its.map(i => i.id)); else F.toast('Grupo eliminado', () => F.put('mb', { ...F.board(), groups: before })); } });
const boardMenu = (el, id) => { const b = F.S.mb[id], w = F.S.mw[b.ws], fs = (w?.tree || []).filter(n => n.f != null);
  F.menu(el, [{ t: 'Cambiar nombre', k: 'ren' }, { t: 'Cambiar descripción', k: 'desc' }, { t: 'Nombre de los elementos', k: 'nick' }, ...fs.map(f => ({ t: 'Mover a «' + f.f + '»', k: 'mv', f: f.id })), { t: 'Sacar de la carpeta', k: 'mv', f: '' }, ...(F.admin ? ['-', { t: 'Eliminar tablero', k: 'del', danger: true }] : [])], m => {
    if (m.k === 'ren') return F.ask(el, 'Nombre del tablero', b.name, v => F.put('mb', { ...b, name: v }));
    if (m.k === 'desc') return F.ask(el, 'Descripción', b.desc, v => F.put('mb', { ...b, desc: v }));
    if (m.k === 'nick') return F.ask(el, 'Cómo se llama cada elemento (singular)', (b.nick || [])[0], v => F.put('mb', { ...b, nick: [v, /[aeiouáéíóú]$/i.test(v) ? v + 's' : v] }));
    if (m.k === 'mv') { let t = w.tree.filter(n => n.b !== id).map(n => n.kids ? { ...n, kids: n.kids.filter(k => k !== id) } : n); t = m.f ? t.map(n => n.id === m.f ? { ...n, kids: [...n.kids, id] } : n) : [...t, { b: id }]; return saveTree(w, t); }
    if (m.k === 'del') { const n = (F.ix.top[id] || []).length; if (confirm(`¿Eliminar el tablero «${b.name}» con sus ${n} elementos? No se puede deshacer.`)) delBoard(id); } }); };
const toolPop = (el, k) => { const b = F.board(), s = F.vs(), re = () => { F.saveVs(); F.closePop(); F.render(); };
  if (k === 'per') { const p = F.pop(el, `<div class="ppick"><h4>Filtrar por persona</h4><div class="plist">${F.team().map(m => `<button type="button" class="prow2${s.per === m.id ? ' on' : ''}" data-p="${m.id}">${F.av(m.id)}<span>${esc(m.name)}</span></button>`).join('')}</div></div>`); p.onclick = e => { const x = e.target.closest('[data-p]'); if (x) { s.per = s.per === x.dataset.p ? '' : x.dataset.p; re(); } }; }
  if (k === 'fil') { const cs = b.cols.filter(c => c.k === 'status'); const p = F.pop(el, `<div class="fpick"><h4>Filtros rápidos</h4>${cs.map(c => `<div class="fcol"><label>${esc(c.t)}</label>${c.o.map(x => { const L = c.L[x], on = (s.fil || []).some(f => f.c === c.id && f.vals.includes(x)); return `<button type="button" class="chip${on ? ' on' : ''}" data-f="${c.id}|${x}"><i style="background:${L[1]}"></i>${esc(L[0] || 'Vacío')}</button>`; }).join('')}</div>`).join('') || '<small class="dim">Este tablero no tiene columnas de estado.</small>'}<div class="prow"><button type="button" class="btn" data-clear>Borrar todo</button></div></div>`, 'wide');
    p.onclick = e => { if (e.target.closest('[data-clear]')) { s.fil = []; return re(); } const x = e.target.closest('[data-f]'); if (!x) return; const [c, v] = x.dataset.f.split('|'); let f = (s.fil = s.fil || []).find(y => y.c === c); if (!f) s.fil.push(f = { c, vals: [] }); f.vals = f.vals.includes(v) ? f.vals.filter(y => y !== v) : [...f.vals, v]; x.classList.toggle('on'); F.saveVs(); F.renderView(); }; }
  if (k === 'sort') F.menu(el, [{ t: 'Sin orden', c: null }, { t: 'Nombre A → Z', c: 'name', d: 1 }, { t: 'Nombre Z → A', c: 'name', d: -1 }, '-', ...b.cols.filter(c => c.k !== 'file' && c.k !== 'id').flatMap(c => [{ t: c.t + ' ↑', c: c.id, d: 1 }, { t: c.t + ' ↓', c: c.id, d: -1 }])], m => { s.sort = m.c ? { c: m.c, d: m.d } : null; re(); });
  if (k === 'hide') { const p = F.pop(el, `<div class="ppick"><h4>Mostrar columnas</h4><div class="plist">${b.cols.map(c => `<label class="prow2"><input type="checkbox" value="${c.id}"${(s.hide || []).includes(c.id) ? '' : ' checked'}><span>${esc(c.t)}</span></label>`).join('')}</div></div>`); p.onchange = e => { const id = e.target.value; s.hide = e.target.checked ? (s.hide || []).filter(x => x !== id) : [...(s.hide || []), id]; F.saveVs(); F.renderView(); }; }
  if (k === 'gb') F.menu(el, [{ t: 'Grupos del tablero', c: '' }, ...b.cols.filter(c => c.k === 'status').map(c => ({ t: c.t, c: c.id }))].map(m => ({ ...m, on: (s.gb || '') === m.c })), m => { s.gb = m.c; re(); }); };

/* ---------- equipo y cuentas ---------- */
const teamDialog = () => { const d = $('#dlg');
  const draw = () => { d.innerHTML = `<header><h2>Equipo</h2><button type="button" class="ic" data-dclose>${I.x}</button></header><p class="dim">${F.admin ? 'Agrega a cada persona y dale acceso con su correo. Entra con ese correo y un código de 6 dígitos.' : 'Solo quien administra Friday puede cambiar el equipo.'}</p><div class="tlist">`
    + F.team().map(m => `<div class="trow" data-m="${m.id}">${F.av(m.id)}<b ${F.admin ? `data-tname="${m.id}"` : ''}>${esc(m.name)}</b><span class="acc${m.uid ? ' ok' : ''}">${m.uid ? 'Con acceso' : 'Sin acceso'}</span>${F.admin ? `<button type="button" class="btn" data-tlink="${m.id}">${m.uid ? 'Cambiar cuenta' : 'Dar acceso'}</button>${m.id === F.me ? '' : `<button type="button" class="ic" data-tdel="${m.id}" title="Quitar">${I.x}</button>`}` : ''}</div>`).join('')
    + '</div>' + (F.admin ? '<form class="tadd"><input placeholder="Nombre de la persona" maxlength="80" required><button class="btn pri">Agregar</button></form>' : ''); };
  draw(); if (!d.open) d.showModal();
  d.onclick = async e => { if (e.target.closest('[data-dclose]') || e.target === d) return d.close();
    const n = e.target.closest('[data-tname]'); if (n) return rename(n, F.nm(n.dataset.tname), v => { F.put('team', { ...F.S.team[n.dataset.tname], name: v }); draw(); });
    const del = e.target.closest('[data-tdel]'); if (del) { const m = F.S.team[del.dataset.tdel]; if (confirm(`¿Quitar a ${m.name} del equipo? Dejará de tener acceso. Sus elementos quedan como «Miembro eliminado».`)) { F.del('team', m.id); draw(); } return; }
    const lk = e.target.closest('[data-tlink]'); if (lk) { const m = F.S.team[lk.dataset.tlink], row = lk.closest('.trow'); let box = $('.tsearch', d); if (box) box.remove(); box = document.createElement('div'); box.className = 'tsearch'; box.innerHTML = '<input type="email" placeholder="Correo de la persona" autocomplete="off"><div class="plist"></div>'; row.after(box); const inp = $('input', box); inp.focus(); let tm = 0;
      inp.oninput = () => { clearTimeout(tm); tm = setTimeout(async () => { const hits = await F.user.search(inp.value.trim()); $('.plist', box).innerHTML = hits.map(h => `<button type="button" class="prow2" data-uidp="${esc(h.id)}"><span>${esc(h.name)}</span><small class="dim">${esc(h.email || '')}</small></button>`).join('') || '<small class="dim">Escribe el correo completo para darle acceso.</small>'; }, 250); };
      box.onclick = ev => { const h = ev.target.closest('[data-uidp]'); if (!h) return; ev.stopPropagation(); F.put('team', { ...m, uid: h.dataset.uidp }); F.toast(m.name + ' ya tiene acceso'); setTimeout(draw, 600); }; } };
  d.onsubmit = e => { e.preventDefault(); const v = $('.tadd input', d).value.trim(); if (!v) return; F.put('team', { id: 'p' + uid(), name: v, area: '', role: 'equipo' }); draw(); };
};

/* ---------- eventos ---------- */
const itemOf = el => { const r = el.closest('[data-id]'); return r ? F.S.mi[r.dataset.id] : null; };
document.addEventListener('click', e => {
  const t = e.target, b = F.board(), q = s => t.closest(s);
  if (!t.isConnected) return;   // el clic redibujó su propio menú: ya fue atendido
  if (!$('#pop').hidden && !q('#pop') && !(F.popFor && F.popFor.contains(t))) F.closePop();
  let x;
  if (q('#bTheme')) { const day = document.documentElement.dataset.mode === 'day'; if (day) delete document.documentElement.dataset.mode; else document.documentElement.dataset.mode = 'day'; try { localStorage.setItem('p2m-mode', day ? 'night' : 'day'); } catch (er) {} return; }
  if (q('#bTeam')) return teamDialog();
  if (q('#bMenu')) return document.body.classList.toggle('menu');
  if ((x = q('[data-bmenu]'))) { e.preventDefault(); e.stopPropagation(); return boardMenu(x, x.dataset.bmenu); }
  if ((x = q('[data-fmenu]'))) { e.stopPropagation(); const w = ws(), f = w.tree.find(n => n.id === x.dataset.fmenu); return F.menu(x, [{ t: 'Cambiar nombre', k: 'ren' }, { t: 'Tablero nuevo aquí', k: 'new' }, ...(F.admin ? ['-', { t: 'Eliminar carpeta', k: 'del', danger: true }] : [])], m => { if (m.k === 'ren') F.ask(x, 'Nombre de la carpeta', f.f, v => saveTree(w, w.tree.map(n => n.id === f.id ? { ...n, f: v } : n))); if (m.k === 'new') F.ask(x, 'Nombre del tablero', 'Tablero nuevo', v => newBoard(v, f.id)); if (m.k === 'del') { if (f.kids.length) return F.toast('Primero saca o elimina los tableros de la carpeta'); saveTree(w, w.tree.filter(n => n.id !== f.id)); } }); }
  if ((x = q('[data-fold]'))) { folds[x.dataset.fold] = !folds[x.dataset.fold]; LS.set('fr-folds', folds); return renderSide(); }
  if ((x = q('[data-wsmenu]'))) return F.menu(x, [...wsList().map(w => ({ html: `<i class="wsico" style="background:${w.color}">${esc(w.name.replace(/^ÁREA\s+/i, '').charAt(0))}</i> ${esc(w.name)}`, w: w.id, on: w.id === F.cur.ws })), ...(F.admin ? ['-', { t: '+ Espacio de trabajo nuevo', k: 'new' }, { t: 'Cambiar nombre de este espacio', k: 'ren' }] : [])], m => {
    if (m.k === 'new') return F.ask(x, 'Nombre del espacio de trabajo', '', v => { const id = 'w' + uid(); F.put('mw', { id, name: v, color: F.PAL[wsList().length % 12], pos: wsList().length + 1, tree: [] }); F.cur.ws = id; F.cur.b = ''; F.render(); });
    if (m.k === 'ren') return F.ask(x, 'Nombre del espacio de trabajo', ws().name, v => F.put('mw', { ...ws(), name: v }));
    const w = F.S.mw[m.w], first = (w.tree.find(n => n.b) || {}).b || (w.tree.find(n => n.kids?.length) || { kids: [] }).kids[0]; if (first) F.go(first); else { F.cur.ws = w.id; F.cur.b = ''; F.cur.item = ''; F.render(); } });
  if ((x = q('[data-wsadd]'))) return F.menu(x, [{ t: 'Tablero nuevo', k: 'b' }, { t: 'Carpeta nueva', k: 'f' }], m => F.ask(x, m.k === 'b' ? 'Nombre del tablero' : 'Nombre de la carpeta', m.k === 'b' ? 'Tablero nuevo' : 'Carpeta nueva', v => m.k === 'b' ? newBoard(v) : saveTree(ws(), [...(ws().tree || []), { f: v, id: 'f' + uid(), kids: [] }])));
  if (q('.bl')) document.body.classList.remove('menu');
  if (!b) return;
  if ((x = q('[data-brename]'))) return rename(x, b.name, v => F.put('mb', { ...b, name: v }));
  if ((x = q('[data-vmenu]'))) { e.preventDefault(); const v = b.views.find(y => y.id === x.dataset.vmenu); return F.menu(x, [{ t: 'Cambiar nombre', k: 'ren' }, { t: 'Eliminar vista', k: 'del', danger: true }], m => { if (m.k === 'ren') F.ask(x, 'Nombre de la vista', v.n, n => F.put('mb', { ...b, views: b.views.map(y => y.id === v.id ? { ...y, n } : y) })); else { F.put('mb', { ...b, views: b.views.filter(y => y.id !== v.id) }); F.go(b.id); } }); }
  if ((x = q('[data-addview]'))) return F.menu(x, Object.keys(F.VNAME).map(k => ({ t: F.VNAME[k], k })), m => { const id = 'v' + uid(); F.put('mb', { ...b, views: [...b.views, { id, n: F.VNAME[m.k], k: m.k }] }); F.go(b.id, id); });
  if ((x = q('[data-tool]'))) return toolPop(x, x.dataset.tool);
  if ((x = q('[data-act]'))) { const a = x.dataset.act;
    if (a === 'addgroup') return addGroup(b);
    if (a === 'addmenu') return F.menu(x, [{ t: 'Grupo nuevo de ' + (b.nick || ['', 'elementos'])[1].toLowerCase(), k: 'g' }], () => addGroup(b, true));
    if (a === 'additem') { if (!b.groups.length) return addGroup(b); const it = addItem(b, b.groups[0].id, 'Nuevo ' + (b.nick || ['elemento'])[0].toLowerCase(), true); F.vs().shut[b.groups[0].id] = 0; F.renderView(); const n = $(`[data-name="${it.id}"]`); if (n) rename(n, it.n, v => F.put('mi', { ...F.S.mi[it.id], n: v })); return; } }
  if ((x = q('[data-selact]'))) { const a = x.dataset.selact, ids = [...F.sel];
    if (a === 'x') { F.sel.clear(); return F.renderView(); }
    if (a === 'del') return delItems(ids);
    if (a === 'dup') { ids.forEach(id => { const it = F.S.mi[id]; if (it) F.put('mi', { ...it, id: 'i' + uid(), n: it.n + ' (copia)', pos: (it.pos || 0) + 1, m: undefined, at: new Date().toISOString(), by: F.me }); }); F.sel.clear(); return F.renderView(); }
    if (a === 'move') return F.menu(x, b.groups.map(g => ({ html: `<i class="dot" style="background:${g.c}"></i> ${esc(g.t)}`, g: g.id })), m => { ids.forEach((id, n) => { const it = F.S.mi[id]; if (it && !it.p) F.put('mi', { ...it, g: m.g, pos: lastPos(b.id, m.g) + 65536 * (n + 1) }); }); F.sel.clear(); F.renderView(); }); }
  if ((x = q('[data-pclose]'))) return F.go(F.cur.b, F.cur.v);
  if ((x = q('[data-ptab]'))) { ptab = x.dataset.ptab; return renderPanel(); }
  if ((x = q('[data-prename]'))) { const it = F.S.mi[x.dataset.prename]; return rename(x, it.n, v => F.put('mi', { ...F.S.mi[it.id], n: v })); }
  if ((x = q('[data-udel]'))) { const u = { ...F.S.mu[x.dataset.udel] }; F.del('mu', u.id); renderPanel(); return F.toast('Actualización eliminada', () => F.put('mu', u)); }
  if ((x = q('[data-gtog]'))) { const s = F.vs(); s.shut[x.dataset.gtog] = s.shut[x.dataset.gtog] ? 0 : 1; F.saveVs(); return F.renderView(); }
  if ((x = q('[data-gmenu]')) && x.dataset.gmenu) return groupMenu(x, b, b.groups.find(g => g.id === x.dataset.gmenu));
  if ((x = q('[data-gname]')) && x.dataset.gname) { const g = b.groups.find(y => y.id === x.dataset.gname); return rename(x, g.t, v => saveGroup(F.board(), g.id, { t: v })); }
  if ((x = q('[data-more]'))) { const t2 = F.vt(), k = x.dataset.more; t2.lim[k] = (t2.lim[k] || (k[0] === 'k' ? 40 : k === 'tl' ? 150 : 120)) + (k[0] === 'k' ? 80 : k === 'tl' ? 300 : 480); return F.renderView(); }
  if ((x = q('[data-exp]'))) { const t2 = F.vt(); t2.open[x.dataset.exp] = !t2.open[x.dataset.exp]; return F.renderView(); }
  if ((x = q('[data-addcol]'))) return addColMenu(x, b, x.dataset.addcol === 'sub');
  if (q('[data-rz]')) return;
  if ((x = q('[data-col]'))) { const sub = !!x.dataset.sub; return colMenu(x, b, sub, F.colsOf(b, sub).find(c => c.id === x.dataset.col)); }
  if ((x = q('[data-cal]'))) { const t2 = F.vt(), n = +x.dataset.cal; if (!n) t2.cal = F.hoy().slice(0, 7); else { const [y, m] = t2.cal.split('-').map(Number), d = new Date(y, m - 1 + n, 1); t2.cal = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); } return F.renderView(); }
  if ((x = q('[data-dayopen]'))) { F.vt().open['d' + x.dataset.dayopen] = 1; return F.renderView(); }
  if (q('a.lk')) return;
  if ((x = q('[data-open]'))) { ptab = x.classList.contains('chat') ? 'upd' : ptab; return F.go(F.cur.b, F.cur.v, x.dataset.open); }
  if ((x = q('[data-name]'))) { const it = F.S.mi[x.dataset.name]; return rename(x, it.n, v => F.put('mi', { ...F.S.mi[it.id], n: v })); }
  if ((x = q('[data-cell]'))) { const it = itemOf(x); if (!it) return; const c = F.colsOf(b, !!it.p).find(y => y.id === x.dataset.cell); if (c) editCell(x, it, c, b); }
});
document.addEventListener('change', e => { const t = e.target;
  if (t.dataset.sel) { t.checked ? F.sel.add(t.dataset.sel) : F.sel.delete(t.dataset.sel); t.closest('.row').classList.toggle('on', t.checked); return renderSel(); }
  if (t.dataset.selall != null) { $$('[data-sel]', t.closest('.gtable')).forEach(c => { if (c.closest('.gtable') !== t.closest('.gtable')) return; c.checked = t.checked; t.checked ? F.sel.add(c.dataset.sel) : F.sel.delete(c.dataset.sel); c.closest('.row').classList.toggle('on', t.checked); }); return renderSel(); }
  if (t.dataset.vs) { F.vs()[t.dataset.vs] = t.value; F.saveVs(); F.renderView(); } });
document.addEventListener('keydown', e => { const t = e.target, b = F.board();
  if (e.key === 'Escape') { if (!$('#pop').hidden) return F.closePop(); if (F.cur.item && !t.matches('input,textarea')) return F.go(F.cur.b, F.cur.v); }
  if (e.key !== 'Enter' || !b) return;
  if (t.dataset.additem) { const v = t.value.trim(); if (!v) return; const g = t.dataset.additem; addItem(b, g, v); F.renderView(); $(`[data-additem="${g}"]`)?.focus(); }
  if (t.dataset.addsub) { const v = t.value.trim(), p = F.S.mi[t.dataset.addsub]; if (!v || !p) return; addSub(p, v); F.renderView(); $(`[data-addsub="${p.id}"]`)?.focus(); } });
let tq = 0;
document.addEventListener('input', e => { const t = e.target;
  if (t.id === 'q') { F.vt().q = t.value; t.parentElement.classList.toggle('on', !!t.value); clearTimeout(tq); tq = setTimeout(F.renderView, 140); }
  if (t.id === 'gq') { clearTimeout(tq); tq = setTimeout(() => { const v = t.value.trim().toLowerCase(); if (v.length < 2) return F.closePop(); const hits = []; for (const b of Object.values(F.S.mb)) if (b.name.toLowerCase().includes(v)) hits.push(`<button type="button" data-gob="${b.id}">${I.board}<span>${esc(b.name)}</span><small>Tablero</small></button>`); for (const i of Object.values(F.S.mi)) { if (hits.length > 40) break; if (i.n.toLowerCase().includes(v) && F.S.mb[i.b]) hits.push(`<button type="button" data-gob="${i.b}" data-goi="${i.id}"><span>${esc(i.n)}</span><small>${esc(F.S.mb[i.b].name)}</small></button>`); }
    const p = F.pop(t.parentElement, `<div class="menu gres">${hits.join('') || '<small class="dim pad">Sin resultados</small>'}</div>`); p.onclick = ev => { const h = ev.target.closest('[data-gob]'); if (h) { F.closePop(); t.value = ''; F.go(h.dataset.gob, 'main', h.dataset.goi || ''); } }; }, 200); } });
document.addEventListener('submit', e => { const f = e.target;
  if (f.classList.contains('uform')) { e.preventDefault(); const ta = $('#utext'), v = ta.value.trim(); if (!v) return; ta.value = ''; F.put('mu', { id: 'u' + uid(), i: F.cur.item, text: v, at: new Date().toISOString(), by: F.me, n: F.nm(F.me) }); renderPanel(); F.renderView(); }
  if (f.dataset.reply) { e.preventDefault(); const inp = $('input', f), v = inp.value.trim(), u = F.S.mu[f.dataset.reply]; if (!v || !u) return; inp.value = ''; inp.blur(); F.put('mu', { ...u, r: [...(u.r || []), { text: v, at: new Date().toISOString(), by: F.me, n: F.nm(F.me) }] }); renderPanel(); } });
/* Ancho de columnas: arrastrar el borde derecho del encabezado */
document.addEventListener('mousedown', e => { const h = e.target.closest('[data-rz]'); if (!h) return; e.preventDefault(); const cell = h.parentElement, b = F.board(), sub = !!cell.dataset.sub, c = F.colsOf(b, sub).find(x => x.id === h.dataset.rz), x0 = e.clientX, w0 = cell.offsetWidth, tbl = cell.closest('.gtable'), idx = [...cell.parentElement.children].indexOf(cell); let w = w0;
  const mv = ev => { w = Math.max(70, Math.min(700, w0 + ev.clientX - x0)); $$(':scope > .row', tbl).forEach(r => { const k = r.children[idx]; if (k && !k.classList.contains('cfix')) k.style.width = w + 'px'; }); };
  const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); if (w !== w0) F.saveCol(F.board(), sub, { ...c, w }); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); });
/* Kanban: arrastrar tarjetas entre columnas */
document.addEventListener('dragstart', e => { const c = e.target.closest?.('[data-drag]'); if (c) { e.dataTransfer.setData('text/plain', c.dataset.drag); e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', e => { if (e.target.closest?.('[data-drop]')) e.preventDefault(); });
document.addEventListener('drop', e => { const col = e.target.closest?.('[data-drop]'); if (!col) return; e.preventDefault(); const it = F.S.mi[e.dataTransfer.getData('text/plain')], b = F.board(), s = F.vs(), c = b.cols.find(x => x.id === s.col && x.k === 'status') || b.cols.find(x => x.k === 'status'); if (it && c) F.setVal(it, c.id, col.dataset.drop === '5' ? null : +col.dataset.drop); });
document.addEventListener('click', e => { const x = e.target.closest('[data-wl]'); if (!x || !x.textContent) return; F.pop(x, `<div class="menu">${x.title.split('\n').map(n => `<span class="mi">${esc(n)}</span>`).join('')}</div>`); }, true);

F.boot().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', '<p class="fatal">Friday no pudo abrir. Recarga la página.</p>'); });
})();
