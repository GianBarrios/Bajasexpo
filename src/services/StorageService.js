import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from './SupabaseService';
import { WEB_API_URL } from '../config';
import { sanitizarObjeto } from '../utils/sanitizar';
import { limpiarBaja } from '../utils/firmasBaja';
import {
  agregarAColaOffline,
  obtenerBajasOffline,
  eliminarDeColaOffline,
  queueItemToRegistro,
} from './OfflineService';

const FOTOS_DIR = `${FileSystem.documentDirectory}fotos_guardadas/`;

// ─── Internos ────────────────────────────────────────────────────────────────

async function ensureFotosDir() {
  const info = await FileSystem.getInfoAsync(FOTOS_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(FOTOS_DIR, { intermediates: true });
  }
}

export async function copiarFotoSegura(uri, id, num) {
  if (!uri) return null;
  try {
    await ensureFotosDir();
    const destino = `${FOTOS_DIR}${id}_foto${num}.jpg`;
    if (uri.startsWith(FOTOS_DIR)) return uri;
    await FileSystem.copyAsync({ from: uri, to: destino });
    return destino;
  } catch {
    return uri;
  }
}

/**
 * Sube una foto a Google Drive a través del servidor web pahosa-web.
 * La clave OAuth vive en el servidor — el celular nunca la ve.
 */
async function subirFotoDrive(uriLocal, fileName) {
  if (!uriLocal) return null;
  try {
    const base64 = await FileSystem.readAsStringAsync(uriLocal, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const { data: { session } } = await supabase.auth.getSession();

    const res = await fetch(`${WEB_API_URL}/api/upload-foto`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: JSON.stringify({ base64, mimeType: 'image/jpeg', fileName }),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`HTTP ${res.status}: ${txt}`);
    }

    const { driveId } = await res.json();
    console.log('Foto subida a Google Drive:', driveId);
    return driveId;
  } catch (e) {
    console.warn(`[StorageService] No se pudo subir ${fileName} a Drive:`, e.message);
    return null;
  }
}

/** Convierte fila de Supabase al formato que espera la app */
function rowToRegistro(row) {
  return {
    id:            row.id,
    fechaCreacion: row.created_at,
    tecnicoId:     row.tecnico_id,
    diagnostico:   row.diagnostico || {},
    bajas:         { ...(row.bajas || {}), estado: row.estado || 'Pendiente de firmar' },
    fotos:         row.fotos    || {},
    archivos:      row.archivos || {},
  };
}

/**
 * Detecta si un error es de red (sin conexión, timeout, etc.)
 * Cubre los mensajes más comunes en React Native / Expo.
 */
export function esErrorDeRed(e) {
  const msg = (e?.message || e?.error?.message || '').toLowerCase();
  return (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('network error') ||
    msg.includes('fetch error') ||
    msg.includes('networkerror') ||
    msg.includes('connection') ||
    msg.includes('offline') ||
    msg.includes('timeout') ||
    msg.includes('econnrefused') ||
    msg.includes('etimedout') ||
    msg.includes('enotfound') ||
    msg.includes('no internet')
  );
}

/**
 * Detecta si un error es por sesión vencida/no autenticada (token expirado,
 * no se pudo refrescar, etc.). Es recuperable: una vez el usuario vuelve a
 * iniciar sesión, el registro debe poder sincronizarse — por eso NO se debe
 * descartar de la cola offline como si fuera un error de datos.
 */
export function esErrorDeAuth(e) {
  const msg  = (e?.message || e?.error?.message || '').toLowerCase();
  const code = e?.code || e?.error?.code || e?.status || '';
  return (
    msg.includes('jwt') ||
    msg.includes('no autenticado') ||
    msg.includes('not authenticated') ||
    msg.includes('invalid token') ||
    msg.includes('invalid claim') ||
    msg.includes('token is expired') ||
    msg.includes('refresh_token') ||
    msg.includes('refresh token') ||
    msg.includes('401') ||
    code === 'PGRST301' ||
    code === 401
  );
}

// ─── Guardado online (interno) ────────────────────────────────────────────────

/**
 * Guarda el registro en Supabase + sube fotos a Drive + sincroniza Sheets.
 * Requiere conexión a internet.
 */
