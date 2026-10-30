/**
 * ControlDesechosService.js
 * CRUD de fichas de Control de Desechos Ordinarios (GAMS-F-213),
 * con cola offline igual que ReciclajeService.
 */
import { supabase } from './SupabaseService';
import { sanitizarObjeto } from '../utils/sanitizar';
import {
  agregarAColaOffline,
  obtenerColaOffline,
  eliminarDeColaOffline,
} from './OfflineService';

const TABLA = 'control_desechos';

function esErrorDeRed(e) {
  const msg = (e?.message || '').toLowerCase();
  return (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound') ||
    msg.includes('timeout')
  );
}

function conTimeout(promesa, ms = 12000) {
  return Promise.race([
    promesa,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('network request failed: timeout')), ms)
    ),
  ]);
}

function rowToFicha(row) {
  return {
    id:            row.id,
    creadoEn:      row.created_at,
    empresa:       row.empresa       || '',
    area:          row.area          || '',
    observaciones: row.observaciones || '',
    responsable:   row.responsable   || '',
    reviso:        row.reviso        || '',
    registros:     row.registros     || [],
    archivos:      row.archivos      || {},
  };
}

function fichaToRow(f, tecnicoId) {
  return {
    tecnico_id:    tecnicoId,
    empresa:       f.empresa       || '',
    area:          f.area          || '',
    observaciones: f.observaciones || '',
    responsable:   f.responsable   || '',
    reviso:        f.reviso        || '',
    registros:     f.registros     || [],
    archivos:      f.archivos      || {},
  };
}

async function obtenerFichasOffline() {
  const cola = await obtenerColaOffline();
  return cola
    .filter(item => item.tipo === 'control_desechos')
    .map(item => ({
      ...item.data,
      id: `offline_${item.localId}`,
      _offline: true,
      _localId: item.localId,
    }));
}

export async function sincronizarControlDesechosOffline() {
  const cola = await obtenerColaOffline();
  const pendientes = cola.filter(item => item.tipo === 'control_desechos');
  if (!pendientes.length) return { sincronizados: 0, errores: 0 };

  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { sincronizados: 0, errores: 0 };

  let sincronizados = 0, errores = 0;
  for (const item of pendientes) {
    try {
      const { error } = await supabase.from(TABLA).insert(fichaToRow(item.data, user.id));
      if (error) throw error;
      await eliminarDeColaOffline(item.localId);
      sincronizados++;
    } catch {
      errores++;
    }
  }
  return { sincronizados, errores };
}

export async function guardarControlDesechos(datos) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  const d = sanitizarObjeto(datos);

  try {
    const { data, error } = await conTimeout(
      supabase.from(TABLA).insert(fichaToRow(d, user.id)).select().single()
    );
    if (error) throw error;
    return rowToFicha(data);
  } catch (e) {
    if (esErrorDeRed(e)) {
      const localId = await agregarAColaOffline({ tipo: 'control_desechos', userId: user.id, data: d });
      return { ...d, id: `offline_${localId}`, _offline: true, _localId: localId };
    }
    throw e;
  }
}

export async function actualizarControlDesechos(id, datos) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  const d = sanitizarObjeto(datos);
  const { error } = await supabase
    .from(TABLA)
    .update(fichaToRow(d, user.id))
    .eq('id', id);
  if (error) throw error;
}

export async function obtenerControlDesechos() {
  try {
    const { data, error } = await conTimeout(
      supabase.from(TABLA).select('*').order('created_at', { ascending: false })
    );
    if (error) throw error;
    const online = (data || []).map(rowToFicha);
    const offline = await obtenerFichasOffline();
    if (offline.length > 0) {
      sincronizarControlDesechosOffline().catch(() => {});
    }
    return [...offline, ...online];
  } catch (e) {
    if (esErrorDeRed(e)) {
      return await obtenerFichasOffline();
    }
    throw e;
  }
}

export async function eliminarControlDesechos(id) {
  const { error } = await supabase.from(TABLA).delete().eq('id', id);
  if (error) throw error;
}
