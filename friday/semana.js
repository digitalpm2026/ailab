/* Semana del equipo: un solo pool de responsabilidades y un calendario de lunes a viernes.
   - El pool reúne lo pendiente sin día: sin fecha, vencido de semanas anteriores o con fecha de fin de semana.
   - Arrastrar una tarea a un día le pone esa fecha; en la vista «Por persona», también el responsable.
   - Todo se guarda en la misma tarea, así que Planificación General PM cambia igual. */
(() => {
const P = window.P2; if (!P) return;
const esc = P.esc, LS = 'fr-semana', DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const E = { v: 'dia', area: '', per: '', lun: '', para: '' };
try { const g = JSON.parse(localStorage.getItem(LS)) || {}; E.v = ['per', 'gen'].includes(g.v) ? g.v : 'dia'; E.area = g.area || ''; } catch (e) {}
const guardar = () => { try { localStorage.setItem(LS, JSON.stringify({ v: E.v, area: E.area })); } catch (e) {} };
const lunes = s => { const d = P.pd(s).getDay(); return P.addD(s, d === 0 ? 1 : d === 6 ? 2 : 1 - d); };   // en fin de semana se muestra la semana que viene
const finde = s => [0, 6].includes(P.pd(s).getDay());

/* ---------- color de cada persona: el de su etiqueta en monday o uno libre ---------- */
const LIBRES = ['#ffcb00', '#579bfc', '#ff6d3b', '#b884f5', '#2fc6a4', '#d98a9e', '#c4a484', '#7bc8ff', '#e8e07a', '#8f9bff'];
const llano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const claro = h => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return (r * .3 + g * .59 + b * .11) < 95 && !P.isDay() ? '#' + [r, g, b].map(x => Math.round(x + (255 - x) * .35).toString(16).padStart(2, '0')).join('') : h; };
/* Colores de cada tarjeta, calculados para que todo su texto se lea con un contraste de 4,5:1 o más (WCAG AA):
   - la tinta es oscura o blanca, la que el color admita; si ninguna llega, el fondo se oscurece o aclara lo mínimo para llegar;
   - el texto secundario (marca, «+ Urgencia», tarea ya lista) es la misma tinta atenuada solo hasta donde sigue llegando a 4,5:1. */
const AA = 4.5, OSC = '#1d1d1f', BLA = '#ffffff';
const rgb = h => { h = String(h || '').trim().replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const hex = c => '#' + c.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
const mez = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * t + y[i] * (1 - t))); };   // t partes de a, el resto de b
const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/* Cuánto hay que mover un fondo (hacia negro si la tinta es blanca, hacia blanco si es oscura) para que esa tinta llegue a 4,5:1. */
const ajuste = (bg, ink) => { const a = lum(ink) > .5 ? '#000000' : BLA; for (let k = 0; k <= 100; k += 2) { const b = mez(a, bg, k / 100); if (cr(b, ink) >= AA) return { bg: b, k }; } return { bg: a, k: 100 }; };
/* Fondo y tinta que se leen. Se conserva la tinta de siempre (blanca, salvo sobre colores claros) mientras baste un retoque pequeño del fondo. */
const par = bg => { const pref = (r => r[0] * .299 + r[1] * .587 + r[2] * .114 > 165)(rgb(bg)) ? OSC : BLA, otra = pref === OSC ? BLA : OSC;
  const a = ajuste(bg, pref); if (a.k <= 20) return { bg: a.bg, ink: pref }; const b = ajuste(bg, otra); return b.k < a.k ? { bg: b.bg, ink: otra } : { bg: a.bg, ink: pref }; };
const suave = (bg, ink, t0) => { for (let t = t0; t < 1; t += .04) { const c = mez(ink, bg, t); if (cr(c, bg) >= AA) return c; } return ink; };
/* Relleno de las etiquetas: un velo sobre el color de la tarjeta, como los rellenos de iOS. Se aleja de la tinta (más claro bajo texto
   oscuro, más oscuro bajo texto blanco), así el texto gana contraste; si casi no se distingue del fondo, se acerca un poco a la tinta. */
const velo = (bg, ink) => { const bl = lum(ink) > .5, lejos = mez(bl ? '#000000' : BLA, bg, bl ? .24 : .46); if (cr(lejos, bg) >= 1.14) return lejos; const cerca = mez(ink, bg, .1); return cr(cerca, ink) >= AA ? cerca : lejos; };
/* El punto lleva el color del estado o de la urgencia; si se pierde sobre el relleno, se acerca a la tinta. */
const punto = (c, ch, ink) => cr(c, ch) >= 1.6 ? c : mez(ink, c, .5);
const PINTA = {};
const pinta = (pc, ok) => { const day = P.isDay(), k = pc + (ok ? '|ok|' : '|') + (day ? 'd' : 'n'); if (PINTA[k]) return PINTA[k];
  let bg, ink;
  if (ok) ({ bg, ink } = par(day ? VERDE : mez(VERDE, '#000000', .9)));   // terminada: verde, sea de quien sea
  else ({ bg, ink } = par(day ? pc : mez(pc, '#000000', .88)));
  const chip = velo(bg, ink), base = cr(chip, ink) < cr(bg, ink) ? chip : bg;
  return PINTA[k] = { bg, ink, chip, soft: suave(base, ink, ok ? .55 : .7) }; };
