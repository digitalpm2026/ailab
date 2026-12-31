/* Pra2media Friday · conexión con el servidor propio (api.php).
   Le da a Friday los dos servicios que antes le daba claude.ai:
   - 'db'   → datos compartidos (se guardan en el servidor y se sincronizan cada pocos segundos)
   - 'user' → la cuenta de cada persona (ingreso con correo y código) */
(function () {
  'use strict';
  if (window.claude && window.claude.use) return;   // dentro de claude.ai se usa lo suyo

  const API = 'api.php';
  const COLS = ['team', 'cards', 'events', 'updates', 'acts', 'autos', 'boards', 'notes', 'clients', 'checkins', 'mw', 'mb', 'mi', 'mu'];
  const datos = {}, oyentes = {};
  COLS.forEach(c => { datos[c] = new Map(); oyentes[c] = []; });   // id → JSON del registro
  const pend = new Map();          // cambios locales sin enviar: 'col/id' → {c, i, o, j, w:[{ok, no}]}
  let ver = 0, cuenta = null, fallos = 0, tEnv = 0, tSync = 0, actividad = Date.now();
  const nunca = new Promise(() => {});
  const espera = ms => new Promise(r => setTimeout(r, ms));

  /* Todo lo que habla con el servidor va en fila, de uno en uno. */
  let fila = Promise.resolve();
  const enFila = f => { const p = fila.then(f, f); fila = p.catch(() => {}); return p; };

  const pedir = async (a, o) => {
    o = o || {};
    const init = { method: o.body !== undefined ? 'POST' : 'GET', headers: { 'X-Friday': '1' }, credentials: 'same-origin', cache: 'no-store' };
    if (o.body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = typeof o.body === 'string' ? o.body : JSON.stringify(o.body); }
    if (o.keepalive) init.keepalive = true;
    let r;
    try { r = await fetch(API + '?a=' + a + (o.q || ''), init); } catch (e) { return { s: 0, d: {} }; }
    let d = {};
    try { d = await r.json(); } catch (e) {}
    return { s: r.status, d: d || {} };
  };

  const estado = (on, t) => { try { const P = window.P2 || window.F; if (P && (P.live || P.listo) && P.status) P.status(on, t); } catch (e) {} };

  /* ---------- datos ---------- */
  const foto = col => ({ docs: [...datos[col]].map(([id, j]) => { const d = JSON.parse(j); return { id, data: () => d }; }), metadata: { fromCache: false } });
  const avisar = cols => cols.forEach(col => { if (!oyentes[col].length) return; const s = foto(col); oyentes[col].forEach(o => { try { o.ok(s); } catch (e) { console.warn(e); } }); });

  /* Aplica lo que mandó el servidor. Lo local que aún no se envió tiene prioridad. Devuelve las colecciones que cambiaron. */
  const aplicar = r => {
    const tocadas = new Set();
    if (r.completo) {
      const nuevo = {};
      COLS.forEach(c => { nuevo[c] = new Map(); });
      (r.docs || []).forEach(x => { if (nuevo[x[0]] && x[2] !== null) nuevo[x[0]].set(x[1], JSON.stringify(x[2])); });
      pend.forEach(p => { if (p.o === 'del') nuevo[p.c].delete(p.i); else nuevo[p.c].set(p.i, p.j); });
      COLS.forEach(c => {
        let igual = nuevo[c].size === datos[c].size;
        if (igual) for (const [i, j] of nuevo[c]) if (datos[c].get(i) !== j) { igual = false; break; }
        if (!igual) { datos[c] = nuevo[c]; tocadas.add(c); }
      });
    } else (r.docs || []).forEach(x => {
      const c = x[0], i = x[1], d = x[2];
      if (!datos[c] || pend.has(c + '/' + i)) return;
      if (d === null) { if (datos[c].delete(i)) tocadas.add(c); }
      else { const j = JSON.stringify(d); if (datos[c].get(i) !== j) { datos[c].set(i, j); tocadas.add(c); } }
    });
    if (typeof r.v === 'number') ver = r.v;
    return [...tocadas];
  };

  const devolver = lote => lote.forEach(([k, p]) => { const n = pend.get(k); if (n) n.w.push(...p.w); else pend.set(k, p); });
  const programarEnvio = ms => { if (tEnv) return; tEnv = setTimeout(() => { tEnv = 0; enFila(enviar); }, ms || 90); };

  /* Envía los cambios locales en una tanda. La respuesta trae además lo nuevo de los demás. */
  const enviar = async opciones => {
    if (!pend.size || !cuenta) return;
    const lote = []; let peso = 0;
    for (const par of pend) {
      const t = par[1].o === 'del' ? 60 : par[1].j.length + 60;
      if (lote.length && (lote.length >= 300 || peso + t > 1500000)) break;
      lote.push(par); peso += t;
    }
    lote.forEach(([k]) => pend.delete(k));
    const cuerpo = '{"v":' + ver + ',"ops":[' + lote.map(([, p]) => p.o === 'del'
      ? JSON.stringify({ c: p.c, i: p.i, o: 'del' })
      : '{"c":' + JSON.stringify(p.c) + ',"i":' + JSON.stringify(p.i) + ',"o":"set","d":' + p.j + '}').join(',') + ']}';
    const r = await pedir('escribir', { body: cuerpo, keepalive: !!(opciones && opciones.alSalir) && cuerpo.length < 60000 });
    if (r.s === 200) {
      const mal = new Map((r.d.rechazadas || []).map(x => [x.c + '/' + x.i, x.m]));
      const cols = aplicar(r.d);
      lote.forEach(([k, p]) => p.w.forEach(w => mal.has(k) ? w.no(new Error('El servidor no aceptó el cambio (' + mal.get(k) + ')')) : w.ok()));
      avisar(cols);
      fallos = 0;
      if (mal.size) { estado(false, 'No se pudo guardar el último cambio'); setTimeout(() => { if (!fallos) estado(true, 'En vivo'); }, 8000); } else estado(true, 'En vivo');
      if (pend.size) programarEnvio();
    } else if (r.s === 401) {
      devolver(lote); await reingresar(); programarEnvio();
    } else if (r.s === 403 && r.d.error === 'sin_acceso') {
      devolver(lote); await bloquear();
    } else if (r.s === 400 || r.s === 403 || r.s === 413) {
      // Una tanda que el servidor nunca va a aceptar no debe trabar a las demás: se descarta y se recarga todo
      lote.forEach(([, p]) => p.w.forEach(w => w.no(new Error('El servidor no aceptó el cambio'))));
      ver = 0;
      const s = await pedir('sync', { q: '&v=0' });
      if (s.s === 200) avisar(aplicar(s.d));
    } else {
      devolver(lote); fallos++;
      estado(false, 'Sin conexión: tus cambios se guardan al volver');
      programarEnvio(Math.min(30000, 2000 * Math.pow(2, Math.min(fallos, 4))));
    }
  };

  const sincronizar = async () => {
    if (!cuenta) return;
    if (pend.size) return enviar();
    const r = await pedir('sync', { q: '&v=' + ver });
    if (r.s === 200) {
      const cols = aplicar(r.d);
      if (cols.length) { actividad = Date.now(); avisar(cols); }
      if (fallos) estado(true, 'En vivo');
      fallos = 0;
    } else if (r.s === 401) await reingresar();
    else if (r.s === 403) await bloquear();
    else { fallos++; if (fallos >= 2) estado(false, 'Sin conexión con los datos'); }
  };

  /* Ritmo: cada 4 s mientras alguien trabaja; más lento si la pestaña lleva rato quieta o está oculta. */
  const avisosNav = () => { try { return window.top === window && localStorage.getItem('fr-push') === '1'; } catch (e) { return false; } };
  const ritmo = () => {
    if (fallos) return Math.min(30000, 4000 * Math.pow(2, Math.min(fallos, 3)));
    if (document.hidden) return avisosNav() ? 20000 : 60000;
    const quieto = Date.now() - actividad;
    return quieto < 120000 ? 4000 : quieto < 900000 ? 12000 : 30000;
  };
  const bucle = () => { clearTimeout(tSync); tSync = setTimeout(async () => { await enFila(sincronizar); bucle(); }, ritmo()); };
  const ahora = () => { clearTimeout(tSync); enFila(sincronizar).then(bucle); };
  const hayActividad = () => { const lento = Date.now() - actividad > 120000; actividad = Date.now(); if (lento && cuenta) ahora(); };

  const escribir = (c, i, o, d) => new Promise((ok, no) => {
    if (!datos[c] || !/^[A-Za-z0-9_-]{1,64}$/.test(i)) { no(new Error('Registro no válido')); return; }
    let j = null;
    if (o === 'set') { j = JSON.stringify(d || {}); datos[c].set(i, j); } else datos[c].delete(i);
    const k = c + '/' + i, antes = pend.get(k), w = antes ? antes.w : [];
    w.push({ ok, no });
    pend.delete(k);                                  // el cambio más nuevo va al final de la fila
    pend.set(k, { c, i, o, j, w });
    actividad = Date.now();
    programarEnvio();
  });

  const db = {
    collection: col => ({
      onSnapshot: (ok, no) => {
        const o = { ok, no };
        if (!oyentes[col]) return () => {};
        oyentes[col].push(o);
        Promise.resolve().then(() => { try { ok(foto(col)); } catch (e) { console.warn(e); } });
        return () => { oyentes[col] = oyentes[col].filter(x => x !== o); };
      }
    }),
    doc: ruta => {
      const p = String(ruta).split('/'), c = p[0], i = p.slice(1).join('/');
      return { set: d => escribir(c, i, 'set', d), delete: () => escribir(c, i, 'del') };
    }
  };

  /* ---------- cuentas ---------- */
  const avatar = n => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="20" fill="#2a2426"/><text x="20" y="26" text-anchor="middle" font-family="system-ui,sans-serif" font-size="17" fill="#ffead6">' + String(n || '?').trim().charAt(0).toUpperCase().replace(/[<&>"']/g, '?') + '</text></svg>');
  const user = {
    id: async () => cuenta ? cuenta.id : null,
    isOwner: async () => !!(cuenta && cuenta.admin),
    canEdit: async () => !!(cuenta && cuenta.admin),
    search: async q => {
      if (!cuenta || !cuenta.admin) return [];
      const r = await pedir('cuentas', { q: '&q=' + encodeURIComponent(String(q || '').slice(0, 120)) });
      if (r.s !== 200) return [];
      const hits = (r.d.cuentas || []).map(h => ({ id: h.id, name: h.name, email: h.email, avatarUrl: avatar(h.name) }));
      if (r.d.invitar) hits.push({ id: 'inv:' + r.d.invitar, name: 'Dar acceso a ' + r.d.invitar, email: 'Se crea su cuenta y entra con ese correo', avatarUrl: avatar('+') });
      return hits;
    },
    profiles: async ids => {
      const r = await pedir('perfiles', { body: { ids: (ids || []).filter(x => typeof x === 'string' && x.indexOf('inv:') !== 0) } });
      return r.s === 200 ? (r.d.perfiles || {}) : {};
    },
    /* Historial de eliminados: solo responde a las cuentas administradoras */
    papelera: async () => { if (!cuenta || !cuenta.admin) return null; const r = await pedir('papelera'); return r.s === 200 ? r.d : null; },
    recuperar: async lote => { const r = await pedir('recuperar', { body: { lote } }); if (r.s === 200) { try { ahora(); } catch (e) {} } return r.s === 200 ? r.d : null; },
    papeleraBorrar: async lote => (await pedir('papelera_borrar', { body: { lote } })).s === 200,
    /* Panel de KPIs: el servidor solo responde a las cuentas administradoras */
    kpis: async (a, o) => /^kpis(_[a-z]+)?$/.test(a) && cuenta && cuenta.admin ? pedir(a, o) : { s: 403, d: {} }
  };

  /* ---------- pantalla de ingreso ---------- */
  const css = '#fsv{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;border-radius:0;box-shadow:none;padding:24px;overflow:auto;background:var(--bg,#000);color:var(--ink,#f4efe9);font:15px/1.5 var(--sans,system-ui,sans-serif)}'
    + '#fsv[open]{display:grid;place-items:center}#fsv::backdrop{background:var(--bg,#000)}'
    + '#fsv::before{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(60% 50% at 50% 0%,rgba(246,25,25,.16),transparent 70%)}'
    + '#fsv .fsc{position:relative;width:100%;max-width:380px;text-align:left}'
    + '#fsv .fse{font:12px/1 var(--mono,ui-monospace,monospace);letter-spacing:.14em;text-transform:uppercase;color:var(--soft,#9ea9ae);margin:0 0 18px}'
    + '#fsv h1{font:500 28px/1.15 var(--sans,system-ui,sans-serif);margin:0 0 10px;letter-spacing:-.01em}'
    + '#fsv p{margin:0 0 18px;color:var(--soft,#9ea9ae)}#fsv p b{color:var(--ink,#f4efe9);font-weight:500;overflow-wrap:anywhere}'
    + '#fsv label{display:block;font-size:13px;color:var(--soft,#9ea9ae);margin:0 0 6px}'
    + '#fsv input{display:block;width:100%;height:48px;padding:0 14px;border-radius:12px;border:1px solid var(--line,rgba(255,255,255,.14));background:var(--panel,rgba(14,11,12,.82));color:inherit;font:inherit;font-size:16px}'
    + '#fsv input.fsk{font:22px/1 var(--mono,ui-monospace,monospace);letter-spacing:.32em;text-align:center}'
    + '#fsv .fsb{display:block;width:100%;height:48px;margin-top:14px;border:0;border-radius:12px;background:var(--ink,#f4efe9);color:var(--bg,#000);font:500 15px/1 var(--sans,system-ui,sans-serif);cursor:pointer}'
    + '#fsv .fsb[disabled]{opacity:.55;cursor:default}'
    + '#fsv .fsl{display:flex;gap:18px;flex-wrap:wrap;margin-top:16px}'
    + '#fsv .fsl button{background:none;border:0;padding:6px 0;color:var(--soft,#9ea9ae);font:inherit;font-size:14px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}'
    + '#fsv .fsl button[disabled]{opacity:.5;text-decoration:none;cursor:default}'
    + '#fsv .fsx{min-height:22px;margin:12px 0 0;font-size:14px;color:#ff8a7a}'
    + '#fsv .fsn{margin:18px 0 0;font-size:13px}';
  let capa = null, vigia = null;
  /* La pantalla de ingreso es un <dialog> modal: queda encima de cualquier ventana de Friday que esté abierta
     (no se cierran, para no perder lo que la persona estaba escribiendo) y bloquea lo demás. */
  const alFrente = () => { if (!capa) return; try { if (capa.open) capa.close(); capa.showModal(); } catch (e) {} };
  const abrirCapa = () => {
    if (capa) return capa;
    if (!document.getElementById('fsvCss')) { const st = document.createElement('style'); st.id = 'fsvCss'; st.textContent = css; document.head.appendChild(st); }
    const c = document.createElement('dialog');
    c.id = 'fsv'; c.setAttribute('aria-label', 'Entrar a Pra2media Friday');
    c.addEventListener('cancel', e => e.preventDefault());
    c.addEventListener('close', () => { if (capa === c && !c.dataset.mueve) setTimeout(alFrente, 0); });
    document.body.appendChild(c);
    capa = c;
    c.showModal();
    // Si Friday abre otra ventana mientras tanto (el video de bienvenida, por ejemplo), esta vuelve al frente
    vigia = new MutationObserver(l => { if (l.some(m => m.target !== c && m.target.nodeName === 'DIALOG' && m.target.open)) { c.dataset.mueve = '1'; alFrente(); delete c.dataset.mueve; } });
    vigia.observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true });
    return capa;
  };
  const cerrarCapa = () => { if (!capa) return; const c = capa; capa = null; if (vigia) { vigia.disconnect(); vigia = null; } try { c.close(); } catch (e) {} c.remove(); };
  const el = (t, a, hijos) => { const e = document.createElement(t); Object.keys(a || {}).forEach(k => { if (k === 'text') e.textContent = a[k]; else if (k in e && k !== 'list') e[k] = a[k]; else e.setAttribute(k, a[k]); }); (hijos || []).forEach(h => e.append(h)); return e; };
  const pintar = hijos => { const c = abrirCapa(); c.replaceChildren(el('div', { className: 'fsc' }, [el('p', { className: 'fse', text: 'Pra2media Friday' })].concat(hijos))); };
  const error = r => r.s === 429 ? 'Demasiados intentos. Espera unos minutos y vuelve a probar.' : r.s === 0 ? 'Sin conexión. Revisa tu internet y vuelve a probar.' : r.s === 401 ? 'El código no es correcto o ya venció.' : 'No se pudo completar. Vuelve a probar.';

  /* Pide correo y código. Se resuelve con {cuenta, acceso} cuando la persona entra. */
  const ingresar = () => new Promise(listo => {
    let correo = '';
    const pasoCorreo = aviso => {
      const inp = el('input', { type: 'email', id: 'fsCorreo', name: 'email', autocomplete: 'email', required: true, value: correo, placeholder: 'nombre@empresa.com' });
      const btn = el('button', { type: 'submit', className: 'fsb', text: 'Enviarme el código' });
      const err = el('p', { className: 'fsx', role: 'alert', text: aviso || '' });
      const f = el('form', { noValidate: true }, [el('label', { htmlFor: 'fsCorreo', text: 'Tu correo' }), inp, btn, err]);
      f.addEventListener('submit', async e => {
        e.preventDefault();
        correo = inp.value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) { err.textContent = 'Escribe tu correo completo.'; inp.focus(); return; }
        btn.disabled = true; btn.textContent = 'Enviando…'; err.textContent = '';
        const r = await pedir('codigo', { body: { correo } });
        if (r.s === 200) pasoCodigo(); else { btn.disabled = false; btn.textContent = 'Enviarme el código'; err.textContent = error(r); }
      });
      pintar([el('h1', { text: 'Entra con tu correo' }), el('p', { text: 'Te enviamos un código de 6 dígitos. No necesitas contraseña.' }), f]);
      inp.focus();
    };
    const pasoCodigo = () => {
      const inp = el('input', { type: 'text', id: 'fsCodigo', name: 'code', className: 'fsk', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 7, required: true, placeholder: '······' });
      const btn = el('button', { type: 'submit', className: 'fsb', text: 'Entrar' });
      const err = el('p', { className: 'fsx', role: 'alert' });
      const otro = el('button', { type: 'button', text: 'Usar otro correo' });
      const re = el('button', { type: 'button', text: 'Reenviar código', disabled: true });
      setTimeout(() => { re.disabled = false; }, 30000);
      otro.addEventListener('click', () => pasoCorreo());
      re.addEventListener('click', async () => { re.disabled = true; const r = await pedir('codigo', { body: { correo } }); err.textContent = r.s === 200 ? 'Te enviamos un código nuevo.' : error(r); setTimeout(() => { re.disabled = false; }, 30000); });
      const f = el('form', { noValidate: true }, [el('label', { htmlFor: 'fsCodigo', text: 'Código de 6 dígitos' }), inp, btn, err]);
      const entrar = async () => {
        const codigo = inp.value.replace(/\D/g, '');
        if (codigo.length !== 6) { err.textContent = 'El código tiene 6 dígitos.'; inp.focus(); return; }
        if (btn.disabled) return;
        btn.disabled = true; btn.textContent = 'Entrando…'; err.textContent = '';
        const r = await pedir('entrar', { body: { correo, codigo } });
        if (r.s === 200 && r.d.cuenta) { listo(r.d); return; }
        btn.disabled = false; btn.textContent = 'Entrar'; err.textContent = error(r); inp.select();
      };
      f.addEventListener('submit', e => { e.preventDefault(); entrar(); });
      inp.addEventListener('input', () => { if (inp.value.replace(/\D/g, '').length === 6) entrar(); });
      const p = el('p', {}, ['Si ', el('b', { text: correo }), ' está en el equipo, le llegó un código. Vence en 10 minutos.']);
      pintar([el('h1', { text: 'Revisa tu correo' }), p, f, el('div', { className: 'fsl' }, [otro, re]), el('p', { className: 'fsn', text: '¿No llega? Mira en correo no deseado o pídele un código al administrador.' })]);
      inp.focus();
    };
    pasoCorreo();
  });

  /* Avisos con Friday cerrado (notificaciones push). El navegador se suscribe y el servidor guarda a dónde avisar.
     En iPhone solo existe cuando Friday se abre desde su ícono en la pantalla de inicio (iOS 16.4 o posterior). */
  const push = (() => {
    const hay = window.top === window && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const instalada = () => { try { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } };
    const u8 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
    const b64 = b => btoa(String.fromCharCode.apply(null, new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const guarda = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
    const lee = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    let clave = null, sub = null, sabe = false;
    const pideClave = async () => { if (!clave) { const r = await pedir('push_clave'); clave = r.s === 200 ? r.d.clave || null : null; } return clave; };
    const actual = async () => { const r = await navigator.serviceWorker.getRegistration('./'); return r ? r.pushManager.getSubscription() : null; };
    const suscribir = async () => { const r = await navigator.serviceWorker.register('sw.js', { scope: './' }); await navigator.serviceWorker.ready; return await r.pushManager.getSubscription() || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(clave) }); };
    const subir = async s => { const j = s.toJSON(); const r = await pedir('push_alta', { body: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } }); if (r.s === 200) guarda('fr-push-dia', new Date().toDateString()); return r.s === 200; };
    const api = {
      ios,
      // 'si' se puede · 'instalar' iPhone sin agregar a inicio · 'viejo' iPhone que no los admite · 'no' navegador sin avisos
      soporte: () => hay ? 'si' : ios ? (instalada() ? 'viejo' : 'instalar') : 'no',
      encendido: () => !!sub && Notification.permission === 'granted',
      listo: () => sabe,
      // Al cargar: ¿este dispositivo ya está suscrito? Se confirma con el servidor una vez al día.
      revisar: async () => {
        if (hay) try {
          await pideClave();
          sub = Notification.permission === 'granted' ? await actual() : null;
          const suya = sub && sub.options && sub.options.applicationServerKey ? b64(sub.options.applicationServerKey) : clave;
          if (sub && clave && suya !== clave) { try { await sub.unsubscribe(); } catch (e) {} sub = null; }
          // Quien ya tenía encendido el aviso «con Friday abierto» pasa solo al aviso completo
          if (!sub && clave && Notification.permission === 'granted' && lee('fr-push') === '1') { sub = await suscribir(); if (!await subir(sub)) sub = null; }
          else if (sub && clave && lee('fr-push-dia') !== new Date().toDateString()) await subir(sub);
        } catch (e) {}
        sabe = true;
      },
      // Hay que llamarla dentro del toque o clic de la persona: Safari solo pide el permiso así
      encender: async () => {
        if (!hay) return api.soporte();
        const permiso = Notification.permission === 'granted' ? 'granted' : Notification.requestPermission();
        let p; try { p = await permiso; } catch (e) { p = 'denied'; }
        if (p !== 'granted') return 'bloqueado';
        try {
          if (!await pideClave()) return 'servidor';
          sub = await suscribir();
          if (!await subir(sub)) { sub = null; return 'servidor'; }
          guarda('fr-push', null);
          return 'ok';
        } catch (e) { sub = null; return Notification.permission === 'denied' ? 'bloqueado' : 'error'; }
      },
      apagar: async () => { try { const s = sub || await actual(); if (s) { await pedir('push_baja', { body: { endpoint: s.endpoint } }); await s.unsubscribe(); } } catch (e) {} sub = null; guarda('fr-push', null); guarda('fr-push-dia', null); },
      // Devuelve a cuántos dispositivos se envió, o -1 si no se pudo
      probar: async () => { const r = await pedir('push_prueba', { body: {} }); return r.s === 200 ? r.d.enviados | 0 : -1; },
      // Al cerrar sesión este dispositivo deja de recibir los avisos de la cuenta
      soltar: async () => { let e = ''; try { const s = hay ? sub || await actual() : null; if (s) { e = s.endpoint; await s.unsubscribe(); } } catch (x) {} sub = null; guarda('fr-push-dia', null); return e; },
      traer: () => { try { ahora(); } catch (e) {} }
    };
    if (window.top === window) window.FridayPush = api;
    return api;
  })();

  const salir = async () => { const e = await push.soltar(); await pedir('salir', { body: e ? { push: e } : {} }); location.reload(); await nunca; };

  /* Cuenta que existe pero todavía no está vinculada a nadie del equipo. */
  const sinAcceso = info => new Promise(listo => {
    const b = el('button', { type: 'button', className: 'fsb', text: 'Cerrar sesión' });
    b.addEventListener('click', salir);
    const p = el('p', {}, ['Entraste como ', el('b', { text: info.cuenta.correo }), ', pero esa cuenta aún no está vinculada a nadie del equipo. Pídele al administrador que te vincule en «Equipo». Esta pantalla se abre sola cuando lo haga.']);
    pintar([el('h1', { text: 'Falta un paso' }), p, b]);
    const mirar = async () => {
      const r = await pedir('yo');
      if (r.s === 200 && r.d.cuenta && r.d.acceso) { listo(r.d); return; }
      if (r.s === 200 && !r.d.cuenta) { location.reload(); return; }
      setTimeout(mirar, 15000);
    };
    setTimeout(mirar, 15000);
  });

  /* La sesión venció con Friday abierto: se vuelve a entrar sin perder lo que estaba sin guardar. */
  let reing = null;
  const reingresar = () => reing || (reing = (async () => {
    const info = await ingresar();
    if (!info.acceso || info.cuenta.id !== cuenta.id) { location.reload(); await nunca; }
    cuenta = info.cuenta; cerrarCapa(); reing = null;
  })());
  const bloquear = async () => { await sinAcceso({ cuenta }); location.reload(); await nunca; };

  /* ---------- arranque ---------- */
  const sinRed = () => pintar([el('h1', { text: 'Conectando…' }), el('p', { text: 'No hay respuesta del servidor. Se vuelve a intentar solo.' })]);
  const listo = (async () => {
    let r;
    for (let n = 0; ; n++) { r = await pedir('yo'); if (r.s === 200) break; sinRed(); await espera(Math.min(15000, 1500 * Math.pow(2, Math.min(n, 4)))); }
    let info = r.d.cuenta ? r.d : await ingresar();
    while (!info.acceso) info = await sinAcceso(info);
    cuenta = info.cuenta;
    for (let n = 0; ; n++) {
      const s = await pedir('sync', { q: '&v=0' });
      if (s.s === 200) { aplicar(s.d); break; }
      if (s.s === 401 || s.s === 403) { location.reload(); await nunca; }
      sinRed(); await espera(Math.min(15000, 1500 * Math.pow(2, Math.min(n, 4))));
    }
    cerrarCapa();
    bucle();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (pend.size) enFila(() => enviar({ alSalir: true })); } else ahora(); });
    addEventListener('pagehide', () => { if (pend.size) enviar({ alSalir: true }); });
    addEventListener('online', ahora);
    ['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, hayActividad, { passive: true, capture: true }));
    const pie = document.querySelector('#sfm');
    if (pie && !document.getElementById('bSalir')) {
      const b = el('button', { type: 'button', id: 'bSalir', text: 'Cerrar sesión', title: cuenta.correo });
      b.addEventListener('click', () => { if (b.textContent !== '¿Cerrar sesión?') { b.textContent = '¿Cerrar sesión?'; setTimeout(() => { b.textContent = 'Cerrar sesión'; }, 4000); return; } enFila(async () => { if (pend.size) await enviar(); await salir(); }); });
      pie.appendChild(b);
    }
  })();

  // «espera» le indica a Friday que no abra el modo de prueba mientras la persona ingresa
  window.claude = { espera: true, use: async n => { await listo; return n === 'db' ? db : n === 'user' ? user : null; } };
})();
