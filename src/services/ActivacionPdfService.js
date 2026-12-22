/** ActivacionPdfService.js — PDF de Activación de Office. El dibujo está en utils/formatoActivacion.js. */
import { PDFDocument } from 'pdf-lib';
import * as FileSystem from 'expo-file-system/legacy';
import { FOTOS } from '../utils/activaciones';
import { fechaCorta } from '../utils/eliminacion';
import { dibujarFormato } from '../utils/formatoActivacion';
import { fotoLocal } from './BajaPdfService';
import { dibujarFoto, limpio, orientacion } from './EliminacionPdfService';
import { b64ToBytes, embedImagen } from './PdfService';

/**
 * Genera el PDF con los datos del registro.
 * @returns {{ path: string, fotosFaltantes: number }}
 */
export async function generarPdfActivacion(r) {
  const pdf = await PDFDocument.create();
  const { page, cajas } = await dibujarFormato(pdf, { ...r, fecha_activacion: fechaCorta(r.fecha_activacion) }, limpio);

  let fotosFaltantes = 0;
  for (const { key } of FOTOS) {
    if (!r.fotos?.[key]) continue;
    try {
      const local = await fotoLocal(r.fotos[key], `activacion_${r.id}_${key}`);
      const bytes = b64ToBytes(await FileSystem.readAsStringAsync(local.uri, { encoding: 'base64' }));
      dibujarFoto(page, await embedImagen(pdf, bytes), orientacion(bytes), cajas[key], true);
    } catch (e) {
      console.warn('[ActivacionPdfService] Foto no disponible:', e.message);
      fotosFaltantes++;
    }
  }

  const codigo = String(r.codigo_activo || '').replace(/[^A-Za-z0-9]+/g, '_');
  const path   = `${FileSystem.cacheDirectory}Activacion_Office_AF${codigo}_${r.fecha_activacion || ''}.pdf`;
  await FileSystem.writeAsStringAsync(path, await pdf.saveAsBase64(), { encoding: 'base64' });
  return { path, fotosFaltantes };
}
