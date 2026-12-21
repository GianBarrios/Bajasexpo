/**
 * TrasladoPdfService.js — llena template_traslado.pdf (formato GCTS-F-1083,
 * carta 612 × 792 pt, origen abajo-izquierda).
 * Mismas coordenadas que lib/generarPdfTraslado.js de la web: cambiar ambas.
 */
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { dibujarFirma } from '../utils/firmaPdf';
import { fechaCorta } from '../utils/eliminacion';
import { MOTIVOS_RESPONSABLE } from '../utils/traslados';
import { escribir } from './EliminacionPdfService';
import { b64ToBytes } from './PdfService';

// Mitad izquierda (entrega, envía) y derecha (recibe)
const IZQ = { x0: 23, x1: 278 };
const DER = { x0: 317.5, x1: 572.5 };
const CAMPOS = {
  compania:      { x0: 171, x1: 589, y: 635.5 },
  no_compania:   { x0: 152, x1: 240, y: 607.7 },
  codigo_activo: { x0: 133, x1: 296, y: 552.1 },
  fecha:         { x0: 428, x1: 589, y: 552.1 },
  descripcion:   { x0: 115, x1: 589, y: 524.3 },
  entrega_nombre: { ...IZQ, y: 330.2 }, entrega_codigo:        { ...IZQ, y: 302.3 },
  entrega_unidad: { ...IZQ, y: 274.6 }, entrega_codigo_unidad: { ...IZQ, y: 246.8 },
  recibe_nombre:  { ...DER, y: 330.2 }, recibe_codigo:         { ...DER, y: 302.3 },
  recibe_unidad:  { ...DER, y: 274.6 }, recibe_codigo_unidad:  { ...DER, y: 246.8 },
  envia_autoriza:  { ...IZQ, y: 163.3 }, envia_puesto:  { ...IZQ, y: 135.5 }, envia_gestor:  { ...IZQ, y: 79.9 },
  recibe_autoriza: { ...DER, y: 163.3 }, recibe_puesto: { ...DER, y: 135.5 }, recibe_gestor: { ...DER, y: 79.9 },
};
// Recuadros del motivo, de arriba abajo
const FILAS_MOTIVO = [454.8, 427, 399.2];
const MOTIVO_RESPONSABLE = { x0: 187.5, x1: 278 };
const MOTIVO_UBICACION   = { x0: 482, x1: 572.5 };
const FIRMAS = {
  envia_autoriza:  { x: 75,  y: 105.5, w: 200, h: 24 },
  recibe_autoriza: { x: 370, y: 105.5, w: 200, h: 24 },
  envia_gestor:    { x: 103, y: 37,    w: 190, h: 36 },
  recibe_gestor:   { x: 398, y: 37,    w: 190, h: 36 },
};

/** Genera el PDF con los datos del registro y devuelve su ruta */
export async function generarPdfTraslado(r) {
  const asset = Asset.fromModule(require('../../assets/template_traslado.pdf'));
  await asset.downloadAsync();
  const plantilla = await FileSystem.readAsStringAsync(asset.localUri || asset.uri, { encoding: 'base64' });

  const pdf  = await PDFDocument.load(plantilla);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.getPage(0);

  for (const [campo, caja] of Object.entries(CAMPOS)) {
    escribir(page, campo === 'fecha' ? fechaCorta(r.fecha) : r[campo], caja, font);
  }

  const i = MOTIVOS_RESPONSABLE.indexOf(r.motivo_responsable);
  if (i >= 0) escribir(page, 'X', { ...MOTIVO_RESPONSABLE, y: FILAS_MOTIVO[i] }, font);
  const ubicacion = [r.ubicacion === 'Temporal' && 'X', r.tiempo_prestamo, r.ubicacion === 'Definitiva' && 'X'];
  ubicacion.forEach((v, n) => escribir(page, v || '', { ...MOTIVO_UBICACION, y: FILAS_MOTIVO[n] }, font));

  for (const [key, casilla] of Object.entries(FIRMAS)) {
    if (r.firmas?.[key]) await dibujarFirma(pdf, page, b64ToBytes(r.firmas[key]), casilla);
  }

  const codigo = String(r.codigo_activo || '').replace(/[^A-Za-z0-9]+/g, '_');
  const path   = `${FileSystem.cacheDirectory}Traslado_AF${codigo}_${r.fecha || ''}.pdf`;
  await FileSystem.writeAsStringAsync(path, await pdf.saveAsBase64(), { encoding: 'base64' });
  return path;
}
