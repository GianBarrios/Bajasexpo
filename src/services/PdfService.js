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
const WHITE = rgb(1, 1, 1);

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

/**
 * Cubre un "0" pre-impreso del template con un rectángulo blanco.
 */
function cover(page, x, y, w = 10, h = 10) {
  page.drawRectangle({ x: x - 1, y: y - 1, width: w, height: h, color: WHITE });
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
  // DATOS DEL USUARIO — extraído de template_pdf.pdf (plantilla en blanco)
  nombre:           { x: 173, y: 657 },
  codigo:           { x: 457, y: 657 },
  empresa:          { x: 158, y: 644 },
  puesto:           { x: 369, y: 644 },
  area:             { x: 307, y: 631 },

  // DESCRIPCIÓN DEL EQUIPO — extraído de template_pdf.pdf
  codigoActivo:     { x: 194, y: 604 },
  procesador:       { x: 424, y: 604 },
  equipo:           { x: 184, y: 591 },
  memoriaRam:       { x: 424, y: 591 },
  marcaModelo:      { x: 184, y: 578 },
  tarjetaMadre:     { x: 424, y: 578 },
  sistemaOperativo: { x: 209, y: 565 },
  discoUsado:       { x: 406, y: 565 },
  discoLibre:       { x: 476, y: 565 },

  // DIAGNÓSTICO — extraído de template_pdf.pdf
  descFalla:     { x: 72, y: 525, lines: 8, lh: 13 },
  causaFalla:    { x: 72, y: 455, lines: 5, lh: 13 },
  solucion:      { x: 72, y: 385, lines: 5, lh: 13 },
  observaciones: { x: 72, y: 315, lines: 8, lh: 13 },

  // FIRMAS — extraído de template_pdf.pdf
  firmaResponsableNombre: { x: 246, y: 235 },
  firmaImagen:            { x: 437, y: 231, w: 90, h: 12 },
};

// ─── Coordenadas — Página 2: BAJAS ───────────────────────────────────────────

const P2 = {
  // Encabezado — extraído de template_pdf.pdf (plantilla en blanco)
  numCompania:  { x: 168, y: 670 },
  compania:     { x: 356, y: 670 },

  // DATOS DEL ACTIVO
  codigoActivo: { x: 218, y: 637 },
  fechaBaja:    { x: 429, y: 637 },
  descripcion:  { x: 282, y: 620 },
  nombreResp:   { x: 160, y: 603 },
  codigoResp:   { x: 484, y: 603 },

  // POR BAJA DE ACTIVO FIJO — checkboxes (extraído de template_pdf.pdf)
  cbFuncionalidad: { x: 238, y: 569 },
  cbDeterioro:     { x: 327, y: 569 },
  cbVenta:         { x: 413, y: 569 },
  cbRobo:          { x: 501, y: 569 },
  cbCatastrofe:    { x: 236, y: 552 },
  cbMalUso:        { x: 326, y: 552 },
  cbSI:            { x: 236, y: 535 },
  cbNO:            { x: 327, y: 535 },

  colaborador: { x: 175, y: 518 },
  codColab:    { x: 484, y: 518 },

  // EXPLICACIÓN DEL MOTIVO — extraído de template_pdf.pdf
  descFalla: [
    { x: 86, y: 479 }, { x: 86, y: 462 }, { x: 86, y: 445 },
  ],
  causaFalla: [
    { x: 86, y: 428 }, { x: 86, y: 411 }, { x: 86, y: 394 },
  ],
  solucion: [
    { x: 86, y: 377 }, { x: 86, y: 360 }, { x: 86, y: 343 },
  ],

  // DOCUMENTOS QUE ACOMPAÑAN — extraído de template_pdf.pdf
  denuncia:    { xSi: 177, xNo: 197, y: 353 },
  reclamo:     { xSi: 332, xNo: 351, y: 353 },
  acta:        { xSi: 486, xNo: 506, y: 353 },
  factura:     { xSi: 177, xNo: 197, y: 336 },
  diagnostico: { xSi: 332, xNo: 351, y: 336 },
  fotografia:  { xSi: 486, xNo: 506, y: 336 },
};

// ─── Coordenadas — Página 3: FOTOS ───────────────────────────────────────────

const P3 = {
  codigoActivo: { x:  60, y: 732 },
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

  // ── Cubrir "0" pre-impresos del template ─────────────────────────────────
  // Página 1
  cover(p1, 305.7, 234.1);                        // fila Responsable del AF
  // Página 2
  cover(p2, 221.0, 637.2);                        // Código de Activo
  cover(p2, 386.8, 669.9);                        // N° de compañía
  cover(p2, 480.5, 603.3);                        // Código responsable
  cover(p2, 282.9, 603.6, 20);                    // "0,00" descripción
  cover(p2,  86.1, 428.0);                        // explicación línea 1
  cover(p2,  86.1, 444.9);                        // explicación línea 2
  cover(p2,  86.1, 461.8);                        // explicación línea 3
  cover(p2,  86.1, 478.8);                        // explicación línea 4
  // Página 3
  cover(p3,  78.1, 732.7);                        // código activo

  // ── Cubrir cuadros rojos del template ────────────────────────────────────
  // P1: "Área donde labora"
  p1.drawRectangle({ x: 140, y: 628, width: 432, height: 11, color: WHITE });
  // P2: "N° de compañía"
  p2.drawRectangle({ x: 130, y: 665, width: 80,  height: 13, color: WHITE });
  // P2: "Fecha de baja" — cubre cuadro rojo y redibuja línea negra
  p2.drawRectangle({ x: 350, y: 632, width: 224, height: 17, color: WHITE });
  p2.drawLine({ start: { x: 350, y: 632 }, end: { x: 530, y: 632 }, thickness: 0.5, color: BLACK });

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
  txt(p1, d.nombre, P1.firmaResponsableNombre.x, P1.firmaResponsableNombre.y, font, FS_SM);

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