async function guardarRegistroOnline({ diagnostico, bajas, fotos, archivos, firma, user, localId }) {
  const ts = localId || Date.now().toString();
  const foto1Uri = fotos?.foto1?.uri;
  const foto2Uri = fotos?.foto2?.uri;

  // Subir fotos a Google Drive en paralelo
  const [foto1DriveId, foto2DriveId] = await Promise.all([
    subirFotoDrive(foto1Uri, `${ts}_foto1.jpg`),
    subirFotoDrive(foto2Uri, `${ts}_foto2.jpg`),
  ]);

  const { data, error } = await supabase
    .from('registros')
    .insert({
      tecnico_id: user.id,
      diagnostico,
      bajas: { ...bajas, firma: firma || null },
      fotos: {
        foto1: foto1Uri ? { uri: foto1Uri, driveId: foto1DriveId } : null,
        foto2: foto2Uri ? { uri: foto2Uri, driveId: foto2DriveId } : null,
      },
      archivos: {
        xlsx: archivos?.xlsx || null,
        pdf:  archivos?.pdf  || null,
      },
      estado: bajas?.estado || 'Pendiente de firmar',
    })
    .select()
    .single();

  if (error) throw error;

  // Obtener nombre del técnico para el Sheet
  const { data: perfil } = await supabase
    .from('profiles')
    .select('nombre')
    .eq('id', user.id)
    .maybeSingle();

  const registro = rowToRegistro(data);

  // Sincronizar con Google Sheets (no bloquea si falla)
  fetch(`${WEB_API_URL}/api/sheets-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      accion: 'crear',
      registro: { ...registro, tecnicoNombre: perfil?.nombre || '' },
    }),
  }).catch(e => console.warn('[sheets-sync]', e.message));

  return registro;
}

// ─── API pública ─────────────────────────────────────────────────────────────

/**
 * Guarda un registro de baja.
 * - Si hay conexión: guarda en Supabase, sube fotos a Drive y sincroniza Sheets.
 * - Si no hay conexión: guarda en cola local (AsyncStorage).
 *   Retorna { offline: true } para que la UI muestre el mensaje apropiado.
 * Los archivos Excel y PDF siempre se generan localmente (no necesitan internet).
 */
export async function guardarRegistro(diagnostico, bajas, fotos, archivos, firma) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  diagnostico = sanitizarObjeto(diagnostico);
  bajas       = limpiarBaja(bajas, sanitizarObjeto);

  // 1. Copiar fotos a ubicación permanente local (siempre, no requiere internet)
  const localId = Date.now().toString();
  const [foto1Uri, foto2Uri] = await Promise.all([
    copiarFotoSegura(fotos?.foto1?.uri, localId, 1),
    copiarFotoSegura(fotos?.foto2?.uri, localId, 2),
  ]);

  const fotosConUri = {
    foto1: foto1Uri ? { uri: foto1Uri } : null,
    foto2: foto2Uri ? { uri: foto2Uri } : null,
  };

  try {
    // 2. Intentar guardar online
    return await guardarRegistroOnline({
      diagnostico, bajas,
      fotos: fotosConUri,
      archivos, firma,
      user, localId,
    });
  } catch (e) {
    if (esErrorDeRed(e) || esErrorDeAuth(e)) {
      // 3. Sin conexión, o la sesión venció justo al guardar → guardar en
      // cola local. No se pierde el registro aunque haya que reautenticarse;
      // sincronizarPendientes() lo reintentará cuando la sesión vuelva a
      // ser válida.
      console.log('[StorageService] No se pudo guardar online (red/sesión), guardando en cola offline...');
      await agregarAColaOffline({
        tipo: 'baja',
        diagnostico,
        bajas,
        fotos: fotosConUri,
        archivos,
        firma,
        userId: user.id,
        localId,
      });
      return { offline: true };
    }
    // Error que no es de red ni de sesión (datos inválidos, etc.) → re-lanzar
    throw e;
  }
}

/**
 * Sincroniza todos los registros pendientes de la cola offline.
 * Llama a onProgreso({ total, procesado }) en cada paso.
 * Retorna { sincronizados, errores, total }.
 */
export async function sincronizarPendientes(onProgreso) {
  // Solo bajas: la cola es compartida con otros módulos (inventario, A/C,
  // antenas, reciclaje...), que tienen su propia función de sincronización.
  const cola = await obtenerBajasOffline();
  if (cola.length === 0) return { sincronizados: 0, errores: 0, total: 0 };

  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { sincronizados: 0, errores: cola.length, total: cola.length };

  let sincronizados = 0;
  let errores = 0;

  for (const item of cola) {
    onProgreso?.({ total: cola.length, procesado: sincronizados + errores });
    try {
      await guardarRegistroOnline({
        diagnostico: item.diagnostico,
        bajas:       item.bajas,
        fotos:       item.fotos,
        archivos:    item.archivos,
        firma:       item.firma,
        user:        { id: item.userId || user.id },
        localId:     item.localId,
      });
      await eliminarDeColaOffline(item.localId);
      sincronizados++;
    } catch (e) {
      if (esErrorDeRed(e) || esErrorDeAuth(e)) {
        // Sigue sin conexión, o la sesión venció: se reintentará luego sin
        // perder el registro (antes esto se descartaba por error, causando
        // pérdida de datos cuando la sesión expiraba estando offline).
        console.warn('[sync] Reintentable (red/sesión), se mantiene en cola:', item.localId, e.message);
        errores++;
      } else {
        // Error de datos real (payload inválido, etc.): descartar para no
        // quedar en loop infinito con un registro que nunca va a pasar.
        console.warn('[sync] Error de datos, descartando item:', item.localId, e.message);
        await eliminarDeColaOffline(item.localId);
        errores++;
      }
    }
  }

  return { sincronizados, errores, total: cola.length };
}

export async function obtenerRegistros() {
  const cola = await obtenerBajasOffline();
  const offlineItems = cola.map(queueItemToRegistro);

  try {
    const { data, error } = await supabase
      .from('registros')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    // Pendientes offline primero, luego los de Supabase
    return [...offlineItems, ...(data || []).map(rowToRegistro)];
  } catch (e) {
    if (esErrorDeRed(e)) {
      // Sin conexión: mostrar al menos los locales
      return offlineItems;
    }
    throw e;
  }
}

export async function buscarRegistros(query) {
  const todos = await obtenerRegistros();
  if (!query?.trim()) return todos;

  const q = query.toLowerCase().trim();
  return todos.filter(({ diagnostico: d = {}, bajas: b = {} }) =>
    (d.codigoActivo || '').toLowerCase().includes(q) ||
    (d.nombre       || '').toLowerCase().includes(q) ||
    (d.empresa      || '').toLowerCase().includes(q) ||
    (d.equipo       || '').toLowerCase().includes(q) ||
    (d.marcaModelo  || '').toLowerCase().includes(q) ||
    (b.numCompania  || '').toLowerCase().includes(q) ||
    (b.fechaBaja    || '').toLowerCase().includes(q),
  );
}

export async function actualizarEstadoBaja(id, nuevoEstado) {
  const { error } = await supabase
    .from('registros')
    .update({ estado: nuevoEstado })
    .eq('id', id);
  if (error) throw error;

  // Sincronizar estado con Google Sheets
  fetch(`${WEB_API_URL}/api/sheets-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      accion: 'actualizar_estado',
      registro: { id, estado: nuevoEstado },
    }),
  }).catch(e => console.warn('[sheets-sync estado]', e.message));
}

