/**
 * EliminacionService.js — registros de Eliminación de Información.
 * Tabla `eliminacion_informacion`, compartida con la web. Sin conexión, el
 * registro queda en la cola local y se envía después.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from './SupabaseService';
import { WEB_API_URL } from '../config';
import { sanitizarObjeto } from '../utils/sanitizar';
import { ESTADOS, porRealizar } from '../utils/eliminacion';
import { agregarAColaOffline, eliminarDeColaOffline, obtenerColaOffline } from './OfflineService';
import { copiarFotoSegura, esErrorDeAuth, esErrorDeRed } from './StorageService';

const TABLA = 'eliminacion_informacion';
const TIPO  = 'eliminacion';

// El id se crea en el celular: si un envío se repite, la base rechaza el duplicado
export function nuevoId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const n = Math.floor(Math.random() * 16);
    return (c === 'x' ? n : (n & 3) | 8).toString(16);
  });
}

export const esReintentable = e => esErrorDeRed(e) || esErrorDeAuth(e);

/**
 * Deja la foto lista para guardar: sube a Drive las nuevas. Si Drive la rechaza se
 * guarda dentro del registro, igual que la web. Sin red lanza error: así el
 * registro espera en la cola en vez de guardarse sin sus fotos.
 */
export async function prepararFoto(foto, nombre) {
  if (!foto) return null;
  if (foto.driveId) return { driveId: foto.driveId };
  if (foto.dataUrl) return { dataUrl: foto.dataUrl };

  const base64 = await FileSystem.readAsStringAsync(foto.uri, { encoding: 'base64' });
  const mimeType = base64.startsWith('iVBOR') ? 'image/png' : base64.startsWith('UklGR') ? 'image/webp' : 'image/jpeg';
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('No autenticado: revisa tu conexión o inicia sesión de nuevo');
  const res = await fetch(`${WEB_API_URL}/api/upload-foto`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ base64, mimeType, fileName: `${nombre}.${mimeType.split('/')[1].replace('jpeg', 'jpg')}` }),
  });
  if (res.ok) {
    const { driveId } = await res.json();
    if (driveId) return { driveId };
  }
  console.warn('[EliminacionService] Drive no aceptó la foto, se guarda en el registro:', res.status);
  return { dataUrl: `data:${mimeType};base64,${base64}` };
}

async function prepararFotos(fotos, id) {
  const [foto1, foto2] = await Promise.all([
    prepararFoto(fotos?.foto1, `eliminacion_${id}_1`),
    prepararFoto(fotos?.foto2, `eliminacion_${id}_2`),
  ]);
  return { foto1, foto2 };
}

function armarFila(form, firma) {
  const limpio = sanitizarObjeto(form);
  return {
    ...limpio,
    motivo_otro: form.motivo === 'Otro' ? limpio.motivo_otro : null,
    tipo_otro:   form.tipos.includes('Otro') ? limpio.tipo_otro : null,
    firma:       firma || null, // sin sanitizar: es una imagen data:
  };
}

const estadoPorFirma = firma => (firma ? 'Firmada' : ESTADOS[0]);

async function insertar(fila, fotos) {
  const { error } = await supabase.from(TABLA).insert({ ...fila, fotos: await prepararFotos(fotos, fila.id) });
  if (error && error.code !== '23505') throw error; // 23505: ya se había guardado
}

/** Guarda un registro nuevo. Devuelve { offline: true } si quedó en la cola local. */
export async function guardarEliminacion(form, fotos, firma, perfil) {
  const { data: { session } } = await supabase.auth.getSession();
  // Sin red y con la sesión por renovar no hay `session`: se usa el perfil en memoria
  const userId = session?.user?.id || perfil?.id;
  if (!userId) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

  const id   = nuevoId();
  const fila = {
    id, ...armarFila(form, firma), estado: estadoPorFirma(firma),
    tecnico_id: userId, tecnico_nombre: perfil?.nombre || '',
  };

  try {
    if (!session) throw new Error('offline');
    await insertar(fila, fotos);
    return { offline: false };
  } catch (e) {
    if (!esReintentable(e)) throw e;
    // La foto de la cámara es temporal: se copia para que siga ahí al enviarla
    const [uri1, uri2] = await Promise.all([
      copiarFotoSegura(fotos?.foto1?.uri, id, 1), copiarFotoSegura(fotos?.foto2?.uri, id, 2),
    ]);
    const locales = { foto1: uri1 ? { uri: uri1 } : null, foto2: uri2 ? { uri: uri2 } : null };
    await agregarAColaOffline({ tipo: TIPO, fila, fotos: locales, userId });
    return { offline: true };
  }
}

