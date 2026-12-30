/**
 * AlmacenRegistros.js — guardado de Escalamientos, Préstamos, Traslados, Diagnósticos y Activaciones.
 * Tabla compartida con la web. Sin conexión, el registro nuevo queda en la cola
 * local y se envía después; editar, cambiar estado y borrar necesitan internet.
 *
 * `fotos`: nombres de las fotos dentro de la columna `fotos`, si el módulo lleva. Se suben al
 * guardar; sin conexión se copian en el teléfono hasta que se envía el registro.
 *
 * `tipo` identifica sus registros en la cola: no cambiarlo, o quedarían sin enviar.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from './SupabaseService';
import { agregarAColaOffline, eliminarDeColaOffline, obtenerColaOffline } from './OfflineService';
import { copiarFotoSegura, esErrorDeRed } from './StorageService';
import { esReintentable, nuevoId, prepararFoto } from './EliminacionService';

const sinRed = (e, para) => (esErrorDeRed(e) ? new Error(`Para ${para} necesitas conexión a internet.`) : e);

export function crearAlmacen({ tabla, tipo, estadoInicial, fotos = [] }) {
  /** Aplica `fn(foto, clave, i)` a cada foto del registro. Sin fotos, lo devuelve igual */
  async function conFotos(fila, fn) {
    if (!fotos.length || !fila.fotos) return fila;
    const pares = await Promise.all(fotos.map(async (k, i) => [k, fila.fotos[k] ? await fn(fila.fotos[k], k, i) : null]));
    return { ...fila, fotos: Object.fromEntries(pares) };
  }
  const subirFotos = (fila, id) => conFotos(fila, (foto, k) => prepararFoto(foto, `${tipo}_${id}_${k}`));
  // La foto de la cámara es temporal: se copia para que siga ahí al enviarla
  const copiarFotos = fila => conFotos(fila, async (foto, k, i) => ({ uri: await copiarFotoSegura(foto.uri, fila.id, i + 1) }));

  /** Quita un pendiente de la cola junto con sus copias de fotos */
  async function quitarDeCola(localId) {
    const item = (await enCola()).find(i => i.localId === localId);
    await eliminarDeColaOffline(localId);
    if (item) await conFotos(item.fila, f => f.uri && FileSystem.deleteAsync(f.uri, { idempotent: true }).catch(() => {}));
  }

  async function insertar(fila) {
    const { error } = await supabase.from(tabla).insert(await subirFotos(fila, fila.id));
    if (error && error.code !== '23505') throw error; // 23505: ya se había guardado
  }

  /** Guarda un registro nuevo. Devuelve { offline: true } si quedó en la cola local. */
  async function guardar(datos, perfil) {
    const { data: { session } } = await supabase.auth.getSession();
    // Sin red y con la sesión por renovar no hay `session`: se usa el perfil en memoria
    const userId = session?.user?.id || perfil?.id;
    if (!userId) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

    const fila = { id: nuevoId(), ...(estadoInicial && { estado: estadoInicial }), ...datos, tecnico_id: userId, tecnico_nombre: perfil?.nombre || '' };
    try {
      if (!session) throw new Error('offline');
      await insertar(fila);
      return { offline: false };
    } catch (e) {
      if (!esReintentable(e)) throw e;
      await agregarAColaOffline({ tipo, fila: await copiarFotos(fila), userId });
      return { offline: true };
    }
  }

  async function actualizar(id, datos, para = 'guardar los cambios') {
    try {
      const { data, error } = await supabase.from(tabla).update(await subirFotos(datos, id)).eq('id', id).select('id');
      if (error) throw error;
      // Sin sesión la base no da error: simplemente no cambia nada
      if (!data?.length) throw new Error('No se guardó: el registro ya no existe o tu sesión se cerró.');
    } catch (e) {
      throw sinRed(e, para);
    }
  }

  const cambiarEstado = (id, cambios) => actualizar(id, cambios, 'cambiar el estado');

  /** Borra un registro: de la cola local si aún no se envió, o de la base */
  async function eliminar(r) {
    if (r._localId) return quitarDeCola(r._localId);
    const { data, error } = await supabase.from(tabla).delete().eq('id', r.id).select('id');
    if (error) throw sinRed(error, 'eliminar el registro');
    // Sin permiso la base no da error: simplemente no borra nada
    if (!data?.length) throw new Error('No se eliminó: ya no existe o no tienes permiso para eliminarlo.');
  }

  const enCola = async () => (await obtenerColaOffline()).filter(i => i.tipo === tipo);

  /** Registros que esperan en el teléfono, el más reciente primero */
  async function pendientes() {
    return (await enCola()).reverse().map(i => ({ ...i.fila, created_at: i.guardadoEn, _localId: i.localId }));
  }

  /** Pendientes locales primero, luego los de la base. `sinConexion`: solo hay locales. */
  async function obtener() {
    const { data, error } = await supabase.from(tabla).select('*').order('created_at', { ascending: false });
    if (error && !esErrorDeRed(error)) throw error;
    const locales = await pendientes();
    const ids = new Set(locales.map(r => r.id));
    return { registros: [...locales, ...(data || []).filter(r => !ids.has(r.id))], sinConexion: !!error };
  }

  async function enviarPendientes() {
    const cola = await enCola();
    let enviados = 0, motivo = '';
    const { data: { session } } = cola.length ? await supabase.auth.getSession() : { data: {} };
    for (const item of cola) {
      try {
        if (!session) throw new Error('Sin conexión o sesión vencida');
        // La base solo acepta registros del usuario con sesión iniciada
        if (item.userId !== session.user.id) throw new Error('Pertenece a otro usuario: debe iniciar sesión quien lo creó');
        await insertar(item.fila);
        await quitarDeCola(item.localId);
        enviados++;
      } catch (e) {
        motivo = esErrorDeRed(e) ? 'Sin conexión a internet' : e.message;
      }
    }
    return { enviados, fallidos: cola.length - enviados, motivo };
  }

  let sincronizando = null;
  /**
   * Envía los pendientes de la cola. Uno que falla se conserva para reintentar;
   * nunca se descarta. Devuelve { enviados, fallidos, motivo }.
   */
  function sincronizar() {
    // Si ya hay un envío en curso se espera ese, para no mandar dos veces lo mismo
    sincronizando ??= enviarPendientes().finally(() => { sincronizando = null; });
    return sincronizando;
  }

  return { guardar, actualizar, cambiarEstado, eliminar, pendientes, obtener, sincronizar };
}