/**
 * Re-sube a Google Drive las fotos que tienen URI local pero no tienen driveId.
 * Útil para registros creados mientras el token OAuth estaba expirado.
 * Retorna true si se actualizó algo, false si no había fotos pendientes.
 */
export async function resubirFotos(registro) {
  const fotosActualizadas = {
    foto1: registro.fotos?.foto1 ? { ...registro.fotos.foto1 } : null,
    foto2: registro.fotos?.foto2 ? { ...registro.fotos.foto2 } : null,
  };
  let huboActualizacion = false;

  for (const key of ['foto1', 'foto2']) {
    const foto = fotosActualizadas[key];
    if (foto?.uri && !foto?.driveId) {
      const ts = Date.now().toString();
      const driveId = await subirFotoDrive(foto.uri, `${ts}_${key}.jpg`);
      if (driveId) {
        fotosActualizadas[key] = { ...foto, driveId };
        huboActualizacion = true;
      }
    }
  }

  if (!huboActualizacion) return false;

  const { error } = await supabase
    .from('registros')
    .update({ fotos: fotosActualizadas })
    .eq('id', registro.id);

  if (error) throw error;
  return fotosActualizadas;
}

/**
 * Actualiza un registro de baja existente en Supabase.
 */
export async function actualizarRegistro(id, diagnostico, bajas, fotos, firma) {
  diagnostico = sanitizarObjeto(diagnostico);
  bajas       = limpiarBaja(bajas, sanitizarObjeto);

  const fotosGuardadas = {
    foto1: fotos?.foto1 ? { uri: fotos.foto1.uri || null, driveId: fotos.foto1.driveId || null } : null,
    foto2: fotos?.foto2 ? { uri: fotos.foto2.uri || null, driveId: fotos.foto2.driveId || null } : null,
  };

  const { error } = await supabase
    .from('registros')
    .update({
      diagnostico,
      bajas: { ...bajas, firma: firma || null },
      fotos: fotosGuardadas,
      estado: bajas?.estado || 'Pendiente de firmar',
    })
    .eq('id', id);

  if (error) throw error;

  fetch(`${WEB_API_URL}/api/sheets-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      accion: 'actualizar',
      registro: { id, diagnostico, bajas, fotos: fotosGuardadas },
    }),
  }).catch(e => console.warn('[sheets-sync update]', e.message));
}

export async function eliminarRegistro(id) {
  const { error } = await supabase
    .from('registros')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

export async function existeArchivo(path) {
  if (!path) return false;
  try {
    const info = await FileSystem.getInfoAsync(path);
    return info.exists;
  } catch {
    return false;
  }
}
