/**
 * EliminacionPdfService.js — llena template_eliminacion.pdf (formato GINFS-F-1621,
 * carta 612 × 792 pt, origen abajo-izquierda).
 * Mismas coordenadas que lib/generarPdfEliminacion.js de la web: cambiar ambas.
 */
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { dibujarFirma } from '../utils/firmaPdf';
import { MOTIVOS, TIPOS, fechaCorta } from '../utils/eliminacion';
import { b64ToBytes, embedImagen } from './PdfService';
import { fotoLocal } from './BajaPdfService';

const NEGRO = rgb(0, 0, 0);
const TAM = 9;

const CAMPOS = {
  fecha:         { x0: 116.7, x1: 248.2, y: 625.6 },
  codigo_activo: { x0: 165.9, x1: 253.5, y: 598.7 },
  tipo_activo:   { x0: 324.9, x1: 461.9, y: 598.7 },
  marca:         { x0: 118.9, x1: 195.6, y: 585.3 },
  modelo:        { x0: 238.5, x1: 309.7, y: 585.3 },
  numero_serie:  { x0: 392.8, x1: 464.0, y: 585.3 },
};
// Centro de cada casilla, en el orden de MOTIVOS y TIPOS
const CASILLAS_MOTIVO = [[475.8, 546.3], [475.8, 532.3], [476.2, 519.4], [476.2, 505.3]];
const CASILLAS_TIPO   = [[475.8, 440.2], [476.3, 426.5], [476.2, 412.9], [476.2, 398.6]];
const RENGLONES = {
  motivo_otro:   [{ x0: 85.1, x1: 523.1, y: 491.3 }, { x0: 85.1, x1: 337.0, y: 477.9 }],
  tipo_otro:     [{ x0: 85.1, x1: 523.1, y: 383.9 }, { x0: 85.1, x1: 337.0, y: 370.4 }],
  observaciones: [{ x0: 85.1, x1: 523.2, y: 330.1 }, { x0: 85.1, x1: 326.0, y: 316.6 }],
};
const CUADRO_IMAGENES = { x: 93, y: 159, w: 428, h: 114 };
// "Nombre y Firma" comparten una línea: nombre a la izquierda, firma a la derecha
const NOMBRE = { x0: 153.9, x1: 250, y: 127.4 };
const FIRMA  = { x: 254, y: 122, w: 75, h: 30 };

// Helvetica estándar solo tiene Latin-1: lo demás se cambia para que el PDF no falle
export function limpio(v, font, mayusculas = true) {
  const base  = String(v ?? '').trim();
  const texto = (mayusculas ? base.toUpperCase() : base)
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\r\n\t]+/g, ' ');
  return [...texto].map(c => { try { font.encodeText(c); return c; } catch { return '?'; } }).join('');
}

/** Escribe dentro de [x0, x1]; si no cabe, reduce la letra */
export function escribir(page, valor, { x0, x1, y }, font, centrado = true, mayusculas = true) {
  const texto = limpio(valor, font, mayusculas);
  if (!texto) return;
  const ancho = font.widthOfTextAtSize(texto, TAM);
  const size  = TAM * Math.min(1, (x1 - x0 - 2) / ancho);
  const sobra = x1 - x0 - font.widthOfTextAtSize(texto, size);
  page.drawText(texto, { x: x0 + (centrado ? sobra / 2 : 1), y, size, font, color: NEGRO });
}

function marcar(page, [cx, cy], font) {
  const ancho = font.widthOfTextAtSize('X', TAM);
  page.drawText('X', { x: cx - ancho / 2, y: cy - font.heightAtSize(TAM, { descender: false }) * 0.5, size: TAM, font, color: NEGRO });
}

