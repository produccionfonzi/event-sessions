/**
 * EVENT SESSIONS · TICKETERA — inscripciones con Mercado Pago, mails y recordatorios con el link de Meet
 * Versión 1.5.0 · botón personal para entrar a cada Session y lista de ingresos en la consola · v1.4.0: cobro con la API de Orders de Mercado Pago (Checkout Pro) · v1.3.0: todo se maneja desde la consola web (ajustes, Mercado Pago, Sessions, inscriptos, altas, facturación) · v1.2.0: pago por transferencia con descuento y validación desde la consola · v1.1.0: consola web para cargar los links de Meet (se mandan solos) · recordatorio el día anterior a las 19 h · basada en el motor de Fonzi Entradas (v1.20.7), simplificado para encuentros online.
 *
 * Esta planilla es el "motor": guarda las Sessions, lo que se vende, las órdenes y los inscriptos,
 * habla con Mercado Pago y manda los mails. La tienda (index.html) y la página de la compra (orden.html)
 * viven en el sitio público y le hablan a este script como API.
 *
 * Para actualizar el código: pegar, guardar, correr "Instalar / reparar" y en
 * Implementar → Gestionar implementaciones → lápiz → Nueva versión → Implementar.
 * NUNCA "Nueva implementación" (cambiaría la URL del API).
 */

const VERSION = '1.7.0';
const TZ = 'America/Argentina/Buenos_Aires';
const H = { PANEL: 'Panel', SES: 'Sessions', TIP: 'A la venta', ORD: 'Órdenes', INS: 'Inscriptos', LIS: 'Listas por Session', MAN: 'Altas manuales', FAC: 'Para facturar', AJU: 'Ajustes', AYUDA: 'Cómo usar', ING: 'Ingresos', ARR: 'Arrepentimientos' };
const ORDEN_HOJAS = ['PANEL', 'SES', 'TIP', 'ORD', 'INS', 'ARR', 'ING', 'LIS', 'MAN', 'FAC', 'AJU', 'AYUDA'];
const GC = { FECHA: 1, SES: 2, COD: 3, NOMBRE: 4, MAIL: 5, TEL: 6, ORDEN: 7, ORIGEN: 8 };
const GNC = 8;
const RC = { COD: 1, FECHA: 2, ORDEN: 3, NOMBRE: 4, MAIL: 5, TEL: 6, DETALLE: 7, TOTAL: 8, COMPRA: 9, PROX: 10, EN10: 11, EN24: 12, MOTIVO: 13, ESTADO: 14, NOTAS: 15 };
const RNC = 15;
const RE = { PEND: 'Pendiente', DEV: 'Devuelto', BON: 'Bonificado' };
const COND_160 = 'La inscripción es personal y los encuentros no se graban. Podés pedir la devolución hasta 10 días después de tu compra, avisando al menos 24 horas antes del encuentro, desde el Botón de arrepentimiento de la tienda. Si ya pasó ese plazo, no perdés tu lugar: te lo bonificamos en la próxima edición.';
const COND_VIEJA = 'La inscripción es personal. Los encuentros no se graban: si no podés asistir, podés recuperarlo en la próxima edición. No se hacen devoluciones salvo que se suspenda el encuentro.';
const F0 = 4; // primera fila de datos en todas las pestañas

// Ajustes: [clave, etiqueta, valor inicial]
const AJ = [
  ['EVENTO', 'Nombre', 'Event Sessions'],
  ['POR', 'Por', 'Adriana Fonzi'],
  ['BAJADA', 'Bajada', 'Herramientas listas para usar en tu próximo evento. 4 encuentros online y en vivo.'],
  ['HORARIO', 'Día y horario (como se muestra)', 'Martes de 18 a 21 h'],
  ['MODALIDAD', 'Modalidad', 'Online y en vivo por Google Meet'],
  ['INCLUYE', 'Qué incluye (separado por ·)', 'Cada encuentro: 3 horas en vivo con Adriana · Material de trabajo: modelos de planillas, plantillas y checklists · Espacio para tus preguntas · Certificado por cada Session'],
  ['ETAPA1_NOMBRE', 'Etapa 1: nombre', 'Preventa'],
  ['ETAPA1_HASTA', 'Etapa 1: hasta el día (incluido)', '2027-01-10'],
  ['ETAPA2_NOMBRE', 'Etapa 2: nombre', 'Segunda etapa'],
  ['ETAPA2_HASTA', 'Etapa 2: hasta el día (incluido)', '2027-01-24'],
  ['ETAPA3_NOMBRE', 'Etapa 3: nombre', 'Precio final'],
  ['VENTA_ABIERTA', 'Venta abierta', false],
  ['PRUEBA', 'Modo prueba (aviso en el sitio y en los mails)', true],
  ['MAX_COMPRA', 'Máximo de inscripciones por compra', 4],
  ['RESERVA_MIN', 'Minutos para pagar (reserva el lugar)', 20],
  ['PIDE_FACTURA', 'Pedir datos de facturación', true],
  ['SITIO', 'Link del sitio público (sin / al final)', ''],
  ['API', 'URL del API (se completa sola)', ''],
  ['REMITENTE', 'Nombre del remitente de los mails', 'Event Sessions · Adriana Fonzi'],
  ['RESPONDER_A', 'Mail para respuestas', ''],
  ['AVISO_VENTAS', 'Avisar cada venta a (mails separados por coma)', ''],
  ['WHATSAPP', 'WhatsApp de consultas (solo números, con 549)', ''],
  ['INSTAGRAM', 'Instagram (sin @)', 'adrianafonzi.events'],
  ['LINK_AL_CARGAR', 'Mandar el link de Meet a los inscriptos apenas se carga', true],
  ['RECORD_1', 'Recordatorio el día anterior (con el link)', true],
  ['RECORD_HORA', 'Hora del recordatorio del día anterior (0 a 23)', 19],
  ['RECORD_2', 'Recordatorio 2 horas antes (con el link)', false],
  ['CONDICIONES', 'Condiciones (las aceptan al comprar)', 'La inscripción es personal y los encuentros no se graban. Podés pedir la devolución hasta 10 días después de tu compra, avisando hasta las 18 h del día anterior al encuentro, desde el Botón de arrepentimiento de la tienda. Si ya pasó ese plazo, no perdés tu lugar: te lo bonificamos en la próxima edición.'],
  ['MP_DESCRIPTOR', 'Texto en el resumen de la tarjeta', 'EVENTSESSIONS'],
  ['TRANSF_ON', 'Transferencia: ofrecer pago por transferencia', true],
  ['TRANSF_DESC', 'Transferencia: descuento (%)', 10],
  ['TRANSF_ALIAS', 'Transferencia: alias', ''],
  ['TRANSF_CBU', 'Transferencia: CBU / CVU', ''],
  ['TRANSF_TITULAR', 'Transferencia: titular de la cuenta', 'Adriana Fonzi'],
  ['TRANSF_BANCO', 'Transferencia: banco o billetera', ''],
  ['TRANSF_COMPROBANTE', 'Transferencia: WhatsApp para comprobantes (solo números, con 549)', ''],
  ['TRANSF_COMP_MAIL', 'Transferencia: mail para comprobantes', '']
];
const AJ_FILA = {}; AJ.forEach((a, i) => AJ_FILA[a[0]] = F0 + i);

// Columnas
const SC = { ID: 1, NUM: 2, NOMBRE: 3, BAJADA: 4, FECHA: 5, HORA: 6, CUPO: 7, MEET: 8, MATERIAL: 9, INSC: 10, RES: 11, DISP: 12, REC1: 13, REC2: 14, LINKENV: 15 };
const SNC = 15;
const TC = { ID: 1, NOMBRE: 2, DESC: 3, INCLUYE: 4, P1: 5, P2: 6, P3: 7, HASTA: 8, ACTIVO: 9, DEST: 10, VEND: 11 };
const TNC = 11;
const OC = { ID: 1, CREADA: 2, ESTADO: 3, NOMBRE: 4, MAIL: 5, DNI: 6, TEL: 7, DETALLE: 8, ITEMS: 9, ASIST: 10, TOTAL: 11, ETAPA: 12, VENCE: 13,
  MP_PREF: 14, MP_ESTADO: 15, MP_PAGO: 16, APROBADA: 17, CLAVE: 18, IVA: 19, RAZON: 20, DOC: 21, DOMICILIO: 22, NOTAS: 23 };
const ONC = 23;
const IC = { COD: 1, ORDEN: 2, TIPO_ID: 3, TIPO: 4, SESSIONS: 5, NOMBRE: 6, MAIL: 7, TEL: 8, DNI: 9, PRECIO: 10, ORIGEN: 11, ESTADO: 12, EMITIDA: 13, NOTAS: 14 };
const INC = 14;
const MC = { NOMBRE: 1, MAIL: 2, TEL: 3, DNI: 4, TIPO: 5, COBRADO: 6, MEDIO: 7, NOTAS: 8, PROCESAR: 9, RESULTADO: 10 };
const MNC = 10;
const FC = { ORDEN: 1, FECHA: 2, IVA: 3, RAZON: 4, DOC: 5, DOMICILIO: 6, DETALLE: 7, TOTAL: 8, MAIL: 9, MP_PAGO: 10, FACTURADA: 11, NRO: 12, NOTAS: 13 };
const FNC = 13;
const COND_IVA = ['Consumidor Final', 'Monotributista', 'Responsable Inscripto', 'Exento'];

const EST = { PEND: 'Pendiente', APROB: 'Aprobada', VENC: 'Vencida', REVISAR: 'Revisar', MANUAL: 'Manual', ANUL: 'Anulada', VALIDAR: 'A validar', RECH: 'Rechazada' };
const EST_PAGADAS = [EST.APROB, EST.REVISAR, EST.MANUAL];
const IE = { VAL: 'Válida', ANUL: 'Anulada' };
const MEDIOS = ['Transferencia', 'Efectivo', 'Mercado Pago (link aparte)', 'Cortesía', 'Otro'];

const C = { negro: '#0A0F14', tinta: '#111821', lima: '#D4F53C', limaOsc: '#A9C820', gris: '#5D6673', claro: '#F4F6F1', borde: '#DDE2D6',
  rojo: '#FBE0E0', rojoTxt: '#B42318', verde: '#E5F7C8', verdeTxt: '#3E5A00', amarillo: '#FFF1C2', amarilloTxt: '#8A5A00' };

// ───────────────────────── UTILIDADES ─────────────────────────
let SS_ = null;
function ss_() { if (!SS_) SS_ = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(props_().getProperty('SS_ID')); return SS_; }
function props_() { return PropertiesService.getScriptProperties(); }
function hoja_(n) { const sh = ss_().getSheetByName(n); if (!sh) throw new Error('Falta la pestaña ' + n + '. Corré Instalar / reparar.'); return sh; }
function obtener_(ss, n) { return ss.getSheetByName(n) || ss.insertSheet(n); }
function tamano_(sh, filas, cols) {
  if (sh.getMaxRows() < filas) sh.insertRowsAfter(sh.getMaxRows(), filas - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
}
function num_(x) { const n = Number(x); return isNaN(n) ? 0 : n; }
function r2_(x) { return Math.round(x * 100) / 100; }
function plata_(n) { return '$ ' + Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 }).replace(/,/g, '.'); }
function esc_(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function limpiar_(t, max) { return String(t == null ? '' : t).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max || 120); }
function mailOk_(m) { return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(m || '').trim()); }
function soloDig_(t) { return String(t == null ? '' : t).replace(/\D/g, ''); }
const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O/1/I para que se lea fácil
function azar_(n) {
  const b = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  let s = ''; for (let i = 0; i < n; i++) s += ALFA[parseInt(b.substr(i * 2, 2), 16) % ALFA.length];
  return s;
}
function cuitOk_(c) {
  c = soloDig_(c); if (!/^(20|23|24|25|26|27|30|33|34)\d{9}$/.test(c)) return false;
  const m = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < 10; i++) s += m[i] * Number(c[i]);
  let v = 11 - (s % 11); if (v === 11) v = 0; if (v === 10) v = 9; return v === Number(c[10]);
}
function cuitFmt_(c) { c = soloDig_(c); return c.length === 11 ? c.slice(0, 2) + '-' + c.slice(2, 10) + '-' + c.slice(10) : c; }
function mensaje_(err) { return String((err && err.message) || err).replace(/^Exception: /, ''); }

/** Fecha de una celda (Date o texto 2027-01-10 / 10/1/2027) → 'yyyy-MM-dd' en hora argentina. */
function diaTxt_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}
/** Instante de un día + hora en Argentina (UTC-3 todo el año). */
function instante_(dia, hora) {
  if (!dia) return null;
  const h = String(hora || '00:00').match(/(\d{1,2})(?::(\d{2}))?/) || [0, 0, 0];
  return new Date(dia + 'T' + ('0' + h[1]).slice(-2) + ':' + ('0' + (h[2] || '0')).slice(-2) + ':00-03:00');
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function fechaLarga_(dia) { if (!dia) return ''; const d = new Date(dia + 'T12:00:00-03:00'), p = dia.split('-'); return DIAS[d.getUTCDay()] + ' ' + Number(p[2]) + ' de ' + MESES[Number(p[1]) - 1]; }
function fechaCorta_(dia) { if (!dia) return ''; const p = dia.split('-'); return Number(p[2]) + '/' + Number(p[1]); }

function ajustes_() {
  const sh = hoja_(H.AJU), v = sh.getRange(F0, 1, AJ.length, 3).getValues(), a = {};
  AJ.forEach((x, i) => { a[x[0]] = v[i][2]; });
  a.MAX_COMPRA = Math.max(1, Math.floor(num_(a.MAX_COMPRA)) || 4);
  a.RESERVA_MIN = Math.max(10, Math.floor(num_(a.RESERVA_MIN)) || 20);
  a.SITIO = String(a.SITIO || '').trim().replace(/\/+$/, '');
  return a;
}
function ajuste_(clave, valor) { hoja_(H.AJU).getRange(AJ_FILA[clave], 3).setValue(valor); }

// ───────────────────────── MENÚ E INSTALACIÓN ─────────────────────────
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🎟 Event Sessions')
    .addItem('Abrir / cerrar la venta', 'menuVenta')
    .addItem('Procesar altas manuales', 'procesarAltasManuales')
    .addItem('Actualizar Panel y Listas por Session', 'menuActualizar')
    .addSeparator()
    .addItem('Reenviar el mail de una compra', 'menuReenviar')
    .addItem('Mandar el link de Meet de una Session ahora', 'menuMandarLink')
    .addItem('Mandar el material de una Session', 'menuMaterial')
    .addItem('Revisar pagos pendientes con Mercado Pago', 'menuRevisarPendientes')
    .addSeparator()
    .addItem('Configurar Mercado Pago (Access Token)', 'menuToken')
    .addItem('Clave de la consola', 'menuClaveConsola')
    .addItem('Instalar / reparar', 'instalar')
    .addToUi();
}

