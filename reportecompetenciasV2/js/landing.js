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

  // Solo una pregunta frecuente abierta a la vez
  var faqs = document.querySelectorAll('details');
  faqs.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) faqs.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });
})();
