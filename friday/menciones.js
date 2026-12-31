/* Pra2media Friday · Menciones con @.
   En los campos de texto (actualizaciones, respuestas, descripciones, check-in, texto largo) al escribir @ se abre
   la lista del equipo. Lo que se guarda es texto simple: «@Nombre Apellido». Con eso se resalta al mostrarlo y se
   avisa a la persona. Lo usan Friday (index.html) y los tableros (creativos.html). */
(() => {
  if (window.Menciones) return;
  const llano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const escR = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const limpio = n => String(n || '').replace(/\s+/g, ' ').trim();
  const equipo = () => { const P = window.P2, F = window.F; try { return (P && P.members ? P.members() : F && F.team ? F.team() : []).filter(m => m && limpio(m.name)); } catch (e) { return []; } };
  const yo = () => (window.P2 && window.P2.me) || (window.F && window.F.me) || '';
  const av = id => { try { return window.P2 && window.P2.av ? window.P2.av(id, 'sm') : window.F && window.F.av ? window.F.av(id) : ''; } catch (e) { return ''; } };
  const area = m => { const a = limpio(m.area); return a || ''; };

  /* ---------- reconocer menciones en un texto ---------- */
  /* Vale el nombre completo y también el primer nombre cuando una sola persona lo lleva. */
  const nombres = fn => { const ms = equipo(), out = [], pri = {};
    ms.forEach(m => { const p = limpio(m.name).split(' ')[0]; (pri[llano(p)] = pri[llano(p)] || []).push(m); });
    ms.forEach(m => { const n = limpio(m.name), p = n.split(' ')[0]; out.push([fn(n), m.id]); if (p !== n && pri[llano(p)].length === 1) out.push([fn(p), m.id]); });
    return out.sort((a, b) => b[0].length - a[0].length); };
  const patron = l => new RegExp('(^|[^\\p{L}\\p{N}_@.])@(' + l.map(x => escR(x[0])).join('|') + ')(?![\\p{L}\\p{N}_])', 'giu');
  const de = t => { t = String(t ?? ''); if (t.indexOf('@') < 0) return []; const l = nombres(x => x); if (!l.length) return []; const out = new Set();
    t.replace(patron(l), (todo, a, n) => { const x = l.find(y => y[0].toLowerCase() === n.toLowerCase()); if (x) out.add(x[1]); return todo; }); return [...out]; };
  const nuevas = (antes, ahora) => { const a = new Set(de(antes)); return de(ahora).filter(x => !a.has(x)); };
  /* Recibe texto YA escapado como HTML y envuelve cada mención */
  const html = h => { h = String(h ?? ''); if (h.indexOf('@') < 0) return h; const l = nombres(escH); if (!l.length) return h; const me = yo();
    return h.replace(patron(l), (todo, a, n) => { const x = l.find(y => y[0].toLowerCase() === n.toLowerCase()); return a + '<span class="mn' + (x && x[1] === me ? ' yo' : '') + '">@' + n + '</span>'; }); };

  /* ---------- estilos (los mismos en Friday y en los tableros) ---------- */
  const st = document.createElement('style');
  st.textContent = ':root{--mnc:#ff69b0;--mnbg:rgba(216,16,118,.2)}:root[data-mode=day]{--mnc:#c80e6e;--mnbg:rgba(216,16,118,.1)}'
    + '.mn{color:var(--mnc);font-weight:600}.mn.yo{background:var(--mnbg);border-radius:5px;padding:1px 4px;margin:0 -2px}'
    + '.mnp{position:fixed;z-index:2147483000;left:0;top:0;box-sizing:border-box;width:max-content;min-width:230px;max-width:min(320px,calc(100vw - 16px));max-height:min(300px,60vh);overflow:auto;margin:0;padding:5px;border-radius:12px;background:#2c2c2e;color:#f5f5f7;border:1px solid rgba(255,255,255,.12);box-shadow:0 14px 40px rgba(0,0,0,.5);font:14px/1.25 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue","Segoe UI",Roboto,Arial,sans-serif;text-align:left}'
    + ':root[data-mode=day] .mnp{background:#fff;color:#1d1d1f;border-color:rgba(0,0,0,.12);box-shadow:0 14px 40px rgba(0,0,0,.18)}.mnp[hidden]{display:none}'
    + '.mnp .mnt{margin:0;padding:5px 9px 6px;font-size:12px;font-weight:500;color:inherit;opacity:.62}'
    + '.mno{display:flex;align-items:center;gap:10px;box-sizing:border-box;min-height:44px;padding:5px 9px;border-radius:8px;cursor:pointer;-webkit-tap-highlight-color:transparent}.mno.on{background:rgba(120,120,128,.28)}:root[data-mode=day] .mno.on{background:rgba(120,120,128,.16)}'
    + '.mno .av{flex:none;margin:0}.mno span.mnn{display:grid;min-width:0}.mno b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mno small{font-size:12px;opacity:.62;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '';
  document.head.appendChild(st);

  /* ---------- lista al escribir @ ---------- */
  const SEL = 'textarea:not([readonly]):not([disabled]):not(#pTitle):not(#chkTxt):not(#remTxt), form[data-reply] input';
  const RE = /(^|[^\p{L}\p{N}_@.])@([\p{L}\p{M}'’-]*(?: [\p{L}\p{M}'’-]*){0,3})$/u;
  let pop = null, campo = null, ini = 0, lista = [], sel = 0, ultQ = null, saltar = false, tEsc = 0;
  const abierta = () => !!pop && !pop.hidden;

  /* Dónde está el cursor dentro del campo, en coordenadas de la ventana */
  const cursor = (el, pos) => { const r = el.getBoundingClientRect();
    if (el.tagName !== 'TEXTAREA') return { x: r.left + 8, top: r.top, y: r.bottom };
    const cs = getComputedStyle(el), d = document.createElement('div');
    ['boxSizing', 'width', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'textIndent', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'].forEach(k => { d.style[k] = cs[k]; });
    Object.assign(d.style, { position: 'fixed', left: '-9999px', top: '0', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', height: 'auto', overflow: 'hidden', borderStyle: 'solid' });
    d.textContent = el.value.slice(0, pos); const s = document.createElement('span'); s.textContent = el.value.slice(pos) || '.'; d.appendChild(s);
    document.body.appendChild(d);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3, x = r.left + el.clientLeft + s.offsetLeft - el.scrollLeft, top = r.top + el.clientTop + s.offsetTop - el.scrollTop;
    d.remove();
    return { x: Math.min(Math.max(x, r.left), r.right), top: Math.min(Math.max(top, r.top), r.bottom), y: Math.min(Math.max(top + lh, r.top), r.bottom + 2) }; };
  const coloca = () => { if (!abierta() || !campo) return;
    const c = cursor(campo, ini), vv = window.visualViewport, vl = vv ? vv.offsetLeft : 0, vt = vv ? vv.offsetTop : 0, vw = vv ? vv.width : innerWidth, vb = vt + (vv ? vv.height : innerHeight);
    pop.style.left = '0px'; pop.style.top = '0px';
    const o = pop.getBoundingClientRect();   // dónde cae el 0,0 de verdad (un contenedor con transform lo desplaza)
    const x = Math.max(vl + 8, Math.min(c.x - 14, vl + vw - o.width - 8));
    let y = c.y + 6; if (y + o.height > vb - 8 && c.top - 6 - o.height >= vt + 8) y = c.top - 6 - o.height;
    pop.style.left = (x - o.left) + 'px'; pop.style.top = (y - o.top) + 'px'; };
  const pinta = () => { pop.innerHTML = '<p class="mnt">Mencionar a alguien</p>' + lista.map((m, i) => `<div class="mno${i === sel ? ' on' : ''}" role="option" id="mno${i}" aria-selected="${i === sel}" data-i="${i}">${av(m.id)}<span class="mnn"><b>${escH(limpio(m.name))}</b>${area(m) ? `<small>${escH(area(m))}</small>` : ''}</span></div>`).join('');
    if (campo) campo.setAttribute('aria-activedescendant', 'mno' + sel);
    const on = pop.querySelector('.mno.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' }); };
  const cierra = () => { if (campo) ['aria-activedescendant', 'aria-controls', 'aria-expanded'].forEach(a => campo.removeAttribute(a)); if (pop) pop.hidden = true; campo = null; lista = []; ultQ = null; };
  const abre = (el, desde, r, q) => {
    if (!pop) { pop = document.createElement('div'); pop.className = 'mnp'; pop.id = 'mnp'; pop.setAttribute('role', 'listbox'); pop.setAttribute('aria-label', 'Mencionar a alguien del equipo');
      pop.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); });   // el campo no pierde el cursor
      /* Lo que pasa en la lista no le llega a la página: un clic «fuera del panel» lo cerraría */
      ['pointerdown', 'touchstart', 'mouseup', 'pointerup'].forEach(t => pop.addEventListener(t, e => e.stopPropagation(), { passive: true }));
      pop.addEventListener('click', e => { e.stopPropagation(); const o = e.target.closest('.mno'); if (o) elige(+o.dataset.i); }); }
    const casa = el.closest('dialog') || document.body; if (pop.parentNode !== casa) casa.appendChild(pop);   // dentro de una ventana abierta, para quedar por encima de ella
    if (campo && campo !== el) cierra();
    campo = el; ini = desde; lista = r.slice(0, 30);   // todo el equipo; la lista se desplaza if (q !== ultQ) sel = 0; sel = Math.min(sel, lista.length - 1); ultQ = q;
    pop.hidden = false; el.setAttribute('aria-controls', 'mnp'); el.setAttribute('aria-expanded', 'true'); pinta(); coloca(); };
  const mira = el => {
    if (!el || !el.matches || !el.matches(SEL)) { if (abierta() && el === campo) cierra(); return; }
    if (el.selectionStart == null || el.selectionStart !== el.selectionEnd) return cierra();
    const antes = el.value.slice(0, el.selectionStart), m = RE.exec(antes);
    if (!m || m[2].length > 40 || /^\s/.test(m[2])) return cierra();
    const q = llano(m[2]).replace(/\s+/g, ' '), pal = q.trim(), varias = q.indexOf(' ') >= 0;
    const r = equipo().filter(x => { const n = llano(limpio(x.name)); return !pal || (varias ? n.startsWith(q) || n === pal : n.startsWith(pal) || n.split(' ').some(w => w.startsWith(pal))); })
      .sort((a, b) => (llano(b.name).startsWith(pal) - llano(a.name).startsWith(pal)) || a.name.localeCompare(b.name));
    if (!r.length || (/\s$/.test(m[2]) && r.length === 1 && llano(limpio(r[0].name)) === pal)) return cierra();
    abre(el, antes.length - m[2].length - 1, r, q); };
  const elige = i => { const m = lista[i], el = campo; if (!m || !el) return;
    const fin = el.selectionStart, v = el.value, txt = '@' + limpio(m.name) + ' ', desde = ini;
    let n = v.slice(0, desde) + txt + v.slice(fin).replace(/^ /, ''); if (el.maxLength > 0 && n.length > el.maxLength) n = n.slice(0, el.maxLength);
    cierra(); el.value = n; const p = Math.min(desde + txt.length, n.length); el.focus(); try { el.setSelectionRange(p, p); } catch (e) {}
    saltar = true; el.dispatchEvent(new Event('input', { bubbles: true })); saltar = false; };

  document.addEventListener('input', e => { if (!saltar) mira(e.target); }, true);
  document.addEventListener('keyup', e => { if (abierta() && e.target === campo && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) mira(e.target); }, true);
  document.addEventListener('keydown', e => { if (!abierta() || e.target !== campo || e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sel = (sel + (e.key === 'ArrowDown' ? 1 : lista.length - 1)) % lista.length; pinta(); }
    else if (e.key === 'Enter' || e.key === 'Tab') elige(sel);
    else if (e.key === 'Escape') { tEsc = Date.now(); cierra(); }
    else return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }, true);
  /* Escape cierra la lista, no la ventana que contiene el campo */
  document.addEventListener('cancel', e => { if (Date.now() - tEsc < 400) e.preventDefault(); }, true);
  document.addEventListener('focusout', e => { if (e.target === campo) { const el = campo; setTimeout(() => { if (campo === el && document.activeElement !== el) cierra(); }, 180); } }, true);
  document.addEventListener('mousedown', e => { if (abierta() && !pop.contains(e.target) && e.target !== campo) cierra(); }, true);
  document.addEventListener('scroll', e => { if (abierta() && !pop.contains(e.target)) coloca(); }, true);
  window.addEventListener('resize', () => { if (abierta()) coloca(); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (abierta()) coloca(); });

  window.Menciones = { de, nuevas, html, abierta };
})();