function instalar() {
  const ss = ss_();
  ss.setSpreadsheetTimeZone(TZ);
  props_().setProperty('SS_ID', ss.getId());
  crearAjustes_(ss); crearSessions_(ss); crearTipos_(ss); crearOrdenes_(ss); crearInscriptos_(ss);
  crearIngresos_(ss); crearArrepentimientos_(ss); crearListas_(ss); crearManuales_(ss); crearFacturar_(ss); crearPanel_(ss); crearAyuda_(ss);
  ORDEN_HOJAS.forEach((k, i) => { const sh = ss.getSheetByName(H[k]); if (sh) { ss.setActiveSheet(sh); ss.moveActiveSheet(i + 1); } });
  ss.getSheets().forEach(sh => { if (/^(Hoja|Sheet)\s?1$/.test(sh.getName()) && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh); });
  guardarApi_();
  configurarTriggers_();
  actualizarTodo_();
  ss.setActiveSheet(ss.getSheetByName(H.PANEL));
  const ui = SpreadsheetApp.getUi && SpreadsheetApp.getUi();
  if (ui) ui.alert('Listo ✓', 'Planilla instalada (v' + VERSION + ').\n\nSi todavía no lo hiciste: Implementar → Nueva implementación → Aplicación web (ejecutar como: yo · acceso: cualquier persona). Después volvé a correr "Instalar / reparar" para que la URL del API quede guardada en Ajustes.', ui.ButtonSet.OK);
}
function guardarApi_() {
  try { const u = ScriptApp.getService().getUrl(); if (u) ajuste_('API', u.replace(/\/dev$/, '/exec')); } catch (e) { }
}
function configurarTriggers_() {
  ScriptApp.getProjectTriggers().forEach(t => { if (['cadaDiezMinutos', 'cadaHora'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('cadaDiezMinutos').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('cadaHora').timeBased().everyHours(1).create();
}

function encabezado_(r, fondo, texto) { r.setBackground(fondo || C.negro).setFontColor(texto || '#FFFFFF').setFontWeight('bold').setVerticalAlignment('middle').setWrap(true); }
function titulo_(sh, txt, sub, cols) {
  sh.getRange(1, 1, 1, cols).merge().setValue(txt).setFontSize(16).setFontWeight('bold').setFontColor(C.lima).setBackground(C.negro).setVerticalAlignment('middle');
  sh.getRange(2, 1, 1, cols).merge().setValue(sub || '').setFontColor(C.gris).setFontStyle('italic').setWrap(true).setVerticalAlignment('middle');
  sh.setRowHeight(1, 38); sh.setRowHeight(2, 34);
}
function cabecera_(sh, nombres, anchos) {
  tamano_(sh, F0 + 50, nombres.length);
  const r = sh.getRange(3, 1, 1, nombres.length); r.setValues([nombres]); encabezado_(r, C.tinta, C.lima); sh.setRowHeight(3, 36);
  sh.setFrozenRows(3);
  (anchos || []).forEach((w, i) => { if (w) sh.setColumnWidth(i + 1, w); });
}
function regla_(r, txt, bg, fg) { return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(txt).setBackground(bg).setFontColor(fg).setBold(true).setRanges([r]).build(); }
function proteger_(r, desc) { try { const p = r.protect().setDescription(desc); p.setWarningOnly(true); } catch (e) { } }

function crearAjustes_(ss) {
  const sh = obtener_(ss, H.AJU);
  titulo_(sh, '⚙ Ajustes', 'Cambiá solo la columna C. Las fechas de las etapas van como día (el día indicado sigue con ese precio hasta las 23:59).', 3);
  cabecera_(sh, ['Clave', 'Qué es', 'Valor'], [130, 360, 460]);
  const v = sh.getRange(F0, 1, AJ.length, 3).getValues();
  AJ.forEach((a, i) => {
    const f = F0 + i;
    if (v[i][0] !== a[0]) { // fila nueva o corrida: se escribe con su valor inicial
      sh.getRange(f, 1, 1, 3).setValues([[a[0], a[1], a[2]]]);
    } else sh.getRange(f, 2).setValue(a[1]);
    if (typeof a[2] === 'boolean') sh.getRange(f, 3).insertCheckboxes();
  });
  sh.getRange(F0, 1, AJ.length, 1).setFontColor('#9AA3AE').setFontSize(9);
  sh.getRange(F0, 2, AJ.length, 1).setFontWeight('bold');
  sh.getRange(F0, 3, AJ.length, 1).setWrap(true).setHorizontalAlignment('left');
  ['ETAPA1_HASTA', 'ETAPA2_HASTA'].forEach(k => {
    const r = sh.getRange(AJ_FILA[k], 3), d = diaTxt_(r.getValue());
    if (d && !(r.getValue() instanceof Date)) r.setValue(new Date(d + 'T12:00:00-03:00'));
    r.setNumberFormat('dd/mm/yyyy');
  });
  // El campo de comprobante tenía WhatsApp o mail: si era un mail, pasa a su propio campo
  try { const cv = String(sh.getRange(AJ_FILA.TRANSF_COMPROBANTE, 3).getValue() || '').trim(), cm = sh.getRange(AJ_FILA.TRANSF_COMP_MAIL, 3);
    if (/@/.test(cv)) { if (!String(cm.getValue() || '').trim()) cm.setValue(cv); sh.getRange(AJ_FILA.TRANSF_COMPROBANTE, 3).setValue(''); } } catch (e) { }
  proteger_(sh.getRange(F0, 1, AJ.length, 2), 'Claves de Ajustes');
}

const SESSIONS_INI = [
  ['S1', '#1', 'Honorarios', 'Cómo calcular tus honorarios y tu ganancia real en cada evento', '2027-02-02'],
  ['S2', '#2', 'Running y timing', 'Aplicá el scrolling timing: el evento fluye, no se traba', '2027-02-16'],
  ['S3', '#3', 'Técnica', 'Sonido, iluminación y pantallas: qué pedir, cómo analizar y comparar presupuestos, y cómo integrarlos en tu evento', '2027-02-23'],
  ['S4', '#4', 'Equipo operativo', 'Que el evento no dependa solo de vos: roles claros y un equipo que responde', '2027-03-02']
];
function crearSessions_(ss) {
  const sh = obtener_(ss, H.SES);
  titulo_(sh, '🗓 Sessions', 'Una fila por encuentro. Cargá el cupo, el link de Meet y el link del material. Las columnas grises las completa el sistema.', SNC);
  cabecera_(sh, ['ID', '#', 'Nombre', 'Bajada', 'Fecha', 'Hora de inicio', 'Cupo', 'Link de Meet', 'Link del material', 'Inscriptos', 'Reservados', 'Disponibles', 'Recordatorio día anterior', 'Recordatorio 2 h antes', 'Link enviado'],
    [50, 45, 170, 330, 95, 80, 65, 230, 230, 85, 85, 90, 110, 110, 130]);
  if (!String(sh.getRange(F0, 1).getValue()).trim()) {
    sh.getRange(F0, 1, SESSIONS_INI.length, 8).setValues(SESSIONS_INI.map(s => [s[0], s[1], s[2], s[3], new Date(s[4] + 'T12:00:00-03:00'), '18:00', 150, '']));
  }
  const n = 12;
  sh.getRange(F0, SC.FECHA, n, 1).setNumberFormat('ddd dd/mm/yyyy');
  sh.getRange(F0, SC.HORA, n, 1).setNumberFormat('@');
  sh.getRange(F0, SC.INSC, n, 3).setBackground(C.claro).setFontWeight('bold').setHorizontalAlignment('center');
  sh.getRange(F0, SC.REC1, n, 3).setBackground(C.claro).setFontColor(C.gris).setFontSize(9);
  sh.getRange(F0, SC.NOMBRE, n, 1).setFontWeight('bold');
  proteger_(sh.getRange(F0, SC.INSC, n, 6), 'Lo completa el sistema');
}

function crearTipos_(ss) {
  const sh = obtener_(ss, H.TIP);
  titulo_(sh, '🎟 A la venta', 'Una fila por cosa que se vende. "Incluye" lleva los ID de las Sessions separados por coma. "Se vende hasta": si queda vacío, hasta que empieza la primera Session que incluye.', TNC);
  cabecera_(sh, ['ID', 'Nombre', 'Descripción', 'Incluye (Sessions)', 'Precio etapa 1', 'Precio etapa 2', 'Precio etapa 3', 'Se vende hasta', 'Activo', 'Destacado', 'Vendidas'],
    [60, 190, 300, 120, 105, 105, 105, 120, 60, 80, 75]);
  if (!String(sh.getRange(F0, 1).getValue()).trim()) {
    sh.getRange(F0, 1, 5, 10).setValues([
      ['PASE', 'Pase completo', 'Los 4 encuentros + todo el material de trabajo', 'S1,S2,S3,S4', 160000, 190000, 220000, '', true, true],
      ['S1', '#1 Honorarios', 'Cómo calcular tus honorarios y tu ganancia real en cada evento', 'S1', 70000, 80000, 90000, '', true, false],
      ['S2', '#2 Running y timing', 'Aplicá el scrolling timing: el evento fluye, no se traba', 'S2', 50000, 60000, 70000, '', true, false],
      ['S3', '#3 Técnica', 'Sonido, iluminación y pantallas: qué pedir, cómo analizar y comparar presupuestos, y cómo integrarlos en tu evento', 'S3', 50000, 60000, 70000, '', true, false],
      ['S4', '#4 Equipo operativo', 'Que el evento no dependa solo de vos: roles claros y un equipo que responde', 'S4', 50000, 60000, 70000, '', true, false]
    ]);
  }
  const n = 15;
  sh.getRange(F0, TC.P1, n, 3).setNumberFormat('$ #,##0');
  sh.getRange(F0, TC.HASTA, n, 1).setNumberFormat('dd/mm/yyyy hh:mm');
  sh.getRange(F0, TC.ACTIVO, n, 2).insertCheckboxes();
  sh.getRange(F0, TC.VEND, n, 1).setBackground(C.claro).setFontWeight('bold').setHorizontalAlignment('center');
  sh.getRange(F0, TC.NOMBRE, n, 1).setFontWeight('bold');
}

function crearOrdenes_(ss) {
  const sh = obtener_(ss, H.ORD);
  titulo_(sh, '🧾 Órdenes', 'Una fila por compra. Pendiente = esperando el pago en Mercado Pago · A validar = eligió transferencia (validala desde la consola) · Aprobada = pagada · Vencida = no pagó a tiempo · Revisar = algo no cerró (mirá Notas) · Manual = alta manual.', ONC);
  cabecera_(sh, ['Orden', 'Creada', 'Estado', 'Nombre', 'Mail', 'DNI', 'Teléfono', 'Detalle', 'Ítems (sistema)', 'Asistentes (sistema)', 'Total', 'Etapa', 'Vence',
    'MP order', 'MP estado', 'MP pago', 'Aprobada', 'Clave (sistema)', 'Condición IVA', 'Razón social', 'CUIT / DNI', 'Domicilio', 'Notas'],
    [95, 120, 90, 160, 200, 85, 110, 240, 110, 110, 95, 100, 120, 110, 120, 100, 120, 90, 130, 160, 110, 180, 260]);
  const n = Math.max(sh.getMaxRows() - F0 + 1, 100);
  sh.getRange(F0, OC.CREADA, n, 1).setNumberFormat('dd/mm hh:mm');
  sh.getRange(F0, OC.VENCE, n, 1).setNumberFormat('dd/mm hh:mm');
  sh.getRange(F0, OC.APROBADA, n, 1).setNumberFormat('dd/mm hh:mm');
  sh.getRange(F0, OC.TOTAL, n, 1).setNumberFormat('$ #,##0');
  const r = sh.getRange(F0, OC.ESTADO, n, 1);
  sh.setConditionalFormatRules([regla_(r, EST.APROB, C.verde, C.verdeTxt), regla_(r, EST.MANUAL, C.verde, C.verdeTxt), regla_(r, EST.PEND, C.amarillo, C.amarilloTxt),
    regla_(r, EST.REVISAR, C.rojo, C.rojoTxt), regla_(r, EST.VENC, '#EEEEEE', '#888888'), regla_(r, EST.ANUL, '#EEEEEE', '#888888'), regla_(r, EST.VALIDAR, '#DCEBFF', '#1E4E8C'), regla_(r, EST.RECH, '#EEEEEE', '#888888')]);
  sh.hideColumns(OC.ITEMS, 2); sh.hideColumns(OC.CLAVE);
}

function crearInscriptos_(ss) {
  const sh = obtener_(ss, H.INS);
  titulo_(sh, '👥 Inscriptos', 'Una fila por persona y por lo que compró. Para dar de baja a alguien, cambiá Estado a "Anulada" (libera el lugar y deja de recibir los links).', INC);
  cabecera_(sh, ['Código', 'Orden', 'Tipo (ID)', 'Tipo', 'Sessions', 'Nombre', 'Mail', 'Teléfono', 'DNI', 'Precio', 'Origen', 'Estado', 'Emitida', 'Notas'],
    [95, 95, 70, 170, 110, 170, 210, 110, 85, 90, 90, 80, 110, 220]);
  const n = Math.max(sh.getMaxRows() - F0 + 1, 100), r = sh.getRange(F0, IC.ESTADO, n, 1);
  r.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList([IE.VAL, IE.ANUL], true).setAllowInvalid(false).build());
  sh.setConditionalFormatRules([regla_(r, IE.VAL, C.verde, C.verdeTxt), regla_(r, IE.ANUL, C.rojo, C.rojoTxt)]);
  sh.getRange(F0, IC.PRECIO, n, 1).setNumberFormat('$ #,##0');
  sh.getRange(F0, IC.EMITIDA, n, 1).setNumberFormat('dd/mm hh:mm');
}

function crearIngresos_(ss) {
  const sh = obtener_(ss, H.ING);
  titulo_(sh, '🚪 Ingresos', 'Se llena sola: una fila cada vez que alguien toca su botón personal para entrar a una Session (o lo marcás presente desde la consola).', GNC);
  cabecera_(sh, ['Fecha y hora', 'Session', 'Código', 'Nombre', 'Mail', 'Teléfono', 'Orden', 'Origen'], [130, 160, 95, 180, 210, 120, 95, 90]);
  sh.getRange(F0, GC.FECHA, Math.max(sh.getMaxRows() - F0 + 1, 100), 1).setNumberFormat('dd/mm hh:mm:ss');
}

function crearArrepentimientos_(ss) {
  const sh = obtener_(ss, H.ARR);
  titulo_(sh, 'Arrepentimientos', 'Se llena sola con el Botón de arrepentimiento de la tienda. Nada se devuelve ni se da de baja solo: la devolución la hacés a mano (Mercado Pago o transferencia) y después marcás el estado desde la consola.', RNC);
  cabecera_(sh, ['Código', 'Pedido el', 'Orden', 'Nombre', 'Mail', 'Teléfono', 'Compra', 'Total', 'Comprado el', 'Próximo encuentro', 'Dentro de 10 días', 'Antes de las 18 h del día anterior', 'Motivo', 'Estado', 'Notas'], [95, 120, 95, 170, 200, 120, 220, 90, 110, 130, 90, 90, 220, 100, 220]);
  sh.getRange(F0, RC.FECHA, Math.max(sh.getMaxRows() - F0 + 1, 100), 1).setNumberFormat('dd/mm/yyyy hh:mm');
  sh.getRange(F0, RC.COMPRA, Math.max(sh.getMaxRows() - F0 + 1, 100), 2).setNumberFormat('dd/mm/yyyy hh:mm');
  sh.getRange(F0, RC.TOTAL, Math.max(sh.getMaxRows() - F0 + 1, 100), 1).setNumberFormat('$ #,##0');
  sh.getRange(F0, RC.ESTADO, Math.max(sh.getMaxRows() - F0 + 1, 100), 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList([RE.PEND, RE.DEV, RE.BON], true).build());
  // Condiciones viejas ("no hay devoluciones") → nueva política de 10 días
  try { const cv = String(ajustes_().CONDICIONES || '').trim(); if (cv === COND_VIEJA || cv === COND_160) ajuste_('CONDICIONES', AJ.find(a => a[0] === 'CONDICIONES')[2]); } catch (e) { }
}
function condiciones_(aj) { const c = String(aj.CONDICIONES || '').trim(); return !c || c === COND_VIEJA || c === COND_160 ? AJ.find(a => a[0] === 'CONDICIONES')[2] : c; }
/** Límite para pedir la devolución: 18 h del día anterior al encuentro (hora de la planilla). */
function limiteArrep_(inicio) { const d = new Date(inicio.getTime()); d.setDate(d.getDate() - 1); d.setHours(18, 0, 0, 0); return d.getTime(); }
function linkArrep_(aj) { return aj.SITIO ? aj.SITIO + '/arrepentimiento.html' : ''; }
function politicaMail_(aj) {
  const l = linkArrep_(aj);
  return '<p style="margin:16px 0 0;font-size:13px;color:#5D6673"><b>¿Y si no podés participar?</b> Podés pedir la devolución hasta 10 días después de tu compra, avisando hasta las 18 h del día anterior al encuentro' +
    (l ? ', desde el <a href="' + esc_(l) + '" style="color:#3E5A00">Botón de arrepentimiento</a>' : '') + '. Si ya pasó ese plazo, no perdés tu lugar: te lo bonificamos en la próxima edición.</p>';
}
/** Botón de arrepentimiento: sin registro. Con el mail de la compra (y el número de orden si lo tiene) registra el pedido y da un código. No devuelve plata ni libera lugares. */
function apiArrepentimiento_(p) {
  const mail = String(p.mail || '').trim().toLowerCase(), ordenTxt = String(p.orden || '').trim().toUpperCase().replace(/\s+/g, ''), motivo = limpiar_(p.motivo, 500);
  if (!mailOk_(mail)) throw new Error('Revisá el mail: tiene que ser el que usaste al comprar.');
  const cache = CacheService.getScriptCache(), ck = 'arr_' + Utilities.base64EncodeWebSafe(mail).slice(0, 200), n = Number(cache.get(ck) || 0);
  if (n >= 6) throw new Error('Ya recibimos varios pedidos con ese mail. Probá en una hora o escribinos.');
  cache.put(ck, String(n + 1), 3600);
  const lock = LockService.getScriptLock(); lock.waitLock(28000);
  let cod, ords, nuevas = [];
  try {
    const vals = [EST.APROB, EST.VALIDAR, EST.MANUAL, EST.REVISAR];
    ords = leer_(H.ORD, ONC).v.filter(r => String(r[OC.MAIL - 1]).trim().toLowerCase() === mail && vals.indexOf(r[OC.ESTADO - 1]) >= 0 && (!ordenTxt || String(r[OC.ID - 1]).toUpperCase() === ordenTxt))
      .map(r => buscarOrden_(r[OC.ID - 1])).filter(Boolean);
    if (!ords.length) throw new Error(ordenTxt ? 'No encontramos esa compra con ese mail. Revisá el número de orden (está en el mail de confirmación) o dejalo vacío.' : 'No encontramos compras con ese mail. Usá el mismo mail con el que compraste.');
    const sh = hoja_(H.ARR), prev = leer_(H.ARR, RNC).v;
    const abiertos = {}; prev.forEach(r => { if (r[RC.ESTADO - 1] === RE.PEND) abiertos[r[RC.ORDEN - 1]] = r[RC.COD - 1]; });
    const ya = ords.map(o => abiertos[o.id]).filter(Boolean);
    nuevas = ords.filter(o => !abiertos[o.id]);
    cod = ya[0] || ('A-' + azar_(6));
    if (nuevas.length) {
      const ahora = Date.now(), ses = {}; sessions_().forEach(s => ses[s.id] = s);
      const filas = nuevas.map(o => {
        const r = leer_(H.ORD, ONC).v[o.fila - F0], compra = r[OC.APROBADA - 1] instanceof Date ? r[OC.APROBADA - 1] : r[OC.CREADA - 1];
        const ids = {}; inscriptosDeOrden_(o.id).filter(x => x.estado === IE.VAL).forEach(x => x.sessions.forEach(s => ids[s] = 1));
        const prox = Object.keys(ids).map(id => ses[id]).filter(s => s && s.inicio && s.inicio.getTime() > ahora).sort((a, b) => a.inicio - b.inicio)[0];
        const en10 = compra instanceof Date && ahora - compra.getTime() <= 10 * 86400000, en24 = !!prox && ahora <= limiteArrep_(prox.inicio);
        return [cod, new Date(ahora), o.id, o.nombre, o.mail, o.tel || '', o.detalle, o.total, compra instanceof Date ? compra : '', prox ? prox.inicio : '', en10 ? 'Sí' : 'No', en24 ? 'Sí' : 'No', motivo, RE.PEND, ''];
      });
      const f = ultimaFila_(sh, RC.COD) + 1; tamano_(sh, f + filas.length + 20, RNC);
      sh.getRange(f, 1, filas.length, RNC).setValues(filas);
      SpreadsheetApp.flush();
    }
  } finally { lock.releaseLock(); }
  if (nuevas.length) {
    const aj = ajustes_();
    try {
      enviarMail_(mail, 'Recibimos tu pedido de arrepentimiento · ' + cod, plantilla_(aj, 'BOTÓN DE ARREPENTIMIENTO',
        '<p style="margin:0 0 6px;font-size:20px"><b>Recibimos tu pedido</b></p><p style="margin:0">Tu código de trámite es <b style="font-size:18px">' + esc_(cod) + '</b>.</p>' +
        '<p>Compra' + (nuevas.length > 1 ? 's' : '') + ': ' + nuevas.map(o => esc_(o.id) + ' · ' + esc_(o.detalle)).join('<br>') + '</p>' +
        '<p>Si lo pediste hasta 10 días después de tu compra y hasta las 18 h del día anterior al encuentro, te devolvemos el dinero por el mismo medio con el que pagaste. Si ya pasó ese plazo, no perdés tu lugar: te lo bonificamos en la próxima edición. Te escribimos para coordinarlo.</p>' +
        '<p style="font-size:13px;color:#5D6673">Si no fuiste vos, respondé este mail y lo anulamos.</p>'));
    } catch (e) { }
    try {
      const para = String(aj.AVISO_VENTAS || '').split(/[,;\s]+/).filter(mailOk_);
      if (para.length) enviarMail_(para.join(','), 'Pedido de arrepentimiento ' + cod + ' · ' + nuevas[0].nombre, plantilla_(aj, 'ARREPENTIMIENTO A REVISAR',
        '<p><b>' + esc_(nuevas[0].nombre) + '</b> (' + esc_(mail) + ')</p><p>' + nuevas.map(o => esc_(o.id) + ' · ' + esc_(o.detalle) + ' · ' + plata_(o.total)).join('<br>') + '</p>' + (motivo ? '<p>Motivo: ' + esc_(motivo) + '</p>' : '') +
        '<p>Nada se devolvió ni se dio de baja solo. Revisalo en la consola' + (aj.SITIO ? ' (' + esc_(aj.SITIO) + '/consola.html)' : '') + ', pestaña Bajas.</p>'));
    } catch (e) { }
  }
  return { codigo: cod, cantidad: ords.length, repetido: !nuevas.length };
}
function arrepentimientos_() {
  return leer_(H.ARR, RNC).v.filter(r => r[RC.COD - 1]).reverse().map((r, i) => ({
    cod: r[RC.COD - 1], fecha: r[RC.FECHA - 1] instanceof Date ? r[RC.FECHA - 1].getTime() : null, orden: r[RC.ORDEN - 1], nombre: r[RC.NOMBRE - 1], mail: r[RC.MAIL - 1], tel: String(r[RC.TEL - 1] || ''),
    detalle: String(r[RC.DETALLE - 1] || ''), total: num_(r[RC.TOTAL - 1]), compra: r[RC.COMPRA - 1] instanceof Date ? r[RC.COMPRA - 1].getTime() : null, prox: r[RC.PROX - 1] instanceof Date ? r[RC.PROX - 1].getTime() : null,
    en10: r[RC.EN10 - 1] === 'Sí', en24: r[RC.EN24 - 1] === 'Sí', motivo: String(r[RC.MOTIVO - 1] || ''), estado: r[RC.ESTADO - 1] || RE.PEND, notas: String(r[RC.NOTAS - 1] || '') }));
}
function marcarArrep_(cod, orden, estado, nota) {
  if ([RE.PEND, RE.DEV, RE.BON].indexOf(estado) < 0) throw new Error('Estado inválido.');
  const sh = hoja_(H.ARR), v = leer_(H.ARR, RNC).v, i = v.findIndex(r => r[RC.COD - 1] === cod && r[RC.ORDEN - 1] === orden);
  if (i < 0) throw new Error('No encontré ese pedido.');
  sh.getRange(F0 + i, RC.ESTADO).setValue(estado);
  const n = limpiar_(nota, 300), viejas = String(v[i][RC.NOTAS - 1] || '');
  sh.getRange(F0 + i, RC.NOTAS).setValue((viejas ? viejas + ' · ' : '') + estado + ' ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + (n ? ': ' + n : ''));
  return cod + ' · ' + orden + ': ' + estado.toLowerCase() + '.';
}

function crearListas_(ss) {
  const sh = obtener_(ss, H.LIS);
  titulo_(sh, '📋 Listas por Session', 'Se arma sola con cada venta (o desde el menú). No la edites: los cambios se hacen en Inscriptos.', 6);
  cabecera_(sh, ['Session', 'Nombre', 'Mail', 'Teléfono', 'Compró', 'Orden'], [190, 190, 230, 120, 170, 95]);
}

function crearManuales_(ss) {
  const sh = obtener_(ss, H.MAN);
  titulo_(sh, '✍ Altas manuales', 'Para inscribir a alguien que pagó por transferencia, efectivo o es cortesía. Completá la fila, tildá "Procesar" y usá el menú 🎟 → Procesar altas manuales: le llega el mail como a cualquier comprador.', MNC);
  cabecera_(sh, ['Nombre y apellido', 'Mail', 'Teléfono', 'DNI', 'Qué compró (ID de A la venta)', 'Cobrado ($)', 'Medio', 'Notas', 'Procesar', 'Resultado (sistema)'],
    [180, 210, 120, 90, 170, 100, 170, 200, 75, 260]);
  const n = 60;
  sh.getRange(F0, MC.PROCESAR, n, 1).insertCheckboxes();
  sh.getRange(F0, MC.MEDIO, n, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(MEDIOS, true).build());
  sh.getRange(F0, MC.COBRADO, n, 1).setNumberFormat('$ #,##0');
  sh.getRange(F0, MC.RESULTADO, n, 1).setBackground(C.claro).setFontColor(C.gris);
  try { const ids = tiposTodos_().map(t => t.id); if (ids.length) sh.getRange(F0, MC.TIPO, n, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ids, true).build()); } catch (e) { }
}

function crearFacturar_(ss) {
  const sh = obtener_(ss, H.FAC);
  titulo_(sh, '🧮 Para facturar', 'Una fila por compra pagada con Mercado Pago. Cuando hagas la factura, tildá Facturada y anotá el número.', FNC);
  cabecera_(sh, ['Orden', 'Fecha', 'Condición IVA', 'Razón social', 'CUIT / DNI', 'Domicilio', 'Detalle', 'Total', 'Mail', 'MP pago', 'Facturada', 'Número', 'Notas'],
    [95, 110, 140, 180, 120, 200, 240, 100, 200, 110, 80, 110, 200]);
  const n = Math.max(sh.getMaxRows() - F0 + 1, 100);
  sh.getRange(F0, FC.TOTAL, n, 1).setNumberFormat('$ #,##0');
  sh.getRange(F0, FC.FECHA, n, 1).setNumberFormat('dd/mm/yyyy');
}

function crearPanel_(ss) {
  const sh = obtener_(ss, H.PANEL);
  sh.setHiddenGridlines(true);
  tamano_(sh, 40, 8);
  [24, 200, 120, 120, 120, 120, 140, 24].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
function crearAyuda_(ss) {
  const sh = obtener_(ss, H.AYUDA);
  sh.clear(); sh.setHiddenGridlines(true); sh.setColumnWidth(1, 24); sh.setColumnWidth(2, 760);
  const t = [
    ['EVENT SESSIONS · CÓMO USAR LA TICKETERA', 't'],
    ['Lo de todos los días', 'h'],
    ['• Las ventas entran solas: cuando alguien paga en Mercado Pago, la orden pasa a Aprobada, se crean sus filas en Inscriptos y le llega el mail de confirmación.', ''],
    ['• Mirá el Panel para ver cuántos lugares quedan en cada Session. Se actualiza con cada venta y cada 10 minutos.', ''],
    ['• Si alguien te paga por transferencia o le regalás un lugar: pestaña Altas manuales → completá la fila → tildá Procesar → menú 🎟 → Procesar altas manuales.', ''],
    ['• Para dar de baja a alguien: en Inscriptos cambiá Estado a "Anulada". Libera el lugar y deja de recibir los links. (Si hay que devolver plata, se hace desde Mercado Pago.)', ''],
    ['Antes de cada Session', 'h'],
    ['• Cargá el link de Meet en la consola web (sitio/consola.html) o en la pestaña Sessions. Apenas se carga, le llega a cada inscripto (si se carga en la planilla, en menos de 10 minutos). Quien se inscribe después lo recibe en el mail de confirmación.', ''],
    ['• El día anterior a las 19 h sale solo un recordatorio individual con el link (la hora se cambia en Ajustes). Si cambiás el link, se manda el nuevo a todos.', ''],
    ['• Si el día anterior el link todavía no está cargado, les llega un aviso a los mails de "Avisar cada venta".', ''],
    ['• Para mandarlo a mano en cualquier momento: menú 🎟 → Mandar el link de Meet de una Session ahora.', ''],
    ['• Después del encuentro: pegá el link del material (Drive) y usá menú 🎟 → Mandar el material de una Session.', ''],
    ['Transferencias', 'h'],
    ['• Quien elige transferencia ve un 10% de descuento, recibe los datos de la cuenta y su lugar queda reservado como "A validar". Les llega a ustedes un aviso por mail.', ''],
    ['• Cuando llega la plata y el comprobante, entrá a la consola → Transferencias a validar → Validar. Ahí recién se inscribe y le llega la confirmación con los links.', ''],
    ['• Si no paga, tocá Rechazar: se libera el lugar y le avisamos. Las reservas por transferencia no vencen solas.', ''],
    ['Precios y etapas', 'h'],
    ['• Cada cosa a la venta tiene 3 precios. Cuál se cobra depende de la fecha: etapa 1 hasta el día de Ajustes "Etapa 1: hasta", etapa 2 hasta "Etapa 2: hasta", y después etapa 3. El cambio es automático.', ''],
    ['• Cada Session suelta se vende hasta que empieza. El pase completo, hasta que empieza la primera. Para cortar antes, completá "Se vende hasta" o destildá Activo.', ''],
    ['• El cupo es por Session: un pase completo ocupa un lugar en las 4.', ''],
    ['Reglas para no romper nada', 'h'],
    ['• No borres columnas ni cambies los ID (S1, PASE…) una vez abierta la venta.', ''],
    ['• Primero se prueba con el Access Token de PRUEBA de Mercado Pago. Para vender de verdad: token de producción, destildar Modo prueba y tildar Venta abierta.', ''],
    ['• Si se actualiza el código: Implementar → Gestionar implementaciones → lápiz → Nueva versión. Nunca "Nueva implementación" (cambia la URL y el sitio deja de andar).', ''],
    ['• Google deja mandar unos 1.500 mails por día desde una cuenta Workspace. Alcanza de sobra.', ''],
    ['Versión ' + VERSION, 'v']
  ];
  t.forEach((x, i) => {
    const r = sh.getRange(i + 2, 2).setValue(x[0]).setWrap(true).setVerticalAlignment('middle');
    if (x[1] === 't') { r.setFontSize(16).setFontWeight('bold').setFontColor(C.lima).setBackground(C.negro); sh.setRowHeight(i + 2, 44); }
    else if (x[1] === 'h') { r.setFontSize(12).setFontWeight('bold').setFontColor(C.negro).setBackground(C.lima); sh.setRowHeight(i + 2, 28); }
    else if (x[1] === 'v') r.setFontColor(C.gris).setFontSize(9);
    else sh.setRowHeight(i + 2, 40);
  });
}

// ───────────────────────── LECTURA DE DATOS ─────────────────────────
function leer_(n, nc) {
  const sh = hoja_(n), last = sh.getLastRow();
  if (last < F0) return { sh: sh, v: [] };
  return { sh: sh, v: sh.getRange(F0, 1, last - F0 + 1, nc).getValues() };
}
function ultimaFila_(sh, col) {
  const last = sh.getLastRow(); if (last < F0) return F0 - 1;
  const v = sh.getRange(F0, col, last - F0 + 1, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (String(v[i][0]).trim()) return F0 + i;
  return F0 - 1;
}
function listaIds_(s) { return String(s || '').toUpperCase().split(/[\s,;·]+/).map(x => x.trim()).filter(Boolean); }

function sessions_() {
  return leer_(H.SES, SNC).v.map((r, i) => {
    const id = String(r[SC.ID - 1]).trim().toUpperCase(), dia = diaTxt_(r[SC.FECHA - 1]);
    let hora = r[SC.HORA - 1]; if (hora instanceof Date) hora = Utilities.formatDate(hora, TZ, 'HH:mm');
    hora = String(hora || '18:00').trim();
    return { fila: F0 + i, id: id, num: String(r[SC.NUM - 1] || '').trim(), nombre: String(r[SC.NOMBRE - 1] || '').trim(), bajada: String(r[SC.BAJADA - 1] || '').trim(),
      dia: dia, hora: hora, inicio: instante_(dia, hora), cupo: Math.max(0, Math.floor(num_(r[SC.CUPO - 1]))),
      meet: String(r[SC.MEET - 1] || '').trim(), material: String(r[SC.MATERIAL - 1] || '').trim(), rec1: r[SC.REC1 - 1], rec2: r[SC.REC2 - 1], linkEnv: String(r[SC.LINKENV - 1] || '') };
  }).filter(s => s.id && s.nombre);
}
function tiposTodos_() {
  return leer_(H.TIP, TNC).v.map(r => ({
    id: String(r[TC.ID - 1]).trim().toUpperCase(), nombre: String(r[TC.NOMBRE - 1] || '').trim(), desc: String(r[TC.DESC - 1] || '').trim(),
    incluye: listaIds_(r[TC.INCLUYE - 1]), precios: [r2_(num_(r[TC.P1 - 1])), r2_(num_(r[TC.P2 - 1])), r2_(num_(r[TC.P3 - 1]))],
    hasta: r[TC.HASTA - 1] instanceof Date ? r[TC.HASTA - 1] : null, activo: r[TC.ACTIVO - 1] === true, dest: r[TC.DEST - 1] === true
  })).filter(t => t.id && t.nombre);
}

/** Etapa de precios vigente: 0, 1 o 2. */
function etapa_(aj, ahora) {
  const fin = k => { const d = diaTxt_(aj[k]); return d ? instante_(d, '23:59').getTime() + 59999 : 0; };
  const f1 = fin('ETAPA1_HASTA'), f2 = fin('ETAPA2_HASTA');
  if (f1 && ahora <= f1) return 0;
  if (f2 && ahora <= f2) return 1;
  return 2;
}
function infoEtapas_(aj) {
  const d1 = diaTxt_(aj.ETAPA1_HASTA), d2 = diaTxt_(aj.ETAPA2_HASTA);
  return [{ nombre: String(aj.ETAPA1_NOMBRE || 'Etapa 1'), hasta: d1 ? fechaCorta_(d1) : '', fin: d1 ? instante_(d1, '23:59').getTime() + 59999 : null },
    { nombre: String(aj.ETAPA2_NOMBRE || 'Etapa 2'), hasta: d2 ? fechaCorta_(d2) : '', fin: d2 ? instante_(d2, '23:59').getTime() + 59999 : null },
    { nombre: String(aj.ETAPA3_NOMBRE || 'Etapa 3'), hasta: '', fin: null }];
}
/** Precio vigente: si la etapa no tiene precio, usa la anterior con precio. */
function precioEn_(t, e) { for (let k = e; k >= 0; k--) if (t.precios[k] > 0) return t.precios[k]; return 0; }

/**
 * Ocupación por Session: inscripciones válidas + reservas de órdenes pendientes vigentes.
 * Un pase ocupa un lugar en cada Session que incluye.
 */
function ocupacion_(excluir) {
  const ocup = {}, ahora = Date.now(), tipos = {};
  tiposTodos_().forEach(t => tipos[t.id] = t);
  const suma = (ids, campo, q) => ids.forEach(s => { ocup[s] = ocup[s] || { insc: 0, res: 0 }; ocup[s][campo] += q; });
  leer_(H.INS, INC).v.forEach(r => { if (r[IC.ESTADO - 1] === IE.VAL) suma(listaIds_(r[IC.SESSIONS - 1]), 'insc', 1); });
  leer_(H.ORD, ONC).v.forEach(r => {
    const est = r[OC.ESTADO - 1];
    if ((est !== EST.PEND && est !== EST.VALIDAR) || r[OC.ID - 1] === excluir) return;
    // Las transferencias reservan el lugar hasta que se validan o rechazan
    const vence = est === EST.VALIDAR ? Infinity : (r[OC.VENCE - 1] instanceof Date ? r[OC.VENCE - 1].getTime() : 0);
    if (vence < ahora) return;
    parseItems_(r[OC.ITEMS - 1]).forEach(it => { const t = tipos[it.t]; if (t) suma(t.incluye, 'res', it.q); });
  });
  return ocup;
}
function parseItems_(s) { return String(s || '').split(';').filter(Boolean).map(x => { const p = x.split(':'); return { t: p[0], q: Math.floor(num_(p[1])) }; }).filter(x => x.t && x.q > 0); }

/** Estado público de cada cosa a la venta. */
function disponibilidad_(aj, ahora, ocup) {
  const ses = {}; sessions_().forEach(s => ses[s.id] = s);
  ocup = ocup || ocupacion_();
  const e = etapa_(aj, ahora);
  return tiposTodos_().filter(t => t.activo).map(t => {
    const incl = t.incluye.map(id => ses[id]).filter(Boolean);
    const inicios = incl.map(s => s.inicio ? s.inicio.getTime() : 0).filter(Boolean);
    const hasta = t.hasta ? t.hasta.getTime() : (inicios.length ? Math.min.apply(null, inicios) : null);
    let libres = Infinity, sinReservas = Infinity;
    incl.forEach(s => { const o = ocup[s.id] || { insc: 0, res: 0 }; libres = Math.min(libres, s.cupo - o.insc - o.res); sinReservas = Math.min(sinReservas, s.cupo - o.insc); });
    if (!incl.length) libres = 0;
    let estado = 'venta';
    if (hasta && ahora > hasta) estado = 'finalizado';
    else if (libres <= 0) estado = sinReservas > 0 ? 'reservado' : 'agotado';
    const precio = precioEn_(t, e);
    if (!(precio > 0)) estado = 'oculto';
    const siguiente = e < 2 ? t.precios.slice(e + 1).find(p => p > precio) || 0 : 0;
    const sueltas = incl.length > 1 ? incl.reduce((a, s) => { const ts = tiposTodos_().find(x => x.activo && x.incluye.length === 1 && x.incluye[0] === s.id); return a + (ts ? precioEn_(ts, e) : 0); }, 0) : 0;
    return { id: t.id, nombre: t.nombre, desc: t.desc, incluye: incl.map(s => s.id), precio: precio, siguiente: siguiente, separado: sueltas > precio ? sueltas : 0,
      disp: estado === 'venta' ? Math.max(0, libres) : 0, pocos: estado === 'venta' && libres <= 5, estado: estado, hasta: hasta, destacado: t.dest };
  }).filter(t => t.estado !== 'oculto');
}

// ───────────────────────── API WEB ─────────────────────────
function salida_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.a) return salida_(Object.assign({ ok: true }, rutear_(p.a, p)));
    return HtmlService.createHtmlOutput('<p style="font-family:Arial">API de Event Sessions v' + VERSION + ' funcionando ✓</p>');
  } catch (err) { return salida_({ ok: false, error: mensaje_(err) }); }
}
function doPost(e) {
  const p = (e && e.parameter) || {};
  let body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { body = {}; }
  if (p.mp || body.type || body.topic || body.action) { // aviso de Mercado Pago
    try { webhookMP_(p, body); } catch (err) { console.error('webhook', err); }
    return ContentService.createTextOutput('ok');
  }
  try { return salida_(Object.assign({ ok: true }, rutear_(body.a, body))); }
  catch (err) { return salida_({ ok: false, error: mensaje_(err) }); }
}
function rutear_(a, p) {
  switch (a) {
    case 'evento': return apiEvento_();
    case 'orden': return apiCrearOrden_(p);
    case 'estado': return apiEstado_(p);
    case 'consola': return apiConsola_(p);
    case 'entrada': return apiEntrada_(p);
    case 'ingreso': return apiIngreso_(p);
    case 'arrepentimiento': return apiArrepentimiento_(p);
    case 'ping': return { version: VERSION, hora: Date.now() };
    default: throw new Error('Acción desconocida');
  }
}

function eventoPublico_(aj) {
  return { nombre: aj.EVENTO, por: aj.POR, bajada: aj.BAJADA, horario: aj.HORARIO, modalidad: aj.MODALIDAD, incluye: String(aj.INCLUYE || '').split(/\s*·\s*/).filter(Boolean),
    condiciones: condiciones_(aj), prueba: aj.PRUEBA === true, whatsapp: soloDig_(aj.WHATSAPP), instagram: String(aj.INSTAGRAM || '').replace(/^@/, '') };
}
function apiEvento_() {
  const cache = CacheService.getScriptCache(), c = cache.get('evento');
  if (c) return JSON.parse(c);
  const aj = ajustes_(), ahora = Date.now(), e = etapa_(aj, ahora), et = infoEtapas_(aj);
  const ocup = ocupacion_();
  const res = {
    evento: eventoPublico_(aj), abierta: aj.VENTA_ABIERTA === true, maxCompra: aj.MAX_COMPRA, pideFactura: aj.PIDE_FACTURA === true, condIva: COND_IVA,
    etapa: { actual: e, nombre: et[e].nombre, fin: et[e].fin, siguiente: e < 2 ? et[e + 1].nombre : '' }, etapas: et.map(x => ({ nombre: x.nombre, hasta: x.hasta })),
    sessions: sessions_().map(s => { const o = ocup[s.id] || { insc: 0, res: 0 }; return { id: s.id, num: s.num, nombre: s.nombre, bajada: s.bajada, dia: s.dia, fecha: fechaLarga_(s.dia), corta: fechaCorta_(s.dia), hora: s.hora,
      inicio: s.inicio ? s.inicio.getTime() : null, pasada: s.inicio ? ahora > s.inicio.getTime() : false, quedan: Math.max(0, s.cupo - o.insc - o.res) }; }),
    tipos: disponibilidad_(aj, ahora, ocup), hora: ahora, transferencia: transfOn_(aj) ? { desc: transfDesc_(aj) } : null, mp: !!props_().getProperty('MP_TOKEN')
  };
  try { cache.put('evento', JSON.stringify(res), 30); } catch (x) { }
  return res;
}
function borrarCacheEvento_() { try { CacheService.getScriptCache().remove('evento'); } catch (e) { } }

function apiCrearOrden_(p) {
  const aj = ajustes_();
  if (aj.VENTA_ABIERTA !== true) throw new Error('La inscripción todavía no está abierta.');
  if (!aj.SITIO || !aj.API) throw new Error('La venta todavía no está configurada (falta el link del sitio).');
  const nombre = limpiar_(p.nombre, 80), mail = limpiar_(p.mail, 120).toLowerCase(), dni = soloDig_(p.dni).slice(0, 11), tel = limpiar_(p.tel, 30);
  if (nombre.length < 3 || nombre.indexOf(' ') < 0) throw new Error('Completá tu nombre y apellido.');
  if (!mailOk_(mail)) throw new Error('Revisá tu mail: ahí te llega la confirmación y el link de cada encuentro.');
  if (soloDig_(tel).length < 8) throw new Error('Completá tu WhatsApp (con código de área).');
  if (p.acepta !== true && p.acepta !== 'true') throw new Error('Tenés que aceptar las condiciones.');
  let items = (Array.isArray(p.items) ? p.items : []).map(x => ({ t: String(x.t || '').toUpperCase(), q: Math.floor(num_(x.q)) })).filter(x => x.t && x.q > 0);
  const unidos = {}; items.forEach(x => unidos[x.t] = (unidos[x.t] || 0) + x.q); items = Object.keys(unidos).map(t => ({ t: t, q: unidos[t] }));
  const cant = items.reduce((a, x) => a + x.q, 0);
  if (!cant) throw new Error('Elegí al menos un encuentro.');
  if (cant > aj.MAX_COMPRA) throw new Error('Máximo ' + aj.MAX_COMPRA + ' inscripciones por compra.');
  // Asistentes: uno por inscripción. El primero puede ser quien compra.
  const asist = (Array.isArray(p.asistentes) ? p.asistentes : []).map(a => ({ n: limpiar_(a.n, 80), m: limpiar_(a.m, 120).toLowerCase(), t: String(a.t || '').toUpperCase() }));
  if (asist.length !== cant || asist.some(a => a.n.length < 3 || !mailOk_(a.m))) throw new Error('Completá nombre y mail de cada persona que va a participar.');
  const porTipo = {}; asist.forEach(a => porTipo[a.t] = (porTipo[a.t] || 0) + 1);
  if (items.some(x => porTipo[x.t] !== x.q)) throw new Error('Las personas no coinciden con lo elegido. Recargá la página.');
  // Una misma persona no puede tener dos veces la misma Session en la compra
  const tiposT = {}; tiposTodos_().forEach(t => tiposT[t.id] = t);
  if (items.some(x => !tiposT[x.t])) throw new Error('Eso ya no está a la venta. Recargá la página.');
  const visto = {};
  asist.forEach(a => tiposT[a.t].incluye.forEach(s => { const k = a.m + '|' + s; if (visto[k]) throw new Error(a.n + ' tiene dos veces el mismo encuentro en esta compra. Revisá lo elegido.'); visto[k] = 1; }));
  // Facturación (opcional según Ajustes)
  let fac = { iva: '', razon: '', doc: '', domicilio: '' };
  if (aj.PIDE_FACTURA === true) {
    const f = p.facturacion || {};
    fac = { iva: String(f.iva || 'Consumidor Final'), razon: limpiar_(f.razon, 120) || nombre, doc: soloDig_(f.doc || dni), domicilio: limpiar_(f.domicilio, 160) };
    if (COND_IVA.indexOf(fac.iva) < 0) throw new Error('Elegí la condición frente al IVA.');
    if (fac.iva === 'Consumidor Final') { if (fac.doc && !(cuitOk_(fac.doc) || /^\d{7,8}$/.test(fac.doc))) throw new Error('Revisá el DNI o CUIL para la factura.'); }
    else { if (!cuitOk_(fac.doc)) throw new Error('Revisá el CUIT para la factura: no es válido.'); if (fac.razon.length < 3) throw new Error('Completá la razón social.'); }
  }
  const transf = p.medio === 'transferencia';
  if (transf && !transfOn_(aj)) throw new Error('El pago por transferencia no está disponible. Elegí Mercado Pago.');
  const token = props_().getProperty('MP_TOKEN');
  if (!transf && !token) throw new Error('La venta todavía no está configurada. Probá más tarde.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('Hay mucha gente inscribiéndose en este momento. Probá de nuevo en unos segundos.');
  let orden = null;
  try {
    const ahora = Date.now(), ocup = ocupacion_(), mapa = {};
    disponibilidad_(aj, ahora, ocup).forEach(t => mapa[t.id] = t);
    // Cupo por Session teniendo en cuenta todo lo de esta compra junto
    const pedido = {}; items.forEach(x => tiposT[x.t].incluye.forEach(s => pedido[s] = (pedido[s] || 0) + x.q));
    const ses = {}; sessions_().forEach(s => ses[s.id] = s);
    Object.keys(pedido).forEach(s => {
      const o = ocup[s] || { insc: 0, res: 0 }, libres = ses[s] ? ses[s].cupo - o.insc - o.res : 0;
      if (pedido[s] > libres) throw new Error((ses[s] ? ses[s].num + ' ' + ses[s].nombre : s) + ': ' + (libres > 0 ? 'quedan solo ' + libres + ' lugar' + (libres > 1 ? 'es' : '') + '.' : 'no quedan lugares' + ((ses[s] && ses[s].cupo - o.insc > 0) ? ' por ahora (puede liberarse en unos minutos).' : '.')));
    });
    const abiertas = leer_(H.ORD, ONC).v.filter(r => String(r[OC.MAIL - 1]).toLowerCase() === mail && (r[OC.ESTADO - 1] === EST.VALIDAR || (r[OC.ESTADO - 1] === EST.PEND && r[OC.VENCE - 1] instanceof Date && r[OC.VENCE - 1].getTime() > ahora))).length;
    if (abiertas >= 2) throw new Error('Ya tenés compras sin terminar. Terminá la anterior o escribinos.');
    const det = items.map(x => {
      const t = mapa[x.t];
      if (!t || t.estado === 'finalizado') throw new Error((tiposT[x.t] || {}).nombre + ': ya no está a la venta.');
      if (t.estado === 'agotado') throw new Error(t.nombre + ': agotado.');
      x.precio = t.precio; x.nombre = t.nombre; return x.q + ' x ' + t.nombre;
    }).join(', ');
    const lista = r2_(items.reduce((a, x) => a + x.precio * x.q, 0));
    if (lista <= 0) throw new Error('El precio todavía no está cargado. Probá más tarde.');
    const total = transf ? Math.round(lista * (1 - transfDesc_(aj) / 100)) : lista;
    const e = etapa_(aj, ahora), etNom = infoEtapas_(aj)[e].nombre;
    const vence = new Date(ahora + aj.RESERVA_MIN * 60000), id = (transf ? 'T-' : 'O-') + azar_(8), clave = azar_(16);
    const sh = hoja_(H.ORD), fila = ultimaFila_(sh, OC.ID) + 1; tamano_(sh, fila + 20, ONC);
    sh.getRange(fila, 1, 1, ONC).setValues([[id, new Date(ahora), transf ? EST.VALIDAR : EST.PEND, nombre, mail, dni, tel, det + (transf ? ' (transferencia −' + transfDesc_(aj) + '% sobre ' + plata_(lista) + ')' : ''), items.map(x => x.t + ':' + x.q).join(';'), JSON.stringify(asist),
      total, etNom, transf ? '' : vence, '', '', '', '', clave, fac.iva, fac.razon, fac.doc ? cuitFmt_(fac.doc) : '', fac.domicilio, transf ? 'Pago por transferencia: esperando el comprobante' : '']]);
    orden = { id: id, clave: clave, total: total, items: items, nombre: nombre, mail: mail, vence: vence };
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  borrarCacheEvento_();
  if (transf) {
    try { mailTransferencia_(orden.id); } catch (err) { console.error('mail transf', err); }
    try { mailAvisoTransferencia_(orden.id); } catch (err) { console.error('aviso transf', err); }
    try { actualizarTodo_(); } catch (err) { }
    return { orden: orden.id, clave: orden.clave, total: orden.total, transferencia: true };
  }
  let pref;
  try { pref = crearPreferencia_(orden, aj, token); }
  catch (err) {
    marcarOrden_(orden.id, { estado: EST.VENC, notas: 'No se pudo crear el cobro en Mercado Pago: ' + mensaje_(err) });
    throw new Error('No pudimos conectar con Mercado Pago. Probá de nuevo en un momento.');
  }
  marcarOrden_(orden.id, { pref: pref.id });
  return { orden: orden.id, clave: orden.clave, total: orden.total, vence: orden.vence.getTime(), pagar: pref.url };
}

/**
 * Cobro con la API de Orders de Mercado Pago (Checkout Pro).
 * Devuelve el id de la order (ORD… / ORDTST… en prueba) y el link de pago (checkout_url).
 */
function crearPreferencia_(orden, aj, token) {
  const volver = aj.SITIO + '/orden.html?o=' + encodeURIComponent(orden.id) + '&k=' + encodeURIComponent(orden.clave) + '&mp=1';
  const items = orden.items.map(x => ({ external_code: x.t, title: (x.nombre + ' · ' + aj.EVENTO).slice(0, 120), quantity: x.q, unit_price: monto2_(x.precio) }));
  const total = orden.items.reduce((a, x) => a + Math.round(num_(x.precio) * 100) * x.q, 0) / 100;
  const nom = String(orden.nombre || '').trim().split(/\s+/);
  const minutos = Math.max(5, Math.round((orden.vence.getTime() - Date.now()) / 60000));
  const body = {
    type: 'online', processing_mode: 'manual', capture_mode: 'automatic_async',
    external_reference: orden.id, total_amount: monto2_(total), description: (aj.EVENTO + ' · ' + orden.id).slice(0, 120),
    expiration_time: 'PT' + minutos + 'M',
    payer: { email: orden.mail, first_name: nom[0] || '', last_name: nom.slice(1).join(' ') },
    items: items,
    config: {
      statement_descriptor: String(aj.MP_DESCRIPTOR || 'EVENTSESSIONS').slice(0, 22),
      online: { success_url: volver, failure_url: volver, pending_url: volver, auto_return: 'approved' }
    }
  };
  const pedir = b => UrlFetchApp.fetch('https://api.mercadopago.com/v1/orders', {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(b), muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, 'X-Idempotency-Key': orden.id + '-' + Utilities.getUuid().slice(0, 8) }
  });
  let r = pedir(body), code = r.getResponseCode(), j = JSON.parse(r.getContentText() || '{}');
  if (code === 400 && /expiration/i.test(r.getContentText())) { delete body.expiration_time; r = pedir(body); code = r.getResponseCode(); j = JSON.parse(r.getContentText() || '{}'); }
  if (code >= 300 || !j.id || !j.checkout_url) throw new Error('MP ' + code + ': ' + (j.message || j.error || r.getContentText().slice(0, 300)));
  props_().setProperty('MP_PRUEBA', /^ORDTST/.test(j.id) ? '1' : (props_().getProperty('MP_PRUEBA') || '0'));
  return { id: j.id, url: j.checkout_url };
}
function monto2_(n) { return (Math.round(num_(n) * 100) / 100).toFixed(2); }

function marcarOrden_(id, cambios) {
  const { sh, v } = leer_(H.ORD, ONC), i = v.findIndex(r => r[OC.ID - 1] === id);
  if (i < 0) return;
  const f = F0 + i;
  if (cambios.estado) sh.getRange(f, OC.ESTADO).setValue(cambios.estado);
  if (cambios.pref) sh.getRange(f, OC.MP_PREF).setValue(cambios.pref);
  if (cambios.notas) sh.getRange(f, OC.NOTAS).setValue((v[i][OC.NOTAS - 1] ? v[i][OC.NOTAS - 1] + ' · ' : '') + cambios.notas);
}
function buscarOrden_(id) {
  const { v } = leer_(H.ORD, ONC), i = v.findIndex(r => r[OC.ID - 1] === id);
  if (i < 0) return null;
  const r = v[i];
  let asist = []; try { asist = JSON.parse(r[OC.ASIST - 1] || '[]'); } catch (e) { }
  return { fila: F0 + i, id: r[OC.ID - 1], estado: r[OC.ESTADO - 1], nombre: r[OC.NOMBRE - 1], mail: String(r[OC.MAIL - 1]).toLowerCase(), dni: r[OC.DNI - 1], tel: r[OC.TEL - 1],
    detalle: r[OC.DETALLE - 1], items: parseItems_(r[OC.ITEMS - 1]), asist: asist, total: num_(r[OC.TOTAL - 1]), etapa: r[OC.ETAPA - 1],
    vence: r[OC.VENCE - 1] instanceof Date ? r[OC.VENCE - 1] : null, clave: String(r[OC.CLAVE - 1]), iva: r[OC.IVA - 1], razon: r[OC.RAZON - 1], doc: r[OC.DOC - 1],
    domicilio: r[OC.DOMICILIO - 1], notas: r[OC.NOTAS - 1], mpId: String(r[OC.MP_PREF - 1] || '') };
}
function inscriptosDeOrden_(id) {
  return leer_(H.INS, INC).v.filter(r => r[IC.ORDEN - 1] === id).map(filaIns_);
}
function filaIns_(r) {
  return { cod: r[IC.COD - 1], orden: r[IC.ORDEN - 1], tipoId: r[IC.TIPO_ID - 1], tipo: r[IC.TIPO - 1], sessions: listaIds_(r[IC.SESSIONS - 1]), nombre: r[IC.NOMBRE - 1],
    mail: String(r[IC.MAIL - 1]).toLowerCase(), tel: r[IC.TEL - 1], precio: num_(r[IC.PRECIO - 1]), estado: r[IC.ESTADO - 1] };
}

// ── Estado de una compra (página orden.html, también al volver de Mercado Pago) ──
function apiEstado_(p) {
  const id = String(p.o || ''), clave = String(p.k || '');
  let o = buscarOrden_(id);
  if (!o || o.clave !== clave) throw new Error('No encontramos esa compra. Revisá el link.');
  if ((o.estado === EST.PEND || o.estado === EST.VENC) && p.pago && /^\d+$/.test(String(p.pago))) {
    try { procesarPagoId_(String(p.pago)); } catch (err) { console.error(err); }
    o = buscarOrden_(id);
  }
  if ((o.estado === EST.PEND || o.estado === EST.VENC) && p.revisar && props_().getProperty('MP_TOKEN')) {
    try { revisarOrden_(o); } catch (err) { console.error(err); }
    o = buscarOrden_(id);
  }
  const aj = ajustes_(), ses = {}; sessions_().forEach(s => ses[s.id] = s);
  const res = { orden: o.id, estado: o.estado, total: o.total, detalle: o.detalle, nombre: o.nombre, mail: o.mail, vence: o.vence ? o.vence.getTime() : null,
    evento: eventoPublico_(aj), inscriptos: [] };
  if (o.estado === EST.VALIDAR) res.transferencia = datosTransf_(aj, o);
  if (EST_PAGADAS.indexOf(o.estado) >= 0) {
    res.inscriptos = inscriptosDeOrden_(o.id).filter(x => x.estado === IE.VAL).map(x => ({ nombre: x.nombre, mail: x.mail, tipo: x.tipo,
      sessions: x.sessions.map(id => ses[id]).filter(Boolean).map(s => ({ num: s.num, nombre: s.nombre, bajada: s.bajada, fecha: fechaLarga_(s.dia), corta: fechaCorta_(s.dia), hora: s.hora, inicio: s.inicio ? s.inicio.getTime() : null })) }));
  }
  return res;
}

// ───────────────────────── MERCADO PAGO ─────────────────────────
function mpGet_(path) {
  const token = props_().getProperty('MP_TOKEN');
  if (!token) throw new Error('Falta configurar Mercado Pago.');
  const r = UrlFetchApp.fetch('https://api.mercadopago.com' + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  const code = r.getResponseCode();
  if (code === 404) return null;
  if (code >= 300) throw new Error('MP ' + code + ': ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText());
}
function webhookMP_(p, body) {
  const tipo = String(body.type || body.topic || p.type || p.topic || '');
  const id = String((body.data && body.data.id) || p['data.id'] || (tipo === 'payment' ? (p.id || body.id || '') : '') || '');
  if (tipo === 'order' && /^ORD[A-Z0-9]+$/i.test(id)) { const ord = mpGet_('/v1/orders/' + encodeURIComponent(id)); if (ord) procesarOrdenMP_(ord); return; }
  if (/payment/.test(tipo) && /^\d+$/.test(id)) { procesarPagoId_(id); return; }
  if (p.o) { const o = buscarOrden_(String(p.o)); if (o && (o.estado === EST.PEND || o.estado === EST.VENC)) revisarOrden_(o); }
}
function revisarOrden_(o) {
  if (/^ORD/.test(o.mpId || '')) { const ord = mpGet_('/v1/orders/' + encodeURIComponent(o.mpId)); return ord ? procesarOrdenMP_(ord) : null; }
  const j = mpGet_('/v1/payments/search?sort=date_created&criteria=desc&external_reference=' + encodeURIComponent(o.id));
  const res = Array.isArray(j) ? j : ((j && j.results) || []);
  const aprob = res.find(x => x.status === 'approved');
  if (aprob) return procesarPago_(aprob);
  return res[0] ? procesarPago_(res[0]) : null;
}
/** Traduce una order de la API de Orders al formato de pago que entiende procesarPago_. */
function procesarOrdenMP_(ord) {
  const pagos = (ord.transactions && ord.transactions.payments) || [];
  const ok = pagos.filter(x => x.status === 'processed');
  const st = String(ord.status || '');
  const estado = st === 'processed' ? 'approved' : st === 'canceled' ? 'cancelled' : st === 'failed' ? 'rejected' : /refunded|charged_back|expired/.test(st) ? st : 'pending';
  const pagado = ord.total_paid_amount != null && ord.total_paid_amount !== '' ? num_(ord.total_paid_amount) : ok.reduce((a, x) => a + num_(x.paid_amount || x.amount), 0);
  return procesarPago_({ id: (ok[0] && ok[0].id) || ord.id, external_reference: ord.external_reference, status: estado, status_detail: ord.status_detail || '',
    transaction_amount: pagado, currency_id: ord.currency || 'ARS', date_approved: st === 'processed' ? (ord.last_updated_date || null) : null, orden_mp: ord.id });
}
function procesarPagoId_(pagoId) { const pago = mpGet_('/v1/payments/' + pagoId); return pago ? procesarPago_(pago) : null; }

/**
 * Corazón del sistema. Idempotente: se puede llamar mil veces con el mismo pago.
 * Solo inscribe si el pago está aprobado, es de una orden nuestra, en pesos y por el monto correcto.
 */
function procesarPago_(pago) {
  const ref = String(pago.external_reference || '');
  if (!/^O-[A-Z0-9]{8}$/.test(ref)) return null;
  const lock = LockService.getScriptLock(); lock.waitLock(28000);
  let emitida = false;
  try {
    const o = buscarOrden_(ref);
    if (!o) return null;
    const sh = hoja_(H.ORD), f = o.fila, estado = String(pago.status || ''), monto = num_(pago.transaction_amount);
    sh.getRange(f, OC.MP_ESTADO).setValue(estado + (pago.status_detail ? ' (' + pago.status_detail + ')' : ''));
    if (EST_PAGADAS.indexOf(o.estado) >= 0 || o.estado === EST.ANUL) {
      if (/refunded|charged_back|cancelled/.test(estado)) sh.getRange(f, OC.NOTAS).setValue((o.notas ? o.notas + ' · ' : '') + '⚠ MP informa pago ' + estado + '. Si corresponde, anulá a los inscriptos.');
      return o.estado;
    }
    if (estado === 'approved') {
      const problemas = [];
      if (String(pago.currency_id || 'ARS') !== 'ARS') problemas.push('moneda ' + pago.currency_id);
      if (monto + 0.5 < o.total) problemas.push('pagó ' + plata_(monto) + ' y el total es ' + plata_(o.total));
      if (o.estado === EST.VENC) problemas.push('pagó después de vencida la reserva (revisá el cupo)');
      sh.getRange(f, OC.MP_PAGO).setValue(String(pago.id));
      if (monto + 0.5 < o.total) {
        sh.getRange(f, OC.ESTADO).setValue(EST.REVISAR);
        sh.getRange(f, OC.NOTAS).setValue((o.notas ? o.notas + ' · ' : '') + '⚠ ' + problemas.join(' · ') + '. NO se inscribió a nadie.');
        return EST.REVISAR;
      }
      emitirInscriptos_(o, 'Mercado Pago');
      sh.getRange(f, OC.ESTADO).setValue(problemas.length ? EST.REVISAR : EST.APROB);
      sh.getRange(f, OC.APROBADA).setValue(pago.date_approved ? new Date(pago.date_approved) : new Date());
      if (problemas.length) sh.getRange(f, OC.NOTAS).setValue((o.notas ? o.notas + ' · ' : '') + '⚠ ' + problemas.join(' · ') + '. Igual se inscribió.');
      agregarFacturar_(o, pago);
      emitida = true;
    }
    // Rechazado: no cerramos la orden; puede reintentar con otra tarjeta hasta que vence la reserva.
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  if (emitida) {
    borrarCacheEvento_();
    try { actualizarTodo_(); } catch (e) { console.error(e); }
    try { enviarMailsOrden_(ref); } catch (err) { console.error('mail', err); }
    try { mailAvisoVenta_(ref); } catch (err) { console.error('aviso venta', err); }
  }
  return emitida ? EST.APROB : null;
}
function agregarFacturar_(o, pago) {
  const sh = hoja_(H.FAC), { v } = leer_(H.FAC, FNC);
  if (v.some(r => r[FC.ORDEN - 1] === o.id)) return;
  const f = ultimaFila_(sh, FC.ORDEN) + 1; tamano_(sh, f + 20, FNC);
  sh.getRange(f, 1, 1, FC.MP_PAGO).setValues([[o.id, pago.date_approved ? new Date(pago.date_approved) : new Date(), o.iva || 'Consumidor Final', o.razon || o.nombre, o.doc || o.dni || '', o.domicilio || '',
    o.detalle || '', num_(pago.transaction_amount) || o.total, o.mail, String(pago.id)]]);
  sh.getRange(f, FC.FACTURADA).insertCheckboxes().setValue(false);
}

/** Crea las filas de Inscriptos de una orden (si ya existen, no hace nada). */
function emitirInscriptos_(o, origen) {
  const sh = hoja_(H.INS), ya = inscriptosDeOrden_(o.id);
  if (ya.length) return ya.length;
  const tipos = {}; tiposTodos_().forEach(t => tipos[t.id] = t);
  const existentes = {}; leer_(H.INS, INC).v.forEach(r => existentes[r[IC.COD - 1]] = 1);
  const nuevoCod = () => { let c; do { c = 'ES-' + azar_(6); } while (existentes[c]); existentes[c] = 1; return c; };
  const asist = (o.asist || []).slice(), filas = [], ahora = new Date();
  o.items.forEach(it => {
    const t = tipos[it.t] || { nombre: it.t, incluye: [] };
    for (let k = 0; k < it.q; k++) {
      const idx = asist.findIndex(a => a.t === it.t), a = idx >= 0 ? asist.splice(idx, 1)[0] : null;
      filas.push([nuevoCod(), o.id, it.t, t.nombre, t.incluye.join(','), a ? a.n : o.nombre, a ? a.m : o.mail, (!a || a.m === o.mail) ? o.tel : '', (!a || a.m === o.mail) ? o.dni : '',
        it.precioU != null ? it.precioU : precioUnit_(o, it, t), origen, IE.VAL, ahora, '']);
    }
  });
  if (!filas.length) return 0;
  const desde = ultimaFila_(sh, IC.COD) + 1;
  tamano_(sh, desde + filas.length + 20, INC);
  sh.getRange(desde, 1, filas.length, INC).setValues(filas);
  return filas.length;
}
/** Precio unitario cobrado: se reparte el total de la orden según los precios de la etapa en que se compró. */
function precioUnit_(o, it, t) {
  if (o.items.length === 1) return r2_(o.total / Math.max(1, it.q));
  const aj = ajustes_(), et = infoEtapas_(aj).findIndex(x => x.nombre === o.etapa), e = et >= 0 ? et : etapa_(aj, Date.now());
  const tipos = {}; tiposTodos_().forEach(x => tipos[x.id] = x);
  const lista = o.items.reduce((a, x) => a + x.q * (tipos[x.t] ? precioEn_(tipos[x.t], e) : 0), 0);
  return r2_(precioEn_(t, e) * (lista > 0 && o.total > 0 ? o.total / lista : 1));
}

// ───────────────────────── TRANSFERENCIAS ─────────────────────────
function transfOn_(aj) { return aj.TRANSF_ON === true && !!(String(aj.TRANSF_ALIAS || '').trim() || soloDig_(aj.TRANSF_CBU).length >= 22); }
function transfDesc_(aj) { return Math.max(0, Math.min(50, num_(aj.TRANSF_DESC))); }
/** Precio de lista de una orden por transferencia (queda anotado en el detalle; en órdenes viejas se recalcula). */
function listaTransf_(o, d) {
  const m = String(o.detalle || '').match(/sobre \$\s?([\d.]+)/);
  if (m) return Number(m[1].replace(/\./g, ''));
  return d > 0 && d < 100 ? Math.round(o.total / (1 - d / 100)) : o.total;
}
/** A dónde mandan el comprobante: WhatsApp y/o mail, lo que esté cargado. Sin ninguno, el WhatsApp de consultas o el mail de respuestas. */
function destComprobante_(aj) {
  const viejo = String(aj.TRANSF_COMPROBANTE || '').trim();
  let wa = /@/.test(viejo) ? '' : soloDig_(viejo), mail = String(aj.TRANSF_COMP_MAIL || '').trim();
  if (!mail && /@/.test(viejo)) mail = viejo;
  if (mail && !mailOk_(mail)) mail = '';
  if (!wa && !mail) { wa = soloDig_(aj.WHATSAPP); if (!wa && mailOk_(aj.RESPONDER_A)) mail = aj.RESPONDER_A; }
  return { wa: wa, mail: mail };
}
function datosTransf_(aj, o) {
  const dc = destComprobante_(aj);
  return { alias: String(aj.TRANSF_ALIAS || '').trim(), cbu: soloDig_(aj.TRANSF_CBU), titular: String(aj.TRANSF_TITULAR || '').trim(), banco: String(aj.TRANSF_BANCO || '').trim(),
    total: o.total, desc: transfDesc_(aj), lista: listaTransf_(o, transfDesc_(aj)), whatsapp: dc.wa, mail: dc.mail,
    asunto: 'Comprobante de transferencia · Orden ' + o.id,
    mensaje: 'Hola! Te mando el comprobante de mi transferencia para Event Sessions. Orden ' + o.id + ' · ' + o.nombre + ' · ' + plata_(o.total) + '. (Adjunto la captura)' };
}
/** Botones para mandar el comprobante, con el texto ya escrito. El link no puede adjuntar la captura: se aclara. */
function envioComprobante_(d) {
  const b = (txt, url, prim) => '<a href="' + esc_(url) + '" style="display:inline-block;margin:6px 8px 6px 0;padding:12px 18px;border-radius:30px;font-weight:bold;text-decoration:none;' + (prim ? 'background:#D4F53C;color:#0B0F13' : 'border:1px solid #0B0F13;color:#0B0F13') + '">' + txt + '</a>';
  if (!d.whatsapp && !d.mail) return '<p>Respondé este mail con la captura del comprobante.</p>';
  return '<p style="margin:16px 0 4px"><b>Mandanos el comprobante</b></p>' +
    (d.whatsapp ? b('Mandar por WhatsApp', 'https://wa.me/' + d.whatsapp + '?text=' + encodeURIComponent(d.mensaje), true) : '') +
    (d.mail ? b('Mandar por mail', 'mailto:' + d.mail + '?subject=' + encodeURIComponent(d.asunto) + '&body=' + encodeURIComponent(d.mensaje), !d.whatsapp) : '') +
    '<p style="margin:6px 0 0;font-size:13px;color:#5D6673">El mensaje ya va escrito con tu número de orden. <b>Adjuntá la captura del comprobante</b> antes de enviarlo.' +
    (d.whatsapp ? '<br>WhatsApp: +' + esc_(d.whatsapp) : '') + (d.mail ? '<br>Mail: ' + esc_(d.mail) : '') + (d.mail ? '<br>También podés responder este mail con la captura.' : '') + '</p>';
}
function cajaTransf_(d) {
  const fila = (k, v) => v ? '<tr><td style="padding:6px 0;color:#5D6673;font-size:13px;width:90px">' + k + '</td><td style="padding:6px 0;font-weight:bold;font-size:15px">' + esc_(v) + '</td></tr>' : '';
  return '<div style="background:#F4F6F1;border-radius:12px;padding:16px 18px;margin:14px 0"><table style="width:100%;border-collapse:collapse">' +
    (d.lista > d.total ? fila('Precio de lista', plata_(d.lista)) + fila(d.desc + '% off', '−' + plata_(d.lista - d.total)) : '') + fila(d.lista > d.total ? 'Total a transferir' : 'Total', plata_(d.total)) + fila('Alias', d.alias) + fila('CBU/CVU', d.cbu) + fila('Titular', d.titular) + fila('Banco', d.banco) + '</table></div>';
}
function mailTransferencia_(id) {
  const o = buscarOrden_(id), aj = ajustes_(), d = datosTransf_(aj, o);
  const envio = envioComprobante_(d);
  const c = '<p style="margin:0 0 6px;font-size:20px"><b>¡Tu lugar está reservado, ' + esc_(String(o.nombre).split(' ')[0]) + '!</b></p>' +
    '<p style="margin:0">Para terminar la inscripción, transferí <b>' + plata_(o.total) + '</b> a esta cuenta. ' + (d.lista > d.total ? 'Ya tiene aplicado el ' + d.desc + '% off por transferencia: ahorrás <b>' + plata_(d.lista - d.total) + '</b>.' : '') + '</p>' + cajaTransf_(d) +
    '<p style="margin:0">Después mandanos el comprobante. Cuando lo validemos te llega la confirmación con tus encuentros y los links de Meet.</p>' + envio + politicaMail_(aj) +
    '<p style="margin:16px 0 0;font-size:13px;color:#5D6673">Orden ' + esc_(o.id) + ' · ' + esc_(o.detalle) + '</p>' + (linkOrden_(aj, o) ? '<p style="font-size:13px"><a href="' + esc_(linkOrden_(aj, o)) + '" style="color:#3E5A00">Ver los datos de nuevo</a></p>' : '');
  enviarMail_(o.mail, 'Reservamos tu lugar · falta la transferencia · ' + aj.EVENTO, plantilla_(aj, 'PAGO POR TRANSFERENCIA', c));
}
function mailAvisoTransferencia_(id) {
  const aj = ajustes_(), para = String(aj.AVISO_VENTAS || '').split(/[,;\s]+/).filter(mailOk_); if (!para.length) return;
  const o = buscarOrden_(id);
  enviarMail_(para.join(','), 'Transferencia a validar · ' + o.nombre + ' · ' + plata_(o.total), plantilla_(aj, 'TRANSFERENCIA A VALIDAR',
    '<p><b>' + esc_(o.nombre) + '</b> (' + esc_(o.mail) + ' · ' + esc_(o.tel || '') + ')</p><p>' + esc_(o.detalle) + ' · <b>' + plata_(o.total) + '</b></p><p>Cuando llegue la plata, validala desde la consola' + (aj.SITIO ? ' (' + esc_(aj.SITIO) + '/consola.html)' : '') + ' y le llega la confirmación con los links.</p>'));
}
/** Valida una transferencia: inscribe, pasa a Para facturar y manda la confirmación (con los links ya cargados). */
function validarTransferencia_(id, nota) {
  const lock = LockService.getScriptLock(); lock.waitLock(28000);
  let o;
  try {
    o = buscarOrden_(id);
    if (!o || !/^T-/.test(o.id)) throw new Error('No encontré esa transferencia.');
    if (o.estado !== EST.VALIDAR) throw new Error('Esa transferencia ya está ' + String(o.estado).toLowerCase() + '.');
    const sh = hoja_(H.ORD);
    emitirInscriptos_(o, 'Transferencia');
    sh.getRange(o.fila, OC.ESTADO).setValue(EST.APROB);
    sh.getRange(o.fila, OC.APROBADA).setValue(new Date());
    sh.getRange(o.fila, OC.NOTAS).setValue((o.notas ? o.notas + ' · ' : '') + 'Transferencia validada ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + (nota ? ' · ' + limpiar_(nota, 200) : ''));
    agregarFacturar_(o, { id: 'Transferencia', transaction_amount: o.total, date_approved: new Date().toISOString() });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  borrarCacheEvento_();
  try { actualizarTodo_(); } catch (e) { }
  enviarMailsOrden_(id);
  return o;
}
function rechazarTransferencia_(id, motivo) {
  const o = buscarOrden_(id);
  if (!o || !/^T-/.test(o.id)) throw new Error('No encontré esa transferencia.');
  if (o.estado !== EST.VALIDAR) throw new Error('Esa transferencia ya está ' + String(o.estado).toLowerCase() + '.');
  const sh = hoja_(H.ORD);
  sh.getRange(o.fila, OC.ESTADO).setValue(EST.RECH);
  sh.getRange(o.fila, OC.NOTAS).setValue((o.notas ? o.notas + ' · ' : '') + 'Rechazada ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + (motivo ? ': ' + limpiar_(motivo, 200) : ''));
  SpreadsheetApp.flush(); borrarCacheEvento_(); try { actualizarTodo_(); } catch (e) { }
  const aj = ajustes_();
  enviarMail_(o.mail, 'Tu reserva en ' + aj.EVENTO, plantilla_(aj, 'RESERVA CANCELADA', '<p style="margin:0 0 6px;font-size:20px"><b>Hola, ' + esc_(String(o.nombre).split(' ')[0]) + '</b></p>' +
    '<p>No pudimos validar la transferencia de tu reserva (' + esc_(o.detalle) + ') y liberamos el lugar.' + (motivo ? ' Motivo: ' + esc_(motivo) + '.' : '') + '</p><p>Si ya transferiste o es un error, respondé este mail y lo resolvemos.</p>' +
    (aj.SITIO ? boton_('Volver a la inscripción', aj.SITIO + '/#tienda') : '')));
  return o;
}

// ───────────────────────── ALTAS MANUALES ─────────────────────────
function procesarAltasManuales() {
  const sh = hoja_(H.MAN), last = ultimaFila_(sh, MC.NOMBRE);
  if (last < F0) return aviso_('No hay filas para procesar.');
  const v = sh.getRange(F0, 1, last - F0 + 1, MNC).getValues(), tipos = {}; tiposTodos_().forEach(t => tipos[t.id] = t);
  let ok = 0, mal = 0;
  v.forEach((r, i) => {
    if (r[MC.PROCESAR - 1] !== true || /^✓/.test(String(r[MC.RESULTADO - 1]))) return;
    const fila = F0 + i, res = sh.getRange(fila, MC.RESULTADO);
    try {
      const id = altaManual_({ nombre: r[MC.NOMBRE - 1], mail: r[MC.MAIL - 1], tel: r[MC.TEL - 1], dni: r[MC.DNI - 1], tipo: r[MC.TIPO - 1], cobrado: r[MC.COBRADO - 1], medio: r[MC.MEDIO - 1], notas: r[MC.NOTAS - 1] });
      res.setValue('✓ ' + id + ' · mail enviado ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm')).setFontColor(C.verdeTxt);
      ok++;
    } catch (e) { res.setValue('✗ ' + mensaje_(e)).setFontColor(C.rojoTxt); mal++; }
  });
  borrarCacheEvento_(); actualizarTodo_();
  aviso_(ok + ' alta(s) procesada(s)' + (mal ? ' · ' + mal + ' con problemas (mirá la columna Resultado)' : '') + '.');
}
/** Inscribe a mano a una persona (transferencia por fuera, efectivo, cortesía). Devuelve el id de la orden M-…. */
function altaManual_(d) {
      const tipos = {}; tiposTodos_().forEach(t => tipos[t.id] = t);
      const nombre = limpiar_(d.nombre, 80), mail = limpiar_(d.mail, 120).toLowerCase(), tipoId = String(d.tipo || '').trim().toUpperCase(), t = tipos[tipoId];
      if (nombre.length < 3) throw new Error('falta el nombre');
      if (!mailOk_(mail)) throw new Error('el mail no es válido');
      if (!t) throw new Error('"' + tipoId + '" no está en A la venta');
      const ocup = ocupacion_(), ses = {}; sessions_().forEach(s => ses[s.id] = s);
      t.incluye.forEach(s => { const o = ocup[s] || { insc: 0, res: 0 }; if (ses[s] && ses[s].cupo - o.insc - o.res <= 0) throw new Error(ses[s].num + ' ' + ses[s].nombre + ' no tiene lugar (subí el cupo si querés sumarlo igual)'); });
      const yaIns = leer_(H.INS, INC).v.some(x => x[IC.ESTADO - 1] === IE.VAL && String(x[IC.MAIL - 1]).toLowerCase() === mail && listaIds_(x[IC.SESSIONS - 1]).some(s => t.incluye.indexOf(s) >= 0));
      if (yaIns) throw new Error(mail + ' ya está inscripto/a en alguno de esos encuentros');
      const cobrado = r2_(num_(String(d.cobrado == null ? '' : d.cobrado).replace(/[^\d.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, ''))), medio = MEDIOS.indexOf(String(d.medio)) >= 0 ? String(d.medio) : 'Otro', id = 'M-' + azar_(8), clave = azar_(16);
      const so = hoja_(H.ORD), fo = ultimaFila_(so, OC.ID) + 1; tamano_(so, fo + 20, ONC);
      so.getRange(fo, 1, 1, ONC).setValues([[id, new Date(), EST.MANUAL, nombre, mail, soloDig_(d.dni), limpiar_(d.tel, 30), '1 x ' + t.nombre + ' (' + medio + ')', tipoId + ':1',
        JSON.stringify([{ n: nombre, m: mail, t: tipoId }]), cobrado, '', '', '', '', '', new Date(), clave, '', '', '', '', limpiar_(d.notas, 200)]]);
      SpreadsheetApp.flush();
      const o = buscarOrden_(id); o.items[0].precioU = cobrado;
      emitirInscriptos_(o, medio === 'Cortesía' ? 'Cortesía' : 'Manual · ' + medio);
      SpreadsheetApp.flush();
      borrarCacheEvento_();
      enviarMailsOrden_(id);
      return id;
}

// ───────────────────────── MAILS ─────────────────────────
function enviarMail_(para, asunto, html) {
  const aj = ajustes_();
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('Se llegó al límite diario de mails de Google.');
  const op = { to: para, subject: asunto, htmlBody: html, name: aj.REMITENTE || 'Event Sessions' };
  if (mailOk_(aj.RESPONDER_A)) op.replyTo = aj.RESPONDER_A;
  MailApp.sendEmail(op);
}
/** Plantilla con la identidad de Event Sessions (fondo oscuro + lima). */
function plantilla_(aj, etiqueta, cuerpo) {
  const ig = String(aj.INSTAGRAM || '').replace(/^@/, ''), wa = soloDig_(aj.WHATSAPP);
  return '<div style="background:#EDEFEA;padding:24px 10px;font-family:Arial,Helvetica,sans-serif;color:#111821">' +
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #DDE2D6">' +
    '<div style="background:#0A0F14;padding:28px 26px 24px">' +
    '<div style="font-family:Georgia,\'Times New Roman\',serif;font-style:italic;font-size:34px;line-height:1;color:#ffffff;letter-spacing:-0.5px">EVENT</div>' +
    '<div style="font-family:Georgia,\'Times New Roman\',serif;font-style:italic;font-size:34px;line-height:1.05;color:#D4F53C;letter-spacing:-0.5px">SESSIONS<span style="color:#ffffff">.</span></div>' +
    '<div style="margin-top:12px;font-size:11px;letter-spacing:2.5px;color:#ffffff;font-weight:bold"><span style="color:#D4F53C">——</span>&nbsp; POR ' + esc_(String(aj.POR || '').toUpperCase()) + '</div>' +
    '<div style="margin-top:18px;display:inline-block;background:#D4F53C;color:#0A0F14;font-size:11px;font-weight:bold;letter-spacing:1.5px;padding:6px 12px;border-radius:20px">' + esc_(etiqueta) + '</div>' +
    '</div><div style="padding:24px 26px;font-size:15px;line-height:1.55">' +
    (aj.PRUEBA === true ? '<div style="background:#FFF1C2;color:#8A5A00;padding:8px 10px;border-radius:8px;font-size:12px;font-weight:bold;margin-bottom:14px">MODO PRUEBA: esta inscripción no es real.</div>' : '') +
    cuerpo + '</div>' +
    '<div style="background:#F4F6F1;padding:16px 26px;border-top:1px solid #E4E8DE;font-size:12px;color:#5D6673">' +
    esc_(aj.MODALIDAD || '') + ' · ' + esc_(aj.HORARIO || '') +
    ((wa || ig) ? '<br>¿Dudas? ' + (wa ? '<a href="https://wa.me/' + wa + '" style="color:#3E5A00">WhatsApp</a>' : '') + (wa && ig ? ' · ' : '') + (ig ? '<a href="https://instagram.com/' + esc_(ig) + '" style="color:#3E5A00">@' + esc_(ig) + '</a>' : '') : '') +
    '</div></div></div>';
}
// ── Botón personal para entrar a cada Session ──
function secretoEntrada_() {
  let k = props_().getProperty('ENTRADA_SECRETO');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); props_().setProperty('ENTRADA_SECRETO', k); }
  return k;
}
function firmaEntrada_(cod, sid) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(cod) + '|' + String(sid), secretoEntrada_())).replace(/[=_-]/g, '').slice(0, 14);
}
/** Link del botón personal: lleva nombre y Meet en la URL para que ande aunque la planilla no responda. */
function linkEntrada_(aj, x, s) {
  if (!aj.SITIO) return s.meet;
  return aj.SITIO + '/entrar.html?c=' + encodeURIComponent(x.cod) + '&s=' + encodeURIComponent(s.id) + '&k=' + firmaEntrada_(x.cod, s.id) +
    '&n=' + encodeURIComponent(x.nombre) + (s.meet ? '&m=' + encodeURIComponent(s.meet) : '');
}
function botonesEntrada_(aj, lista, s) {
  if (lista.length === 1) return boton_('Entrar a la Session', linkEntrada_(aj, lista[0], s));
  return lista.map(x => boton_('Entrar como ' + x.nombre, linkEntrada_(aj, x, s))).join('');
}
function entradaValida_(p) {
  const cod = String(p.c || '').toUpperCase(), sid = String(p.s || '').toUpperCase();
  if (!cod || !sid || String(p.k || '') !== firmaEntrada_(cod, sid)) throw new Error('Ese link no es válido. Usá el botón del último mail que te mandamos.');
  const x = leer_(H.INS, INC).v.map(filaIns_).find(i => i.cod === cod);
  const s = sessions_().find(i => i.id === sid);
  if (!x || !s || x.estado !== IE.VAL || x.sessions.indexOf(sid) < 0) throw new Error('No encontramos tu inscripción a esta Session. Escribinos y lo resolvemos.');
  return { x, s };
}
function apiEntrada_(p) {
  const { x, s } = entradaValida_(p);
  return { nombre: x.nombre, session: { id: s.id, num: s.num, nombre: s.nombre, fecha: cap_(fechaLarga_(s.dia)), hora: s.hora, inicio: s.inicio ? s.inicio.getTime() : null }, meet: s.meet || '', evento: eventoPublico_(ajustes_()) };
}
function apiIngreso_(p) {
  const { x, s } = entradaValida_(p);
  registrarIngreso_(x, s, 'Botón');
  return { meet: s.meet || '' };
}
function registrarIngreso_(x, s, origen) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = hoja_(H.ING), f = ultimaFila_(sh, GC.FECHA) + 1; tamano_(sh, f + 20, GNC);
    sh.getRange(f, 1, 1, GNC).setValues([[new Date(), s.num + ' ' + s.nombre, x.cod, x.nombre, x.mail, x.tel || '', x.orden, origen]]);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}
function ingresos_() {
  const ses = {}; sessions_().forEach(s => ses[s.num + ' ' + s.nombre] = s.id);
  return leer_(H.ING, GNC).v.filter(r => r[GC.COD - 1] && r[GC.FECHA - 1] instanceof Date)
    .map(r => ({ s: ses[r[GC.SES - 1]] || String(r[GC.SES - 1]), cod: r[GC.COD - 1], t: r[GC.FECHA - 1].getTime(), origen: r[GC.ORIGEN - 1] }));
}

function boton_(txt, url) { return '<div style="margin-top:20px"><a href="' + esc_(url) + '" style="display:inline-block;background:#D4F53C;color:#0A0F14;text-decoration:none;padding:13px 24px;border-radius:30px;font-weight:bold">' + esc_(txt) + '</a></div>'; }
function filaSession_(s, extra) {
  return '<tr><td style="padding:10px 0;border-bottom:1px solid #EEF0EA;vertical-align:top;width:46px;font-family:Georgia,serif;font-style:italic;font-size:22px;color:#7E9A10;font-weight:bold">' + esc_(s.num) + '</td>' +
    '<td style="padding:10px 0;border-bottom:1px solid #EEF0EA"><b style="font-size:15px">' + esc_(s.nombre.toUpperCase()) + '</b><br><span style="color:#5D6673;font-size:13px">' +
    esc_(cap_(fechaLarga_(s.dia))) + ' · ' + esc_(s.hora) + ' h</span>' + (extra || '') + '</td></tr>';
}
function cap_(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
function linkOrden_(aj, o) { return aj.SITIO ? aj.SITIO + '/orden.html?o=' + encodeURIComponent(o.id) + '&k=' + encodeURIComponent(o.clave) : ''; }

/** Confirmación: un mail a quien compró (con todo) y uno a cada persona inscripta con otro mail. */
function enviarMailsOrden_(ordenId) {
  const o = buscarOrden_(ordenId); if (!o) throw new Error('No existe la orden ' + ordenId);
  const aj = ajustes_(), ins = inscriptosDeOrden_(o.id).filter(x => x.estado === IE.VAL);
  if (!ins.length) throw new Error('La orden no tiene inscriptos válidos.');
  const ses = {}; sessions_().forEach(s => ses[s.id] = s);
  const porMail = {}; ins.forEach(x => { (porMail[x.mail] = porMail[x.mail] || { nombre: x.nombre, sesiones: {}, tipos: [] }); x.sessions.forEach(s => (porMail[x.mail].sesiones[s] = porMail[x.mail].sesiones[s] || []).push(x)); porMail[x.mail].tipos.push(x.tipo); });
  const conLink = (s, lista) => (s.meet && s.inicio && s.inicio.getTime() > Date.now() && props_().getProperty('linkEnviado_' + s.id) === s.meet) ?
    lista.map(x => '<br><a href="' + esc_(linkEntrada_(aj, x, s)) + '" style="color:#3E5A00;font-size:13px;font-weight:bold">' + (lista.length > 1 ? 'Entrar como ' + esc_(x.nombre) : 'Entrar a la Session') + ' →</a>').join('') : '';
  const tablaDe = ids => '<table style="width:100%;border-collapse:collapse;margin:8px 0 4px">' + Object.keys(ids).map(id => ses[id]).filter(Boolean).sort((a, b) => (a.inicio || 0) - (b.inicio || 0)).map(s => filaSession_(s, conLink(s, ids[s.id]))).join('') + '</table>';
  const meet = '<div style="background:#F4F6F1;border-left:4px solid #D4F53C;padding:12px 14px;border-radius:8px;margin-top:16px;font-size:14px"><b>¿Y el link?</b> Te llega por mail apenas esté listo, y te lo recordamos el día anterior a cada encuentro a las ' + esc_(aj.RECORD_HORA || 19) + ' h. Agendá los martes de 18 a 21 h.</div>';
  const link = linkOrden_(aj, o);
  // Quien compró
  const otros = Object.keys(porMail).filter(m => m !== o.mail);
  const propio = porMail[o.mail];
  let cuerpo = '<p style="margin:0 0 6px;font-size:20px"><b>¡Listo, ' + esc_(String(o.nombre).split(' ')[0]) + '!</b></p><p style="margin:0 0 14px">Tu inscripción a <b>' + esc_(aj.EVENTO) + '</b> está confirmada.</p>';
  if (propio) cuerpo += '<p style="margin:14px 0 0;font-size:12px;letter-spacing:1.5px;color:#5D6673;font-weight:bold">TUS ENCUENTROS</p>' + tablaDe(propio.sesiones);
  if (otros.length) cuerpo += '<p style="margin:18px 0 6px;font-size:12px;letter-spacing:1.5px;color:#5D6673;font-weight:bold">TAMBIÉN INSCRIBISTE A</p><ul style="margin:0;padding-left:18px">' +
    otros.map(m => '<li>' + esc_(porMail[m].nombre) + ' (' + esc_(m) + ') · ' + esc_(porMail[m].tipos.join(', ')) + '</li>').join('') + '</ul><p style="font-size:13px;color:#5D6673">A cada uno le llega su propio mail con los links.</p>';
  cuerpo += '<p style="margin:16px 0 0;font-size:14px;color:#5D6673">Compra ' + esc_(o.id) + ' · ' + esc_(o.detalle) + (o.total > 0 ? ' · ' + plata_(o.total) : '') + '</p>';
  if (propio) cuerpo += meet;
  if (link) cuerpo += boton_('Ver mi inscripción', link);
  cuerpo += politicaMail_(aj);
  enviarMail_(o.mail, 'Estás inscripto/a · ' + aj.EVENTO, plantilla_(aj, 'INSCRIPCIÓN CONFIRMADA', cuerpo));
  // Cada persona con otro mail
  otros.forEach(m => {
    const x = porMail[m];
    const c = '<p style="margin:0 0 6px;font-size:20px"><b>¡Hola, ' + esc_(String(x.nombre).split(' ')[0]) + '!</b></p><p style="margin:0 0 14px">' + esc_(o.nombre) + ' te inscribió a <b>' + esc_(aj.EVENTO) + '</b>. Estos son tus encuentros:</p>' +
      tablaDe(x.sesiones) + meet;
    enviarMail_(m, 'Te inscribieron a ' + aj.EVENTO, plantilla_(aj, 'INSCRIPCIÓN CONFIRMADA', c));
  });
}
function mailAvisoVenta_(ordenId) {
  const aj = ajustes_(), para = String(aj.AVISO_VENTAS || '').split(/[,;\s]+/).filter(mailOk_);
  if (!para.length) return;
  const o = buscarOrden_(ordenId), ocup = ocupacion_();
  const cupos = sessions_().map(s => { const x = ocup[s.id] || { insc: 0 }; return s.num + ' ' + s.nombre + ': ' + x.insc + ' de ' + s.cupo; }).join('<br>');
  const c = '<p><b>' + esc_(o.nombre) + '</b> (' + esc_(o.mail) + ' · ' + esc_(o.tel || '') + ')</p><p>' + esc_(o.detalle) + ' · <b>' + plata_(o.total) + '</b> · ' + esc_(o.etapa || '') + '</p>' +
    '<p style="font-size:13px;color:#5D6673">' + cupos + '</p>';
  enviarMail_(para.join(','), 'Nueva inscripción · ' + o.detalle, plantilla_(aj, 'NUEVA VENTA', c));
}

/** Manda el link de Meet de una Session a todos sus inscriptos válidos. cual: 'dia' | 'hoy' | 'manual'. */
function mandarLink_(s, cual) {
  const aj = ajustes_();
  if (!s.meet) throw new Error('Falta el link de Meet de ' + s.num + ' ' + s.nombre + ' en la pestaña Sessions.');
  const destinos = {}, lista = {}; leer_(H.INS, INC).v.map(filaIns_).filter(x => x.estado === IE.VAL && x.sessions.indexOf(s.id) >= 0).forEach(x => { destinos[x.mail] = destinos[x.mail] || x.nombre; (lista[x.mail] = lista[x.mail] || []).push(x); });
  const mails = Object.keys(destinos);
  const cuando = cual === 'hoy' ? 'Hoy a las ' + s.hora + ' h arrancamos. Te dejamos el link para entrar:' : cual === 'dia' ? 'Mañana a las ' + s.hora + ' h nos vemos. Guardate el link para entrar:'
    : cual === 'cambio' ? 'Cambió el link del encuentro. Usá este nuevo (el anterior ya no sirve):' : 'Ya está el link para entrar al encuentro. Guardalo, y el día anterior te lo recordamos:';
  mails.forEach(m => {
    const c = '<p style="margin:0 0 4px;font-size:20px"><b>¡Hola, ' + esc_(String(destinos[m]).split(' ')[0]) + '!</b></p><p style="margin:0 0 8px">' + esc_(cuando) + '</p>' +
      '<table style="width:100%;border-collapse:collapse;margin:8px 0">' + filaSession_(s, s.bajada ? '<br><span style="font-size:13px;color:#5D6673">' + esc_(s.bajada) + '</span>' : '') + '</table>' +
      botonesEntrada_(aj, lista[m], s) +
      '<p style="font-size:13px;color:#5D6673;margin-top:14px">Entrá siempre con ' + (lista[m].length > 1 ? 'el botón de cada persona' : 'este botón') + ': así sabemos que sos vos y te dejamos pasar más rápido. Es personal, no lo compartas.<br>Te recomendamos entrar 5 minutos antes, con cámara y algo para anotar. Hay un break de 15 minutos.</p>';
    enviarMail_(m, (cual === 'hoy' ? 'Hoy ' + s.hora + ' h · ' : cual === 'dia' ? 'Mañana · ' : cual === 'cambio' ? 'Nuevo link · ' : 'Tu link · ') + s.num + ' ' + s.nombre + ' · ' + cap_(fechaLarga_(s.dia)), plantilla_(aj, s.num + ' · ' + s.nombre.toUpperCase(), c));
  });
  return mails.length;
}
function mandarMaterial_(s) {
  const aj = ajustes_();
  if (!s.material) throw new Error('Falta el link del material de ' + s.num + ' ' + s.nombre + ' en la pestaña Sessions.');
  const destinos = {}; leer_(H.INS, INC).v.map(filaIns_).filter(x => x.estado === IE.VAL && x.sessions.indexOf(s.id) >= 0).forEach(x => destinos[x.mail] = x.nombre);
  Object.keys(destinos).forEach(m => {
    const c = '<p style="margin:0 0 6px;font-size:20px"><b>¡Gracias por estar, ' + esc_(String(destinos[m]).split(' ')[0]) + '!</b></p><p>Acá tenés el material de trabajo de <b>' + esc_(s.num + ' ' + s.nombre) + '</b>: modelos, plantillas y checklists para usar en tus eventos.</p>' +
      boton_('Descargar el material', s.material);
    enviarMail_(m, 'Material · ' + s.num + ' ' + s.nombre, plantilla_(aj, 'MATERIAL DE TRABAJO', c));
  });
  return Object.keys(destinos).length;
}

/**
 * Manda el link de Meet apenas se carga (o cambia) en una Session que todavía no empezó.
 * Recuerda qué link mandó a cada Session para no repetirlo. Devuelve [{s, n}] de lo enviado.
 */
function enviarLinksNuevos_(soloId) {
  const aj = ajustes_(); if (aj.LINK_AL_CARGAR !== true) return [];
  const sh = hoja_(H.SES), ahora = Date.now(), hechos = [];
  sessions_().forEach(s => {
    if (soloId && s.id !== soloId) return;
    if (!s.meet || !s.inicio || s.inicio.getTime() < ahora) return;
    const clave = 'linkEnviado_' + s.id, antes = props_().getProperty(clave);
    if (antes === s.meet) return;
    const n = mandarLink_(s, antes ? 'cambio' : 'nuevo');
    props_().setProperty(clave, s.meet);
    sh.getRange(s.fila, SC.LINKENV).setValue('✓ ' + n + ' mails · ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm'));
    hechos.push({ s: s, n: n });
  });
  return hechos;
}
function meetOk_(u) { return /^https:\/\/(meet\.google\.com|[\w.-]*zoom\.us)\/[\w\-/?=&.]+$/.test(String(u || '').trim()); }

// ───────────────────────── TAREAS AUTOMÁTICAS ─────────────────────────
/** Cada 10 minutos: vence reservas sin pagar, revisa pagos pendientes y actualiza el Panel. */
function cadaDiezMinutos() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return;
  const revisar = [];
  try {
    const { sh, v } = leer_(H.ORD, ONC), ahora = Date.now();
    v.forEach((r, i) => {
      if (r[OC.ESTADO - 1] !== EST.PEND) return;
      const vence = r[OC.VENCE - 1] instanceof Date ? r[OC.VENCE - 1].getTime() : 0;
      if (vence && vence + 5 * 60000 < ahora) sh.getRange(F0 + i, OC.ESTADO).setValue(EST.VENC);
      else revisar.push(r[OC.ID - 1]);
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  try { enviarLinksNuevos_(); } catch (e) { console.error('links', e); }
  if (props_().getProperty('MP_TOKEN')) revisar.slice(0, 15).forEach(id => { try { const o = buscarOrden_(id); if (o && o.estado === EST.PEND) revisarOrden_(o); } catch (e) { console.error(e); } });
  borrarCacheEvento_();
  actualizarTodo_();
}
/** Cada hora: recordatorios con el link de Meet. */
function cadaHora() {
  const aj = ajustes_(), ahora = Date.now(), hoyAr = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), horaAr = Number(Utilities.formatDate(new Date(), TZ, 'H'));
  const sh = hoja_(H.SES), faltan = [];
  sessions_().forEach(s => {
    if (!s.inicio) return;
    const falta = s.inicio.getTime() - ahora;
    const manana = Utilities.formatDate(new Date(s.inicio.getTime() - 86400000), TZ, 'yyyy-MM-dd') === hoyAr;
    // Día anterior, desde la hora de Ajustes (19 h)
    const horaRec = Math.min(23, Math.max(0, Math.floor(num_(aj.RECORD_HORA === '' ? 19 : aj.RECORD_HORA))));
    if (aj.RECORD_1 === true && !s.rec1 && manana && horaAr >= horaRec && falta > 3 * 3600000) {
      if (!s.meet) faltan.push(s); else { const n = mandarLink_(s, 'dia'); sh.getRange(s.fila, SC.REC1).setValue('✓ ' + n + ' mails · ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm')); }
    }
    // 2 horas antes
    if (aj.RECORD_2 === true && !s.rec2 && falta > 0 && falta <= 2.5 * 3600000) {
      if (!s.meet) faltan.push(s); else { const n = mandarLink_(s, 'hoy'); sh.getRange(s.fila, SC.REC2).setValue('✓ ' + n + ' mails · ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm')); }
    }
  });
  if (faltan.length) {
    const para = String(aj.AVISO_VENTAS || '').split(/[,;\s]+/).filter(mailOk_), clave = 'faltaMeet_' + hoyAr + '_' + horaAr;
    if (para.length && !props_().getProperty(clave)) {
      props_().setProperty(clave, '1');
      enviarMail_(para.join(','), 'Falta el link de Meet · ' + faltan.map(s => s.num).join(', '),
        plantilla_(aj, 'FALTA EL LINK', '<p>Hay que mandar el recordatorio de <b>' + faltan.map(s => esc_(s.num + ' ' + s.nombre)).join(', ') + '</b> pero falta el link de Meet en la pestaña Sessions. Pegalo y el sistema lo manda en la próxima hora.</p>'));
    }
  }
}

// ───────────────────────── PANEL Y LISTAS ─────────────────────────
function actualizarTodo_() {
  try { escribirSessions_(); } catch (e) { console.error(e); }
  try { escribirVendidas_(); } catch (e) { console.error(e); }
  try { escribirListas_(); } catch (e) { console.error(e); }
  try { escribirPanel_(); } catch (e) { console.error(e); }
}
function escribirSessions_() {
  const sh = hoja_(H.SES), ocup = ocupacion_(), last = ultimaFila_(sh, SC.ID);
  if (last < F0) return;
  const ids = sh.getRange(F0, SC.ID, last - F0 + 1, 1).getValues(), cupos = sh.getRange(F0, SC.CUPO, last - F0 + 1, 1).getValues();
  sh.getRange(F0, SC.INSC, ids.length, 3).setValues(ids.map((r, i) => {
    const id = String(r[0]).trim().toUpperCase(); if (!id) return ['', '', ''];
    const o = ocup[id] || { insc: 0, res: 0 }; return [o.insc, o.res, Math.max(0, num_(cupos[i][0]) - o.insc - o.res)];
  }));
}
function escribirVendidas_() {
  const sh = hoja_(H.TIP), last = ultimaFila_(sh, TC.ID); if (last < F0) return;
  const cuenta = {}; leer_(H.INS, INC).v.forEach(r => { if (r[IC.ESTADO - 1] === IE.VAL) { const t = String(r[IC.TIPO_ID - 1]); cuenta[t] = (cuenta[t] || 0) + 1; } });
  const ids = sh.getRange(F0, 1, last - F0 + 1, 1).getValues();
  sh.getRange(F0, TC.VEND, ids.length, 1).setValues(ids.map(r => [String(r[0]).trim() ? (cuenta[String(r[0]).trim().toUpperCase()] || 0) : '']));
}
function escribirListas_() {
  const sh = hoja_(H.LIS), ins = leer_(H.INS, INC).v.map(filaIns_).filter(x => x.estado === IE.VAL), filas = [];
  sessions_().forEach(s => {
    const de = ins.filter(x => x.sessions.indexOf(s.id) >= 0).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
    filas.push([s.num + ' ' + s.nombre.toUpperCase() + ' · ' + fechaCorta_(s.dia) + ' · ' + de.length + ' inscriptos', '', '', '', '', '']);
    de.forEach(x => filas.push(['', x.nombre, x.mail, x.tel || '', x.tipo, x.orden]));
    filas.push(['', '', '', '', '', '']);
  });
  const last = sh.getLastRow(); if (last >= F0) sh.getRange(F0, 1, last - F0 + 1, 6).clearContent().setBackground(null).setFontWeight('normal');
  if (!filas.length) return;
  tamano_(sh, F0 + filas.length + 5, 6);
  sh.getRange(F0, 1, filas.length, 6).setValues(filas);
  filas.forEach((f, i) => { if (f[0]) sh.getRange(F0 + i, 1, 1, 6).setBackground(C.lima).setFontWeight('bold'); });
}
function escribirPanel_() {
  const sh = hoja_(H.PANEL), aj = ajustes_(), ahora = Date.now(), ocup = ocupacion_(), e = etapa_(aj, ahora), et = infoEtapas_(aj);
  sh.clear(); sh.setHiddenGridlines(true);
  const ins = leer_(H.INS, INC).v.map(filaIns_).filter(x => x.estado === IE.VAL);
  const ords = leer_(H.ORD, ONC).v;
  const pagadas = ords.filter(r => EST_PAGADAS.indexOf(r[OC.ESTADO - 1]) >= 0);
  const recaudado = pagadas.filter(r => r[OC.ESTADO - 1] !== EST.REVISAR).reduce((a, r) => a + num_(r[OC.TOTAL - 1]), 0);
  const pend = ords.filter(r => r[OC.ESTADO - 1] === EST.PEND).length, revisar = ords.filter(r => r[OC.ESTADO - 1] === EST.REVISAR).length;
  const personas = {}; ins.forEach(x => personas[x.mail] = 1);
  sh.getRange('B2:G2').merge().setValue('EVENT SESSIONS.').setFontSize(22).setFontWeight('bold').setFontStyle('italic').setFontFamily('Georgia').setFontColor(C.lima).setBackground(C.negro);
  sh.getRange('B3:G3').merge().setValue((aj.VENTA_ABIERTA === true ? '● VENTA ABIERTA' : '○ VENTA CERRADA') + (aj.PRUEBA === true ? '  ·  MODO PRUEBA' : '') + '  ·  ' + et[e].nombre + (et[e].hasta ? ' hasta el ' + et[e].hasta : '') + '  ·  actualizado ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm'))
    .setFontColor('#FFFFFF').setBackground(C.negro).setFontSize(10);
  sh.setRowHeight(2, 46); sh.setRowHeight(3, 26);
  // Tarjetas
  const valid = ords.filter(r => r[OC.ESTADO - 1] === EST.VALIDAR).length;
  const tarj = [['Personas', Object.keys(personas).length], ['Inscripciones', ins.length], ['Recaudado', plata_(recaudado)], ['Transf. a validar', valid], ['Para revisar', revisar]];
  tarj.forEach((t, i) => {
    const col = 2 + i + (i >= 1 ? 0 : 0);
    sh.getRange(5, col).setValue(t[0].toUpperCase()).setFontSize(9).setFontColor(C.gris).setFontWeight('bold');
    sh.getRange(6, col).setValue(t[1]).setFontSize(20).setFontWeight('bold').setFontColor(i === 4 && t[1] > 0 ? C.rojoTxt : C.negro);
  });
  sh.setRowHeight(6, 38);
  // Sessions
  const fila0 = 8;
  const cab = sh.getRange(fila0, 2, 1, 6); cab.setValues([['Session', 'Fecha', 'Cupo', 'Inscriptos', 'Disponibles', 'Link de Meet']]); encabezado_(cab, C.tinta, C.lima);
  const ses = sessions_();
  ses.forEach((s, i) => {
    const o = ocup[s.id] || { insc: 0, res: 0 }, disp = Math.max(0, s.cupo - o.insc - o.res), f = fila0 + 1 + i;
    sh.getRange(f, 2, 1, 6).setValues([[s.num + ' ' + s.nombre, cap_(fechaLarga_(s.dia)) + ' ' + s.hora, s.cupo, o.insc, disp, s.meet ? '✓ cargado' : '✗ falta']]);
    sh.getRange(f, 5).setFontWeight('bold');
    sh.getRange(f, 6).setFontWeight('bold').setBackground(disp === 0 ? C.rojo : disp <= 5 ? C.amarillo : C.verde).setFontColor(disp === 0 ? C.rojoTxt : disp <= 5 ? C.amarilloTxt : C.verdeTxt);
    sh.getRange(f, 7).setFontColor(s.meet ? C.verdeTxt : C.rojoTxt);
    sh.setRowHeight(f, 28);
  });
  // Lo que se vende
  const f2 = fila0 + ses.length + 3;
  const cab2 = sh.getRange(f2, 2, 1, 6); cab2.setValues([['A la venta', 'Precio hoy', 'Próximo precio', 'Vendidas', 'Estado', '']]); encabezado_(cab2, C.tinta, C.lima);
  const vend = {}; ins.forEach(x => vend[x.tipoId] = (vend[x.tipoId] || 0) + 1);
  const disp = disponibilidad_(aj, ahora, ocup);
  const nombresEstado = { venta: 'En venta', reservado: 'Reservado', agotado: 'Agotado', finalizado: 'Terminó' };
  disp.forEach((t, i) => sh.getRange(f2 + 1 + i, 2, 1, 5).setValues([[t.nombre, plata_(t.precio), t.siguiente ? plata_(t.siguiente) : '—', vend[t.id] || 0, nombresEstado[t.estado] || t.estado]]));
  sh.getRange(f2 + 1, 3, Math.max(1, disp.length), 2).setHorizontalAlignment('right');
  sh.getRange(fila0 + 1, 4, ses.length, 3).setHorizontalAlignment('center');
  sh.getRange(f2 + 1, 5, Math.max(1, disp.length), 1).setHorizontalAlignment('center');
  if (aj.SITIO) sh.getRange(f2 + disp.length + 3, 2).setValue('Tienda: ' + aj.SITIO).setFontColor(C.gris);
}

// ───────────────────────── CONSOLA WEB ─────────────────────────
function hash_(t) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'es|' + String(t)).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function apiConsola_(p) {
  const cache = CacheService.getScriptCache(), fallas = Number(cache.get('consola_fallas') || 0);
  if (fallas >= 20) throw new Error('Demasiados intentos. Probá en 10 minutos.');
  const guardada = props_().getProperty('CONSOLA_CLAVE');
  if (!guardada) throw new Error('Falta crear la clave de la consola (planilla → 🎟 Event Sessions → Clave de la consola).');
  if (!p.clave || hash_(p.clave) !== guardada) { cache.put('consola_fallas', String(fallas + 1), 600); throw new Error('Clave incorrecta.'); }
  let msg = '';
  if (p.op === 'validar') { const o = validarTransferencia_(String(p.id || '')); msg = '✓ ' + o.nombre + ' quedó inscripto/a y le llegó la confirmación.'; }
  if (p.op === 'rechazar') { const o = rechazarTransferencia_(String(p.id || ''), String(p.motivo || '').trim()); msg = 'Rechazada. Se liberó el lugar y le avisamos a ' + o.nombre + '.'; }
  if (p.op === 'precios') msg = guardarPrecios_(p);
  if (p.op === 'ajustes') msg = guardarAjustes_(p.valores || {});
  if (p.op === 'presente') { const x = leer_(H.INS, INC).v.map(filaIns_).find(i => i.cod === String(p.cod || '')), s = sessions_().find(i => i.id === String(p.s || '')); if (!x || !s) throw new Error('No encontré esa inscripción.'); registrarIngreso_(x, s, 'Manual'); msg = x.nombre + ' marcado/a presente ✓'; }
  if (p.op === 'arrep') msg = marcarArrep_(String(p.cod || ''), String(p.orden || ''), String(p.estado || ''), p.nota);
  if (p.op === 'token') msg = guardarToken_(String(p.token || '').trim(), p.prueba === true);
  if (p.op === 'venta') { ajuste_('VENTA_ABIERTA', p.abierta === true); borrarCacheEvento_(); msg = p.abierta === true ? 'Venta abierta ✓' : 'Venta cerrada.'; }
  if (p.op === 'sesion') msg = guardarSesion_(p);
  if (p.op === 'material') { const s = sessions_().find(x => x.id === String(p.id || '').toUpperCase()); if (!s) throw new Error('No encontré esa Session.'); msg = 'Material enviado a ' + mandarMaterial_(s) + ' persona(s) ✓'; }
  if (p.op === 'alta') { const id = altaManual_(p.alta || {}); msg = '✓ Inscripto/a (' + id + '). Le llegó el mail de confirmación.'; }
  if (p.op === 'anular') msg = anularInscripto_(String(p.cod || ''), String(p.motivo || ''));
  if (p.op === 'reenviar') { enviarMailsOrden_(String(p.orden || '').toUpperCase()); msg = 'Mail reenviado ✓'; }
  if (p.op === 'facturada') msg = marcarFacturada_(String(p.orden || ''), p.facturada === true, String(p.nro || ''));
  if (p.op === 'clave') { const n = String(p.nueva || ''); if (n.length < 6) throw new Error('La clave nueva tiene que tener al menos 6 caracteres.'); props_().setProperty('CONSOLA_CLAVE', hash_(n)); msg = 'Clave cambiada ✓ Usala la próxima vez que entres.'; }
  if (['ajustes', 'token', 'venta', 'sesion', 'alta', 'anular'].indexOf(p.op) >= 0) { borrarCacheEvento_(); try { actualizarTodo_(); } catch (e) { } }
  if (p.op === 'link') {
    const id = String(p.id || '').toUpperCase(), url = String(p.url || '').trim(), s = sessions_().find(x => x.id === id);
    if (!s) throw new Error('No encontré esa Session.');
    if (url && !meetOk_(url)) throw new Error('Ese link no parece de Google Meet (tiene que empezar con https://meet.google.com/).');
    const lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) throw new Error('El sistema está ocupado. Probá en unos segundos.');
    try {
      hoja_(H.SES).getRange(s.fila, SC.MEET).setValue(url);
      SpreadsheetApp.flush();
      if (!url) msg = 'Link borrado.';
      else if (s.inicio && s.inicio.getTime() < Date.now()) msg = 'Guardado. El encuentro ya pasó, así que no se mandó nada.';
      else {
        const h = enviarLinksNuevos_(id);
        msg = h.length ? 'Guardado ✓ Se lo mandamos a ' + h[0].n + ' persona' + (h[0].n === 1 ? '' : 's') + '.' : (ajustes_().LINK_AL_CARGAR === true ? 'Guardado ✓ (ese link ya se había mandado).' : 'Guardado ✓ Va en el recordatorio del día anterior.');
      }
    } finally { lock.releaseLock(); }
    borrarCacheEvento_(); try { actualizarTodo_(); } catch (e) { }
  }
  const aj = ajustes_(), ocup = ocupacion_(), ahora = Date.now(), horaRec = aj.RECORD_HORA === '' ? 19 : aj.RECORD_HORA;
  const ins = leer_(H.INS, INC).v.map(filaIns_).filter(x => x.estado === IE.VAL);
  const ords = leer_(H.ORD, ONC).v;
  const pagadas = ords.filter(r => r[OC.ESTADO - 1] === EST.APROB || r[OC.ESTADO - 1] === EST.MANUAL);
  const personas = {}; ins.forEach(x => personas[x.mail] = 1);
  return {
    msg: msg, abierta: aj.VENTA_ABIERTA === true, prueba: aj.PRUEBA === true, etapa: infoEtapas_(aj)[etapa_(aj, ahora)].nombre, horaRec: horaRec, alCargar: aj.LINK_AL_CARGAR === true,
    numeros: { personas: Object.keys(personas).length, inscripciones: ins.length, recaudado: pagadas.reduce((a, r) => a + num_(r[OC.TOTAL - 1]), 0),
      revisar: ords.filter(r => r[OC.ESTADO - 1] === EST.REVISAR).length, validar: ords.filter(r => r[OC.ESTADO - 1] === EST.VALIDAR).length },
    ajustes: AJ.filter(a => CONSOLA_AJ.indexOf(a[0]) >= 0).map(a => { let v = aj[a[0]]; if (/HASTA$/.test(a[0])) v = diaTxt_(v); return { k: a[0], et: a[1], v: v instanceof Date ? diaTxt_(v) : v, tipo: typeof a[2] === 'boolean' ? 'bool' : typeof a[2] === 'number' ? 'num' : 'txt' }; }),
    mp: estadoMP_(), sitio: aj.SITIO, medios: MEDIOS,
    inscriptos: leer_(H.INS, INC).v.map(filaIns_).filter(x => x.cod).reverse().map(x => ({ cod: x.cod, orden: x.orden, tipo: x.tipo, tipoId: x.tipoId, sessions: x.sessions, nombre: x.nombre, mail: x.mail, tel: x.tel, precio: x.precio, estado: x.estado })),
    facturar: leer_(H.FAC, FNC).v.filter(r => r[FC.ORDEN - 1]).reverse().map(r => ({ orden: r[FC.ORDEN - 1], fecha: r[FC.FECHA - 1] instanceof Date ? r[FC.FECHA - 1].getTime() : null, iva: r[FC.IVA - 1], razon: r[FC.RAZON - 1], doc: String(r[FC.DOC - 1] || ''),
      domicilio: r[FC.DOMICILIO - 1], detalle: r[FC.DETALLE - 1], total: num_(r[FC.TOTAL - 1]), mail: r[FC.MAIL - 1], facturada: r[FC.FACTURADA - 1] === true, nro: String(r[FC.NRO - 1] || '') })),
    ingresos: ingresos_(),
    arrepentimientos: arrepentimientos_(),
    sesionesFull: sessions_().map(s => ({ id: s.id, dia: s.dia, hora: s.hora, cupo: s.cupo, material: s.material })),
    precios: tiposTodos_().map(t => ({ id: t.id, nombre: t.nombre, p: t.precios, activo: t.activo })),
    etapas: { nombres: infoEtapas_(aj).map(x => x.nombre), actual: etapa_(aj, ahora), e1: diaTxt_(aj.ETAPA1_HASTA), e2: diaTxt_(aj.ETAPA2_HASTA) }, desc: transfDesc_(aj), transfOn: transfOn_(aj),
    transferencias: ords.filter(r => r[OC.ESTADO - 1] === EST.VALIDAR).map(r => ({ id: r[OC.ID - 1], creada: r[OC.CREADA - 1] instanceof Date ? r[OC.CREADA - 1].getTime() : null,
      nombre: r[OC.NOMBRE - 1], mail: r[OC.MAIL - 1], tel: r[OC.TEL - 1], detalle: String(r[OC.DETALLE - 1]).replace(/ \(transferencia[^)]*\)$/, ''), total: num_(r[OC.TOTAL - 1]) })),
    sessions: sessions_().map(s => { const o = ocup[s.id] || { insc: 0, res: 0 }; return { id: s.id, num: s.num, nombre: s.nombre, fecha: cap_(fechaLarga_(s.dia)), hora: s.hora,
      pasada: s.inicio ? s.inicio.getTime() < ahora : false, cupo: s.cupo, insc: o.insc, meet: s.meet, linkEnv: s.linkEnv, rec1: String(s.rec1 || ''), material: s.material }; }),
    ultimas: pagadas.slice(-12).reverse().map(r => ({ id: r[OC.ID - 1], fecha: r[OC.APROBADA - 1] instanceof Date ? r[OC.APROBADA - 1].getTime() : (r[OC.CREADA - 1] instanceof Date ? r[OC.CREADA - 1].getTime() : null),
      nombre: r[OC.NOMBRE - 1], detalle: r[OC.DETALLE - 1], total: num_(r[OC.TOTAL - 1]) }))
  };
}
function menuClaveConsola() {
  const t = pedir_('Clave de la consola', 'Elegí una clave para entrar a la consola web (mínimo 6 caracteres). Si ya había una, la reemplaza.');
  if (t == null) return;
  if (t.length < 6) return aviso_('La clave tiene que tener al menos 6 caracteres.');
  props_().setProperty('CONSOLA_CLAVE', hash_(t));
  const aj = ajustes_();
  aviso_('Clave guardada ✓' + (aj.SITIO ? '\n\nLa consola está en ' + aj.SITIO + '/consola.html' : ''));
}