P.semPinta = { pinta, par, cr, punto };   // para medir el contraste en las pruebas
const colores = () => { const c = ((P.puente && P.puente.board && P.puente.board.cols) || []).find(x => x.id === 'status'), L = c ? Object.values(c.L || {}) : [], out = {}, us = new Set(L.map(l => String(l[1]).toLowerCase()));
  const ms = P.members(), pr = m => llano(m.name).split(/\s+/)[0];
  ms.forEach(m => { const l = L.find(l => llano(l[0]) === llano(m.name)) || (ms.filter(x => pr(x) === pr(m)).length === 1 && L.find(l => llano(l[0]) === pr(m))); if (l) out[m.id] = l[1]; });
  ms.forEach(m => { if (!out[m.id] && /^#[0-9a-f]{6}$/i.test(m.color || '')) { out[m.id] = m.color; us.add(m.color.toLowerCase()); } });
  const li = LIBRES.filter(x => !us.has(x)); let k = 0; ms.filter(m => !out[m.id]).sort((a, b) => a.id.localeCompare(b.id)).forEach(m => { out[m.id] = li[k++ % li.length]; }); return out; };
P.colorDe = id => colores()[id] || '';

/* «Listo» se ve verde, como en monday, mientras nadie le ponga otro color en «Editar etiquetas». */
const VERDE = '#34c759';   // tarea terminada
const SIN = () => P.isDay() ? '#8e8e93' : '#48484a';   // tarjeta sin responsable: gris
const LISTO0 = ['#ffd9bd', '#ffead6'];
const areaDe = c => P.areaOf(c) || (c.owner ? '' : c.area || '');
const deQuien = c => !E.per || P.isOf(c, E.per);
const PTS = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="3.5" cy="8" r="1.2"/><circle cx="8" cy="8" r="1.2"/><circle cx="12.5" cy="8" r="1.2"/></svg>';
const FL = d => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const datos = () => { if (!E.lun) E.lun = lunes(P.today());
  const hoyL = lunes(P.today()), vie = P.addD(E.lun, 4), dom = P.addD(E.lun, 6), dentro = c => c.due && c.due >= E.lun && c.due <= vie, cs = P.cards();
  const pool = cs.filter(c => !c.off && c.st !== 'approved' && !dentro(c) && (!c.due || c.due < hoyL || (finde(c.due) && c.due <= dom)));
  return { pool, sem: cs.filter(dentro) }; };

/* Tarjeta: se lee de arriba abajo, de lo más importante a lo menos: qué es, de quién y cómo va, y al final lo demás. */
let vuelo = '';
/* Cada tarjeta se compone de tres cosas: marca, tarea y nivel de urgencia.
   La marca es el cliente de la tarea; si no lo tiene y el nombre empieza por «MARCA - …» o «Marca_…», se toma de ahí (solo para mostrarla). */
const URG = { 'Critical ⚠️': 'Crítica', High: 'Alta', Medium: 'Media', Low: 'Baja' };
const urgN = p => URG[p.n] || p.n || p.k;
const prioDe = t => { t = llano(t); const k = /^crit/.test(t) ? 'Critica' : /^(alt|high)/.test(t) ? 'Alta' : /^med/.test(t) ? 'Media' : /^(baj|low)/.test(t) ? 'Baja' : ''; return P.PR[k] ? k : ''; };
const partes = P.partes;   // la misma detección que usan el Resumen y Mi día (core.js)
const VISTO = '<svg class="ck" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.4 6.5l2.3 2.3 4.9-5.3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const tarjeta = (c, C) => { const ok = c.st === 'approved', s0 = P.ST[c.st] || P.ST.none, s = ok && LISTO0.includes(s0.c.toLowerCase()) ? { ...s0, c: '#00a862', ink: '#fff' } : s0, nada = c.st === 'none', pc = c.owner && C[c.owner] ? claro(C[c.owner]) : SIN();
  const { marca, tarea } = partes(c), pt = pinta(pc, ok), pr = c.prio && P.PR[c.prio], quien = c.owner ? P.nm(c.owner) : 'Sin responsable';
  const est = nada ? `<button type="button" class="est nada" data-act="pick-st" data-id="${esc(c.id)}" aria-label="Sin estado. Poner estado" title="Poner estado"></button>` : `<button type="button" class="est" data-act="pick-st" data-id="${esc(c.id)}" style="--c:${punto(s.c, pt.chip, pt.ink)}" title="Cambiar estado">${ok ? VISTO : '<span class="pt"></span>'}<span class="tx">${esc(s.n)}</span></button>`;
  const urg = pr ? `<button type="button" class="urg" data-sem="urg" style="--c:${punto(pr.c, pt.chip, pt.ink)}" title="Cambiar urgencia" aria-label="Urgencia ${esc(urgN(pr))}. Cambiar"><span class="pt"></span><span class="tx">${esc(urgN(pr))}</span></button>` : `<button type="button" class="urg nada" data-sem="urg" title="Poner nivel de urgencia" aria-label="Poner nivel de urgencia"><span class="tx">+ Urgencia</span></button>`;
  return `<div class="sem-t${ok ? ' ok' : ''}${c.id === vuelo ? ' vuelo' : ''}" data-id="${esc(c.id)}" style="--pc:${pc};--bg:${pt.bg};--pi:${pt.ink};--ps:${pt.soft};--ch:${pt.chip}" title="${esc(quien)}"><span class="marca${marca ? '' : ' sin'}">${ok && c.owner ? `<i class="de" style="background:${pc}" aria-hidden="true"></i>` : ''}${marca ? esc(marca) : 'Sin marca'}</span><button type="button" class="tt" data-act="open" data-id="${esc(c.id)}" title="${esc(c.t)} · ${esc(quien)}">${esc(tarea)}</button><button type="button" class="mas" data-sem="mas" aria-label="Mover ${esc(c.t)}" title="Mover o cambiar responsable">${PTS}</button><span class="tb0">${urg}${est}</span></div>`; };

/* Vista general: la misma tarea en una sola línea (estado, marca y tarea). */
const mini = (c, C) => { const ok = c.st === 'approved', s = P.ST[c.st] || P.ST.none, nada = c.st === 'none', pc = c.owner && C[c.owner] ? claro(C[c.owner]) : SIN();
  const { marca, tarea } = partes(c), pt = pinta(pc, ok), pr = c.prio && P.PR[c.prio], quien = c.owner ? P.nm(c.owner) : 'Sin responsable';
  const det = [marca, tarea, quien, nada ? 'Sin estado' : s.n, pr ? 'Urgencia ' + urgN(pr) : ''].filter(Boolean).join(' · ');
  return `<div class="sem-t cmp${ok ? ' ok' : ''}${c.id === vuelo ? ' vuelo' : ''}" data-id="${esc(c.id)}" style="--pc:${pc};--bg:${pt.bg};--pi:${pt.ink};--ps:${pt.soft};--ch:${pt.chip}"><button type="button" class="ms${nada ? ' nada' : ''}" data-act="pick-st" data-id="${esc(c.id)}" style="--c:${punto(s.c, pt.bg, pt.ink)}" title="${nada ? 'Poner estado' : esc(s.n) + '. Cambiar estado'}" aria-label="${nada ? 'Sin estado. Poner estado' : 'Estado ' + esc(s.n) + '. Cambiar'}">${ok ? VISTO : '<i></i>'}</button><button type="button" class="tt" data-act="open" data-id="${esc(c.id)}" title="${esc(det)}">${marca ? `<b>${esc(marca)}</b> ` : ''}<span>${esc(tarea)}</span></button><button type="button" class="mas" data-sem="mas" aria-label="Mover ${esc(c.t)}" title="Mover o cambiar responsable">${PTS}</button></div>`; };

/* ---------- orden a mano ---------- */
/* Cada tarea puede guardar su puesto (so) entre las de la misma persona y el mismo día. Sin puesto sigue el orden de
   siempre: primero lo pendiente, por hora, y al final lo terminado. */
const so = c => typeof c.so === 'number' ? c.so : Infinity, hecha = c => c.st === 'approved' ? 1 : 0, hora = c => c.hr || '99', duen = c => P.mem(c.owner) ? c.owner : '';
const ordenC = (a, b) => (so(a) - so(b)) || hecha(a) - hecha(b) || hora(a).localeCompare(hora(b));
/* «Por día» junta a todos: sigue agrupado por persona y lo terminado baja, salvo lo que alguien acomodó a mano. */
const baja = c => hecha(c) && so(c) === Infinity ? 1 : 0;
const ordenD = (a, b) => baja(a) - baja(b) || P.nm(a.owner).localeCompare(P.nm(b.owner)) || (so(a) - so(b)) || hora(a).localeCompare(hora(b));
const delDia = c => P.cards().filter(x => !x.off && x.due === c.due && duen(x) === duen(c)).sort(ordenC);
/* Deja la tarea en el puesto p entre las demás de esa persona ese día. Solo guarda si el orden cambia. */
const ponerEn = (id, p, avisa) => { const c = P.S.cards[id]; if (!c || !c.due) return false;
  const sub = delDia(c), resto = sub.filter(x => x.id !== id), yo = sub.find(x => x.id === id); if (!yo) return false;
  const fin = [...resto.slice(0, p), yo, ...resto.slice(p)];
  if (fin.every((x, n) => x === sub[n])) return false;
  const antes = [];
  fin.forEach((x, n) => { const r = P.S.cards[x.id]; if (r && r.so !== n + 1) { antes.push(r); P.put('cards', { ...r, so: n + 1 }); } });
  if (avisa) P.toast(c.t + ': ' + (fin.indexOf(yo) + 1) + '.º de ' + fin.length, () => antes.forEach(r => { const x = P.S.cards[r.id]; if (x) P.put('cards', { ...x, so: r.so }); }));
  return true; };
/* Antes de la tarjeta «antes» (o al final si no hay) */
const colocar = (id, antes, avisa) => { const c = P.S.cards[id]; if (!c || !c.due) return false; const resto = delDia(c).filter(x => x.id !== id), n = antes ? resto.findIndex(x => x.id === antes) : -1; return ponerEn(id, n < 0 ? resto.length : n, avisa); };
const subir = (id, paso) => { const c = P.S.cards[id]; if (!c || !c.due) return; const sub = delDia(c), n = sub.findIndex(x => x.id === id), p = n + paso; if (n >= 0 && p >= 0 && p < sub.length) ponerEn(id, p, true); };

const MOVIL = matchMedia('(max-width:900px)');
MOVIL.addEventListener('change', () => { if (P.V.board === 'semana') P.render(); });
P.views.semana = () => { const C = colores(), { pool, sem } = datos(), ms = P.members(), hoy = P.today(), dias = DIAS.map((n, i) => ({ n, k: P.addD(E.lun, i) }));
  const vie = dias[4].k, m1 = P.pd(E.lun), m2 = P.pd(vie), mes = d => d.toLocaleDateString('es', { month: 'long' });
  const rot = `${m1.getDate()}${m1.getMonth() !== m2.getMonth() ? ' de ' + mes(m1) : ''} al ${m2.getDate()} de ${mes(m2)}`;
  const areas = [...P.DEPTS0, ...P.depts().filter(a => !P.DEPTS0.includes(a))]; if (E.area && !areas.includes(E.area)) E.area = '';
  if (E.per && !P.mem(E.per)) E.per = '';
  const visA = c => !E.area || areaDe(c) === E.area, lista = pool.filter(c => visA(c) && deQuien(c)).sort((a, b) => (a.due ? 1 : 0) - (b.due ? 1 : 0) || (b.due || '').localeCompare(a.due || '') || a.t.localeCompare(b.t));
  const vis = sem.filter(c => c.off || deQuien(c)), orden = E.v === 'dia' ? ordenD : ordenC;
  const de = f => vis.filter(f).sort(orden).map(c => (E.v === 'gen' ? mini : tarjeta)(c, C)).join(''), off = k => vis.filter(c => c.off && c.due === k).map(c => `<div class="sem-off">${esc(c.t)}</div>`).join('');
  const cab = (d, i, solo) => { const n = vis.filter(c => !c.off && c.due === d.k), l = n.filter(c => c.st === 'approved').length; return `<div class="sem-th${d.k === hoy ? ' hoy' : ''}${i ? '' : ' d0'}"><b>${solo ? 'Hoy, ' + d.n.toLowerCase() : d.n} ${P.pd(d.k).getDate()}</b><span title="Listas de ${n.length}">${n.length ? l + '/' + n.length : ''}</span></div>`; };
  /* El calendario se arma para los días que se le pidan: toda la semana, o en celular «hoy» por un lado y el resto por otro. */
  const filas = ms.filter(m => !E.per || m.id === E.per).sort((a, b) => (areas.indexOf(a.area) + 99) % 99 - (areas.indexOf(b.area) + 99) % 99 || a.name.localeCompare(b.name)), sin = vis.some(c => !c.off && !P.mem(c.owner));
  const calDe = (ds, solo) => { const cl = `sem-cal${solo ? ' sem-hoy' : ''}`, n = `style="--n:${ds.length}"`;
    if (E.v === 'dia') return `<div class="${cl}"><div class="sem-d" ${n}>${ds.map((d, i) => cab(d, i, solo)).join('')}${ds.map((d, i) => `<div class="sem-c${d.k === hoy ? ' hoy' : ''}${i ? '' : ' d0'}" data-dia="${d.k}">${off(d.k)}${de(c => !c.off && c.due === d.k)}</div>`).join('')}</div></div>`;
    if (E.v === 'gen') { const deP = id => vis.filter(c => !c.off && (id ? c.owner === id : !P.mem(c.owner))), pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
      const filaG = (id, nom) => { const t = deP(id), l = t.filter(c => c.st === 'approved').length;
        return `<div class="sem-who${t.length ? '' : ' libre'}" style="--pc:${claro(C[id] || '#8a8586')}"><i></i><span><span class="wn"><b>${esc(nom)}</b><em title="${t.length ? `${l} de ${pl(t.length, 'lista', 'listas')}` : 'Sin tareas esta semana'}">${t.length ? l + '/' + t.length : 'Libre'}</em></span>${t.length ? `<u class="sem-av" style="--p:${Math.round(l / t.length * 100)}%"></u>` : ''}</span></div>${ds.map(d => `<div class="sem-c${d.k === hoy ? ' hoy' : ''}" data-dia="${d.k}" data-per="${esc(id)}">${id ? '' : off(d.k)}${de(c => !c.off && c.due === d.k && (id ? c.owner === id : !P.mem(c.owner)))}</div>`).join('')}`; };
      const grupos = []; filas.forEach(m => { const g = grupos[grupos.length - 1]; if (g && g.a === (m.area || '')) g.ms.push(m); else grupos.push({ a: m.area || '', ms: [m] }); });
      const dep = g => { const n = g.ms.reduce((s, m) => s + deP(m.id).length, 0); return `<div class="sem-dep"><span><b>${esc(P.areaN(g.a))}</b>${pl(g.ms.length, 'persona', 'personas')} · ${pl(n, 'tarea', 'tareas')}</span></div>`; };
      return `<div class="${cl} sem-gen"><div class="sem-p" ${n}><div class="sem-th"></div>${ds.map((d, i) => cab(d, 1, solo)).join('')}${grupos.map(g => (E.per ? '' : dep(g)) + g.ms.map(m => filaG(m.id, m.name)).join('')).join('')}${sin || vis.some(c => c.off) ? (E.per ? '' : '<div class="sem-dep"><span><b>Sin responsable</b></span></div>') + filaG('', 'Sin responsable') : ''}</div></div>`; }
    const fila = (id, nom, a) => `<div class="sem-who" style="--pc:${claro(C[id] || '#8a8586')}"><i></i><span>${esc(nom)}<small>${esc(a)}</small></span></div>${ds.map(d => `<div class="sem-c${d.k === hoy ? ' hoy' : ''}" data-dia="${d.k}" data-per="${esc(id)}">${id ? '' : off(d.k)}${de(c => !c.off && c.due === d.k && (id ? c.owner === id : !P.mem(c.owner)))}</div>`).join('')}`;
    return `<div class="${cl}"><div class="sem-p" ${n}><div class="sem-th"></div>${ds.map((d, i) => cab(d, 1, solo)).join('')}${filas.map(m => fila(m.id, m.name, P.areaN(m.area))).join('')}${sin || vis.some(c => c.off) ? fila('', 'Sin responsable', '') : ''}</div></div>`; };
  const cuenta = id => sem.filter(c => !c.off && c.owner === id).length;
  const poolH = `<aside class="sem-pool" data-pool="1" aria-label="Pool de responsabilidades"><header><h2>Pool <span>${lista.length}</span></h2><div class="sem-pf" role="group" aria-label="Filtrar el pool">${['', ...areas].map(a => `<button type="button" data-sem="area" data-v="${esc(a)}" aria-pressed="${E.area === a}">${esc(a || 'Todas')}</button>`).join('')}</div></header>
  <button type="button" class="sem-add" data-sem="nuevo">${FL('M8 3v10M3 8h10')}Añadir tarea</button>
  <div class="sem-list">${lista.map(c => tarjeta(c, C, true)).join('') || '<p class="sem-vacio">No hay nada por repartir.</p>'}</div></aside>`;
  /* Vista general: arriba, cuántas tareas hay y cómo van; el pool queda en las otras dos vistas. */
  const resumenH = () => { const t = vis.filter(c => !c.off), por = {}, atr = t.filter(c => c.st !== 'approved' && c.due < hoy).length, rep = pool.filter(deQuien).length; t.forEach(c => { por[c.st] = (por[c.st] || 0) + 1; });
    const ch = Object.keys(P.ST).filter(k => k !== 'approved' && por[k]).concat(por.approved ? ['approved'] : []).map(k => `<span class="rs"><i class="${k === 'none' ? 'nada' : ''}" style="--c:${k === 'approved' ? VERDE : P.ST[k].c}"></i>${esc(k === 'none' ? 'Sin estado' : k === 'approved' ? 'Listas' : P.ST[k].n)} <b>${por[k]}</b></span>`).join('');
    return `<div class="sem-res" aria-label="Resumen de la semana"><div class="izq"><b class="tot">${t.length === 1 ? '1 tarea' : t.length + ' tareas'}</b>${ch}${atr ? `<span class="rs atr">Atrasadas <b>${atr}</b></span>` : ''}</div><div class="der">${rep ? `<button type="button" class="rp" data-sem="v" data-v="dia" title="Ver el pool en la vista Por día">Por repartir <b>${rep}</b></button>` : ''}<button type="button" class="sem-add" data-sem="nuevo">${FL('M8 3v10M3 8h10')}Añadir tarea</button></div></div>`; };
  /* En celular el orden del documento es el que se ve: hoy, el Pool y después el resto de la semana. */
  const hoyD = dias.find(d => d.k === hoy), cuerpo = E.v === 'gen' ? resumenH() + calDe(dias) : !MOVIL.matches ? calDe(dias) + poolH : hoyD ? calDe([hoyD], true) + poolH + calDe(dias.filter(d => d !== hoyD)) : poolH + calDe(dias);
  return `<section class="sem"><div class="sem-h"><h1>Semana del equipo</h1><div class="sem-seg" role="group" aria-label="Forma de ver la semana"><button type="button" data-sem="v" data-v="dia" aria-pressed="${E.v === 'dia'}">Por día</button><button type="button" data-sem="v" data-v="per" aria-pressed="${E.v === 'per'}">Por persona</button><button type="button" data-sem="v" data-v="gen" aria-pressed="${E.v === 'gen'}">General</button></div><div class="sem-nav"><button type="button" class="sem-ib" data-sem="ir" data-n="-7" aria-label="Semana anterior" title="Semana anterior">${FL('M10 3.5L5.5 8l4.5 4.5')}</button><b>${rot}</b><button type="button" class="sem-ib" data-sem="ir" data-n="7" aria-label="Semana siguiente" title="Semana siguiente">${FL('M6 3.5L10.5 8 6 12.5')}</button><button type="button" class="hoy" data-sem="hoy">Hoy</button></div></div>
  <div class="sem-g" role="group" aria-label="Filtrar por persona">${ms.map(m => `<button type="button" data-sem="per" data-v="${esc(m.id)}" aria-pressed="${E.per === m.id}" style="--pc:${claro(C[m.id])}" title="${esc(m.name)} · ${esc(P.areaN(m.area))}"><i></i>${esc(ms.filter(x => P.first(x.id) === P.first(m.id)).length > 1 ? m.name : P.first(m.id))}<em>${cuenta(m.id) || ''}</em></button>`).join('')}</div>
  <div class="sem-b${E.v === 'gen' ? ' gen' : ''}">${cuerpo}</div></section>`; };

/* ---------- mover ---------- */
const mover = (c, dia, per) => { if (!c) return; const antes = c, p = {}; let txt = [];
  if (dia !== undefined && dia !== (c.due || '')) { p.due = dia; const largo = c.start && c.due ? Math.max(0, P.diffD(c.start, c.due)) : 0; p.start = dia ? P.addD(dia, -largo) : ''; if (!dia) p.hr = ''; txt.push(dia ? P.pd(dia).toLocaleDateString('es', { weekday: 'long', day: 'numeric' }) : 'de vuelta en el pool'); }
  if (per !== undefined && per !== (c.owner || '')) { p.owner = per; if (!per && P.areaOf(c)) p.area = P.areaOf(c); txt.push(per ? P.first(per) : 'sin responsable'); }
  if (!txt.length) { P.onChange(); return; }
  if (typeof c.so === 'number') p.so = undefined;
  P.edit(c, p, p.due !== undefined ? (p.due ? 'la puso para el ' + P.fmtDate(p.due) : 'la devolvió al pool') + (p.owner ? ' a cargo de ' + P.nm(p.owner) : '') : p.owner ? 'la asignó a ' + P.nm(p.owner) : 'quitó al responsable');
  P.toast(c.t + ': ' + txt.join(', '), () => P.put('cards', antes)); };
const elegir = (ancla, c) => { const C = colores(); P.menu(ancla, [...P.members().map(m => ({ v: m.id, on: m.id === c.owner, html: `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;background:${claro(C[m.id])}"></span>${esc(m.name)} <small>${esc(P.areaN(m.area))}</small>` })), { sep: true }, { v: '', label: 'Sin responsable' }], v => mover(P.S.cards[c.id], undefined, v), 'Responsable'); };
const tarj = id => document.querySelector(`.sem .sem-t[data-id="${CSS.escape(id)}"]`);

document.addEventListener('click', e => { const t = e.target.closest('.sem [data-sem]'); if (!t) return; const k = t.dataset.sem, el = t.closest('.sem-t'), c = el && P.S.cards[el.dataset.id];
  if (k === 'v') { E.v = t.dataset.v; guardar(); } else if (k === 'ir') E.lun = P.addD(E.lun, +t.dataset.n); else if (k === 'hoy') E.lun = lunes(P.today());
  else if (k === 'per') E.per = E.per === t.dataset.v ? '' : t.dataset.v; else if (k === 'nuevo') { abrir(); return; } else if (k === 'area') { E.area = t.dataset.v; E.para = ''; guardar(); }
  else if (k === 'quien') { if (c) elegir(t, c); return; }
  else if (k === 'urg') { if (c) P.menu(t, [...P.PRIOS.map(p => ({ v: p.k, label: urgN(p), c: p.c, ink: p.ink, on: c.prio === p.k })), { sep: true }, { v: '', label: 'Sin urgencia' }], v => { const x = P.S.cards[c.id]; if (!x || (x.prio || '') === v) return; P.edit(x, { prio: v }, v ? 'cambió la prioridad a ' + P.prioN(v) : 'quitó la prioridad'); if (P.puente && P.puente.urgencia) P.puente.urgencia(x.id, v); P.onChange(); }, 'Nivel de urgencia'); return; }
  else if (k === 'mas') { if (c) P.menu(t, [...DIAS.map((n, i) => ({ v: P.addD(E.lun, i), label: n + ' ' + P.pd(P.addD(E.lun, i)).getDate(), on: c.due === P.addD(E.lun, i) })), { sep: true }, ...(() => { const s = c.due && !c.off ? delDia(c) : [], n = s.findIndex(x => x.id === c.id); return [...(n > 0 ? [{ v: 'sube', label: 'Subir un puesto' }] : []), ...(n >= 0 && n < s.length - 1 ? [{ v: 'baja', label: 'Bajar un puesto' }] : [])]; })(), { v: 'quien', label: 'Cambiar responsable' }, ...(c.due ? [{ v: '', label: 'Devolver al pool' }] : [])], v => { const x = P.S.cards[c.id]; if (!x) return; if (v === 'quien') elegir(tarj(x.id) || t, x); else if (v === 'sube' || v === 'baja') subir(x.id, v === 'sube' ? -1 : 1); else mover(x, v); }, 'Mover a'); return; }
  P.onChange(); });
/* ---------- Añadir tarea: una ventana con los mismos campos que «Agregar elemento» del tablero de planificación ---------- */
const SV = d => `<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICO = { g: SV('M8 4.2a3.8 3.8 0 100 7.6 3.8 3.8 0 000-7.6z'), status: SV('M3.5 5h9M3.5 8h9M3.5 11h9'), date: SV('M3.5 5.5h9v7h-9zM3.5 8h9M6 3.5v2M10 3.5v2'), long: SV('M3.5 4.5h9M3.5 7.5h9M3.5 10.5h5'), file: SV('M5 3.5h4l2.5 2.5v6.5H5zM9 3.5V6h2.5'), id: SV('M6.5 3.5l-1 9M10.5 3.5l-1 9M3.8 6.3h9M3.2 9.7h9'), text: SV('M4 4.5h8M8 4.5v7') };
const KC = { status: '#00c875', date: '#a25ddc', long: '#ffcb00', file: '#e2445c', id: '#a9a5f0', text: '#579bfc', num: '#579bfc', link: '#579bfc' };
const SIN_TABLERO = [{ id: 'status', k: 'status', t: 'Responsable' }, { id: 'date5', k: 'date', t: 'Fecha' }, { id: 'long_text', k: 'long', t: 'Descripción breve' }];
const campo = (id, c, nombre, html) => `<div class="sm-r"><label for="${id}" title="${esc(nombre)}"><i style="--k:${KC[c] || '#ffcb00'}">${ICO[c] || ICO.text}</i><span>${esc(nombre)}</span></label><div class="sm-c">${html}</div></div>`;
const abrir = () => { const R = P.puente, b = R && R.ready && R.board ? R.board : null, ms = P.members(), C = colores(); let dl = document.getElementById('dSem');
  if (!dl) { dl = document.createElement('dialog'); dl.id = 'dSem'; dl.className = 'sem-dlg'; document.body.appendChild(dl); }
  const op = (v, t, c, on) => `<option value="${esc(v)}"${c ? ` data-c="${esc(c)}"` : ''}${on ? ' selected' : ''}>${esc(t)}</option>`, filas = [];
  if (b && (b.groups || []).length) filas.push(campo('smG', 'g', 'Grupo', `<span class="pt"></span><select id="smG">${b.groups.map(g => op(g.id, g.t, g.c)).join('')}</select>`));
  (b ? b.cols || [] : SIN_TABLERO).forEach(c => { const id = 'smc-' + c.id, col = ` data-col="${esc(c.id)}"`;
    if (c.id === 'status') filas.push(campo(id, 'status', c.t, `<span class="pt"></span><select id="${id}" data-k="owner">${op('', 'Sin responsable')}${ms.map(m => op(m.id, m.name, claro(C[m.id]), m.id === E.per)).join('')}</select>`));
    else if (c.k === 'status' && /^cliente/i.test(c.t || '') && R.clientes) { const L = R.clientes(), og = (t, l, f) => l.length ? `<optgroup label="${t}">${l.map(f).join('')}</optgroup>` : '', cl = x => op('c:' + x.n, x.n, x.c);
      filas.push(campo(id, 'status', c.t, `<span class="pt"></span><select id="${id}" data-k="cli"${col}>${op('', '')}${og('Clientes actuales', L.actuales, cl)}${og('Clientes anteriores', L.antes, cl)}${og('Otras etiquetas del tablero', L.otras, x => op('l:' + x.lab, x.n, x.c))}</select>`)); }
    else if (c.k === 'status') { const L = c.L || {}, o = (c.o || []).map(String), ks = [...o.filter(k => L[k]), ...Object.keys(L).filter(k => !o.includes(k))].filter(k => String(L[k][0] || '').trim());
      filas.push(campo(id, 'status', c.t, `<span class="pt"></span><select id="${id}" data-k="lab" data-t="${esc(c.t)}"${col}>${op('', '')}${ks.map(k => op(k, L[k][0], L[k][1])).join('')}</select>`)); }
    else if (c.k === 'date') filas.push(campo(id, 'date', c.t, `<span class="sm-dt vacio"><input type="date" id="${id}" data-k="due"><em aria-hidden="true">Elegir fecha</em></span><span class="sm-dt hr vacio"><input type="time" data-k="hr" aria-label="Hora (opcional)" title="Hora (opcional)"><em aria-hidden="true">Hora</em></span>`));
    else if (c.k === 'long') filas.push(campo(id, 'long', c.t, `<textarea id="${id}" data-k="desc"${col} rows="2" maxlength="2000"></textarea>`));
    else if (c.k === 'file') filas.push(campo(id, 'file', c.t, `<input type="file" id="${id}" data-k="file"${col} multiple><small>Se guarda el nombre de cada archivo</small>`));
    else if (c.k === 'id') filas.push(campo(id, 'id', c.t, `<small id="${id}">Se asigna al crear la tarea</small>`));
    else if (c.k === 'text' || c.k === 'num') filas.push(campo(id, c.k, c.t, `<input id="${id}" data-k="val" data-n="${c.k === 'num' ? 1 : ''}"${col} ${c.k === 'num' ? 'type="number" step="any"' : 'maxlength="300"'}>`)); });
  dl.innerHTML = `<form class="dlg" id="fSem" novalidate><div class="dhead"><input id="smT" class="sm-t" maxlength="160" placeholder="Nombre de la tarea" aria-label="Nombre de la tarea" autocomplete="off"><button type="button" class="x" data-act="close" aria-label="Cerrar">×</button></div><div class="sm-rows">${filas.join('')}</div><div class="sm-f"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn sm-ok">Crear tarea</button></div></form>`;
  const q = x => dl.querySelector(x), punto = se => { const p = se.previousElementSibling, c = se.selectedOptions[0] && se.selectedOptions[0].dataset.c; if (p && p.classList.contains('pt')) p.style.background = c || 'transparent'; };
  dl.querySelectorAll('select').forEach(se => { punto(se); se.onchange = () => punto(se); });
  /* En iPhone un campo de fecha u hora vacío no muestra nada: cada uno lleva su rótulo hasta que tiene valor. */
  dl.classList.toggle('ios', !!(window.CSS && CSS.supports && CSS.supports('-webkit-touch-callout', 'none')));
  dl.querySelectorAll('.sm-dt input').forEach(i => { const up = () => i.parentNode.classList.toggle('vacio', !i.value); i.addEventListener('input', up); i.addEventListener('change', up); i.addEventListener('blur', up); up(); });
  q('form').onsubmit = e => { e.preventDefault(); const t = q('#smT').value.trim(); if (!t) { q('#smT').focus(); return; }
    const owner = q('[data-k=owner]') ? q('[data-k=owner]').value : '', due = q('[data-k=due]') ? q('[data-k=due]').value : '', hr = due && q('[data-k=hr]') ? q('[data-k=hr]').value : '', dE = q('[data-k=desc]'), desc = dE ? dE.value.trim() : '', fE = q('[data-k=file]'), vals = {}; let client = '', prio = '';
    dl.querySelectorAll('[data-k=lab]').forEach(se => { if (se.value === '') return; vals[se.dataset.col] = +se.value; const tx = se.selectedOptions[0].textContent; if (/^cliente/i.test(se.dataset.t)) client = tx; else if (/^prioridad/i.test(se.dataset.t)) prio = prioDe(tx); });
    const cE = q('[data-k=cli]'); if (cE && cE.value) { client = cE.selectedOptions[0].textContent; const i = cE.value.startsWith('l:') ? +cE.value.slice(2) : R.etiquetaCliente(client); if (i != null) vals[cE.dataset.col] = i; }
    dl.querySelectorAll('[data-k=val]').forEach(i => { const v = i.value.trim(); if (v !== '') vals[i.dataset.col] = i.dataset.n ? +v : v; });
    if (desc && dE.dataset.col) vals[dE.dataset.col] = desc;
    if (fE && fE.files.length) vals[fE.dataset.col] = [...fE.files].map(f => ({ n: f.name }));
    const n = P.create({ t, dept: P.TAB, due, start: due, hr, st: 'none', client, ...(prio ? { prio } : {}), brief: desc ? { obj: desc } : {}, ...(owner ? { owner } : { owner: '', area: E.area || '' }) });
    if (R && R.poner) R.poner(n.id, q('#smG') ? q('#smG').value : '', vals);
    dl.close(); P.toast(due ? 'Tarea creada para el ' + P.fmtDate(due) : 'Tarea añadida al pool', () => P.del('cards', n.id)); };
  dl.showModal(); setTimeout(() => q('#smT').focus(), 60); };

/* ---------- arrastre con mouse y con el dedo (mantener presionado) ---------- */
let d = null, recien = false;
/* La tarjeta que se lleva flota en una capa propia: se levanta, se inclina según hacia dónde va y lo demás queda fuera de foco. */
const QUIETO = matchMedia('(prefers-reduced-motion: reduce)'), lim = (v, m) => Math.max(-m, Math.min(m, v));
const pose = () => { const g = d.g; g.style.transform = `translate3d(${(d.x - d.ox).toFixed(1)}px,${(d.y - d.oy).toFixed(1)}px,0) perspective(900px) rotateX(${d.rx.toFixed(2)}deg) rotateY(${d.ry.toFixed(2)}deg) rotate(${d.rz.toFixed(2)}deg) scale(${(1 + .05 * d.k).toFixed(3)})`; };
const pintar = (x, y) => { d.x = x; d.y = y; const z = document.elementFromPoint(x, y)?.closest('.sem [data-dia],.sem [data-pool]') || null;
  if (z !== d.z) { d.z?.classList.remove('over'); z?.classList.add('over'); d.z = z; }
  hueco(y); };
/* Dentro de un día, una línea marca entre qué tarjetas va a quedar. Cuenta solo las de la misma persona, que es entre las que se ordena. */
const hueco = y => { const z = d.z, c = P.S.cards[d.id]; d.ins = null; let top = null;
  if (z && c && z.dataset.dia !== undefined) { const k = z.dataset.per !== undefined ? z.dataset.per : duen(c), mia = t => { const x = P.S.cards[t.dataset.id]; return !!x && duen(x) === k; };
    const todas = [...z.querySelectorAll('.sem-t')].filter(mia), M = todas.filter(t => t !== d.el), j = todas.indexOf(d.el);
    let p = M.findIndex(t => { const r = t.getBoundingClientRect(); return y < r.top + r.height / 2; }); if (p < 0) p = M.length;
    d.ins = { antes: M[p] ? M[p].dataset.id : null, igual: j === p };
    if (M.length && j !== p) { const g = (parseFloat(getComputedStyle(z).rowGap) || 6) / 2; top = M[p] ? M[p].getBoundingClientRect().top - g : M[M.length - 1].getBoundingClientRect().bottom + g; } }
  const l = d.ln; if (!l) return;
  if (top === null) { l.style.display = 'none'; return; }
  const r = z.getBoundingClientRect(), cs = getComputedStyle(z), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
  l.style.display = 'block'; l.style.transform = `translate3d(${(r.left + pl).toFixed(1)}px,${(top - 1.5).toFixed(1)}px,0)`; l.style.width = Math.max(0, r.width - pl - pr).toFixed(1) + 'px'; };
const rodar = () => { if (!d || !d.on) return; const { x, y } = d, l = document.elementFromPoint(x, y)?.closest('.sem-list'), cal = [...document.querySelectorAll('.sem-cal')].find(c => c.scrollWidth > c.clientWidth && y > c.getBoundingClientRect().top && y < c.getBoundingClientRect().bottom);
  if (l) { const r = l.getBoundingClientRect(); if (y < r.top + 30) l.scrollTop -= 9; else if (y > r.bottom - 30) l.scrollTop += 9; }
  if (y < 80) scrollBy(0, -11); else if (y > innerHeight - 50) scrollBy(0, 11);
  if (cal && cal.scrollWidth > cal.clientWidth) { const r = cal.getBoundingClientRect(); if (y > r.top) { if (x < r.left + 34) cal.scrollLeft -= 9; else if (x > r.right - 34) cal.scrollLeft += 9; } }
  pintar(x, y);
  if (QUIETO.matches) d.k = 1; else { const vx = x - d.px, vy = y - d.py; d.ry += (lim(vx * .9, 16) - d.ry) * .16; d.rx += (lim(-vy * .9, 13) - d.rx) * .16; d.rz += (lim(vx * .14, 3) - d.rz) * .16; d.k += (1 - d.k) * .22; }
  d.px = x; d.py = y; pose(); d.raf = requestAnimationFrame(rodar); };
const empezar = () => { d.on = true; P.dragging = true; getSelection()?.removeAllRanges(); const g = d.el.cloneNode(true); g.classList.add('fant'); g.style.width = d.w + 'px'; g.style.transformOrigin = `${d.ox}px ${d.oy}px`; document.body.appendChild(g); d.g = g; d.ln = document.createElement('div'); d.ln.className = 'sem-ins'; d.ln.style.display = 'none'; document.body.appendChild(d.ln); d.k = 0; d.rx = d.ry = d.rz = 0; d.px = d.x; d.py = d.y; d.el.classList.add('ph'); document.body.classList.add('sem-arr'); pintar(d.x, d.y); pose(); rodar(); };
/* Al soltar, la tarjeta vuela a su sitio y se asienta; si no se movió a ningún lado, vuelve a donde estaba. */
const SOMBRA = ['0 28px 60px rgba(0,0,0,.5),0 10px 20px rgba(0,0,0,.3)', '0 5px 14px rgba(0,0,0,.3),0 1px 2px rgba(0,0,0,.34)'];
const aterrizar = (q, pone) => { const g = q.g, B = document.body; B.classList.add('sem-sale'); setTimeout(() => B.classList.remove('sem-sale'), 360);
  const fin = () => { g.remove(); vuelo = ''; const el = tarj(q.id); if (!el) return; el.classList.remove('vuelo'); if (pone && !QUIETO.matches) { el.classList.add('puesta'); setTimeout(() => el.classList.remove('puesta'), 700); } };
  requestAnimationFrame(() => requestAnimationFrame(() => { const el = tarj(q.id);
    if (QUIETO.matches || !g.animate) return fin();
    if (!el) { vuelo = ''; g.animate({ opacity: [1, 0], scale: ['1', '.9'] }, { duration: 180, easing: 'ease-in' }).onfinish = () => g.remove(); return; }
    if (el.closest('.sem-list')) el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect(), de = g.style.transform; g.className = el.className.replace(/\b(vuelo|ph)\b/g, '') + ' fant'; g.innerHTML = el.innerHTML; ['--pc', '--bg', '--pi', '--ps'].forEach(v => g.style.setProperty(v, el.style.getPropertyValue(v)));
    let hecho = false; const una = () => { if (!hecho) { hecho = true; fin(); } };
    const a = g.animate([{ transform: de, width: q.w + 'px', boxShadow: SOMBRA[0] }, { transform: `translate3d(${r.left.toFixed(1)}px,${r.top.toFixed(1)}px,0) perspective(900px) rotateX(0deg) rotateY(0deg) rotate(0deg) scale(1)`, width: r.width + 'px', boxShadow: SOMBRA[1] }], { duration: 440, easing: 'cubic-bezier(.22,1.2,.36,1)', fill: 'forwards' });
    a.onfinish = una; a.oncancel = una; setTimeout(una, 700); })); };
const acabar = no => { if (!d) return; clearTimeout(d.t); const q = d; d = null; if (!q.on) return; cancelAnimationFrame(q.raf); q.ln?.remove(); q.el.classList.remove('ph'); q.z?.classList.remove('over'); document.body.classList.remove('sem-arr'); P.dragging = false; recien = true; setTimeout(() => { recien = false; }, 80);
  const c = P.S.cards[q.id], pone = !no && !!q.z && !!c; vuelo = q.id;
  if (!pone) P.onChange(); else if (q.z.dataset.pool) mover(c, ''); else { const d0 = c.due || '', o0 = c.owner || ''; mover(c, q.z.dataset.dia, q.z.dataset.per); const x = P.S.cards[c.id]; if (x && q.ins && !q.ins.igual) colocar(c.id, q.ins.antes, (x.due || '') === d0 && (x.owner || '') === o0);
    if (q.z.dataset.per === undefined && !c.owner) setTimeout(() => { const el = tarj(c.id), x = P.S.cards[c.id]; if (el && x && !x.owner) elegir(el, x); }, 520); }
  aterrizar(q, pone); };
document.addEventListener('pointerdown', e => { if (e.button > 0 || d) return; const el = e.target.closest('.sem .sem-t'); if (!el || e.target.closest('.est,.mas,.urg,.ms')) return; const r = el.getBoundingClientRect(), dedo = e.pointerType !== 'mouse';
  d = { id: el.dataset.id, el, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width, dedo, on: false, z: null };
  if (dedo) d.t = setTimeout(() => { if (d && !d.on) { empezar(); navigator.vibrate?.(12); } }, 300); });
addEventListener('pointermove', e => { if (!d) return; if (!d.on) { const l = Math.hypot(e.clientX - d.x0, e.clientY - d.y0); if (d.dedo) { if (l > 10) { clearTimeout(d.t); d = null; } return; } if (l < 6) return; d.x = e.clientX; d.y = e.clientY; empezar(); return; } pintar(e.clientX, e.clientY); });
addEventListener('touchmove', e => { if (d && d.on) e.preventDefault(); }, { passive: false });
addEventListener('pointerup', () => acabar(false)); addEventListener('pointercancel', () => acabar(true)); addEventListener('blur', () => acabar(true));
addEventListener('keydown', e => { if (e.key === 'Escape' && d && d.on) { e.stopPropagation(); acabar(true); } }, true);
document.addEventListener('contextmenu', e => { if (d && d.dedo) e.preventDefault(); });
document.addEventListener('click', e => { if (recien && e.target.closest('.sem')) { e.preventDefault(); e.stopPropagation(); } }, true);
})();
