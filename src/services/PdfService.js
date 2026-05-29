/**
 * PdfService.js — Genera el PDF de baja usando template_pdf.pdf como base.
 * Se superpone texto e imágenes sobre el template con coordenadas exactas.
 *
 * Sistema de coordenadas pdf-lib:
 *   Origen (0,0) en ESQUINA INFERIOR-IZQUIERDA.
 *   Y crece hacia ARRIBA. Página A4 = 595.3 × 841.9 pt.
 *
 * Para ajustar posición de un campo cambia solo la constante correspondiente.
 */

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';

// ─── Color ────────────────────────────────────────────────────────────────────
const BLACK = rgb(0, 0, 0);

// ─── Tamaños de fuente ────────────────────────────────────────────────────────
const FS      = 8;   // campos normales
const FS_SM   = 7;   // texto de firma (nombre responsable)

// ─── Helpers ──────────────────────────────────────────────────────────────────

function s(v) { return v ? String(v).trim() : ''; }

/**
 * Dibuja una línea de texto si el valor no está vacío.
 */
function txt(page, value, x, y, font, size = FS) {
  const text = s(value);
  if (!text) return;
  page.drawText(text, { x, y, size, font, color: BLACK });
}

/**
 * Dibuja texto multilínea: split por \n y limita a maxLines.
 * yStart = baseline de la primera línea (va bajando con lineH).
 */
function multi(page, value, x, yStart, font, maxLines = 8, lineH = 10, size = FS) {
  const lines = s(value).split('\n');
  for (let i = 0; i < Math.min(lines.length, maxLines); i++) {
    if (lines[i].trim()) {
      page.drawText(lines[i], { x, y: yStart - i * lineH, size, font, color: BLACK });
    }
  }
}

/**
 * Marca un checkbox con "X" si checked === true.
 */
function chk(page, checked, x, y, font) {
  if (checked) page.drawText('X', { x, y, size: 7, font, color: BLACK });
}

// ─── Conversión base64 → Uint8Array (para imágenes en React Native) ───────────

function b64ToBytes(b64) {
  // Eliminar prefijo data:... si viene con él
  const clean = b64.includes(',') ? b64.split(',')[1] : b64;
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lut   = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) lut[chars.charCodeAt(i)] = i;

  const b = clean.replace(/=+$/, '');
  const n = b.length;
  const out = new Uint8Array((n * 3 / 4) | 0);
  let i = 0, j = 0;
  while (i < n) {
    const a = lut[b.charCodeAt(i++)];
    const c = lut[b.charCodeAt(i++)];
    const d = lut[b.charCodeAt(i++)];
    const e = lut[b.charCodeAt(i++)];
    out[j++] = (a << 2) | (c >> 4);
    if (d !== undefined && !isNaN(d)) out[j++] = ((c & 15) << 4) | (d >> 2);
    if (e !== undefined && !isNaN(e)) out[j++] = ((d &  3) << 6) | e;
  }
  return out;
}

// ─── Coordenadas — Página 1: DIAGNÓSTICO ─────────────────────────────────────
// Ajusta estas constantes si algún campo queda desplazado.

const P1 = {
  // DATOS DEL USUARIO
  nombre:           { x:  85, y: 650 },
  codigo:           { x: 490, y: 650 },
  empresa:          { x:  85, y: 637 },
  puesto:           { x: 380, y: 637 },
  area:             { x: 165, y: 624 },

  // DESCRIPCIÓN DEL EQUIPO
  codigoActivo:     { x: 110, y: 600 },
  procesador:       { x: 380, y: 600 },
  equipo:           { x:  85, y: 587 },
  memoriaRam:       { x: 380, y: 587 },
  marcaModelo:      { x: 130, y: 574 },
  tarjetaMadre:     { x: 380, y: 574 },
  sistemaOperativo: { x: 145, y: 561 },
  discoUsado:       { x: 405, y: 561 },
  discoLibre:       { x: 498, y: 561 },

  // DIAGNÓSTICO (multilínea, desde la primera línea hacia abajo)
  descFalla:        { x:  40, y: 530, lines: 8,  lh: 11 },
  causaFalla:       { x:  40, y: 437, lines: 5,  lh: 10 },
  solucion:         { x:  40, y: 388, lines: 5,  lh: 10 },
  observaciones:    { x:  40, y: 337, lines: 8,  lh: 10 },

  // FIRMAS (fila "Nombre del Responsable del AF")
  firmaResponsableNombre: { x: 220, y: 233 },
  firmaImagen:            { x: 450, y: 218, w: 110, h: 14 },
};

// ─── Coordenadas — Página 2: BAJAS ───────────────────────────────────────────

