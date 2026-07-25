/**
 * PdfEntregaService.js
 * Genera el PDF de Entrega usando template_entrega.pdf como base, con pdf-lib.
 * Sistema de coordenadas idéntico al de la web (pahosa-web/app/dashboard/entregas/page.js):
 *   coordenadas PyMuPDF (origen top-left, Y↓) convertidas a pdf-lib (origen bottom-left, Y↑)
 *   mediante:  tY(muY, size) = H - muY - size*0.8   y   rY(muY, h) = H - muY - h
 */

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';

// ─── Constantes ───────────────────────────────────────────────────────────────
const BLACK = rgb(0, 0, 0);
const H     = 842; // A4 alto en puntos

// ─── Coordenadas PyMuPDF → pdf-lib ──────────────────────────────────────────
const rY = (muY, h)    => H - muY - h;
const tY = (muY, size) => H - muY - size * 0.8;

// ─── Sanitización para WinAnsiEncoding ───────────────────────────────────────
function winAnsi(str) {
  return String(str ?? '').trim()
    .replace(/[–—]/g, '-')
    .replace(/['']/g, "'")
    .replace(/[""]/g, '"')
    .replace(/[^\x00-\xFF]/g, '');
}

// ─── Helper texto ──────────────────────────────────────────────────────────────
function s(v) { return v ? String(v).trim() : ''; }

