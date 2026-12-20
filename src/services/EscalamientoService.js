/**
 * EscalamientoService.js — escalamientos de Soporte Técnico a Infraestructura.
 * Tabla `escalamientos`, compartida con la web. Sin conexión, el registro queda
 * en la cola local y se envía después.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './SupabaseService';
import { sanitizarObjeto } from '../utils/sanitizar';
import { ESTADOS } from '../utils/escalamientos';
import { agregarAColaOffline, eliminarDeColaOffline, obtenerColaOffline } from './OfflineService';
import { esErrorDeRed } from './StorageService';
import { esReintentable, nuevoId } from './EliminacionService';

const TABLA = 'escalamientos';
const TIPO  = 'escalamiento';
const CACHE_SEDES = '@bajasexpo_areas_atencion';

/** Sedes (áreas de atención), o la última lista guardada si no hay red */
export async function obtenerSedes() {
  const { data } = await supabase.from('areas_atencion').select('nombre').order('nombre');
  if (data?.length) {
    const sedes = data.map(a => a.nombre).filter(Boolean);
    AsyncStorage.setItem(CACHE_SEDES, JSON.stringify(sedes)).catch(() => {});
    return sedes;
  }
  return sedesGuardadas();
}

export async function sedesGuardadas() {
  try { return JSON.parse(await AsyncStorage.getItem(CACHE_SEDES)) || []; } catch { return []; }
}

function armarFila(form) {
  const limpio = sanitizarObjeto(form);
  return {
    ...limpio,
    ticket:    limpio.ticket || null,
    ip_equipo: limpio.ip_equipo || null,
    // Sin sanitizar: quitaría lecturas como "<1 ms" y saltos de línea. Solo se muestran como texto.
    descripcion: form.descripcion.trim(),
    pruebas:     form.pruebas.trim(),
  };
}

async function insertar(fila) {
  const { error } = await supabase.from(TABLA).insert(fila);
  if (error && error.code !== '23505') throw error; // 23505: ya se había guardado
}

/** Guarda un registro nuevo. Devuelve { offline: true } si quedó en la cola local. */
export async function guardarEscalamiento(form, perfil) {
  const { data: { session } } = await supabase.auth.getSession();
  // Sin red y con la sesión por renovar no hay `session`: se usa el perfil en memoria
  const userId = session?.user?.id || perfil?.id;
  if (!userId) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

  const fila = {
    id: nuevoId(), ...armarFila(form), estado: ESTADOS[0],
    tecnico_id: userId, tecnico_nombre: perfil?.nombre || '',
  };
  try {
    if (!session) throw new Error('offline');
    await insertar(fila);
    return { offline: false };
  } catch (e) {
    if (!esReintentable(e)) throw e;
    await agregarAColaOffline({ tipo: TIPO, fila, userId });
    return { offline: true };
  }
}

/** Actualiza un registro ya guardado (necesita conexión) */
export async function actualizarEscalamiento(id, form) {
  const { error } = await supabase.from(TABLA).update(armarFila(form)).eq('id', id);
  if (error) throw esErrorDeRed(error) ? new Error('Para guardar los cambios necesitas conexión a internet.') : error;
}

export async function cambiarEstadoEscalamiento(id, estado) {
  const { error } = await supabase.from(TABLA).update({ estado }).eq('id', id);
  if (error) throw esErrorDeRed(error) ? new Error('Para cambiar el estado necesitas conexión a internet.') : error;
}

/** Borra un registro: de la cola local si aún no se envió, o de la base */
export async function eliminarEscalamiento(r) {
  if (r._localId) return eliminarDeColaOffline(r._localId);
  const { data, error } = await supabase.from(TABLA).delete().eq('id', r.id).select('id');
  if (error) throw esErrorDeRed(error) ? new Error('Para eliminar el registro necesitas conexión a internet.') : error;
  // Sin permiso la base no da error: simplemente no borra nada
  if (!data?.length) throw new Error('No se eliminó: ya no existe o no tienes permiso para eliminarlo.');
}

const pendientes = async () => (await obtenerColaOffline()).filter(i => i.tipo === TIPO);

/** Registros que esperan en el teléfono, el más reciente primero */
export async function obtenerEscalamientosPendientes() {
  return (await pendientes()).reverse().map(i => ({ ...i.fila, created_at: i.guardadoEn, _localId: i.localId }));
}

/** Pendientes locales primero, luego los de la base. `sinConexion`: solo hay locales. */
export async function obtenerEscalamientos() {
  const { data, error } = await supabase.from(TABLA).select('*').order('created_at', { ascending: false });
  if (error && !esErrorDeRed(error)) throw error;
  const locales = await obtenerEscalamientosPendientes();
  const ids = new Set(locales.map(r => r.id));
  return { registros: [...locales, ...(data || []).filter(r => !ids.has(r.id))], sinConexion: !!error };
}

let sincronizando = null;
/**
 * Envía los pendientes de la cola. Uno que falla se conserva para reintentar;
 * nunca se descarta. Devuelve { enviados, fallidos, motivo }.
 */
export function sincronizarEscalamientos() {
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
      await insertar(item.fila);
      await eliminarDeColaOffline(item.localId);
      enviados++;
    } catch (e) {
      motivo = esErrorDeRed(e) ? 'Sin conexión a internet' : e.message;
    }
  }
  return { enviados, fallidos: cola.length - enviados, motivo };
}
