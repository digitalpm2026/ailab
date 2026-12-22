/* Pra2media Friday · tableros: mover una columna arrastrando su encabezado.
   Un clic sigue abriendo el menú de la columna; si se arrastra, la columna cambia de lugar.
   El orden es del tablero, así que cambia para todo el equipo. Con el dedo: mantener presionado y arrastrar. */
(() => {
'use strict';
const F = window.F; if (!F) return;
const esc = F.esc;
let d = null, recien = false;
const celdas = fila => [...fila.children].filter(x => x.dataset.col || x.dataset.mini), idDe = x => x.dataset.col || x.dataset.mini;

const pintar = x => { d.x = x; d.g.style.transform = `translate3d(${(x - d.ox).toFixed(1)}px,${d.top}px,0)`;
  const cs = celdas(d.fila), ids = cs.map(idDe), de = ids.indexOf(d.id); let a = cs.length;
  for (let i = 0; i < cs.length; i++) { const r = cs[i].getBoundingClientRect(); if (x < r.left + r.width / 2) { a = i; break; } }
  d.antes = a < cs.length ? ids[a] : ''; d.ult = ids.filter(i => i !== d.id).pop() || ''; d.cambia = de >= 0 && a !== de && a !== de + 1;
  if (!d.cambia) { d.ln.hidden = true; return; }
  const r = (cs[a] || cs[cs.length - 1]).getBoundingClientRect(), t = d.tbl.getBoundingClientRect(), arriba = Math.max(t.top, d.top), abajo = Math.min(t.bottom, innerHeight);
  d.ln.hidden = false; d.ln.style.left = ((a < cs.length ? r.left : r.right) - 2) + 'px'; d.ln.style.top = arriba + 'px'; d.ln.style.height = Math.max(0, abajo - arriba) + 'px'; };
const rodar = () => { if (!d || !d.on) return; const v = d.vista; if (v) { const r = v.getBoundingClientRect(), izq = r.left + (d.fijo || 0); if (d.x < izq + 46) v.scrollLeft -= 12; else if (d.x > r.right - 46) v.scrollLeft += 12; }
  pintar(d.x); d.raf = requestAnimationFrame(rodar); };
const empezar = () => { d.on = true; getSelection()?.removeAllRanges(); F.closePop?.();
  const r = d.el.getBoundingClientRect(), t = d.tbl.getBoundingClientRect(), g = document.createElement('div'), ln = document.createElement('div');
  d.top = Math.round(r.top); g.className = 'colfant'; g.style.width = r.width + 'px'; g.style.height = Math.max(r.height, Math.min(t.bottom, innerHeight - 8) - r.top) + 'px'; g.innerHTML = `<b>${esc(d.t)}</b>`;
  ln.className = 'colln'; ln.hidden = true; document.body.append(ln, g); d.g = g; d.ln = ln;
  d.css = document.createElement('style'); d.css.textContent = `[data-col="${CSS.escape(d.id)}"],[data-cell="${CSS.escape(d.id)}"]{opacity:.3}`; document.head.appendChild(d.css);
  document.body.classList.add('colarr'); pintar(d.x); rodar(); };
const acabar = no => { if (!d) return; clearTimeout(d.t0); const q = d; d = null; if (!q.on) return; cancelAnimationFrame(q.raf); q.g.remove(); q.ln.remove(); q.css.remove(); document.body.classList.remove('colarr'); recien = true; setTimeout(() => { recien = false; }, 80);
  if (no || !q.cambia) return;
  const b = F.board(), key = q.sub ? 'sub' : 'cols', orden = b && b[key]; if (!orden) return; const l = [...orden], i = l.findIndex(c => c.id === q.id); if (i < 0) return;
  const [c] = l.splice(i, 1); let j = q.antes ? l.findIndex(x => x.id === q.antes) : l.findIndex(x => x.id === q.ult) + 1; if (j < 0) j = l.length; l.splice(j, 0, c);
  if (l.every((x, k) => x === orden[k])) return;
  F.put('mb', { ...b, [key]: l });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { const s = document.createElement('style'); s.textContent = `.row>[data-col="${CSS.escape(q.id)}"],.row>[data-cell="${CSS.escape(q.id)}"]{animation:colpuesta .8s ease-out}`; document.head.appendChild(s); setTimeout(() => s.remove(), 1300); }
  F.toast(`«${c.t}» cambió de lugar`, () => { const b2 = F.board(); if (b2) F.put('mb', { ...b2, [key]: orden.filter(x => (b2[key] || []).some(y => y.id === x.id)).map(x => b2[key].find(y => y.id === x.id)).concat((b2[key] || []).filter(y => !orden.some(x => x.id === y.id))) }); }); };

document.addEventListener('pointerdown', e => { if (e.button > 0 || d) return; const el = e.target.closest?.('.hrow > .c[data-col]'); if (!el || e.target.closest('[data-rz]')) return;
  const b = F.board(), sub = !!el.dataset.sub, c = b && F.colsOf(b, sub).find(x => x.id === el.dataset.col), fila = el.parentElement, tbl = el.closest('.gtable'); if (!c || !tbl) return;
  const r = el.getBoundingClientRect(), dedo = e.pointerType !== 'mouse', fijo = fila.querySelector('.cfix');
  d = { id: c.id, t: c.t, sub, el, fila, tbl, vista: el.closest('.bview'), fijo: !sub && fijo ? fijo.offsetWidth : 0, x: e.clientX, x0: e.clientX, y0: e.clientY, ox: e.clientX - r.left, dedo, on: false };
  if (dedo) d.t0 = setTimeout(() => { if (d && !d.on) { empezar(); navigator.vibrate?.(12); } }, 320); });
addEventListener('pointermove', e => { if (!d) return; if (!d.on) { const l = Math.hypot(e.clientX - d.x0, e.clientY - d.y0); if (d.dedo) { if (l > 10) { clearTimeout(d.t0); d = null; } return; } if (l < 6) return; d.x = e.clientX; empezar(); return; } d.x = e.clientX; });
addEventListener('touchmove', e => { if (d && d.on) e.preventDefault(); }, { passive: false });
addEventListener('pointerup', () => acabar(false)); addEventListener('pointercancel', () => acabar(true)); addEventListener('blur', () => acabar(true));
addEventListener('keydown', e => { if (e.key === 'Escape' && d && d.on) { e.stopPropagation(); acabar(true); } }, true);
document.addEventListener('contextmenu', e => { if (d && d.dedo) e.preventDefault(); });
document.addEventListener('click', e => { if (recien) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
})();
