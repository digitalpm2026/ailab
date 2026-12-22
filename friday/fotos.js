/* Fotos de perfil. La foto se guarda, ya recortada y reducida, en la ficha de la persona (campo «photo»).
   Para no repetir la imagen en cada círculo, se escribe una sola regla de estilo por persona. */
window.Fotos = (() => {
  const OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]{20,90000}$/, ID = /^[\w-]{1,80}$/, N = 160;
  let sig = null;
  const ok = m => !!m && typeof m.photo === 'string' && OK.test(m.photo);
  /* Atributos que marcan un círculo como «con foto» (van dentro de la etiqueta). */
  const attr = (id, m) => ID.test(String(id)) && ok(m) ? ` data-ph="${id}"` : '';
  const css = team => {
    const ms = Object.entries(team || {}).filter(([id, m]) => ID.test(id) && ok(m));
    const s = ms.map(([id, m]) => id + ':' + m.photo.length + ':' + m.photo.slice(-32)).join('|');
    if (s === sig) return; sig = s;
    let el = document.getElementById('fotosCss');
    if (!el) { el = document.createElement('style'); el.id = 'fotosCss'; document.head.appendChild(el); }
    el.textContent = '.av[data-ph]{color:transparent!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important;background-color:#2a2729!important}'
      + ms.map(([id, m]) => `.av[data-ph="${id}"]{background-image:url("${m.photo}")!important}`).join('');
  };
  /* Lee una imagen del equipo de la persona y devuelve un cuadrado de 160 px en JPG. La imagen original no se sube. */
  const leer = async file => {
    if (!file || !/^image\//.test(file.type || '')) throw new Error('tipo');
    if (file.size > 25e6) throw new Error('grande');
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { src = await new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('leer')); }; i.src = u; }); }
    let w = src.width || src.naturalWidth, h = src.height || src.naturalHeight; if (!w || !h) throw new Error('leer');
    let s = Math.min(w, h), sx = (w - s) / 2, sy = (h - s) / 2, cur = src;
    const paso = (img, x, y, lado, n) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, lado, lado, 0, 0, n, n); return c; };
    while (s > N * 2) { const n = Math.max(N, Math.round(s / 2)); cur = paso(cur, sx, sy, s, n); s = n; sx = sy = 0; }   // reduce por mitades, para que no quede dentada
    const c = paso(cur, sx, sy, s, N);
    let q = .88, out = c.toDataURL('image/jpeg', q);
    while (out.length > 40000 && q > .5) { q -= .1; out = c.toDataURL('image/jpeg', q); }
    if (!OK.test(out)) throw new Error('leer');
    return out;
  };
  return { ok, attr, css, leer };
})();
