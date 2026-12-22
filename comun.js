/* Event Sessions — funciones compartidas por la tienda y la página de la compra */
(function () {
  var F = window.F = {};

  /* Íconos propios (trazo fino, misma familia). Se pintan con currentColor. */
  var ICO = {
    tarjeta: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 9.5h19M6 15h4"/><rect x="14.5" y="13" width="4" height="3" rx=".9" class="r"/>',
    transferencia: '<path d="M5 8h12.5M14 4.5 17.5 8 14 11.5M19 16H6.5M10 12.5 6.5 16l3.5 3.5"/><circle cx="4" cy="8" r="1.7" class="r"/><circle cx="20" cy="16" r="1.7" class="r"/>',
    candado: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.5" class="r"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    espera: '<path d="M6.5 3.5h11M6.5 20.5h11M8 3.5c0 4.5 4 5 4 8.5s-4 4-4 8.5M16 3.5c0 4.5-4 5-4 8.5s4 4 4 8.5"/><path d="M9.3 20c.7-1.5 1.6-2.3 2.7-2.6 1.1.3 2 1.1 2.7 2.6z" class="r"/>',
    reloj: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 2M9.5 3h5"/>',
    alerta: '<path d="M12 6.5v7"/><circle cx="12" cy="17.5" r="1.4" class="r"/>',
    pregunta: '<path d="M9 9a3 3 0 1 1 4.4 2.6c-.9.5-1.4 1.1-1.4 2.1v.5"/><circle cx="12" cy="18" r="1.4" class="r"/>'
  };
  F.ico = function (n, cl) { return '<svg class="ico' + (cl ? ' ' + cl : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICO[n] || '') + '</svg>'; };
  F.icos = function (raiz) { (raiz || document).querySelectorAll('[data-ico]').forEach(function (e) { e.innerHTML = F.ico(e.getAttribute('data-ico')); }); };
  document.addEventListener('DOMContentLoaded', function () { F.icos(); });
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