/** Consola: cambia precios de las 3 etapas, Activo, fechas de las etapas y el descuento por transferencia. */
function guardarPrecios_(p) {
  const sh = hoja_(H.TIP), last = ultimaFila_(sh, TC.ID); if (last < F0) throw new Error('No hay nada cargado en A la venta.');
  const ids = sh.getRange(F0, TC.ID, last - F0 + 1, 1).getValues().map(r => String(r[0]).trim().toUpperCase());
  const lista = Array.isArray(p.tipos) ? p.tipos : [];
  lista.forEach(t => {
    const i = ids.indexOf(String(t.id || '').toUpperCase()); if (i < 0) throw new Error('No encontré ' + t.id + ' en A la venta.');
    const pr = [t.p1, t.p2, t.p3].map(x => Math.round(num_(String(x).replace(/[^\d]/g, ''))));
    if (pr.some(x => x < 0 || x > 100000000)) throw new Error('Revisá los precios de ' + t.id + '.');
    if (!(pr[0] > 0)) throw new Error('El precio de la etapa 1 de ' + t.id + ' no puede quedar vacío.');
    sh.getRange(F0 + i, TC.P1, 1, 3).setValues([pr]);
    if (typeof t.activo === 'boolean') sh.getRange(F0 + i, TC.ACTIVO).setValue(t.activo);
  });
  const e = p.etapas || {};
  [['e1', 'ETAPA1_HASTA'], ['e2', 'ETAPA2_HASTA']].forEach(k => {
    if (e[k[0]] == null) return; const d = diaTxt_(e[k[0]]); if (!d) throw new Error('Revisá las fechas de las etapas.');
    ajuste_(k[1], new Date(d + 'T12:00:00-03:00'));
  });
  const d1 = diaTxt_(ajustes_().ETAPA1_HASTA), d2 = diaTxt_(ajustes_().ETAPA2_HASTA);
  if (d1 && d2 && d2 < d1) throw new Error('La etapa 2 tiene que terminar después que la etapa 1.');
  if (p.desc != null && p.desc !== '') { const dz = num_(p.desc); if (dz < 0 || dz > 50) throw new Error('El descuento por transferencia tiene que estar entre 0 y 50%.'); ajuste_('TRANSF_DESC', dz); }
  SpreadsheetApp.flush(); borrarCacheEvento_(); try { actualizarTodo_(); } catch (x) { }
  return 'Precios guardados ✓ La tienda ya muestra los nuevos.';
}