/** Giro que la cámara anotó en el JPEG (EXIF 1, 3, 6 u 8); pdf-lib no lo aplica */
export function orientacion(b) {
  if (b[0] !== 0xFF || b[1] !== 0xD8) return 1;
  let i = 2;
  while (i + 4 < b.length && b[i] === 0xFF && b[i + 1] !== 0xDA) {
    if (b[i + 1] === 0xE1 && String.fromCharCode(...b.subarray(i + 4, i + 8)) === 'Exif') {
      const t   = i + 10;
      const le  = b[t] === 0x49;
      const u16 = p => (le ? b[p] | (b[p + 1] << 8) : (b[p] << 8) | b[p + 1]);
      const u32 = p => (le ? u16(p) + u16(p + 2) * 65536 : u16(p) * 65536 + u16(p + 2));
      const ifd = t + u32(t + 4);
      for (let k = 0, n = u16(ifd); k < n; k++) {
        const e = ifd + 2 + k * 12;
        if (u16(e) === 0x0112) return u16(e + 8);
      }
    }
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return 1;
}

/** Dibuja la foto derecha y centrada en la caja, sin deformarla; `arriba` la pega al borde superior */
export function dibujarFoto(page, img, giro, { x, y, w, h }, arriba = false) {
  const deLado = giro === 6 || giro === 8;
  const [ancho, alto] = deLado ? [img.height, img.width] : [img.width, img.height];
  const escala = Math.min(w / ancho, h / alto);
  const W = ancho * escala, H = alto * escala;
  const x0 = x + (w - W) / 2, y0 = arriba ? y + h - H : y + (h - H) / 2;
  // El giro es alrededor de la esquina donde se coloca la imagen
  const pos = {
    3: { x: x0 + W, y: y0 + H, rotate: degrees(180) },
    6: { x: x0,     y: y0 + H, rotate: degrees(-90) },
    8: { x: x0 + W, y: y0,     rotate: degrees(90) },
  }[giro] || { x: x0, y: y0 };
  page.drawImage(img, { ...pos, width: img.width * escala, height: img.height * escala });
}

/**
 * Genera el PDF con los datos del registro.
 * @returns {{ path: string, fotosFaltantes: number }}
 */
export async function generarPdfEliminacion(r) {
  const asset = Asset.fromModule(require('../../assets/template_eliminacion.pdf'));
  await asset.downloadAsync();
  const plantilla = await FileSystem.readAsStringAsync(asset.localUri || asset.uri, { encoding: 'base64' });

  const pdf   = await PDFDocument.load(plantilla);
  const font  = await pdf.embedFont(StandardFonts.Helvetica);
  const negra = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page  = pdf.getPage(0);

  for (const [campo, caja] of Object.entries(CAMPOS)) {
    escribir(page, campo === 'fecha' ? fechaCorta(r.fecha) : r[campo], caja, font);
  }

  MOTIVOS.forEach((m, i) => { if (r.motivo === m) marcar(page, CASILLAS_MOTIVO[i], negra); });
  TIPOS.forEach((t, i) => { if (r.tipos?.includes(t)) marcar(page, CASILLAS_TIPO[i], negra); });

  const textos = {
    motivo_otro:   r.motivo === 'Otro' ? r.motivo_otro : '',
    tipo_otro:     r.tipos?.includes('Otro') ? r.tipo_otro : '',
    observaciones: r.observaciones,
  };
  for (const [campo, cajas] of Object.entries(RENGLONES)) {
    const lineas = String(textos[campo] || '').split('\n');
    cajas.forEach((caja, i) => escribir(page, lineas[i], caja, font, false));
  }

  // Una foto ocupa todo el cuadro; dos se reparten el ancho
  let fotosFaltantes = 0;
  const fotos = [r.fotos?.foto1, r.fotos?.foto2].filter(Boolean);
  const separacion = 8;
  const ancho = (CUADRO_IMAGENES.w - separacion * (fotos.length - 1)) / (fotos.length || 1);
  for (const [i, foto] of fotos.entries()) {
    try {
      const local = await fotoLocal(foto, `eliminacion_${r.id || 'nueva'}_${i}`);
      const bytes = b64ToBytes(await FileSystem.readAsStringAsync(local.uri, { encoding: 'base64' }));
      const img   = await embedImagen(pdf, bytes);
      dibujarFoto(page, img, orientacion(bytes), { ...CUADRO_IMAGENES, x: CUADRO_IMAGENES.x + i * (ancho + separacion), w: ancho });
    } catch (e) {
      console.warn('[EliminacionPdfService] Foto no disponible:', e.message);
      fotosFaltantes++;
    }
  }

  escribir(page, r.elaborado_por, r.firma ? NOMBRE : { ...NOMBRE, x1: 329 }, font);
  if (r.firma) await dibujarFirma(pdf, page, b64ToBytes(r.firma), FIRMA);

  const codigo = String(r.codigo_activo || '').replace(/[^A-Za-z0-9]+/g, '_');
  const path   = `${FileSystem.cacheDirectory}Eliminacion_AF${codigo}_${r.fecha || ''}.pdf`;
  await FileSystem.writeAsStringAsync(path, await pdf.saveAsBase64(), { encoding: 'base64' });
  return { path, fotosFaltantes };
}