// ─── Conversión base64 → Uint8Array ──────────────────────────────────────────
function b64ToBytes(b64) {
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

// ─── Cargar asset como Uint8Array ────────────────────────────────────────────
async function loadAssetBytes(moduleId) {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return b64ToBytes(b64);
}

// ─── Cargar asset de imagen como base64 (para embedPng) ─────────────────────
async function assetToBase64(src) {
  try {
    // Modelo personalizado: src = { uri: 'data:image/png;base64,...' }
    if (src && typeof src === 'object' && typeof src.uri === 'string' && src.uri.startsWith('data:')) {
      const [, b64] = src.uri.split('base64,');
      return b64 || null;
    }
    const asset = Asset.fromModule(src);
    await asset.downloadAsync();
    const uri = asset.localUri || asset.uri;
    if (!uri) return null;
    return await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  } catch (e) {
    console.warn('[PdfEntregaService] assetToBase64 error:', e?.message);
    return null;
  }
}

// ─── Checkmark (dos líneas, evita problemas de codificación) ─────────────────
function drawCheck(pg, xLeft, muYTop, innerH) {
  const bottom = rY(muYTop, innerH);
  pg.drawLine({
    start: { x: xLeft + 2.0, y: bottom + innerH * 0.42 },
    end:   { x: xLeft + 3.8, y: bottom + innerH * 0.20 },
    thickness: 1.1, color: BLACK,
  });
  pg.drawLine({
    start: { x: xLeft + 3.8, y: bottom + innerH * 0.20 },
    end:   { x: xLeft + 7.5, y: bottom + innerH * 0.75 },
    thickness: 1.1, color: BLACK,
  });
}

// ─── Filas del checklist (igual que web) ─────────────────────────────────────
const CHECK_ROWS = [
  ['dominio',             452.1],
  ['correo',              463.6],
  ['drivers',             475.2],
  ['so_actualizado',      486.7],
  ['usuario_admin',       498.2],
  ['usuario_soporte',     509.7],
  ['software_inventario', 521.3],
  ['antivirus',           532.8],
  ['cifrado',             544.3],
  ['adobe_reader',        555.8],
  ['team_viewer',         567.3],
  ['backup',              578.9],
  ['impresoras',          590.4],
  ['team_mate',           607.7],
  ['office',              625.4],
];

// ─── API pública ──────────────────────────────────────────────────────────────

export async function generarEntregaPDF(datos) {
  // 1. Cargar template
  const templateBytes = await loadAssetBytes(require('../../assets/template_entrega.pdf'));
  const pdfDoc = await PDFDocument.load(templateBytes, { ignoreEncryption: true });
  pdfDoc.registerFontkit(fontkit);

  // 2. Embeber Calibri (mismas fuentes que la web)
  let fnt, fntB;
  try {
    const [calibriBytes, calibriBBytes] = await Promise.all([
      loadAssetBytes(require('../../assets/calibri.ttf')),
      loadAssetBytes(require('../../assets/calibrib.ttf')),
    ]);
    fnt  = await pdfDoc.embedFont(calibriBytes);
    fntB = await pdfDoc.embedFont(calibriBBytes);
  } catch (e) {
    console.warn('[PdfEntregaService] Calibri no disponible, usando Helvetica:', e?.message);
    fnt  = await pdfDoc.embedFont(StandardFonts.Helvetica);
    fntB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  }

  const [p1, p2] = pdfDoc.getPages();

  // Helpers con cierre sobre fnt/fntB (igual que la web)
  const dt = (pg, text, x, muY, size, bold = false) => {
    const v = winAnsi(text);
    if (!v) return;
    pg.drawText(v, { x, y: tY(muY, size), size, font: bold ? fntB : fnt, color: BLACK });
  };

  const dtC = (pg, text, xL, xR, muY, size, bold = false) => {
    const v = winAnsi(text);
    if (!v) return;
    const font = bold ? fntB : fnt;
    const tw = font.widthOfTextAtSize(v, size);
    const x  = xL + (xR - xL - tw) / 2;
    pg.drawText(v, { x: Math.max(x, xL + 1), y: tY(muY, size), size, font, color: BLACK });
  };

  // ════ PÁGINA 1 ════

  // Lugar y Fecha (bold 11, mupdf y=186.9)
  dt(p1, s(datos.lugar_fecha), 87.9, 186.9, 11, true);

  // Nombre del colaborador (bold 11, mupdf y=213.9)
  dt(p1, s(datos.nombre_colaborador), 87.9, 213.9, 11, true);

  // Localidad (8.8pt)
  dt(p1, s(datos.localidad), 254.6, 243.2, 8.8);

  // Descripción del equipo — centrado, 8.8pt
  // Columnas: Marca 85.8-171.5 | Modelo 172.2-257.9 | No.Serie 258.6-344.4 | No.Activo 345.1-430.8
  dtC(p1, s(datos.marca),     85.8, 171.5, 311.5, 8.8);
  dtC(p1, s(datos.modelo),   172.2, 257.9, 311.5, 8.8);
  dtC(p1, s(datos.no_serie), 258.6, 344.4, 311.5, 8.8);
  dtC(p1, s(datos.no_activo),345.1, 430.8, 311.5, 8.8);

  // Hardware — centrado, 8.8pt
  // Arq 85.8-139.1 | Familia 139.8-171.5 | Gen/SKU 172.2-268.7 | Frec 269.5-322.8 | Disco 323.5-376.8 | RAM 377.5-430.8
  dtC(p1, s(datos.procesador_arquitectura), 85.8,  139.1, 393.9, 8.8);
  dtC(p1, s(datos.procesador_familia),     139.8,  171.5, 393.9, 8.8);
  dtC(p1, s(datos.procesador_generacion),  172.2,  268.7, 393.9, 8.8);
  dtC(p1, s(datos.procesador_frecuencia),  269.5,  322.8, 393.9, 8.8);
  dtC(p1, s(datos.disco_duro),             323.5,  376.8, 393.9, 8.8);
  dtC(p1, s(datos.memoria_ram),            377.5,  430.8, 393.9, 8.8);

  // Checklist SI/NO
  for (const [key, imgMuY] of CHECK_ROWS) {
    const val   = !!datos[key];
    const innerH = 8.0;
    const ckX   = val ? 314.0 : 402.5;
    drawCheck(p1, ckX, imgMuY + 1.8, innerH);
  }

  // No. Orden de Compra (8.8pt)
  dt(p1, s(datos.no_orden_compra), 188.1, 650.6, 8.8);

  // Empresa (8.8pt)
  dt(p1, s(datos.empresa), 303.2, 650.6, 8.8);

  // Observaciones — hasta 3 líneas (~58 chars c/u)
  const obs   = s(datos.observaciones);
  const chunk = 58;
  if (obs.length > chunk * 2) {
    dt(p1, obs.slice(0, chunk),        173.5, 676.0, 8.8);
    dt(p1, obs.slice(chunk, chunk * 2), 87.1, 691.9, 8.8);
    dt(p1, obs.slice(chunk * 2),        87.1, 707.8, 8.8);
  } else if (obs.length > chunk) {
    dt(p1, obs.slice(0, chunk), 173.5, 676.0, 8.8);
    dt(p1, obs.slice(chunk),     87.1, 691.9, 8.8);
  } else {
    dt(p1, obs, 173.5, 676.0, 8.8);
  }

  // ════ PÁGINA 2 ════

  // Estado Físico (11pt, mupdf y=167.1, x=163.1)
  dt(p2, s(datos.estado_fisico) || 'EQUIPO NUEVO', 163.1, 167.1, 11.0);

  // Nombres en área de firmas (mupdf y=424.5)
  dt(p2, s(datos.nombre_colaborador), 97.9,  424.5, 8.8, true);
  dt(p2, s(datos.nombre_tecnico),    270.8,  424.5, 8.8, true);

  // Firma del colaborador como imagen (sobre la línea mupdf y=368-468, ancho 151)
  const firmaData = datos.firma_tecnico || datos.firma_colaborador || datos.firma || null;
  if (firmaData && firmaData.includes('base64,')) {
    try {
      const [header, b64] = firmaData.split('base64,');
      const imgBytes = b64ToBytes(b64);
      const img = header.includes('png')
        ? await pdfDoc.embedPng(imgBytes)
        : await pdfDoc.embedJpg(imgBytes);
      p2.drawImage(img, { x: 96.3, y: rY(368, 100), width: 151, height: 100 });
    } catch (err) {
      console.warn('[PdfEntregaService] firma error:', err?.message);
    }
  }

  // Estado físico en que se entregó (mupdf y=510, x=93)
  dt(p2, s(datos.estado_fisico_entrega), 93, 510, 8.8);

  // Foto del equipo — centrada en el recuadro (igual que la web)
  // Recuadro: mupdf y=505-631 (alto=126). Imagen 130×100 centrada → x=183, muY_top=518
  if (datos.foto_equipo_src) {
    try {
      const fotoB64 = await assetToBase64(datos.foto_equipo_src);
      if (fotoB64) {
        const fotoBytes = b64ToBytes(fotoB64);
        const fotoImg   = await pdfDoc.embedPng(fotoBytes);
        p2.drawImage(fotoImg, { x: 183, y: rY(518, 100), width: 130, height: 100 });
      }
    } catch (err) {
      console.warn('[PdfEntregaService] foto equipo error:', err?.message);
    }
  }

  // ─── Guardar ──────────────────────────────────────────────────────────────
  const pdfB64 = await pdfDoc.saveAsBase64();

  const sanStr = (v) => (v || '').trim().toUpperCase()
    .replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');

  const fileName = `ENTREGA_${sanStr(datos.no_activo || datos.nombre_colaborador)}_${sanStr(datos.modelo)}.pdf`;
  const destino  = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(destino, pdfB64, { encoding: 'base64' });
  return destino;
}

export async function compartirPDFEntrega(filePath) {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/pdf',
      dialogTitle: 'Compartir Entrega PDF',
    });
  }
}