const CONSOLA_AJ = ['EVENTO', 'POR', 'BAJADA', 'HORARIO', 'MODALIDAD', 'INCLUYE', 'ETAPA1_NOMBRE', 'ETAPA2_NOMBRE', 'ETAPA3_NOMBRE', 'PRUEBA', 'MAX_COMPRA', 'RESERVA_MIN', 'PIDE_FACTURA',
  'SITIO', 'REMITENTE', 'RESPONDER_A', 'AVISO_VENTAS', 'WHATSAPP', 'INSTAGRAM', 'LINK_AL_CARGAR', 'RECORD_1', 'RECORD_HORA', 'RECORD_2', 'CONDICIONES', 'MP_DESCRIPTOR',
  'TRANSF_ON', 'TRANSF_ALIAS', 'TRANSF_CBU', 'TRANSF_TITULAR', 'TRANSF_BANCO', 'TRANSF_COMPROBANTE', 'TRANSF_COMP_MAIL'];
function guardarAjustes_(v) {
  const tipo = {}; AJ.forEach(a => tipo[a[0]] = typeof a[2]);
  Object.keys(v).forEach(k => {
    if (CONSOLA_AJ.indexOf(k) < 0) throw new Error('No se puede cambiar ' + k + ' desde acá.');
    let x = v[k];
    if (tipo[k] === 'boolean') x = x === true || x === 'true';
    else if (tipo[k] === 'number') { x = num_(x); if (x < 0) throw new Error('Revisá el número de ' + k + '.'); }
    else x = limpiar_(x, 1000);
    if (k === 'SITIO' && x && !/^https:\/\/[^\s/]+$/.test(String(x).replace(/\/+$/, ''))) throw new Error('El link del sitio tiene que ser tipo https://sessions.fonzievents.com');
    if ((k === 'RESPONDER_A') && x && !mailOk_(x)) throw new Error('Revisá el mail para respuestas.');
    if (k === 'AVISO_VENTAS' && x && String(x).split(/[,;\s]+/).filter(Boolean).some(m => !mailOk_(m))) throw new Error('Revisá los mails de avisos (separalos con coma).');
    if (k === 'RECORD_HORA' && (x > 23)) throw new Error('La hora del recordatorio va de 0 a 23.');
    if (k === 'TRANSF_CBU' && x && soloDig_(x).length !== 22) throw new Error('El CBU/CVU tiene 22 números.');
    if (k === 'TRANSF_COMPROBANTE' && x) { if (/@/.test(x)) throw new Error('En WhatsApp para comprobantes va un número; el mail va en su propio campo.'); if (soloDig_(x).length < 10) throw new Error('Revisá el WhatsApp para comprobantes (solo números, con 549).'); x = soloDig_(x); }
    if (k === 'TRANSF_COMP_MAIL' && x && !mailOk_(x)) throw new Error('Revisá el mail para comprobantes.');
    ajuste_(k, x);
  });
  SpreadsheetApp.flush();
  return 'Ajustes guardados ✓';
}
function estadoMP_() {
  const t = props_().getProperty('MP_TOKEN');
  return t ? { conectado: true, prueba: /^TEST-/.test(t) || props_().getProperty('MP_PRUEBA') === '1', cuenta: props_().getProperty('MP_CUENTA') || '', fin: t.slice(-4) } : { conectado: false };
}
function guardarToken_(t, esPrueba) {
  if (!/^(TEST|APP_USR)-[\w-]{20,}$/.test(t)) throw new Error('Eso no parece un Access Token: tiene que empezar con TEST- o APP_USR-.');
  const antes = props_().getProperty('MP_TOKEN');
  props_().setProperty('MP_TOKEN', t);
  let yo;
  try { yo = mpGet_('/users/me'); } catch (e) { if (antes) props_().setProperty('MP_TOKEN', antes); else props_().deleteProperty && props_().deleteProperty('MP_TOKEN'); throw new Error('Mercado Pago no aceptó ese token: ' + mensaje_(e)); }
  const prueba = /^TEST-/.test(t) || esPrueba === true || (yo && /^TESTUSER/i.test(String(yo.nickname || '')));
  props_().setProperty('MP_CUENTA', String((yo && (yo.nickname || yo.email)) || ''));
  props_().setProperty('MP_PRUEBA', prueba ? '1' : '0');
  return 'Mercado Pago conectado ✓ ' + (yo && yo.nickname ? '(' + yo.nickname + ')' : '') + (prueba ? ' · PRUEBA' : ' · REAL');
}
function guardarSesion_(p) {
  const s = sessions_().find(x => x.id === String(p.id || '').toUpperCase()); if (!s) throw new Error('No encontré esa Session.');
  const sh = hoja_(H.SES), ocup = ocupacion_()[s.id] || { insc: 0, res: 0 };
  if (p.cupo != null) { const c = Math.floor(num_(p.cupo)); if (c < ocup.insc + ocup.res) throw new Error('El cupo no puede ser menor que los ' + (ocup.insc + ocup.res) + ' lugares ya ocupados.'); sh.getRange(s.fila, SC.CUPO).setValue(c); }
  if (p.dia) { const d = diaTxt_(p.dia); if (!d) throw new Error('Revisá la fecha.'); sh.getRange(s.fila, SC.FECHA).setValue(new Date(d + 'T12:00:00-03:00')); }
  if (p.hora) { if (!/^\d{1,2}:\d{2}$/.test(String(p.hora))) throw new Error('La hora va como 18:00.'); sh.getRange(s.fila, SC.HORA).setValue(String(p.hora)); }
  if (p.material != null) { const m = String(p.material).trim(); if (m && !/^https:\/\//.test(m)) throw new Error('El link del material tiene que empezar con https://'); sh.getRange(s.fila, SC.MATERIAL).setValue(m); }
  SpreadsheetApp.flush();
  return s.num + ' ' + s.nombre + ': guardado ✓';
}
function anularInscripto_(cod, motivo) {
  const { sh, v } = leer_(H.INS, INC), i = v.findIndex(r => r[IC.COD - 1] === cod);
  if (i < 0) throw new Error('No encontré esa inscripción.');
  if (v[i][IC.ESTADO - 1] === IE.ANUL) throw new Error('Ya estaba anulada.');
  sh.getRange(F0 + i, IC.ESTADO).setValue(IE.ANUL);
  sh.getRange(F0 + i, IC.NOTAS).setValue((v[i][IC.NOTAS - 1] ? v[i][IC.NOTAS - 1] + ' · ' : '') + 'Anulada desde la consola ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + (motivo ? ': ' + limpiar_(motivo, 200) : ''));
  SpreadsheetApp.flush();
  return v[i][IC.NOMBRE - 1] + ': anulada. Se liberó el lugar (si hay que devolver plata, hacelo desde Mercado Pago).';
}
function marcarFacturada_(orden, si, nro) {
  const { sh, v } = leer_(H.FAC, FNC), i = v.findIndex(r => r[FC.ORDEN - 1] === orden);
  if (i < 0) throw new Error('No encontré esa compra en Para facturar.');
  sh.getRange(F0 + i, FC.FACTURADA).setValue(si); sh.getRange(F0 + i, FC.NRO).setValue(limpiar_(nro, 40));
  SpreadsheetApp.flush();
  return si ? 'Marcada como facturada ✓' : 'Desmarcada.';
}

// ───────────────────────── MENÚ: ACCIONES ─────────────────────────
function aviso_(t) { try { SpreadsheetApp.getUi().alert(t); } catch (e) { console.log(t); } }
function pedir_(titulo, texto) {
  const ui = SpreadsheetApp.getUi(), r = ui.prompt(titulo, texto, ui.ButtonSet.OK_CANCEL);
  return r.getSelectedButton() === ui.Button.OK ? String(r.getResponseText() || '').trim() : null;
}
function elegirSession_(titulo) {
  const ses = sessions_(), t = pedir_(titulo, 'Escribí el ID de la Session (' + ses.map(s => s.id + ' = ' + s.nombre).join(' · ') + ')');
  if (t == null) return null;
  const s = ses.find(x => x.id === t.toUpperCase()); if (!s) { aviso_('No encontré la Session ' + t); return null; }
  return s;
}
function menuVenta() {
  const aj = ajustes_(), ui = SpreadsheetApp.getUi();
  if (aj.VENTA_ABIERTA === true) {
    if (ui.alert('Cerrar la venta', '¿Cerrar la venta? La tienda va a mostrar "Inscripción cerrada".', ui.ButtonSet.YES_NO) === ui.Button.YES) { ajuste_('VENTA_ABIERTA', false); borrarCacheEvento_(); actualizarTodo_(); }
    return;
  }
  const faltan = [];
  if (!props_().getProperty('MP_TOKEN')) faltan.push('el Access Token de Mercado Pago');
  if (!aj.SITIO) faltan.push('el link del sitio en Ajustes');
  if (aj.TRANSF_ON === true && !transfOn_(aj)) faltan.push('el alias o CBU para transferencias en Ajustes (o destildá la transferencia)');
  if (!aj.API) faltan.push('la URL del API (implementá la aplicación web y corré Instalar / reparar)');
  if (faltan.length) return aviso_('Antes de abrir falta: ' + faltan.join(', ') + '.');
  const prueba = estadoMP_().prueba;
  if (ui.alert('Abrir la venta', (prueba ? 'Ojo: estás con el token de PRUEBA de Mercado Pago (no cobra de verdad).\n\n' : '') + (aj.PRUEBA === true ? 'Modo prueba está tildado en Ajustes.\n\n' : '') + '¿Abrir la venta?', ui.ButtonSet.YES_NO) === ui.Button.YES) {
    ajuste_('VENTA_ABIERTA', true); borrarCacheEvento_(); actualizarTodo_();
  }
}
function menuActualizar() { borrarCacheEvento_(); actualizarTodo_(); aviso_('Panel y listas actualizados ✓'); }
function menuToken() {
  const t = pedir_('Mercado Pago', 'Pegá el Access Token REAL de la cuenta que cobra (Mercado Pago → Tus integraciones → Credenciales de producción).\nPara el de prueba usá la consola web (Ajustes → Mercado Pago) y tildá "Es de prueba".');
  if (t == null) return;
  try { aviso_(guardarToken_(t)); } catch (e) { aviso_(mensaje_(e)); }
}
function menuReenviar() {
  const id = pedir_('Reenviar mail', 'Número de orden (ej: O-ABCD2345 o M-…)'); if (!id) return;
  try { enviarMailsOrden_(id.toUpperCase()); aviso_('Mail reenviado ✓'); } catch (e) { aviso_(mensaje_(e)); }
}
function menuMandarLink() {
  const s = elegirSession_('Mandar el link de Meet'); if (!s) return;
  try { const n = mandarLink_(s, 'manual'); aviso_('Link enviado a ' + n + ' persona(s) ✓'); } catch (e) { aviso_(mensaje_(e)); }
}
function menuMaterial() {
  const s = elegirSession_('Mandar el material'); if (!s) return;
  try { const n = mandarMaterial_(s); aviso_('Material enviado a ' + n + ' persona(s) ✓'); } catch (e) { aviso_(mensaje_(e)); }
}
function menuRevisarPendientes() {
  const ids = leer_(H.ORD, ONC).v.filter(r => r[OC.ESTADO - 1] === EST.PEND || r[OC.ESTADO - 1] === EST.VENC).map(r => r[OC.ID - 1]).filter(id => /^O-/.test(id)).slice(-40);
  let n = 0; ids.forEach(id => { try { if (revisarOrden_(buscarOrden_(id)) === EST.APROB) n++; } catch (e) { } });
  aviso_('Revisé ' + ids.length + ' orden(es). ' + n + ' estaba(n) pagada(s) y ya quedaron inscriptas.');
}
