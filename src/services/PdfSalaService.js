/**
 * PdfSalaService.js
 * Genera el PDF de Sala de Reuniones (Check List Biométricos) usando
 * template_sala.pdf como base con pdf-lib.
 *
 * Coordenadas PyMuPDF (top-left, Y↓) → pdf-lib (bottom-left, Y↑):
 *   tY(muY, size) = H - muY - size * 0.8
 *   rY(muY, h)   = H - muY - h
 */

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';

const BLACK = rgb(0, 0, 0);
const GRAY  = rgb(0.35, 0.35, 0.35);
const H     = 841.7; // A4 alto

const rY = (muY, h)    => H - muY - h;
const tY = (muY, size) => H - muY - size * 0.8;

function winAnsi(str) {
  return String(str ?? '').trim()
    .replace(/[–—]/g, '-')
    .replace(/['']/g, "'")
    .replace(/[""]/g, '"')
    .replace(/[^\x00-\xFF]/g, '');
}

function b64ToBytes(b64) {
  const clean = b64.includes(',') ? b64.split(',')[1] : b64;
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lut   = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) lut[chars.charCodeAt(i)] = i;
  const b   = clean.replace(/=+$/, '');
  const n   = b.length;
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

async function loadAssetBytes(moduleId) {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return b64ToBytes(b64);
}

// Y superior e inferior de cada fila del checklist (PyMuPDF)
const ROW_TOP = [255.5,269.1,284.5,299.8,315.2,330.5,345.9,361.3,376.6,392.0,407.3,422.7,438.1,453.4,468.8];
const ROW_BOT = [269.1,284.5,299.8,315.2,330.5,345.9,361.3,376.6,392.0,407.3,422.7,438.1,453.4,468.8,500.5];

const X_SI = 430; // centro de columna SI
const X_NO = 489; // centro de columna NO

function drawCheck(pg, xLeft, muYCenter, innerH = 10) {
  const muYTop = muYCenter - innerH / 2;
  const bottom = rY(muYTop, innerH);
  pg.drawLine({
    start: { x: xLeft + 2,   y: bottom + innerH * 0.42 },
    end:   { x: xLeft + 3.8, y: bottom + innerH * 0.20 },
    thickness: 1.2, color: BLACK,
  });
  pg.drawLine({
    start: { x: xLeft + 3.8, y: bottom + innerH * 0.20 },
    end:   { x: xLeft + 7.5, y: bottom + innerH * 0.75 },
    thickness: 1.2, color: BLACK,
  });
}

// ─── API pública ──────────────────────────────────────────────────────────────