const P2 = {
  // Encabezado
  numCompania:  { x: 130, y: 666 },
  compania:     { x: 270, y: 666 },

  // DATOS DEL ACTIVO
  codigoActivo: { x: 175, y: 636 },
  fechaBaja:    { x: 430, y: 636 },
  descripcion:  { x: 125, y: 619 },
  nombreResp:   { x: 175, y: 599 },
  codigoResp:   { x: 450, y: 599 },

  // POR BAJA DE ACTIVO FIJO — checkboxes
  cbFuncionalidad: { x: 293, y: 567 },
  cbDeterioro:     { x: 378, y: 567 },
  cbVenta:         { x: 463, y: 567 },
  cbRobo:          { x: 537, y: 567 },
  cbCatastrofe:    { x: 296, y: 553 },
  cbMalUso:        { x: 387, y: 553 },
  cbSI:            { x: 325, y: 539 },
  cbNO:            { x: 393, y: 539 },

  colaborador: { x: 175, y: 522 },
  codColab:    { x: 490, y: 522 },

  // EXPLICACIÓN DEL MOTIVO (3 secciones × 3 líneas)
  descFalla: [
    { x: 40, y: 479 }, { x: 40, y: 466 }, { x: 40, y: 453 },
  ],
  causaFalla: [
    { x: 40, y: 436 }, { x: 40, y: 423 }, { x: 40, y: 410 },
  ],
  solucion: [
    { x: 40, y: 393 }, { x: 40, y: 380 }, { x: 40, y: 367 },
  ],

  // DOCUMENTOS QUE ACOMPAÑAN — columna Si / No por documento
  // Orden: [xSi, xNo, y]
  denuncia:    { xSi: 201, xNo: 219, y: 337 },
  reclamo:     { xSi: 381, xNo: 399, y: 337 },
  acta:        { xSi: 488, xNo: 507, y: 337 },
  factura:     { xSi: 201, xNo: 219, y: 317 },
  diagnostico: { xSi: 381, xNo: 399, y: 317 },
  fotografia:  { xSi: 488, xNo: 507, y: 317 },
};

// ─── Coordenadas — Página 3: FOTOS ───────────────────────────────────────────

const P3 = {
  codigoActivo: { x: 200, y: 800 },
  foto1:        { x:  35, y: 500, w: 250, h: 200 },
  foto2:        { x: 310, y: 500, w: 250, h: 200 },
};

// ─── API pública ──────────────────────────────────────────────────────────────

