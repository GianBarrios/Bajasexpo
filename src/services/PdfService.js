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
import { dibujarFirma } from '../utils/firmaPdf';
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

/** Convierte a MAYÚSCULAS y elimina espacios extremos */
function s(v) { return v ? String(v).trim().toUpperCase() : ''; }

/**
 * Dibuja una línea de texto alineada a la izquierda si el valor no está vacío.
 */
function txt(page, value, x, y, font, size = FS) {
  const text = s(value);
  if (!text) return;
  page.drawText(text, { x, y, size, font, color: BLACK });
}

/**
 * Dibuja texto CENTRADO entre xStart y xEnd en la fila y.
 * Si el texto es más ancho que el campo, cae al inicio (nunca desborda por izquierda).
 */
function txtC(page, value, xStart, xEnd, y, font, size = FS) {
  const text = s(value);
  if (!text) return;
  const textWidth = font.widthOfTextAtSize(text, size);
  const x = xStart + Math.max(0, (xEnd - xStart - textWidth) / 2);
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
 * Prepara líneas de texto para la zona de explicación (P2):
 * - Elimina líneas vacías (no deja huecos entre filas)
 * - Hace word-wrap para que cada línea quepa en maxWidth puntos
 */
function prepLines(value, maxWidth, font, size = FS) {
  const result = [];
  for (const raw of s(value).split('\n')) {
    if (!raw.trim()) continue;
    const words = raw.split(' ');
    let cur = '';
    for (const word of words) {
      const test = cur ? cur + ' ' + word : word;
      if (font.widthOfTextAtSize(test, size) <= maxWidth) {
        cur = test;
      } else {
        if (cur) result.push(cur);
        cur = word;
      }
    }
    if (cur) result.push(cur);
  }
  return result;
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

/** Inserta la imagen según su tipo real (las subidas desde la web pueden ser PNG) */
function embedImagen(pdfDoc, bytes) {
  const esPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  return esPng ? pdfDoc.embedPng(bytes) : pdfDoc.embedJpg(bytes);
}

// ─── Coordenadas — Página 1: DIAGNÓSTICO ─────────────────────────────────────
// xStart / xEnd delimitan el ancho del campo (para centrar el texto).

const P1 = {
  // DATOS DEL USUARIO
  // xStart / xEnd = bordes exactos de la celda medidos de las líneas del template.
  nombre:           { xStart: 114, xEnd: 363, y: 657 },
  codigo:           { xStart: 447, xEnd: 511, y: 657 },
  empresa:          { xStart: 114, xEnd: 299, y: 644 },
  puesto:           { xStart: 331, xEnd: 511, y: 644 },
  area:             { xStart: 157, xEnd: 511, y: 631 },

  // DESCRIPCIÓN DEL EQUIPO
  codigoActivo:     { xStart: 125, xEnd: 289, y: 604 },
  procesador:       { xStart: 363, xEnd: 511, y: 604 },
  equipo:           { xStart: 125, xEnd: 289, y: 591 },
  memoriaRam:       { xStart: 363, xEnd: 511, y: 591 },
  marcaModelo:      { xStart: 135, xEnd: 289, y: 578 },
  tarjetaMadre:     { xStart: 363, xEnd: 511, y: 578 },
  sistemaOperativo: { xStart: 146, xEnd: 289, y: 565 },
  discoUsado:       { xStart: 394, xEnd: 437, y: 565 },
  discoLibre:       { xStart: 468, xEnd: 511, y: 565 },

  // DIAGNÓSTICO — multi-línea: solo usan x de inicio
  descFalla:     { x: 72, y: 525, lines: 8, lh: 13 },
  causaFalla:    { x: 72, y: 455, lines: 5, lh: 13 },
  solucion:      { x: 72, y: 385, lines: 5, lh: 13 },
  observaciones: { x: 72, y: 315, lines: 8, lh: 13 },

  // FIRMAS
  // Medido en template_pdf.pdf, fila del Responsable del AF (línea en y 232):
  //   nombre: línea en x 209.3–405.1     firma: línea en x 436.6–521.3
  // La firma sobresale unos 6 pt arriba y abajo de su renglón (18 pt) para que
  // se lea bien, como una firma hecha a mano.
  firmaResponsableNombre: { xStart: 209.3, xEnd: 405.1, y: 234.5 },
  firmaCasilla:           { x: 437.5, y: 226, w: 83, h: 31 },
};

// ─── Coordenadas — Página 2: BAJAS ───────────────────────────────────────────

const P2 = {
  // xStart / xEnd = bordes exactos de la celda medidos de las líneas del template.
  numCompania:  { xStart: 129, xEnd: 206, y: 670 },
  compania:     { xStart: 250, xEnd: 526, y: 670 },

  codigoActivo: { xStart: 151, xEnd: 294, y: 637 },
  fechaBaja:    { xStart: 350, xEnd: 515, y: 637 },
  descripcion:  { xStart: 129, xEnd: 515, y: 620 },
  nombreResp:   { xStart: 162, xEnd: 416, y: 603 },
  codigoResp:   { xStart: 449, xEnd: 515, y: 603 },

  // Checkboxes — solo usan x puntual
  cbFuncionalidad: { x: 238, y: 569 },
  cbDeterioro:     { x: 327, y: 569 },
  cbVenta:         { x: 413, y: 569 },
  cbRobo:          { x: 501, y: 569 },
  cbCatastrofe:    { x: 236, y: 552 },
  cbMalUso:        { x: 326, y: 552 },
  cbSI:            { x: 236, y: 535 },
  cbNO:            { x: 327, y: 535 },

  colaborador: { xStart: 162, xEnd: 416, y: 518 },
  codColab:    { xStart: 449, xEnd: 515, y: 518 },

  // Explicación del motivo — 9 líneas continuas (desc + causa + solución fluyen juntas)
  explicacion: [
    { x: 86, y: 479 }, { x: 86, y: 462 }, { x: 86, y: 445 },
    { x: 86, y: 428 }, { x: 86, y: 411 }, { x: 86, y: 394 },
    { x: 86, y: 377 }, { x: 86, y: 360 }, { x: 86, y: 343 },
  ],

  // DOCUMENTOS QUE ACOMPAÑAN — checkboxes SI/NO
  denuncia:    { xSi: 177, xNo: 197, y: 353 },
  reclamo:     { xSi: 332, xNo: 351, y: 353 },
  acta:        { xSi: 486, xNo: 506, y: 353 },
  factura:     { xSi: 177, xNo: 197, y: 336 },
  diagnostico: { xSi: 332, xNo: 351, y: 336 },
  fotografia:  { xSi: 486, xNo: 506, y: 336 },
};

// ─── Coordenadas — Página 3: FOTOS ───────────────────────────────────────────

const P3 = {
  codigoActivo: { xStart: 49, xEnd: 115, y: 732 },
  // Mismo formato que la web (generarPdf.js): fotos apiladas y centradas
  foto1:        { x: 172, y: 490, w: 250, h: 200 },   // foto superior
  foto2:        { x: 172, y: 260, w: 250, h: 200 },   // foto inferior (30 pt de separación)
};

// ─── API pública ──────────────────────────────────────────────────────────────

export async function generarPDF(diagnostico, bajas, fotos, firma, carpeta = FileSystem.documentDirectory) {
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

  txtC(p1, d.nombre,           P1.nombre.xStart,           P1.nombre.xEnd,           P1.nombre.y,           font);
  txtC(p1, d.codigo,           P1.codigo.xStart,           P1.codigo.xEnd,           P1.codigo.y,           font);
  txtC(p1, d.empresa,          P1.empresa.xStart,          P1.empresa.xEnd,          P1.empresa.y,          font);
  txtC(p1, d.puesto,           P1.puesto.xStart,           P1.puesto.xEnd,           P1.puesto.y,           font);
  txtC(p1, d.area,             P1.area.xStart,             P1.area.xEnd,             P1.area.y,             font);

  txtC(p1, d.codigoActivo,     P1.codigoActivo.xStart,     P1.codigoActivo.xEnd,     P1.codigoActivo.y,     font);
  txtC(p1, d.procesador,       P1.procesador.xStart,       P1.procesador.xEnd,       P1.procesador.y,       font);
  txtC(p1, d.equipo,           P1.equipo.xStart,           P1.equipo.xEnd,           P1.equipo.y,           font);
  txtC(p1, d.memoriaRam,       P1.memoriaRam.xStart,       P1.memoriaRam.xEnd,       P1.memoriaRam.y,       font);
  txtC(p1, d.marcaModelo,      P1.marcaModelo.xStart,      P1.marcaModelo.xEnd,      P1.marcaModelo.y,      font);
  txtC(p1, d.tarjetaMadre,     P1.tarjetaMadre.xStart,     P1.tarjetaMadre.xEnd,     P1.tarjetaMadre.y,     font);
  txtC(p1, d.sistemaOperativo, P1.sistemaOperativo.xStart, P1.sistemaOperativo.xEnd, P1.sistemaOperativo.y, font);
  txtC(p1, d.discoUsado,       P1.discoUsado.xStart,       P1.discoUsado.xEnd,       P1.discoUsado.y,       font);
  txtC(p1, d.discoLibre,       P1.discoLibre.xStart,       P1.discoLibre.xEnd,       P1.discoLibre.y,       font);

  multi(p1, d.descripcionFalla, P1.descFalla.x, P1.descFalla.y, font, P1.descFalla.lines, P1.descFalla.lh);
  multi(p1, d.causaFalla,       P1.causaFalla.x, P1.causaFalla.y, font, P1.causaFalla.lines, P1.causaFalla.lh);
  multi(p1, d.solucion,         P1.solucion.x, P1.solucion.y, font, P1.solucion.lines, P1.solucion.lh);
  multi(p1, d.observaciones,    P1.observaciones.x, P1.observaciones.y, font, P1.observaciones.lines, P1.observaciones.lh);

  // Nombre del Responsable en la fila de firmas
  // Nombre centrado en su línea; si es muy largo se reduce la letra para que quepa
  const lineaNombre = P1.firmaResponsableNombre;
  const anchoNombre = font.widthOfTextAtSize(s(d.nombre), FS_SM);
  const tamNombre   = FS_SM * Math.min(1, (lineaNombre.xEnd - lineaNombre.xStart - 4) / (anchoNombre || 1));
  txtC(p1, d.nombre, lineaNombre.xStart, lineaNombre.xEnd, lineaNombre.y, font, tamNombre);

  // Imagen de firma digital
  if (firma) {
    try {
      await dibujarFirma(pdfDoc, p1, b64ToBytes(firma), P1.firmaCasilla);
    } catch (e) {
      console.warn('[PdfService] No se pudo embeber firma:', e.message);
    }
  }

  // ── Página 2: BAJAS ───────────────────────────────────────────────────────

  txtC(p2, b.numCompania, P2.numCompania.xStart, P2.numCompania.xEnd, P2.numCompania.y, font);
  txtC(p2, d.empresa,     P2.compania.xStart,    P2.compania.xEnd,    P2.compania.y,    font);

  txtC(p2, d.codigoActivo, P2.codigoActivo.xStart, P2.codigoActivo.xEnd, P2.codigoActivo.y, font);
  txtC(p2, b.fechaBaja,    P2.fechaBaja.xStart,    P2.fechaBaja.xEnd,    P2.fechaBaja.y,    font);
  txtC(p2, [d.equipo, d.marcaModelo].filter(Boolean).join('  '), P2.descripcion.xStart, P2.descripcion.xEnd, P2.descripcion.y, font);
  txtC(p2, d.nombre, P2.nombreResp.xStart, P2.nombreResp.xEnd, P2.nombreResp.y, font);
  txtC(p2, d.codigo, P2.codigoResp.xStart, P2.codigoResp.xEnd, P2.codigoResp.y, font);

  chk(p2, b.motivoFuncionalidad, P2.cbFuncionalidad.x, P2.cbFuncionalidad.y, font);
  chk(p2, b.motivoDeterioro,     P2.cbDeterioro.x,     P2.cbDeterioro.y,     font);
  chk(p2, b.motivoVenta,         P2.cbVenta.x,         P2.cbVenta.y,         font);
  chk(p2, b.motivoRobo,          P2.cbRobo.x,          P2.cbRobo.y,          font);
  chk(p2, b.motivoCatastrofe,    P2.cbCatastrofe.x,    P2.cbCatastrofe.y,    font);
  chk(p2, b.motivoMalUso,        P2.cbMalUso.x,        P2.cbMalUso.y,        font);
  chk(p2, b.procedeSI,           P2.cbSI.x,            P2.cbSI.y,            font);
  chk(p2, b.procedeNO,           P2.cbNO.x,            P2.cbNO.y,            font);

  txtC(p2, b.colaboradorCobrar, P2.colaborador.xStart, P2.colaborador.xEnd, P2.colaborador.y, font);
  txtC(p2, b.codigoColaborador, P2.codColab.xStart,    P2.codColab.xEnd,    P2.codColab.y,    font);

  // Explicación: las 9 líneas se llenan en orden con desc+causa+solución sin huecos
  const EXP_MAX = 418;
  const expLines = [
    ...prepLines(d.descripcionFalla, EXP_MAX, font),
    ...prepLines(d.causaFalla,       EXP_MAX, font),
    ...prepLines(d.solucion,         EXP_MAX, font),
  ];
  for (let i = 0; i < Math.min(expLines.length, P2.explicacion.length); i++) {
    txt(p2, expLines[i], P2.explicacion[i].x, P2.explicacion[i].y, font);
  }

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

  txtC(p3, d.codigoActivo, P3.codigoActivo.xStart, P3.codigoActivo.xEnd, P3.codigoActivo.y, font, FS);

  if (fotos?.foto1?.uri) {
    try {
      const b64 = await FileSystem.readAsStringAsync(fotos.foto1.uri, { encoding: 'base64' });
      const img = await embedImagen(pdfDoc, b64ToBytes(b64));
      const { x, y, w, h } = P3.foto1;
      p3.drawImage(img, { x, y, width: w, height: h });
    } catch (e) { console.warn('[PdfService] Foto1 error:', e.message); }
  }
  if (fotos?.foto2?.uri) {
    try {
      const b64 = await FileSystem.readAsStringAsync(fotos.foto2.uri, { encoding: 'base64' });
      const img = await embedImagen(pdfDoc, b64ToBytes(b64));
      const { x, y, w, h } = P3.foto2;
      p3.drawImage(img, { x, y, width: w, height: h });
    } catch (e) { console.warn('[PdfService] Foto2 error:', e.message); }
  }

  // ── Guardar ───────────────────────────────────────────────────────────────

  const pdfB64 = await pdfDoc.saveAsBase64();

  const san      = (v) => (v || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const fileName = `AF${san(d.codigoActivo)}_${san(d.nombre)}_${san(d.equipo)}.pdf`;
  const filePath = `${carpeta}${fileName}`;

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
