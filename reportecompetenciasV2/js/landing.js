(function () {
  var C = window.CONFIG || {};
  var pay = document.getElementById('btn-pagar');
  if (pay && C.CHECKOUT_URL) { pay.href = C.CHECKOUT_URL; }

  var box = document.getElementById('contacto');
  if (box) {
    var parts = [];
    if (C.EMAIL) parts.push('<a href="mailto:' + C.EMAIL + '" style="color:#9EA9AE">' + C.EMAIL + '</a>');
    if (C.WHATSAPP) parts.push('<a href="https://wa.me/' + C.WHATSAPP.replace(/\D/g, '') + '" target="_blank" rel="noopener" style="color:#9EA9AE">WhatsApp</a>');
    if (parts.length) { box.innerHTML = parts.join(' · '); } else { box.hidden = true; }
  }

  // Tira de clientes: se duplica la lista para que la vuelta no se note.
  var lista = document.querySelector('.logos');
  if (lista) {
    var riel = lista.parentNode, copia = lista.cloneNode(true);
    copia.setAttribute('aria-hidden', 'true'); riel.appendChild(copia);
    var cargar = function () { riel.querySelectorAll('img').forEach(function (i) { i.loading = 'eager'; }); riel.classList.add('anda'); };
    if ('IntersectionObserver' in window) {
      var ob = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { ob.disconnect(); cargar(); } }, { rootMargin: '600px' });
      ob.observe(riel.parentNode);
    } else cargar();
  }

  // Presentación de ejemplo: flechas, teclado o deslizar con el dedo.
  var lam = document.querySelector('.laminas');
  if (lam) {
    var fotos = [].slice.call(lam.children), bs = document.querySelectorAll('.ej-b'), n = -1, t, viaje = 0;
    var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var lugar = function (i) { return fotos[i].offsetLeft - fotos[0].offsetLeft; };
    var marca = function (i) {
      if (i === n) return; n = i;
      document.querySelector('.ej-n').textContent = (i + 1) + ' / ' + fotos.length;
      document.querySelector('.ej-t').textContent = fotos[i].alt.replace(/^Lámina \d+: /, '');
      document.querySelector('.ej-av i').style.transform = 'scaleX(' + (i + 1) / fotos.length + ')';
      bs[0].disabled = i === 0; bs[1].disabled = i === fotos.length - 1;
      [i + 1, i + 2].forEach(function (k) { if (fotos[k]) fotos[k].loading = 'eager'; });
    };
    var ir = function (i) {
      i = Math.max(0, Math.min(fotos.length - 1, i)); if (i === n) return;
      marca(i); var yo = ++viaje, a = lam.scrollLeft, b = lugar(i), t0 = performance.now();
      if (quieto) { lam.scrollLeft = b; return; }
      lam.style.scrollSnapType = 'none';
      requestAnimationFrame(function paso(x) {
        if (yo !== viaje) return;
        var k = Math.max(0, Math.min(1, (x - t0) / 450)), e = 1 - Math.pow(1 - k, 3);
        lam.scrollLeft = a + (b - a) * e;
        if (k < 1) requestAnimationFrame(paso); else lam.style.scrollSnapType = '';
      });
    };
    bs.forEach(function (b) { b.addEventListener('click', function () { ir(n + +b.getAttribute('data-d')); }); });
    lam.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); ir(n + d); } });
    lam.addEventListener('touchstart', function () { viaje++; lam.style.scrollSnapType = ''; }, { passive: true });
    lam.addEventListener('scroll', function () {
      clearTimeout(t); if (lam.style.scrollSnapType) return;
      t = setTimeout(function () { marca(Math.round(lam.scrollLeft / (lugar(1) || 1))); }, 90);
    }, { passive: true });
    addEventListener('resize', function () { lam.scrollLeft = lugar(n); });
    marca(0);
  }

  // Solo una pregunta frecuente abierta a la vez
  var faqs = document.querySelectorAll('details');
  faqs.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) faqs.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });
})();
