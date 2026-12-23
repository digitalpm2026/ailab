/* Puente entre las tareas de Friday y el tablero «PLANIFICACIÓN GENERAL PM».
   - Cada elemento del tablero que no está en «LISTO» es una tarea en Resumen, Mi día y el resto de Friday.
   - Lo que está en el grupo «Listo» cuenta como terminado aunque su etiqueta no lo diga (sin puntos ni fecha de entrega).
   - Lo que se cambia en la tarea (nombre, fecha, responsable, aprobarla) se escribe en el elemento, y al revés.
   - Los datos propios de Friday (estado, puntos, tiempos, brief) siguen guardados en la tarea. */
(() => {
const P = window.P2; if (!P) return;
const B = 'b8319815708', SC = 'status', DC = 'date5', LC = 'long_text', GRP = 'mon-creativos', DEPT = 'Creativos';
const BASE = { chg: false, scored: false, warn: false, blk: false, blkBy: '', rev: '', rounds: 0, size: 'M', client: '', prio: '', tipo: '', co: [], brief: {} };
const PAL = ['#fdab3d', '#ff007f', '#007eb5', '#175a63', '#9cd326', '#5559df', '#4eccc6', '#a9bee8', '#bb3354', '#ff5ac4', '#784bd1', '#579bfc'];
const T0 = Date.now();
const R = { db: null, board: null, items: {}, byCard: {}, trash: {}, prev: {}, arch: {}, S: { mw: {}, mb: {} }, gotB: false, gotI: false, ready: false };
P.puente = R;

const col = () => R.board && (R.board.cols || []).find(c => c.id === SC);
const txt = i => { const c = col(); return i == null || !c || !c.L || !c.L[i] ? '' : c.L[i][0] || ''; };
const isDone = i => { const c = col(); return i != null && !!c && ((c.done || []).includes(+i) || /^listo/i.test(txt(i))); };
const isOff = i => /^(feriado|vacaci)/i.test(txt(i));
const llano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
/* Grupos «Listo» del tablero («Listo», «Listos», «LISTO! :)»…): lo que está en ellos cuenta como terminado aunque su etiqueta no diga LISTO.
   Solo valen si el tablero tiene además otro grupo: cuando «Listo» es el único grupo, estar en él no distingue lo terminado de lo pendiente. */
const gListo = () => { const gs = (R.board && R.board.groups) || [], l = gs.filter(g => /^listos?[^a-z0-9]*$/.test(llano(g.t))); return new Set(gs.length > l.length ? l.map(g => g.id) : []); };
R.grupoListo = g => gListo().has(g);
/* Persona a la que corresponde una etiqueta: por nombre completo o, si es única, por su primer nombre. */
const memOf = i => { const t = llano(txt(i)); if (!t) return '';
  const ms = Object.values(P.S.team).map(m => ({ id: m.id, n: llano(m.name) }));
  const a = ms.find(m => m.n === t); if (a) return a.id;
  const f = ms.filter(m => m.n.split(/\s+/)[0] === t); return f.length === 1 ? f[0].id : ''; };
const cid = it => it.c || (it.m ? 'mon-' + it.m : 'cr-' + it.id);
const itemOf = id => R.items[R.byCard[id]];
const sinId = o => { const { id, ...r } = o; return JSON.parse(JSON.stringify(r)); };
const guardar = (c, o) => { if (R.db) R.db.doc(c + '/' + o.id).set(sinId(o)).catch(e => console.warn(e)); };

/* ---------- del tablero a las tareas ---------- */
const make = (it, s, k, grp) => {
  s = s || {}; const v = it.v || {}, idx = v[SC], lab = isDone(idx), done = lab || !!grp, off = !done && isOff(idx);
  const d = String(v[DC] || ''), due = d.slice(0, 10), hr = d.length > 10 ? d.slice(11, 16) : '';
  const since = s.since || Date.parse(it.at || '') || T0;
  const c = { ...BASE, since, created: since, ...s, id: cid(it), t: it.n || '', dept: DEPT, grp: s.grp || GRP, pos: k,
    due, start: due ? (s.due === due && s.start ? s.start : due) : '', hr,
    owner: lab ? (s.owner || '') : off ? '' : memOf(idx),
    st: done ? 'approved' : (s.st && s.st !== 'approved' ? s.st : (s.prevSt || 'none')),
    tipo: off ? 'Feriado' : (s.tipo === 'Feriado' ? '' : s.tipo || ''),
    brief: s.brief && Object.keys(s.brief).length ? s.brief : (v[LC] ? { obj: v[LC] } : {}) };
  if (off) c.off = true; else delete c.off;
  return P.norm(c); };

const merge = () => {
  if (!R.ready) return;
  const raw = P.rawCards || {}, out = {}, have = new Set(), prev = {}, GL = gListo(); R.byCard = {};
  Object.values(R.items).sort((a, b) => (a.pos || 0) - (b.pos || 0)).forEach((it, k) => {
    const id = cid(it), lab = isDone((it.v || {})[SC]), grp = !lab && GL.has(it.g), done = lab || grp; let s = raw[id]; R.byCard[id] = it.id; have.add(id);
    if (P.live) {
      /* Se marcó LISTO en el tablero: la tarea queda aprobada, con su fecha de entrega registrada.
         Vale también para la que estaba terminada solo por su grupo (gl): al marcarla LISTO recibe su entrega. */
      if (lab && ((s && (s.st !== 'approved' || s.gl)) || (!s && R.prev[id]))) {
        const b0 = s || R.prev[id]; s = { ...b0, prevSt: b0.st === 'approved' ? (b0.prevSt || 'none') : b0.st, st: 'approved', ...(b0.scored && b0.okAt ? {} : { scored: true, okAt: Date.now(), ok: !b0.due || P.today() <= b0.due }) };
        delete s.gl; raw[id] = s; guardar('cards', s); }
      /* Está en el grupo «Listo» sin la etiqueta: cuenta como terminada, pero no recibe puntos ni fecha de entrega por eso. */
      else if (grp && ((s && s.st !== 'approved') || (!s && R.prev[id]))) {
        const b0 = s || R.prev[id]; s = { ...b0, prevSt: b0.st, st: 'approved', gl: true };
        raw[id] = s; guardar('cards', s); }
      /* Se quitó LISTO en el tablero, o salió del grupo «Listo»: la tarea vuelve al estado que tenía. */
      else if (!done && s && s.st === 'approved') { const g0 = s.gl; s = { ...s, st: s.prevSt || 'none' }; delete s.gl; if (!g0) { s.scored = false; delete s.okAt; delete s.ok; } raw[id] = s; guardar('cards', s); }
    }
    if (done && !s) return;
    out[id] = make(it, s, k, grp); if (!done) prev[id] = out[id]; });
  for (const id in raw) { if (have.has(id)) continue; const c = raw[id]; if (P.oculto(c.dept)) continue;
    if (c.grp === GRP && c.dept === DEPT && /^(mon-|cr-)/.test(id) && !(R.arch[id] && c.st === 'approved')) continue;   // su elemento ya no está en el tablero (lo aprobado y archivado sí cuenta)
    out[id] = c; }
  R.prev = prev; P.S.cards = out; };
P.bridge = merge;

/* ---------- de las tareas al tablero ---------- */
const labFor = m => { const c = col(); if (!c) return null;
  const k = Object.keys(c.L || {}).find(i => memOf(i) === m); if (k != null) return +k;
  const mem = P.S.team[m]; if (!mem) return null;
  const n = Math.max(-1, ...Object.keys(c.L || {}).map(Number)) + 1, L = { ...(c.L || {}), [n]: [String(mem.name || '').split(/\s+/)[0], (P.colorDe && P.colorDe(m)) || PAL[n % PAL.length]] };
  R.board = { ...R.board, cols: R.board.cols.map(x => x.id === SC ? { ...x, L, o: x.o ? [...x.o, String(n)] : x.o } : x) }; guardar('mb', R.board); return n; };
const doneIdx = () => { const c = col(); if (!c) return null; const k = Object.keys(c.L || {}).find(i => isDone(i)); return k == null ? null : +k; };
const offIdx = () => { const c = col(); if (!c) return null; const k = Object.keys(c.L || {}).find(i => isOff(i)); return k == null ? null : +k; };

const back = o => {
  if (!R.ready || !P.live || !o) return;
  let it = itemOf(o.id), ch = false;
  if (!it) { if (o.dept !== DEPT || R.arch[o.id]) return;
    if (R.trash[o.id]) { it = R.trash[o.id]; delete R.trash[o.id]; }   // se deshizo una eliminación
    else { const GL = gListo(), g = ((R.board.groups || []).find(x => !GL.has(x.id)) || (R.board.groups || [])[0] || {}).id || 'new_group', min = Math.min(0, ...Object.values(R.items).map(i => i.pos || 0));
      it = { id: 'i' + P.uid(), b: B, g, n: o.t || 'Tarea', pos: min - 65536, v: {}, at: new Date().toISOString(), by: P.me || '', c: o.id }; }
    ch = true; R.byCard[o.id] = it.id; }
  else if (o.dept !== DEPT) {   // la tarea pasó a otro departamento: sale del tablero de Creativos
    R.trash[o.id] = it; delete R.items[it.id]; delete R.byCard[o.id]; R.db.doc('mi/' + it.id).delete().catch(() => {}); return; }
  const n = { ...it, v: { ...(it.v || {}) } };
  if ((o.t || '') !== (n.n || '')) { n.n = o.t || ''; ch = true; }
  const d = String(n.v[DC] || ''), want = o.due ? o.due + (o.hr ? 'T' + o.hr : '') : '';
  if (d.slice(0, 10) !== (o.due || '') || (o.due && (d.length > 10 ? d.slice(11, 16) : '') !== (o.hr || ''))) { if (want) n.v[DC] = want; else delete n.v[DC]; ch = true; }
  const idx = n.v[SC], cd = isDone(idx), co = isOff(idx), GL = gListo(), gd = !cd && GL.has(n.g); let ni;
  if (o.st === 'approved') { if (!cd && !gd) ni = doneIdx(); }   // la que ya está terminada por su grupo conserva su etiqueta
  else {
    /* Se reabrió en Friday una tarea que estaba terminada solo por su grupo: su elemento sale del grupo «Listo». */
    if (gd && o.gl) { const g2 = (R.board.groups || []).find(x => !GL.has(x.id)); if (g2) { n.g = g2.id; ch = true; } delete o.gl; }
    if (cd || (co ? !!o.owner : memOf(idx) !== (o.owner || ''))) ni = o.owner ? labFor(o.owner) : (o.off ? offIdx() : null); }
  if (ni !== undefined) { if (ni == null) delete n.v[SC]; else n.v[SC] = ni; ch = true; }
  if (ch) { R.items[n.id] = n; guardar('mi', n); } };

/* Completa el elemento de una tarea recién creada: su grupo y las columnas que la tarea no lleva (prioridad, cliente, archivos…). */
R.poner = (id, g, vals) => { const it = itemOf(id); if (!it) return false; const n = { ...it, v: { ...(it.v || {}), ...(vals || {}) } }; if (g && ((R.board && R.board.groups) || []).some(x => x.id === g)) n.g = g; R.items[n.id] = n; guardar('mi', n); return true; };

/* ---------- clientes ----------
   Todos los clientes que hay en Friday, sin repetidos: la lista de clientes, el tablero «Todos los clientes» y los calendarios mensuales
   (los tableros cuyo único grupo se llama CLIENTES). Dos nombres son el mismo cliente si uno contiene las palabras del otro
   («MARCA» y «MARCA ECUADOR») o si uno es el comienzo del otro. Son actuales los de la lista, los de «Todos los clientes» y los de los dos últimos meses. */
const pal = s => llano(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const mismo = (a, b) => { const ca = a.join(''), cb = b.join(''); if (!ca || !cb) return false; if (ca === cb) return true;
  const [x, y] = a.length <= b.length ? [a, b] : [b, a]; if (x.every(t => y.includes(t))) return true;
  const [c1, c2] = ca.length <= cb.length ? [ca, cb] : [cb, ca]; return c1.length >= 5 && c2.startsWith(c1); };
const colCli = () => R.board && (R.board.cols || []).find(x => x.k === 'status' && /^cliente/i.test(x.t || ''));
R.clientes = () => { const ent = [], add = (n, r) => { n = String(n || '').replace(/\s+/g, ' ').trim(); if (!n || /-{3,}/.test(n) || /^consolidado/i.test(n) || !/[a-zá-úñ]/i.test(n)) return; ent.push({ n, r, t: pal(n) }); };
  (P.clientList ? P.clientList() : []).forEach(c => add(c.name, 0));
  const bs = Object.values(R.S.mb || {}).filter(b => (b.groups || []).length === 1 && /^clientes$/i.test(String(b.groups[0].t || '').trim())), num = b => +String(b.id).replace(/\D/g, '') || 0;
  const meses = bs.filter(b => /20\d\d\s*$/.test(b.name || '')).sort((a, b) => num(b) - num(a)), ult = new Set(meses.slice(0, 2).map(b => b.id));
  bs.sort((a, b) => num(b) - num(a)).forEach(b => (R.nombres && R.nombres[b.id] || []).forEach(n => add(n, b.id === 'bclientes' ? 1 : ult.has(b.id) ? 2 : 3)));
  const gs = []; ent.sort((a, b) => a.r - b.r).forEach(e => { const g = gs.find(g => g.al.some(t => mismo(t, e.t))); if (g) { if (e.r <= 2) g.act = true; if (g.r > 0 && e.n.length < g.n.length) g.n = e.n; if (!g.al.some(t => t.join(' ') === e.t.join(' '))) g.al.push(e.t); } else gs.push({ n: e.n, r: e.r, act: e.r <= 2, al: [e.t] }); });
  const c = colCli(), otras = []; if (c) Object.keys(c.L || {}).forEach(i => { const tx = String(c.L[i][0] || '').trim(); if (!tx) return; const g = gs.find(g => g.al.some(t => mismo(t, pal(tx)))); if (g) { if (g.lab == null) { g.lab = +i; g.c = c.L[i][1]; } } else otras.push({ n: tx, lab: +i, c: c.L[i][1] }); });
  const az = (a, b) => a.n.localeCompare(b.n, 'es'), f = g => ({ n: g.n, lab: g.lab, c: g.c });
  return { col: c ? c.id : '', actuales: gs.filter(g => g.act).sort(az).map(f), antes: gs.filter(g => !g.act).sort(az).map(f), otras: otras.sort(az) }; };
/* Etiqueta de un cliente en la columna «Cliente» del tablero; si no existe, se crea. */
R.etiquetaCliente = n => { const c = colCli(); if (!c || !n) return null; const t = pal(n), k = Object.keys(c.L || {}).find(i => String(c.L[i][0] || '').trim() && mismo(pal(c.L[i][0]), t)); if (k != null) return +k;
  const i = Math.max(-1, ...Object.keys(c.L || {}).map(Number)) + 1, L = { ...(c.L || {}), [i]: [n, PAL[i % PAL.length]] };
  R.board = { ...R.board, cols: R.board.cols.map(x => x.id === c.id ? { ...x, L, o: x.o ? [...x.o, String(i)] : x.o } : x) }; guardar('mb', R.board); return i; };

/* La urgencia puesta en la tarjeta se escribe también en la columna «Prioridad» del tablero, si el elemento existe y hay una etiqueta que corresponda. */
R.urgencia = (id, k) => { const it = itemOf(id), c = R.board && (R.board.cols || []).find(x => x.k === 'status' && /^prioridad/i.test(x.t || '')); if (!it || !c) return false;
  const pre = { Critica: 'crit', Alta: 'alt', Media: 'med', Baja: 'baj' }[k], i = pre ? Object.keys(c.L || {}).find(n => llano(c.L[n][0]).startsWith(pre)) : null;
  if (k && i == null) return false; const n = { ...it, v: { ...(it.v || {}) } }; if (k) n.v[c.id] = +i; else delete n.v[c.id]; R.items[n.id] = n; guardar('mi', n); return true; };

const put0 = P.put, del0 = P.del;
P.put = (c, o) => { if (c === 'cards' && o) { if (P.rawCards) P.rawCards[o.id] = o; try { back(o); } catch (e) { console.warn(e); } } return put0(c, o); };
P.del = (c, id) => { if (c === 'cards') { if (P.rawCards) delete P.rawCards[id];
    const it = R.ready && P.live && !P.wiping ? itemOf(id) : null;
    if (it) { R.trash[id] = it; delete R.items[it.id]; delete R.byCard[id]; delete R.prev[id]; R.db.doc('mi/' + it.id).delete().catch(() => {}); } }
  return del0(c, id); };

/* ---------- datos del tablero ---------- */
const avisar = () => { if (P.menuTableros) P.menuTableros(); };
const tick = () => { R.ready = R.gotB && R.gotI && !!R.board; if (!R.ready) return; merge(); if (P.onChange) P.onChange(); };
(async () => {
  if (!window.claude || !window.claude.use) return;
  try { R.db = await window.claude.use('db'); } catch (e) { return; }
  if (!R.db) return;
  R.db.collection('mb').onSnapshot(s => { let b = null; const mb = {}; s.docs.forEach(x => { const d = { ...x.data(), id: x.id }; mb[x.id] = d; if (x.id === B) b = d; }); R.board = b; R.S.mb = mb; R.gotB = true; avisar(); tick(); }, () => {});
  R.db.collection('mw').onSnapshot(s => { const mw = {}; s.docs.forEach(x => { mw[x.id] = { ...x.data(), id: x.id }; }); R.S.mw = mw; avisar(); }, () => {});
  R.db.collection('mi').onSnapshot(s => { const m = {}, ar = {}; const nb = {}; s.docs.forEach(x => { const d = x.data(); if (d.b !== B) { if (!d.p && !d.z && d.n) (nb[d.b] = nb[d.b] || []).push(d.n); return; } if (d.p) return; if (d.z) { if (d.z.k === 'a') ar[cid({ ...d, id: x.id })] = 1; return; } m[x.id] = { ...d, id: x.id }; }); R.items = m; R.arch = ar; R.nombres = nb; R.gotI = true; tick(); }, () => {});
})();
})();
