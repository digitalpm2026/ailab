/* Pra2media Friday · tableros: mover una fila manteniendo presionado su nombre y arrastrando.
   Un clic sigue editando el nombre; si se arrastra, la fila cambia de lugar o pasa a otro grupo.
   El orden es del tablero, así que cambia para todo el equipo. Con el dedo: mantener presionado y arrastrar. */
(() => {
'use strict';
const F = window.F; if (!F) return;
const esc = F.esc, $$ = (s, r = document) => [...r.querySelectorAll(s)], sel = id => CSS.escape(id), P = i => i.pos || 0;
let d = null, recien = false;
const filasDe = t => [...t.children].filter(x => x.classList.contains('row') && x.dataset.id);
const tablas = () => d.sub ? $$(`.bview .subs[data-parent="${sel(d.p)}"] > .gtable`) : $$('.bview .grp:not(.shut) > .gtable');

/* Dónde caería la fila si se suelta a la altura `y`: antes de qué fila (o tras cuál) y en qué grupo */
const destino = y => {
  const ts = tablas(), b = F.board(), it = F.S.mi[d.id]; if (!ts.length || !b || !it) return null;
  let t = null, mejor = Infinity;
  ts.forEach(x => { const r = x.getBoundingClientRect(), lejos = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0; if (lejos < mejor) { mejor = lejos; t = x; } });
  const rows = filasDe(t), ids = rows.map(r => r.dataset.id), de = ids.indexOf(d.id);
  let a = rows.length; for (let i = 0; i < rows.length; i++) { const r = rows[i].getBoundingClientRect(); if (y < r.top + r.height / 2) { a = i; break; } }
  if (de >= 0 && (a === de || a === de + 1)) return null;
  const sec = d.sub ? '' : t.closest('.grp').dataset.g; let g = it.g, antes = '', tras = '', ly;
  if (!rows.length) {   // grupo vacío: solo si es un grupo real y distinto del actual
    if (d.sub || sec === it.g || !b.groups.some(x => x.id === sec)) return null;
    g = sec; ly = (t.querySelector(':scope > .hrow') || t).getBoundingClientRect().bottom;
  } else {
    if (a < rows.length) { antes = ids[a]; ly = rows[a].getBoundingClientRect().top; }
    else { tras = ids[rows.length - 1]; const u = rows[rows.length - 1], n = u.nextElementSibling; ly = (n && n.classList.contains('subs') ? n : u).getBoundingClientRect().bottom; }
    const ancla = F.S.mi[antes || tras]; if (!ancla) return null;
    if (!d.sub) { g = ancla.g; if (sec !== d.sec && g === it.g) return null; }   // otra sección del mismo grupo (activo / listo): ahí decide la etiqueta, no el orden
  }
  return { t, g, antes, tras, ly };
};

const pintar = () => { d.g.style.transform = `translate3d(${(d.x - d.ox).toFixed(1)}px,${(d.y - d.oy).toFixed(1)}px,0) scale(1.02)`;
  const v = d.vista, vr = v ? v.getBoundingClientRect() : { top: 0, bottom: innerHeight, left: 0, right: innerWidth };
  let z = d.y >= vr.top && d.y <= vr.bottom ? destino(d.y) : null;
  if (z && (z.ly < vr.top + 34 || z.ly > vr.bottom)) z = null;
  d.z = z; if (!z) { d.ln.hidden = true; return; }
  const tr = z.t.getBoundingClientRect(), izq = Math.max(tr.left, vr.left), der = Math.min(tr.right, vr.right);
  d.ln.hidden = false; d.ln.style.left = izq + 'px'; d.ln.style.width = Math.max(0, der - izq) + 'px'; d.ln.style.top = (z.ly - 1.5) + 'px'; };
const rodar = () => { if (!d || !d.on) return; const v = d.vista; if (v) { const r = v.getBoundingClientRect(); if (d.y < r.top + 64) v.scrollTop -= 12; else if (d.y > r.bottom - 50) v.scrollTop += 12; }
  pintar(); d.raf = requestAnimationFrame(rodar); };
const frenar = msg => { d = null; recien = true; F.toast(msg); };
const empezar = () => {
  const fila = document.querySelector(`.bview .row[data-id="${sel(d.id)}"]`), cf = fila && fila.querySelector(':scope > .cfix'), it = F.S.mi[d.id]; if (!cf || !it) { d = null; return; }
  const s = F.vs();
  if (!d.sub && (s.sorts || []).length) return frenar('Esta vista está ordenada por una columna. Quita «Ordenar» para mover filas a mano.');
  if (!d.sub && s.gb) return frenar('Con «Agrupar por» activo las filas no se mueven a mano. Vuelve a «Grupos del tablero».');
  d.on = true; getSelection()?.removeAllRanges(); F.closePop?.();
  const r = cf.getBoundingClientRect(), g = document.createElement('div'), ln = document.createElement('div'), w = Math.min(r.width, 460);
  d.ox = Math.min(d.x0 - r.left, w - 28); d.oy = d.y0 - r.top;
  g.className = 'filafant'; g.style.width = w + 'px'; g.style.setProperty('--gc', getComputedStyle(fila).getPropertyValue('--gc').trim() || '#579bfc'); g.innerHTML = `<span>${esc(it.n)}</span>`;
  ln.className = 'filaln'; ln.hidden = true; document.body.append(ln, g); d.g = g; d.ln = ln;
  d.css = document.createElement('style'); d.css.textContent = `.row[data-id="${sel(d.id)}"]{opacity:.32}`; document.head.appendChild(d.css);
  document.body.classList.add('colarr'); pintar(); rodar(); };

const mover = (id, z) => { const it = F.S.mi[id], b = F.board(); if (!it || !b) return;
  const sub = !!it.p, paso = sub ? 1 : 65536, G = z.g, con = (i, pos) => ({ ...i, ...(sub ? {} : { g: G }), pos });
  const L = (sub ? F.ix.kids[it.p] || [] : (F.ix.top[b.id] || []).filter(i => i.g === G)).filter(i => i.id !== id);
  let j, pos;
  if (z.antes) { j = L.findIndex(i => i.id === z.antes); if (j < 0) return; pos = j ? (P(L[j - 1]) + P(L[j])) / 2 : P(L[0]) - paso; }
  else if (z.tras) { j = L.findIndex(i => i.id === z.tras) + 1; if (!j) return; pos = j < L.length ? (P(L[j - 1]) + P(L[j])) / 2 : P(L[j - 1]) + paso; }
  else { j = L.length; pos = j ? P(L[j - 1]) + paso : paso; }
  const antes = [it]; let ops;
  if ((!j || P(L[j - 1]) < pos) && (j >= L.length || pos < P(L[j]))) ops = [['mi', con(it, pos)]];
  else { const nl = [...L]; nl.splice(j, 0, it); ops = [];   // posiciones repetidas: se renumera el grupo
    nl.forEach((i, k) => { const np = (k + 1) * paso; if (i.id === id) ops.push(['mi', con(i, np)]); else if (P(i) !== np) { antes.push(i); ops.push(['mi', { ...i, pos: np }]); } }); }
  F.bulk(ops);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { const s = document.createElement('style'); s.textContent = `.row[data-id="${sel(id)}"]>.c{animation:colpuesta .8s ease-out}`; document.head.appendChild(s); setTimeout(() => s.remove(), 1300); }
  const gt = !sub && G !== it.g ? (b.groups.find(x => x.id === G) || {}).t : '';
  F.toast(gt ? `«${it.n}» pasó a «${gt}»` : `«${it.n}» cambió de lugar`, () => F.bulk(antes.filter(o => F.S.mi[o.id]).map(o => ['mi', { ...F.S.mi[o.id], ...(sub ? {} : { g: o.g }), pos: o.pos }]))); };

const acabar = no => { if (!d) return; clearTimeout(d.t0); const q = d; d = null; if (!q.on) return; cancelAnimationFrame(q.raf); q.g.remove(); q.ln.remove(); q.css.remove(); document.body.classList.remove('colarr'); recien = true; setTimeout(() => { recien = false; }, 80);
  if (!no && q.z) mover(q.id, q.z); };

document.addEventListener('pointerdown', e => { if (e.button > 0 || d) return; const cf = e.target.closest?.('.bview .row[data-id] > .cfix'); if (!cf || e.target.closest('input,textarea,select,button,label,a,[contenteditable]')) return;
  const fila = cf.parentElement, it = F.S.mi[fila.dataset.id]; if (!it) return; const grp = fila.closest('.grp'), dedo = e.pointerType !== 'mouse';
  d = { id: it.id, sub: !!it.p, p: it.p, sec: grp ? grp.dataset.g : '', vista: fila.closest('.bview'), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, dedo, on: false };
  if (dedo) d.t0 = setTimeout(() => { if (d && !d.on) { empezar(); navigator.vibrate?.(12); } }, 320); });
addEventListener('pointermove', e => { if (!d) return; if (!d.on) { const l = Math.hypot(e.clientX - d.x0, e.clientY - d.y0); if (d.dedo) { if (l > 10) { clearTimeout(d.t0); d = null; } return; } if (l < 6) return; d.x = e.clientX; d.y = e.clientY; empezar(); return; } d.x = e.clientX; d.y = e.clientY; });
addEventListener('touchmove', e => { if (d && d.on) e.preventDefault(); }, { passive: false });
addEventListener('pointerup', () => { if (recien && !d) setTimeout(() => { recien = false; }, 80); acabar(false); }); addEventListener('pointercancel', () => { recien = false; acabar(true); }); addEventListener('blur', () => acabar(true));
addEventListener('keydown', e => { if (e.key === 'Escape' && d && d.on) { e.stopPropagation(); acabar(true); } }, true);
document.addEventListener('contextmenu', e => { if (d && d.dedo) e.preventDefault(); });
document.addEventListener('click', e => { if (recien) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
})();
