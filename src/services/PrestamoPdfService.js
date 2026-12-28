/**
 * PrestamoPdfService.js — llena template_prestamo.pdf (formato INFO-DG-FOR-16,
 * carta 612 × 792 pt, origen abajo-izquierda).
 * Mismas coordenadas que lib/generarPdfPrestamo.js de la web: cambiar ambas.
 */
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { dibujarFirma } from '../utils/firmaPdf';
import { fechaCorta } from '../utils/eliminacion';
import { FIRMANTES, textoObservaciones } from '../utils/prestamos';
import { escribir } from './EliminacionPdfService';
import { acomodar } from './EscalamientoPdfService';
import { b64ToBytes } from './PdfService';

const DATO = { x0: 283.4, x1: 532 };
const FILAS = {
  solicitud: 637.2, codigo_colaborador: 586.7, area: 561.4, nombre_colaborador: 536.1, puesto: 510.8,
  empresa: 485.6, lugar_trabajo: 460.3, correo: 435.0, jefe_inmediato: 409.6,
  ticket: 359.1, motivo: 333.8, tecnico_entrega: 203.0, fecha_entrega: 177.7, fecha_devolucion: 152.5,
};
const OBSERVACIONES = { x: 80.8, w: 450, arriba: 290.2, abajo: 252.9 };
// Tabla de autorizaciones: base de cada fila, en el orden de FIRMANTES
const FILAS_FIRMA = [73.2, 47.9, 22.6];
const NOMBRE = { x0: 165.6, x1: 278.6 };
const FECHA  = { x0: 450.1, x1: 533.4 };
const FIRMA  = { x: 285.8, w: 157, h: 22 };

export async function observacionesCaben(texto) {
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  return !!acomodar(texto, font, OBSERVACIONES);
}

/** Genera el PDF con los datos del registro y devuelve su ruta */
export async function generarPdfPrestamo(r) {
  const asset = Asset.fromModule(require('../../assets/template_prestamo.pdf'));
  await asset.downloadAsync();
  const plantilla = await FileSystem.readAsStringAsync(asset.localUri || asset.uri, { encoding: 'base64' });

  const pdf  = await PDFDocument.load(plantilla);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.getPage(0);

  const valores = { ...r, fecha_entrega: fechaCorta(r.fecha_entrega), fecha_devolucion: fechaCorta(r.fecha_devolucion) };
  for (const [campo, y] of Object.entries(FILAS)) {
    escribir(page, valores[campo], { ...DATO, y }, font, false, campo !== 'correo');
  }

  const texto = acomodar(textoObservaciones(r), font, OBSERVACIONES);
  if (!texto) throw new Error('Las observaciones son demasiado largas para el formato, edítalas para acortarlas.');
  texto.lineas.forEach((linea, i) => {
    page.drawText(linea, { x: OBSERVACIONES.x, y: OBSERVACIONES.arriba - texto.size * (1 + i * 1.25), size: texto.size, font });
  });

  for (const [i, { key }] of FIRMANTES.entries()) {
    const a = r.autorizaciones?.[key];
    if (!a) continue;
    const y = FILAS_FIRMA[i] + 9.5;
    escribir(page, a.nombre, { ...NOMBRE, y }, font);
    escribir(page, fechaCorta(a.fecha), { ...FECHA, y }, font);
    if (a.firma) await dibujarFirma(pdf, page, b64ToBytes(a.firma), { ...FIRMA, y: FILAS_FIRMA[i] + 2 });
  }

  const codigo = String(r.codigo_colaborador || '').replace(/[^A-Za-z0-9]+/g, '_');
  const path   = `${FileSystem.cacheDirectory}Prestamo_${codigo}_${r.fecha_entrega || ''}.pdf`;
  await FileSystem.writeAsStringAsync(path, await pdf.saveAsBase64(), { encoding: 'base64' });
  return path;
}
