/**
 * AlmacenRegistros.js — guardado de los módulos sin fotos (Escalamientos, Préstamos, Traslados,
 * Diagnósticos).
 * Tabla compartida con la web. Sin conexión, el registro nuevo queda en la cola
 * local y se envía después; editar, cambiar estado y borrar necesitan internet.
 *
 * `tipo` identifica sus registros en la cola: no cambiarlo, o quedarían sin enviar.
 */
import { supabase } from './SupabaseService';
import { agregarAColaOffline, eliminarDeColaOffline, obtenerColaOffline } from './OfflineService';
import { esErrorDeRed } from './StorageService';
import { esReintentable, nuevoId } from './EliminacionService';

const sinRed = (e, para) => (esErrorDeRed(e) ? new Error(`Para ${para} necesitas conexión a internet.`) : e);

export function crearAlmacen({ tabla, tipo, estadoInicial }) {
  async function insertar(fila) {
    const { error } = await supabase.from(tabla).insert(fila);
    if (error && error.code !== '23505') throw error; // 23505: ya se había guardado
  }

  /** Guarda un registro nuevo. Devuelve { offline: true } si quedó en la cola local. */
  async function guardar(datos, perfil) {
    const { data: { session } } = await supabase.auth.getSession();
    // Sin red y con la sesión por renovar no hay `session`: se usa el perfil en memoria
    const userId = session?.user?.id || perfil?.id;
    if (!userId) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

    const fila = { id: nuevoId(), estado: estadoInicial, ...datos, tecnico_id: userId, tecnico_nombre: perfil?.nombre || '' };
    try {
      if (!session) throw new Error('offline');
      await insertar(fila);
      return { offline: false };
    } catch (e) {
      if (!esReintentable(e)) throw e;
      await agregarAColaOffline({ tipo, fila, userId });
      return { offline: true };
    }
  }

  async function actualizar(id, datos, para = 'guardar los cambios') {
    const { error } = await supabase.from(tabla).update(datos).eq('id', id);
    if (error) throw sinRed(error, para);
  }

  const cambiarEstado = (id, cambios) => actualizar(id, cambios, 'cambiar el estado');

  /** Borra un registro: de la cola local si aún no se envió, o de la base */
  async function eliminar(r) {
    if (r._localId) return eliminarDeColaOffline(r._localId);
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
        await eliminarDeColaOffline(item.localId);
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
