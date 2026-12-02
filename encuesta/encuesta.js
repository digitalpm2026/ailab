/* AI Lab · encuesta "¿Le sirvió?".
   Enlaces del correo: /encuesta/?ed=01&r=mucho (o algo, poco).
   Al llegar se guarda el voto; al enviar se completa la misma respuesta. */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  var ed = (q.get('ed') || '').replace(/[^0-9a-z-]/gi, '').slice(0, 12);
  var r = (q.get('r') || '').toLowerCase();
  var form = document.getElementById('encuesta');
  var aviso = document.getElementById('aviso');
  var boton = document.getElementById('enviar');

  if (ed) {
    var n = /^\d+$/.test(ed) ? 'la edición n.º\u00a0' + ('0' + parseInt(ed, 10)).slice(-2) : 'esta edición';
    document.getElementById('titulo').textContent = '¿Le sirvió ' + n + '?';
    document.getElementById('p1-texto').textContent = '¿Qué tan útil le resultó ' + n + '?';
  }

  // Un identificador por respuesta y edición: si recarga la página no cuenta doble.
  var clave = 'ailab_encuesta_' + (ed || 'x');
  var id = null;
  try { id = sessionStorage.getItem(clave); } catch (e) {}
  if (!id) {
    id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    try { sessionStorage.setItem(clave, id); } catch (e) {}
  }

  function enviar(datos) {
    datos.id = id; datos.ed = ed;
    return fetch('/api/encuesta.php', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos), credentials: 'omit'
    }).then(function (res) { if (!res.ok) throw new Error(res.status); });
  }

  if (['mucho', 'algo', 'poco'].indexOf(r) !== -1) {
    var radio = form.querySelector('input[name="util"][value="' + r + '"]');
    if (radio) radio.checked = true;
    document.getElementById('gracias-voto').textContent = '● Gracias, registramos su respuesta';
    enviar({ util: r, paso: 'voto' }).catch(function () {});
  }

  // Máximo dos temas
  form.addEventListener('change', function (e) {
    if (e.target.name !== 'temas') return;
    var marcados = form.querySelectorAll('input[name="temas"]:checked');
    if (marcados.length > 2) e.target.checked = false;
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    aviso.hidden = true;
    var util = form.querySelector('input[name="util"]:checked');
    var nps = form.querySelector('input[name="nps"]:checked');
    if (!util || !nps) {
      aviso.textContent = !util ? 'Elija qué tan útil le resultó la edición (pregunta 01).' : 'Elija un número del 0 al 10 (pregunta 02).';
      aviso.hidden = false;
      return;
    }
    var temas = Array.prototype.map.call(form.querySelectorAll('input[name="temas"]:checked'), function (i) { return i.value; });
    boton.disabled = true;
    boton.textContent = 'Enviando…';
    enviar({ util: util.value, nps: parseInt(nps.value, 10), temas: temas, com: form.com.value, paso: 'completa' })
      .then(function () {
        form.hidden = true;
        var listo = document.getElementById('listo');
        listo.hidden = false;
        listo.focus();
        window.scrollTo(0, 0);
      })
      .catch(function () {
        aviso.textContent = 'No pudimos guardar sus respuestas. Intente de nuevo en unos minutos.';
        aviso.hidden = false;
        boton.disabled = false;
        boton.textContent = 'Enviar respuestas';
      });
  });
})();