/** Actualiza un registro ya guardado (necesita conexión) */
export async function actualizarEliminacion(original, form, fotos, firma) {
  const fila = armarFila(form, firma);
  // El estado sigue a la firma solo cuando la firma cambió (pudo firmarse en papel)
  if (porRealizar(original) || (firma || null) !== (original.firma || null)) fila.estado = estadoPorFirma(firma);
  try {
    fila.fotos = await prepararFotos(fotos, original.id);
    const { data, error } = await supabase.from(TABLA).update(fila).eq('id', original.id).select('id');
    if (error) throw error;
    // Sin sesión la base no da error: simplemente no cambia nada
    if (!data?.length) throw new Error('No se guardó: el registro ya no existe o tu sesión se cerró.');
  } catch (e) {
    throw esErrorDeRed(e) ? new Error('Para guardar los cambios necesitas conexión a internet.') : e;
  }
}

export async function cambiarEstadoEliminacion(id, estado) {
  const { error } = await supabase.from(TABLA).update({ estado }).eq('id', id);
  if (error) throw error;
}

/** Borra un registro ya guardado (necesita conexión) */
export async function eliminarEliminacion(id) {
  const { data, error } = await supabase.from(TABLA).delete().eq('id', id).select('id');
  if (error) throw esErrorDeRed(error) ? new Error('Para eliminar el registro necesitas conexión a internet.') : error;
  // Sin permiso la base no da error: simplemente no borra nada
  if (!data?.length) throw new Error('No se eliminó: ya no existe o no tienes permiso para eliminarlo.');
}

async function pendientes() {
  return (await obtenerColaOffline()).filter(i => i.tipo === TIPO);
}

/** Registros que esperan en el teléfono, el más reciente primero */
export async function obtenerPendientes() {
  return (await pendientes()).reverse().map(i => ({
    ...i.fila, fotos: i.fotos, created_at: i.guardadoEn, _localId: i.localId,
  }));
}

/** Pendientes locales primero, luego los de la base. `sinConexion`: solo hay locales. */
export async function obtenerEliminaciones() {
  const locales = await obtenerPendientes();
  const { data, error } = await supabase.from(TABLA).select('*').order('created_at', { ascending: false });
  if (error && !esErrorDeRed(error)) throw error;
  const ids = new Set(locales.map(r => r.id));
  return { registros: [...locales, ...(data || []).filter(r => !ids.has(r.id))], sinConexion: !!error };
}

/** Quita un pendiente de la cola junto con sus copias de fotos */
export async function eliminarPendiente(localId) {
  const item = (await pendientes()).find(i => i.localId === localId);
  await eliminarDeColaOffline(localId);
  for (const f of [item?.fotos?.foto1, item?.fotos?.foto2]) {
    if (f?.uri) await FileSystem.deleteAsync(f.uri, { idempotent: true }).catch(() => {});
  }
}

let sincronizando = null;
/**
 * Envía los pendientes de la cola. Uno que falla se conserva para reintentar;
 * nunca se descarta. Devuelve { enviados, fallidos, motivo }.
 */
export function sincronizarEliminaciones() {
  // Si ya hay un envío en curso se espera ese, para no mandar dos veces lo mismo
  sincronizando ??= enviarPendientes().finally(() => { sincronizando = null; });
  return sincronizando;
}

async function enviarPendientes() {
  const cola = await pendientes();
  let enviados = 0, motivo = '';
  const { data: { session } } = cola.length ? await supabase.auth.getSession() : { data: {} };
  for (const item of cola) {
    try {
      if (!session) throw new Error('Sin conexión o sesión vencida');
      // La base solo acepta registros del usuario con sesión iniciada
      if (item.userId !== session.user.id) throw new Error('Pertenece a otro usuario: debe iniciar sesión quien lo creó');
      await insertar(item.fila, item.fotos);
      await eliminarPendiente(item.localId);
      enviados++;
    } catch (e) {
      motivo = esErrorDeRed(e) ? 'Sin conexión a internet' : e.message;
    }
  }
  return { enviados, fallidos: cola.length - enviados, motivo };
}
