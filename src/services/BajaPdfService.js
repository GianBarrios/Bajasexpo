/**
 * BajaPdfService.js — vuelve a generar el PDF de una baja ya guardada.
 *
 * No se reutiliza el archivo creado al guardar (registro.archivos.pdf): quedaría
 * con el formato viejo y solo existe en el celular que registró la baja.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from './SupabaseService';
import { WEB_API_URL } from '../config';
import { generarPDF } from './PdfService';

async function existe(uri) {
  if (!uri) return false;
  try { return (await FileSystem.getInfoAsync(uri)).exists; } catch { return false; }
}

async function descargar(url, destino) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await FileSystem.downloadAsync(url, destino, {
    headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
  });
  if (res.status === 200) return res.uri;
  await FileSystem.deleteAsync(destino, { idempotent: true });
  throw new Error(`HTTP ${res.status}`);
}

/** Devuelve la foto como archivo local, descargándola si hace falta; null si no se pudo */
export async function fotoLocal(foto, nombre) {
  if (await existe(foto.uri)) return { uri: foto.uri };
  const destino = `${FileSystem.cacheDirectory}${nombre}`;
  try {
    if (foto.dataUrl) {
      await FileSystem.writeAsStringAsync(destino, foto.dataUrl.split(',')[1], { encoding: 'base64' });
      return { uri: destino };
    }
    if (foto.driveId) return { uri: await descargar(`${WEB_API_URL}/api/drive-foto?id=${encodeURIComponent(foto.driveId)}`, destino) };
    if (foto.url)     return { uri: await descargar(`${WEB_API_URL}/api/foto?url=${encodeURIComponent(foto.url)}`, destino) };
  } catch (e) {
    console.warn('[BajaPdfService] Foto no disponible:', e.message);
  }
  return null;
}

/**
 * Genera el PDF con los datos actuales del registro.
 * @returns {{ path: string, fotosFaltantes: number }}
 */
export async function regenerarPdfBaja(registro) {
  const originales = registro.fotos || {};
  const [foto1, foto2] = await Promise.all(['foto1', 'foto2'].map(k =>
    originales[k] ? fotoLocal(originales[k], `baja_${registro.id}_${k}`) : null));

  const fotosFaltantes = (originales.foto1 && !foto1 ? 1 : 0) + (originales.foto2 && !foto2 ? 1 : 0);
  const path = await generarPDF(
    registro.diagnostico, registro.bajas, { foto1, foto2 }, registro.bajas?.firma,
    FileSystem.cacheDirectory,
  );
  return { path, fotosFaltantes };
}
