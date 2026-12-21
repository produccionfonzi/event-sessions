/* Event Sessions — funciones compartidas por la tienda y la página de la compra */
(function () {
  var F = window.F = {};
  F.$ = function (id) { return document.getElementById(id); };
  F.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  F.plata = function (n) { return '$' + Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 0 }); };
  F.param = function (k) { return new URLSearchParams(location.search).get(k) || ''; };
  F.cap = function (t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };

  function apiUrl() {
    var u = window.SESSIONS_API || '';
    if (!/^https:\/\/script\.google\.com\/[^\s]+\/exec$/.test(u)) throw new Error('El sitio todavía no está conectado con la planilla (config.js).');
    return u;
  }
  function conTiempo(promesa, ms) {
    return new Promise(function (ok, mal) {
      var t = setTimeout(function () { mal(new Error('RED: La conexión está tardando demasiado.')); }, ms);
      promesa.then(function (x) { clearTimeout(t); ok(x); }, function (e) { clearTimeout(t); mal(e); });
    });
  }
  function leer(r) {
    return r.text().then(function (t) {
      var j; try { j = JSON.parse(t); } catch (e) { throw new Error('RED: Respuesta inesperada del servidor.'); }
      if (!j.ok) throw new Error(j.error || 'Error');
      return j;
    });
  }
  /** GET (se puede repetir): reintenta solo si falla la red. */
  F.get = function (accion, params, intentos) {
    intentos = intentos == null ? 3 : intentos;
    var q = new URLSearchParams(Object.assign({ a: accion, _: Date.now() }, params || {}));
    var url; try { url = apiUrl(); } catch (e) { return Promise.reject(e); }
    return conTiempo(fetch(url + '?' + q.toString(), { redirect: 'follow' }), 30000).then(leer).catch(function (e) {
      var red = /^RED:|Failed to fetch|NetworkError|Load failed/i.test(e.message);
      if (red && intentos > 1) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return F.get(accion, params, intentos - 1); });
      throw e;
    });
  };
  /** POST en texto plano (sin preflight). No reintenta solo. */
  F.post = function (accion, datos, ms) {
    var url; try { url = apiUrl(); } catch (e) { return Promise.reject(e); }
    return conTiempo(fetch(url, { method: 'POST', body: JSON.stringify(Object.assign({ a: accion }, datos || {})), redirect: 'follow' }), ms || 45000).then(leer);
  };
  F.msg = function (e) {
    var m = String(e && e.message || e);
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'No pudimos conectarnos. Revisá tu conexión y probá de nuevo en unos segundos.';
    return m.replace(/^RED: /, '');
  };
  /** Link para agendar en Google Calendar. */
  F.agendar = function (titulo, inicio, horas, detalle) {
    var z = function (ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(titulo) + '&dates=' + z(inicio) + '/' + z(inicio + horas * 3600000) +
      '&details=' + encodeURIComponent(detalle || '') + '&location=' + encodeURIComponent('Google Meet (el link llega por mail)');
  };
  F.contacto = function (ev) {
    var l = [];
    if (ev.whatsapp) l.push('<a href="https://wa.me/' + F.esc(ev.whatsapp) + '?text=' + encodeURIComponent('Hola! Tengo una consulta sobre Event Sessions') + '" target="_blank" rel="noopener">WhatsApp</a>');
    if (ev.instagram) l.push('<a href="https://instagram.com/' + F.esc(ev.instagram) + '" target="_blank" rel="noopener">@' + F.esc(ev.instagram) + '</a>');
    return l.join('<span class="sep">·</span>');
  };
})();