export async function generarSalaPDF(datos) {
  // 1. Cargar template
  const templateBytes = await loadAssetBytes(require('../../assets/template_biometrico.pdf'));
  const pdfDoc = await PDFDocument.load(templateBytes, { ignoreEncryption: true });
  pdfDoc.registerFontkit(fontkit);

  // 2. Fuentes
  let fnt, fntB;
  try {
    const [cb, cbb] = await Promise.all([
      loadAssetBytes(require('../../assets/calibri.ttf')),
      loadAssetBytes(require('../../assets/calibrib.ttf')),
    ]);
    fnt  = await pdfDoc.embedFont(cb);
    fntB = await pdfDoc.embedFont(cbb);
  } catch {
    fnt  = await pdfDoc.embedFont(StandardFonts.Helvetica);
    fntB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  }

  const [p1] = pdfDoc.getPages();

  const dt = (text, x, muY, size, bold = false) => {
    const v = winAnsi(text);
    if (!v) return;
    p1.drawText(v, { x, y: tY(muY, size), size, font: bold ? fntB : fnt, color: BLACK });
  };

  // 3. Checklist — checkmarks en columnas SI/NO
  const ITEMS_KEYS = [
    'limpieza_gabinete','ups_funcionando','conexiones_electricas','conexiones_red',
    'alineacion_antena','teclado_numerico','mouse_funcional','switch_estado',
    'monitor_funcionando','revision_ups','cables_vga','cables_poder',
    'depuracion_temp','antivirus','biometrico_operativo',
  ];
  ITEMS_KEYS.forEach((key, i) => {
    const val = datos.checklist[key];
    if (val === null || val === undefined) return;
    const centerY = (ROW_TOP[i] + ROW_BOT[i]) / 2;
    drawCheck(p1, val ? X_SI - 4 : X_NO - 4, centerY);
  });

  // 4. Texto: Técnico, Finca, Fecha, Observaciones
  dt(datos.tecnico, 228, 531.4, 8.5);
  dt(datos.finca,   121, 573.0, 8.5);

  const fechaFmt = datos.fecha
    ? datos.fecha.split('-').reverse().join('/')
    : '';
  dt(fechaFmt, 152, 593.5, 8.5);

  const obs = winAnsi(datos.observaciones || '');
  const chunk = 70;
  [0,1,2,3].forEach(li => {
    const slice = obs.slice(li * chunk, (li + 1) * chunk);
    if (slice) dt(slice, 121, 666 + li * 13, 8.0);
  });

  // 5. Área "Persona que atendió" (y=722-757)
  p1.drawRectangle({
    x: 109.9, y: rY(722, 35),
    width: 409.2, height: 35,
    borderColor: BLACK, borderWidth: 0.5,
  });
  p1.drawText(winAnsi('Persona que atendio la visita:'), {
    x: 113, y: tY(726, 7.5), size: 7.5, font: fnt, color: GRAY,
  });
  dt(datos.nombre_atiende || '', 113, 737, 9.5, true);

  // 6. Área de firma (y=759-833)
  p1.drawRectangle({
    x: 109.9, y: rY(759, 74),
    width: 409.2, height: 74,
    borderColor: BLACK, borderWidth: 0.5,
  });
  p1.drawText(winAnsi('Firma:'), {
    x: 113, y: tY(763, 7.5), size: 7.5, font: fnt, color: GRAY,
  });

  if (datos.firma) {
    try {
      const imgBytes = b64ToBytes(datos.firma);
      const img      = await pdfDoc.embedPng(imgBytes);
      const maxW = 390, maxH = 58;
      const scale = Math.min(maxW / img.width, maxH / img.height);
      const sw = img.width * scale, sh = img.height * scale;
      p1.drawImage(img, {
        x: 109.9 + (409.2 - sw) / 2,
        y: rY(771, sh),
        width: sw, height: sh,
      });
    } catch (e) { console.warn('[PdfSalaService] firma embed:', e?.message); }
  }

  // ── Página 2: 3 fotos verticales ─────────────────────────────────────────
  const PW = 595.28, PH = 841.89;
  const fp = pdfDoc.addPage([PW, PH]);

  fp.drawText(winAnsi('FOTOGRAFIAS'), {
    x: PW / 2 - 45, y: PH - 35,
    size: 13, font: fntB, color: BLACK,
  });

  const MARGIN_X = 40;
  const IMG_W    = PW - MARGIN_X * 2;
  const SLOT_H   = 230;
  const SLOTS = [
    { label: 'Foto 1', yBottom: 522 },
    { label: 'Foto 2', yBottom: 281 },
    { label: 'Foto 3', yBottom:  40 },
  ];

  for (let i = 0; i < 3; i++) {
    const slot = SLOTS[i];
    const b64  = datos.fotos[i]; // base64 puro sin prefijo

    fp.drawText(winAnsi(slot.label), {
      x: MARGIN_X, y: slot.yBottom + SLOT_H + 5,
      size: 9, font: fntB, color: GRAY,
    });
    fp.drawRectangle({
      x: MARGIN_X, y: slot.yBottom,
      width: IMG_W, height: SLOT_H,
      borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.5,
    });

    if (!b64) continue;
    try {
      const imgBytes = b64ToBytes(b64);
      // Intentar JPEG primero, si falla intentar PNG
      let img;
      try { img = await pdfDoc.embedJpg(imgBytes); }
      catch { img = await pdfDoc.embedPng(imgBytes); }

      const scale = Math.min(IMG_W / img.width, SLOT_H / img.height);
      const sw = img.width * scale, sh = img.height * scale;
      fp.drawImage(img, {
        x: MARGIN_X + (IMG_W - sw) / 2,
        y: slot.yBottom + (SLOT_H - sh) / 2,
        width: sw, height: sh,
      });
    } catch (e) { console.warn(`[PdfSalaService] foto ${i+1}:`, e?.message); }
  }

  // ── Guardar y compartir ───────────────────────────────────────────────────
  const pdfBytes = await pdfDoc.save();
  const b64out   = uint8ToBase64(pdfBytes);

  // Sanitizar nombre: quitar acentos, dejar solo alfanuméricos y guiones bajos
  const safeFinca = (datos.finca || 'informe')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .toUpperCase()
    .slice(0, 30);
  const safeFecha = (datos.fecha || '').replace(/[^0-9]/g, '');
  const nombre = `BIOMET_${safeFinca}_${safeFecha || Date.now()}.pdf`;

  // Usar documentDirectory con fallback a cacheDirectory
  const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!baseDir) throw new Error('No se encontro directorio de almacenamiento en este dispositivo.');
  const uri = baseDir + nombre;

  await FileSystem.writeAsStringAsync(uri, b64out, { encoding: 'base64' });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Compartir informe de sala' });
}

function uint8ToBase64(bytes) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '', i = 0;
  while (i < bytes.length) {
    const a = bytes[i++], b = bytes[i++], c = bytes[i++];
    out += chars[a >> 2] + chars[((a & 3) << 4) | (b >> 4)];
    out += b === undefined ? '==' : (chars[((b & 15) << 2) | (c >> 6)] + (c === undefined ? '=' : chars[c & 63]));
  }
  return out;
}
