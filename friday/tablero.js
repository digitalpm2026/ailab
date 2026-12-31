/* Pra2media Friday · motor de tableros (espacios de trabajo, carpetas, tableros, grupos, columnas, subelementos).
   Datos: mw = espacios · mb = tableros · mi = elementos y subelementos · mu = actualizaciones · team = equipo. */
(() => {
'use strict';
const F = window.F = { S: { mw: {}, mb: {}, mi: {}, mu: {}, team: {} }, cur: { ws: '', b: '', v: 'main', item: '' }, sel: new Set(), ix: { top: {}, kids: {}, upd: {} }, me: '', admin: false, listo: false };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = F.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = F.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
F.MESL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
/* Paleta de etiquetas (la misma de monday) */
F.PAL = ['#00c875', '#fdab3d', '#df2f4a', '#007eb5', '#9d50dd', '#ff007f', '#ffcb00', '#216edf', '#784bd1', '#4eccc6', '#9cd326', '#cab641', '#ff6d3b', '#bb3354', '#ff5ac4', '#579bfc', '#7e3b8a', '#401694', '#225091', '#175a63', '#5559df', '#a1e3f6', '#9aadbd', '#a9bee8', '#faa1f1', '#ffadad', '#ff7575', '#e484bd', '#cd9282', '#7f5347', '#037f4c', '#66ccff', '#757575', '#333333', '#c4c4c4'];
const I = F.I = {
  chev: '<svg viewBox="0 0 20 20" width="16" height="16"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  board: '<svg viewBox="0 0 20 20" width="18" height="18"><rect x="3" y="4" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7.5 4v12" stroke="currentColor" stroke-width="1.5"/></svg>',
  plus: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  search: '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="9" cy="9" r="5.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  person: '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="8.3" r="2.4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.6 15.3c.9-2 2.4-3 4.4-3s3.500 1 4.400 3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  filter: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M3.500 4.500h13l-5 6.200v4.800l-3-1.500v-3.300z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  sort: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M6.500 4v12m0-12L4 6.500M6.500 4 9 6.500M13.500 16V4m0 12L11 13.500m2.500 2.500 2.500-2.500" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  hide: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M2.500 10S5.300 5 10 5s7.500 5 7.500 5-2.800 5-7.500 5-7.500-5-7.500-5z" fill="none" stroke="currentColor" stroke-width="1.500"/><circle cx="10" cy="10" r="2.200" fill="none" stroke="currentColor" stroke-width="1.500"/><path d="m4 16 12-12" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/></svg>',
  group: '<svg viewBox="0 0 20 20" width="18" height="18"><rect x="3" y="4" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.500"/><path d="M6.500 8h7M6.500 12h7" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/></svg>',
  chat: '<svg viewBox="0 0 20 20" width="20" height="20"><path d="M10 3.500a6.500 6.500 0 0 0-5.600 9.800L3.500 16.500l3.300-.900A6.500 6.500 0 1 0 10 3.500z" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linejoin="round"/><path d="M10 7.500v5M7.500 10h5" stroke="currentColor" stroke-width="1.400" stroke-linecap="round"/></svg>',
  dots: '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="4.500" cy="10" r="1.400" fill="currentColor"/><circle cx="10" cy="10" r="1.400" fill="currentColor"/><circle cx="15.500" cy="10" r="1.400" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/></svg>',
  folder: '<svg viewBox="0 0 20 20" width="12" height="12"><path d="m5 7.500 5 5 5-5z" fill="currentColor"/></svg>',
  file: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M5.500 3h6l3.500 3.500V17h-9.500z" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linejoin="round"/><path d="M11.500 3v3.500H15" fill="none" stroke="currentColor" stroke-width="1.400"/></svg>',
  sun: '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="3.400" fill="none" stroke="currentColor" stroke-width="1.500"/><path d="M10 2.500v2M10 15.500v2M2.500 10h2M15.500 10h2M4.700 4.700l1.400 1.400M13.900 13.900l1.400 1.400M4.700 15.300l1.400-1.400M13.900 6.100l1.400-1.400" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/></svg>',
  team: '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="7.500" cy="8" r="2.600" fill="none" stroke="currentColor" stroke-width="1.500"/><path d="M2.500 16c.500-2.600 2.300-4 5-4s4.500 1.400 5 4M13 5.600a2.600 2.600 0 0 1 0 4.900M14.500 12.300c1.700.500 2.700 1.800 3 3.700" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/></svg>'
};

/* ---------- fechas ---------- */
const hoy = F.hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const pd = F.pd = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const iso = F.iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
F.fDate = s => { if (!s) return ''; const d = pd(s), y = d.getFullYear() !== new Date().getFullYear(); let t = MES[d.getMonth()] + '. ' + d.getDate() + (y ? ', ' + d.getFullYear() : ''); if (s.length > 10) { let [h, m] = s.slice(11, 16).split(':').map(Number); t += ', ' + (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); } return t; };
F.fRange = v => { if (!v) return '-'; const a = pd(v[0]), b = pd(v[1]), ya = a.getFullYear(), yb = b.getFullYear(), yn = new Date().getFullYear(); if (ya !== yb || ya !== yn) return MES[a.getMonth()] + ' ' + a.getDate() + ", '" + String(ya).slice(2) + ' - ' + MES[b.getMonth()] + ' ' + b.getDate() + ", '" + String(yb).slice(2); if (v[0] === v[1]) return MES[a.getMonth()] + ' ' + a.getDate(); return MES[a.getMonth()] + ' ' + a.getDate() + ' - ' + (a.getMonth() === b.getMonth() ? '' : MES[b.getMonth()] + ' ') + b.getDate(); };
F.ago = s => { const d = new Date(s), n = (Date.now() - d) / 864e5; return n < 1 ? 'hoy' : n < 2 ? 'ayer' : n < 30 ? Math.floor(n) + ' d' : d.getDate() + ' ' + MES[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };

/* ---------- equipo ---------- */
const ACOL = ['#579bfc', '#a25ddc', '#00c875', '#fdab3d', '#ff5ac4', '#4eccc6', '#bb3354', '#784bd1', '#cab641', '#ff642e'];
F.mem = id => F.S.team[id];
F.nm = id => F.S.team[id]?.name || 'Miembro eliminado';
F.mn = h => window.Menciones ? Menciones.html(h) : h;   // resalta las menciones con @ en un texto ya escapado
F.ini = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
F.av = (id, cls = '') => { const m = F.S.team[id], n = m ? m.name : 'Miembro eliminado'; const c = m ? ACOL[[...id].reduce((s, ch) => s + ch.charCodeAt(0), 0) % ACOL.length] : '#676879'; return `<span class="av ${cls}"${window.Fotos ? Fotos.attr(id, m) : ''} style="background:${c}" title="${esc(n)}">${m ? esc(F.ini(n)) : '?'}</span>`; };
F.avs = (ids, max = 3) => !ids || !ids.length ? '<span class="av none">' + I.person + '</span>' : ids.slice(0, ids.length > max ? max - 1 : max).map(i => F.av(i)).join('') + (ids.length > max ? `<span class="av more">+${ids.length - max + 1}</span>` : '');
F.team = () => Object.values(F.S.team).sort((a, b) => a.name.localeCompare(b.name));

/* ---------- datos ---------- */
const reindex = () => {
  const top = {}, kids = {}, upd = {};
  for (const i of Object.values(F.S.mi)) { if (i.z) continue; if (i.p) (kids[i.p] = kids[i.p] || []).push(i); else (top[i.b] = top[i.b] || []).push(i); }
  const by = (a, b) => (a.pos || 0) - (b.pos || 0);
  Object.values(top).forEach(l => l.sort(by)); Object.values(kids).forEach(l => l.sort(by));
  for (const u of Object.values(F.S.mu)) (upd[u.i] = upd[u.i] || []).push(u);
  Object.values(upd).forEach(l => l.sort((a, b) => (a.at < b.at ? 1 : -1)));
  F.ix = { top, kids, upd };
};
const limpio = o => { const { id, ...r } = o; return r; };
F.put = (col, o) => { F.S[col][o.id] = o; if (col === 'mi' || col === 'mu') reindex(); F.db.doc(col + '/' + o.id).set(limpio(o)).catch(e => F.toast('No se guardó: ' + e.message)); F.pintar(); return o; };
F.del = (col, id) => { delete F.S[col][id]; if (col === 'mi' || col === 'mu') reindex(); F.db.doc(col + '/' + id).delete().catch(() => {}); F.pintar(); };
F.reindex = reindex;
F.board = () => F.S.mb[F.cur.b];
F.setVal = (it, cid, val) => { const n = { ...it, v: { ...it.v } }; if (val == null || val === '' || (Array.isArray(val) && !val.length)) delete n.v[cid]; else n.v[cid] = val; return F.put('mi', n); };
F.colsOf = (b, sub) => (sub ? b.sub : b.cols) || [];
F.saveCol = (b, sub, col) => F.put('mb', { ...b, [sub ? 'sub' : 'cols']: F.colsOf(b, sub).map(c => c.id === col.id ? col : c) });
/* Ancho de la columna del nombre. El del tablero está pensado para computadora: en una pantalla angosta (celular) taparía los datos,
   así que ahí se usa uno propio de este dispositivo (por defecto, la mitad de la pantalla) y el del tablero no se toca. */
{ const ANG = matchMedia('(max-width:640px)'), clave = (b, sub) => 'fr-nw:' + b.id + (sub ? ':s' : '');
  F.angosta = () => ANG.matches;
  F.nwLim = () => F.angosta() ? [104, Math.round(innerWidth * .72)] : [160, 720];
  F.nameW = (b, sub) => { const w = (sub ? b.subName : b.nameW) || (sub ? 420 : 360); if (!F.angosta()) return w;
    let m = 0; try { m = +localStorage.getItem(clave(b, sub)) || 0; } catch (_) {}
    const [lo, hi] = F.nwLim(); return Math.max(lo, Math.min(hi, m || Math.min(w, Math.round(innerWidth * .52)))); };
  F.setNameW = (b, sub, w) => { if (!F.angosta()) return F.put('mb', { ...b, [sub ? 'subName' : 'nameW']: w }); try { localStorage.setItem(clave(b, sub), w); } catch (_) {} };
  const cambio = () => { if (F.renderView && F.board && F.board()) F.renderView(); };
  if (ANG.addEventListener) ANG.addEventListener('change', cambio); else if (ANG.addListener) ANG.addListener(cambio); }
F.lab = (col, v) => { const L = col.L?.[v ?? '5'] || col.L?.['5']; return L || ['', '#c4c4c4']; };

/* Estado de cada vista (se guarda en este navegador) */
const VS = LS.get('fr-vs', {});
F.vs = () => { const k = F.cur.b + '/' + F.cur.v, b = F.board(), set = b?.views?.find(v => v.id === F.cur.v)?.set; let s = VS[k];
  if (!s) s = VS[k] = { shut: Object.fromEntries((b?.shut || []).map(g => [g, 1])), col: '', dcol: '' };
  if (!s.v2) { s.per = Array.isArray(s.per) ? s.per : s.per ? [s.per] : []; s.sorts = s.sort ? [s.sort] : []; delete s.sort; s.fil = s.fil || []; s.hide = s.hide || []; s.gb = s.gb || ''; s.mini = s.mini || []; s.v2 = 1; }
  if (set && set.at !== s.at) Object.assign(s, JSON.parse(JSON.stringify(set)));   // la vista guardada para el equipo manda hasta que cada quien la ajuste
  if (!F.tmp[k]) F.tmp[k] = { open: {}, lim: {}, cal: '', q: '' }; return s; };
F.tmp = {}; F.vt = () => (F.vs(), F.tmp[F.cur.b + '/' + F.cur.v]);
F.saveVs = () => LS.set('fr-vs', VS);

/* Elementos visibles de un tablero según búsqueda, persona, filtros y orden */
F.txt = v => v == null ? '' : typeof v === 'string' ? v : typeof v === 'number' ? String(v) : Array.isArray(v) ? v.map(F.txt).join(' ') : (v.t || '') + ' ' + (v.u || '') + (v.n || '');
F.match = (it, b, sub, q) => { if (it.n.toLowerCase().includes(q)) return true; for (const c of F.colsOf(b, sub)) { const v = it.v[c.id]; if (v == null) continue; const t = c.k === 'status' ? F.lab(c, v)[0] : c.k === 'people' ? v.map(F.nm).join(' ') : c.k === 'drop' ? v.map(x => (c.opts.find(o => o[0] === x) || [])[1]).join(' ') : F.txt(v); if (t.toLowerCase().includes(q)) return true; } return false; };
F.visibles = b => {
  const s = F.vs(), t = F.vt(), q = (t.q || '').trim().toLowerCase(); let l = F.ix.top[b.id] || [];
  const kid = i => F.ix.kids[i.id] || [];
  if (q) l = l.filter(i => F.match(i, b, false, q) || kid(i).some(k => F.match(k, b, true, q)));
  if (s.per.length) { const pc = b.cols.filter(c => c.k === 'people').map(c => c.id), sc = (b.sub || []).filter(c => c.k === 'people').map(c => c.id), en = v => (v || []).some(p => s.per.includes(p)); l = l.filter(i => pc.some(c => en(i.v[c])) || kid(i).some(k => sc.some(c => en(k.v[c])))); }
  l = F.ordenar(b, s, F.filtrar(b, s, l));
  return l;
};
/* Grupos a pintar: los del tablero o, con «Agrupar por», uno por etiqueta */
F.grupos = (b, items) => {
  const s = F.vs(), gc = s.gb && b.cols.find(c => c.id === s.gb);
  if (gc) return F.agrupar(b, gc, items, s.gbe);
  const m = {}; items.forEach(i => (m[i.g] = m[i.g] || []).push(i));
  const gs = b.groups.map(g => ({ ...g, items: m[g.id] || [] })); const known = new Set(b.groups.map(g => g.id)); const rest = items.filter(i => !known.has(i.g));
  if (rest.length) gs.push({ id: '?', t: 'Sin grupo', c: '#c4c4c4', items: rest, virtual: true });
  /* Lo activo primero: los grupos «Listo» van al final y cerrados. Lo que hay dentro de uno sin la etiqueta
     de terminado se muestra antes, en una sección aparte. Solo cambia la vista: ningún elemento se mueve. */
  const dc = F.colListo(b), antes = [], fin = [];
  gs.forEach(g => { if (g.virtual || !dc || !F.esListo(g)) return antes.push(g);
    const act = g.items.filter(i => !F.hecho(dc, i));
    if (act.length) antes.push({ id: 'A' + g.id, t: b.groups.length === 1 ? 'Activo' : 'Sin marcar como listo', c: '#579bfc', items: act, virtual: true, de: g.id });
    fin.push({ ...g, items: act.length ? g.items.filter(i => F.hecho(dc, i)) : g.items }); });
  return antes.concat(fin);
};
/* Nombres de vista que monday crea en inglés: se muestran en español sin tocar el dato guardado. */
const VISTA_ES = { 'main table': 'Tabla principal', table: 'Tabla', 'asset files': 'Archivos', files: 'Archivos', 'file gallery': 'Archivos', 'timeline view': 'Cronograma', timeline: 'Cronograma', gantt: 'Gantt', 'team workload': 'Carga del equipo', workload: 'Carga de trabajo', 'progress snapshot': 'Avance', chart: 'Gráfico', calendar: 'Calendario', cards: 'Tarjetas', form: 'Formulario', dashboard: 'Panel', overview: 'Resumen' };
F.vn = n => VISTA_ES[String(n ?? '').trim().toLowerCase()] || n;
F.esListo = g => !!g && /^listos?[^a-z0-9]*$/.test(String(g.t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase());
/* Terminado es la etiqueta que se llama «Listo…». El índice `done` de monday no sirve para esto: viene puesto
   por defecto en todas las columnas de estado (también en Prioridad o Cliente) y no dice que algo esté terminado. */
const esHecho = (c, i) => i != null && i !== '' && /^listo/i.test(((c.L || {})[i] || [''])[0] || '');
F.colListo = b => b.cols.find(c => c.k === 'status' && Object.keys(c.L || {}).some(i => esHecho(c, i)));
/* Un grupo «Listo» solo se trata aparte si el tablero tiene esa etiqueta; si no, es un grupo como cualquier otro. */
const grupoListo = id => { const b = F.board(); return !!b && !!F.colListo(b) && F.esListo((b.groups || []).find(g => g.id === id)); };
F.hecho = (c, it) => esHecho(c, (it.v || {})[c.id]);
F.filtrando = () => { const s = F.vs(), t = F.vt(); return !!(t.q || s.per.length || F.nFil(s)); };
/* Un grupo «Listo» nace cerrado; al buscar o filtrar se abre para no esconder resultados. Lo que la persona elija manda. */
F.cerrado = id => { const v = F.vs().shut[id]; return v != null ? !!v : grupoListo(id) && !F.filtrando(); };
/* Al cerrar un «Listo» sin estar filtrando se vuelve a lo normal, para que la próxima búsqueda lo abra sola. */
F.alternar = id => { const s = F.vs(), c = F.cerrado(id); if (!c && !F.filtrando() && grupoListo(id)) delete s.shut[id]; else s.shut[id] = c ? 0 : 1; F.saveVs(); };

/* ---------- avisos, menús y ventanas flotantes ---------- */
F.toast = (t, undo) => { const el = $('#toast'); el.innerHTML = `<span>${esc(t)}</span>` + (undo ? '<button type="button">Deshacer</button>' : ''); el.hidden = false; clearTimeout(F.toast.t); F.toast.t = setTimeout(() => { el.hidden = true; }, undo ? 7000 : 3500); const b = $('button', el); if (b) b.onclick = () => { el.hidden = true; undo(); }; };
const alCerrar = () => { const f = F.alCerrar; F.alCerrar = null; if (f) f(); };
F.closePop = () => { const p = $('#pop'); if (!p.hidden) { alCerrar(); p.hidden = true; p.innerHTML = ''; F.popFor = null; if (F.deferred) { F.deferred = false; F.pintar(); } } };
F.pop = (anchor, html, cls = '') => {
  alCerrar(); const p = $('#pop'); p.onclick = p.oninput = p.onchange = p.onmouseover = p.onkeydown = null; p.className = 'pop ' + cls; p.innerHTML = html; p.hidden = false; F.popFor = anchor;
  const r = anchor.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  let x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8), y = r.bottom + 6; if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
  p.style.left = x + 'px'; p.style.top = y + 'px'; const f = $('[autofocus]', p); if (f) { f.focus(); f.select?.(); } return p;
};
F.menu = (anchor, items, fn) => { const p = F.pop(anchor, '<div class="menu">' + items.map((m, i) => m === '-' ? '<hr>' : `<button type="button" data-i="${i}" class="${m.on ? 'on' : ''}${m.danger ? ' danger' : ''}">${m.html || esc(m.t)}</button>`).join('') + '</div>'); p.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const m = items[+b.dataset.i]; if (!m.keep) F.closePop(); (m.fn || fn)(m, b); }; return p; };
F.ask = (anchor, label, val, fn) => { const p = F.pop(anchor, `<form class="ask"><label>${esc(label)}</label><input autofocus value="${esc(val || '')}" maxlength="120"><button class="btn pri">Guardar</button></form>`); $('form', p).onsubmit = e => { e.preventDefault(); const v = $('input', p).value.trim(); F.closePop(); if (v) fn(v); }; };

F.status = (on, t) => { const n = $('#net'); if (n) { n.textContent = t; n.classList.toggle('off', !on); } };
/* ---------- arranque ---------- */
let tPintar = 0;
F.pintar = () => { if (!F.listo) return; clearTimeout(tPintar); tPintar = setTimeout(() => { const a = document.activeElement; if ((a && a.matches('.bview input, .bview textarea, .panel textarea, .panel input')) || !$('#pop').hidden) { F.deferred = true; if (a && a.matches('input,textarea')) a.addEventListener('blur', () => F.pintar(), { once: true }); return; } F.render(); }, 30); };
F.only = window.F_ONLY || ''; F.lastK = 'fr-last' + (F.only && F.only !== 'creativa' ? '-' + F.only : '');   // si está puesto, solo se ve ese espacio de trabajo
/* Dentro de Friday el tablero de planificación no se muestra: guarda las tareas, que se trabajan en la Semana del equipo. */
F.oculto = id => F.only === 'creativa' && id === 'b8319815708';
F.ruta = () => { const h = decodeURIComponent(location.hash.slice(1)).split('/'), okb = id => F.S.mb[id] && !F.S.mb[id].z && !F.oculto(id) && (!F.only || F.S.mb[id].ws === F.only); let b = h[0] === 'b' && okb(h[1]) ? h[1] : ''; if (!b) { const last = LS.get(F.lastK, ''); b = okb(last) ? last : ''; } if (!b) { const ws = Object.entries(F.S.mw).filter(w => !F.only || w[0] === F.only).sort((a, z) => (a[1].pos || 0) - (z[1].pos || 0))[0]; const t = ws?.[1].tree || []; b = (t.find(n => n.b && okb(n.b)) || {}).b || t.find(n => n.kids?.some(okb))?.kids.find(okb) || Object.keys(F.S.mb).filter(okb)[0] || ''; }
  const bd = F.S.mb[b]; F.cur.b = b; F.cur.ws = bd ? bd.ws : (F.only || Object.keys(F.S.mw)[0] || ''); F.cur.v = bd && bd.views.some(v => v.id === h[2]) ? h[2] : 'main'; F.cur.item = h[3] && F.S.mi[h[3]] && !F.S.mi[h[3]].z ? h[3] : ''; if (b) LS.set(F.lastK, b); };
F.go = (b, v = 'main', item = '') => { F.sel.clear(); location.hash = 'b/' + b + '/' + v + (item ? '/' + item : ''); };
/* Avisos: llegan a la campana de Friday de cada persona, y el servidor los manda también a su correo.
   Nunca a quien escribe, y una sola vez por persona y texto mientras la página esté abierta. */
{ const ya = new Set(), corto = F.corto = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  F.avisa = (to, txt, it) => { if (!to || to === F.me || !F.S.team[to] || !F.db) return; const k = to + '|' + txt; if (ya.has(k)) return; ya.add(k);
    const h = it ? 'b/' + it.b + '/main/' + it.id : '';
    F.db.doc('notes/n' + uid()).set({ to, txt: corto(txt, 300), card: '', ref: h && F.only === 'clientes' ? 'clientes>' + h : h, at: Date.now(), read: false, by: F.me || '' }).catch(() => {}); };
  /* Persona nombrada en una etiqueta de estado (la columna «Responsable»), igual que la lee el puente con las tareas. */
  F.deEtiqueta = t => { t = F.llano(t); if (!t) return ''; const l = F.team(), a = l.find(m => F.llano(m.name) === t); if (a) return a.id; const f = l.filter(m => F.llano(m.name).split(/\s+/)[0] === t); return f.length === 1 ? f[0].id : ''; };
  /* Quienes llevan un elemento: sus columnas de personas y las etiquetas con nombre de alguien del equipo. */
  F.deItem = it => { const b = F.S.mb[it.b], s = new Set(); if (!b) return s; (it.p ? b.sub || [] : b.cols).forEach(c => { const v = (it.v || {})[c.id]; if (c.k === 'people') (v || []).forEach(p => s.add(p)); else if (c.k === 'status' && v != null) { const m = F.deEtiqueta(F.lab(c, v)[0]); if (m) s.add(m); } }); return s; };
  /* Un comentario o respuesta avisa a quienes llevan el elemento y a quienes ya escribieron en él. */
  /* Menciones con @: a cada persona nombrada le llega su propio aviso. «antes» es el texto anterior, para avisar solo de las nuevas. */
  F.avisaMencion = (it, texto, antes) => { if (!it || !window.Menciones) return []; const ids = Menciones.nuevas(antes || '', texto || '').filter(p => p !== F.me && F.S.team[p]), yo = F.me ? F.nm(F.me).split(' ')[0] : 'Alguien';
    ids.forEach(p => F.avisa(p, yo + ' te mencionó en «' + corto(it.n, 80) + '»: ' + corto(texto, 140), it)); return ids; };
  F.avisaHilo = (it, verbo, texto, mas, menos) => { if (!it) return; const a = F.deItem(it); (F.ix.upd[it.id] || []).forEach(u => { a.add(u.by); (u.r || []).forEach(r => a.add(r.by)); }); (mas || []).forEach(x => a.add(x)); (menos || []).forEach(x => a.delete(x));
    const yo = F.me ? F.nm(F.me).split(' ')[0] : 'Alguien'; a.forEach(p => F.avisa(p, yo + ' ' + verbo + ' en «' + corto(it.n, 80) + '»: ' + corto(texto, 140), it)); }; }
F.boot = async () => {
  if (LS.get('p2m-mode', '') === 'day' || localStorage.getItem('p2m-mode') === 'day') document.documentElement.dataset.mode = 'day';
  F.db = await window.claude.use('db'); F.user = await window.claude.use('user');
  F.uid0 = await F.user.id(); F.admin = await F.user.isOwner();
  let n = 0; const cols = ['mw', 'mb', 'mi', 'mu', 'team'];
  await new Promise(ok => cols.forEach(c => { let first = true; F.db.collection(c).onSnapshot(s => { const o = {}; s.docs.forEach(d => { const x = d.data(); x.id = d.id; o[d.id] = x; }); F.S[c] = o; if (c === 'mi' || c === 'mu') reindex(); if (c === 'team') F.me = (Object.values(o).find(m => m.uid === F.uid0) || {}).id || ''; if (first) { first = false; if (++n === cols.length) ok(); } else F.pintar(); }); }));
  reindex(); F.listo = true; F.ruta(); F.render();
  addEventListener('hashchange', () => { F.closePop(); F.ruta(); F.render(); $('.bview')?.scrollTo(0, 0); });
};
})();