export async function generarPDF(diagnostico, bajas, fotos, firma) {
  const d = diagnostico ?? {};
  const b = bajas       ?? {};

  // 1. Cargar template
  const asset = Asset.fromModule(require('../../assets/template_pdf.pdf'));
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  const templateB64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });

  const pdfDoc = await PDFDocument.load(templateB64);
  const font   = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB  = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages  = pdfDoc.getPages();
  const [p1, p2, p3] = pages;

  // ── Página 1: DIAGNÓSTICO ─────────────────────────────────────────────────

  txt(p1, d.nombre,           P1.nombre.x,           P1.nombre.y,           font);
  txt(p1, d.codigo,           P1.codigo.x,           P1.codigo.y,           font);
  txt(p1, d.empresa,          P1.empresa.x,          P1.empresa.y,          font);
  txt(p1, d.puesto,           P1.puesto.x,           P1.puesto.y,           font);
  txt(p1, d.area,             P1.area.x,             P1.area.y,             font);

  txt(p1, d.codigoActivo,     P1.codigoActivo.x,     P1.codigoActivo.y,     font);
  txt(p1, d.procesador,       P1.procesador.x,       P1.procesador.y,       font);
  txt(p1, d.equipo,           P1.equipo.x,           P1.equipo.y,           font);
  txt(p1, d.memoriaRam,       P1.memoriaRam.x,       P1.memoriaRam.y,       font);
  txt(p1, d.marcaModelo,      P1.marcaModelo.x,      P1.marcaModelo.y,      font);
  txt(p1, d.tarjetaMadre,     P1.tarjetaMadre.x,     P1.tarjetaMadre.y,     font);
  txt(p1, d.sistemaOperativo, P1.sistemaOperativo.x, P1.sistemaOperativo.y, font);
  txt(p1, d.discoUsado,       P1.discoUsado.x,       P1.discoUsado.y,       font);
  txt(p1, d.discoLibre,       P1.discoLibre.x,       P1.discoLibre.y,       font);

  multi(p1, d.descripcionFalla, P1.descFalla.x, P1.descFalla.y, font, P1.descFalla.lines, P1.descFalla.lh);
  multi(p1, d.causaFalla,       P1.causaFalla.x, P1.causaFalla.y, font, P1.causaFalla.lines, P1.causaFalla.lh);
  multi(p1, d.solucion,         P1.solucion.x, P1.solucion.y, font, P1.solucion.lines, P1.solucion.lh);
  multi(p1, d.observaciones,    P1.observaciones.x, P1.observaciones.y, font, P1.observaciones.lines, P1.observaciones.lh);

  // Nombre del Responsable en la fila de firmas
  txt(p1, d.nombre, P1.firmaResponsableNombre.x, P1.firmaResponsableNombre.y, fontB, FS_SM);

  // Imagen de firma digital
  if (firma) {
    try {
      const firmaBytes = b64ToBytes(firma);
      const firmaImg   = await pdfDoc.embedPng(firmaBytes);
      const { w, h, x, y } = P1.firmaImagen;
      p1.drawImage(firmaImg, { x, y, width: w, height: h });
    } catch (e) {
      console.warn('[PdfService] No se pudo embeber firma:', e.message);
    }
  }

  // ── Página 2: BAJAS ───────────────────────────────────────────────────────

  txt(p2, b.numCompania,  P2.numCompania.x,  P2.numCompania.y,  font);
  txt(p2, d.empresa,      P2.compania.x,     P2.compania.y,     font);

  txt(p2, d.codigoActivo,   P2.codigoActivo.x, P2.codigoActivo.y, font);
  txt(p2, b.fechaBaja,      P2.fechaBaja.x,    P2.fechaBaja.y,    font);
  txt(p2, [d.equipo, d.marcaModelo].filter(Boolean).join('  '), P2.descripcion.x, P2.descripcion.y, font);
  txt(p2, d.nombre,  P2.nombreResp.x, P2.nombreResp.y, font);
  txt(p2, d.codigo,  P2.codigoResp.x, P2.codigoResp.y, font);

  chk(p2, b.motivoFuncionalidad, P2.cbFuncionalidad.x, P2.cbFuncionalidad.y, font);
  chk(p2, b.motivoDeterioro,     P2.cbDeterioro.x,     P2.cbDeterioro.y,     font);
  chk(p2, b.motivoVenta,         P2.cbVenta.x,         P2.cbVenta.y,         font);
  chk(p2, b.motivoRobo,          P2.cbRobo.x,          P2.cbRobo.y,          font);
  chk(p2, b.motivoCatastrofe,    P2.cbCatastrofe.x,    P2.cbCatastrofe.y,    font);
  chk(p2, b.motivoMalUso,        P2.cbMalUso.x,        P2.cbMalUso.y,        font);
  chk(p2, b.procedeSI,           P2.cbSI.x,            P2.cbSI.y,            font);
  chk(p2, b.procedeNO,           P2.cbNO.x,            P2.cbNO.y,            font);

  txt(p2, b.colaboradorCobrar,  P2.colaborador.x, P2.colaborador.y, font);
  txt(p2, b.codigoColaborador,  P2.codColab.x,    P2.codColab.y,    font);

  // Texto multilínea de explicación (hasta 3 líneas por sección)
  const wrapLine = (text, idx) => s(text).split('\n')[idx] || '';
  for (let i = 0; i < P2.descFalla.length; i++)  txt(p2, wrapLine(d.descripcionFalla, i), P2.descFalla[i].x,  P2.descFalla[i].y,  font);
  for (let i = 0; i < P2.causaFalla.length; i++) txt(p2, wrapLine(d.causaFalla, i),       P2.causaFalla[i].x, P2.causaFalla[i].y, font);
  for (let i = 0; i < P2.solucion.length; i++)   txt(p2, wrapLine(d.solucion, i),          P2.solucion[i].x,   P2.solucion[i].y,   font);

  // Documentos que acompañan (Si / No)
  const doc = (pg, field, val) => {
    chk(pg, val,  field.xSi, field.y, font);
    chk(pg, !val, field.xNo, field.y, font);
  };
  doc(p2, P2.denuncia,    b.denunciaMP);
  doc(p2, P2.reclamo,     b.reclamoSeguro);
  doc(p2, P2.acta,        b.actaNotarial);
  doc(p2, P2.factura,     b.facturaVenta);
  doc(p2, P2.diagnostico, b.diagnosticoTecnico);
  doc(p2, P2.fotografia,  b.fotografia);

  // ── Página 3: FOTOS ───────────────────────────────────────────────────────

  txt(p3, d.codigoActivo, P3.codigoActivo.x, P3.codigoActivo.y, fontB, 11);

  if (fotos?.foto1?.uri) {
    try {
      const b64 = await FileSystem.readAsStringAsync(fotos.foto1.uri, { encoding: 'base64' });
      const img = await pdfDoc.embedJpg(b64ToBytes(b64));
      const { x, y, w, h } = P3.foto1;
      p3.drawImage(img, { x, y, width: w, height: h });
    } catch (e) { console.warn('[PdfService] Foto1 error:', e.message); }
  }
  if (fotos?.foto2?.uri) {
    try {
      const b64 = await FileSystem.readAsStringAsync(fotos.foto2.uri, { encoding: 'base64' });
      const img = await pdfDoc.embedJpg(b64ToBytes(b64));
      const { x, y, w, h } = P3.foto2;
      p3.drawImage(img, { x, y, width: w, height: h });
    } catch (e) { console.warn('[PdfService] Foto2 error:', e.message); }
  }

  // ── Guardar ───────────────────────────────────────────────────────────────

  const pdfB64 = await pdfDoc.saveAsBase64();

  const codigo   = (d.codigoActivo || 'AF').replace(/[^a-zA-Z0-9]/g, '_');
  const ts       = new Date().toISOString().slice(0, 10);
  const fileName = `Baja_${codigo}_${ts}.pdf`;
  const filePath = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, pdfB64, { encoding: 'base64' });
  return filePath;
}

export async function compartirPDF(filePath) {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/pdf',
      dialogTitle: 'Compartir Reporte PDF',
    });
  }
}
