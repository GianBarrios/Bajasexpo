/**
 * DiagnosticoPdfService.js — llena template_diagnostico.pdf (formato GCTS-F-726,
 * carta 612 × 792 pt, origen abajo-izquierda).
 * Mismas coordenadas que lib/generarPdfDiagnostico.js de la web: cambiar ambas.
 */
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { dibujarFirma } from '../utils/firmaPdf';
import { fechaCorta } from '../utils/eliminacion';
import { escribir } from './EliminacionPdfService';
import { b64ToBytes } from './PdfService';

const CAMPOS = {
  codigo_empleado:   { x0: 163.8, x1: 294.2, y: 633 },
  fecha:             { x0: 353.3, x1: 543,   y: 633 },
  nombre:            { x0: 116.4, x1: 543,   y: 616.2 },
  empresa:           { x0: 116.4, x1: 306.1, y: 599.4 },
  puesto:            { x0: 341.5, x1: 543,   y: 599.4 },
  area:              { x0: 163.8, x1: 543,   y: 582.6 },
  codigo_activo:     { x0: 128.3, x1: 294.2, y: 549 },
  procesador:        { x0: 377,   x1: 543,   y: 549 },
  equipo:            { x0: 128.3, x1: 294.2, y: 532.2 },
  memoria_ram:       { x0: 377,   x1: 543,   y: 532.2 },
  marca_modelo:      { x0: 140.1, x1: 294.2, y: 515.4 },
  tarjeta_madre:     { x0: 377,   x1: 543,   y: 515.4 },
  sistema_operativo: { x0: 151.9, x1: 294.2, y: 498.7 },
  disco_usado:       { x0: 412.6, x1: 460.1, y: 498.7 },
  disco_libre:       { x0: 495.5, x1: 543,   y: 498.7 },
  evaluador:         { x0: 211.2, x1: 424.5, y: 102.5 },
  responsable:       { x0: 223,   x1: 424.5, y: 78.8 },
  gestor:            { x0: 223,   x1: 424.5, y: 55.2 },
};
// Primer renglón de cada cuadro; los otros tres bajan de 16.8 en 16.8
const RENGLON = { x0: 70, x1: 543 };
const ALTO_RENGLON = 16.8;
const CUADROS = { descripcion_falla: 448.3, causa_falla: 359.4, solucion: 270.5, observaciones: 181.6 };
const FIRMAS = {
  evaluador:   { x: 460, y: 98,   w: 94, h: 24 },
  responsable: { x: 460, y: 74.3, w: 94, h: 24 },
  gestor:      { x: 460, y: 50.6, w: 94, h: 24 },
};

/** Genera el PDF con los datos del registro y devuelve su ruta */
export async function generarPdfDiagnostico(r) {
  const asset = Asset.fromModule(require('../../assets/template_diagnostico.pdf'));
  await asset.downloadAsync();
  const plantilla = await FileSystem.readAsStringAsync(asset.localUri || asset.uri, { encoding: 'base64' });

  const pdf  = await PDFDocument.load(plantilla);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.getPage(0);

  for (const [campo, caja] of Object.entries(CAMPOS)) {
    escribir(page, campo === 'fecha' ? fechaCorta(r.fecha) : r[campo], caja, font);
  }
  for (const [campo, y] of Object.entries(CUADROS)) {
    String(r[campo] || '').split('\n').slice(0, 4)
      .forEach((linea, i) => escribir(page, linea, { ...RENGLON, y: y - i * ALTO_RENGLON }, font, false));
  }

  for (const [key, casilla] of Object.entries(FIRMAS)) {
    if (r.firmas?.[key]) await dibujarFirma(pdf, page, b64ToBytes(r.firmas[key]), casilla);
  }

  const codigo = String(r.codigo_activo || '').replace(/[^A-Za-z0-9]+/g, '_');
  const path   = `${FileSystem.cacheDirectory}Diagnostico_AF${codigo}_${r.fecha || ''}.pdf`;
  await FileSystem.writeAsStringAsync(path, await pdf.saveAsBase64(), { encoding: 'base64' });
  return path;
}
