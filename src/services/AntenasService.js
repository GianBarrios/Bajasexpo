import { supabase } from './SupabaseService';
import { sanitizarObjeto } from '../utils/sanitizar';
import { WEB_API_URL } from '../config';
import {
  agregarAColaOffline,
  obtenerColaOffline,
  eliminarDeColaOffline,
} from './OfflineService';

// ─── Detección de errores de red ─────────────────────────────────────────────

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

/** Lanza error si la promesa no resuelve en `ms` milisegundos */
function conTimeout(promesa, ms = 12000) {
  return Promise.race([
    promesa,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('network request failed: timeout')), ms)
    ),
  ]);
}

async function obtenerAntenasOffline() {
  const cola = await obtenerColaOffline();
  return cola
    .filter(item => item.tipo === 'antena')
    .map(item => ({
      ...item.data,
      id: `offline_${item.localId}`,
      _offline: true,
      _localId: item.localId,
      _guardadoEn: item.guardadoEn,
    }));
}

const TABLA = 'inventario_antenas';

export const TIPOS_ANTENA = ['AP', 'ST', 'REPETIDORA'];

async function sincronizarSheet(accion, antena) {
  try {
    await fetch(`${WEB_API_URL}/api/sheets-sync`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ accion, registro: antena }),
    });
  } catch (e) {
    console.warn('[AntenasService] Sheet sync error:', e.message);
  }
}

function antenaToRow(a, tecnicoId) {
  return {
    tecnico_id: tecnicoId,
    nombre:     a.nombre     || '',
    ubicacion:  a.ubicacion  || '',
    modelo:     a.modelo     || '',
    ip:         a.ip         || '',
    tipo:       a.tipo       || '',
    contrasena: a.contrasena || '',
  };
}

function rowToAntena(row) {
  return {
    id:         row.id,
    creadoEn:   row.created_at,
    nombre:     row.nombre     || '',
    ubicacion:  row.ubicacion  || '',
    modelo:     row.modelo     || '',
    ip:         row.ip         || '',
    tipo:       row.tipo       || '',
    contrasena: row.contrasena || '',
  };
}

export async function guardarAntena(antena) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  antena = sanitizarObjeto(antena);

  try {
    const { data, error } = await conTimeout(
      supabase.from(TABLA).insert(antenaToRow(antena, user.id)).select().single()
    );

    if (error) throw error;
    const guardada = rowToAntena(data);
    sincronizarSheet('crear_antena', guardada);
    return guardada;
  } catch (e) {
    if (esErrorDeRed(e)) {
      const localId = await agregarAColaOffline({ tipo: 'antena', userId: user.id, data: antena });
      return { ...antena, id: `offline_${localId}`, _offline: true, _localId: localId };
    }
    throw e;
  }
}

export async function obtenerAntenas() {
  try {
    const { data, error } = await conTimeout(
      supabase.from(TABLA).select('*').order('created_at', { ascending: false })
    );
    if (error) throw error;
    const online = (data || []).map(rowToAntena);
    const offline = await obtenerAntenasOffline();
    if (offline.length > 0) {
      sincronizarAntenasOffline().catch(() => {});
    }
    return [...offline, ...online];
  } catch (e) {
    if (esErrorDeRed(e)) {
      return await obtenerAntenasOffline();
    }
    throw e;
  }
}

export async function buscarAntenas(query) {
  const todas = await obtenerAntenas();
  if (!query?.trim()) return todas;
  const q = query.toLowerCase();
  return todas.filter(a =>
    [a.nombre, a.ubicacion, a.modelo, a.ip, a.tipo]
      .some(v => v?.toLowerCase().includes(q))
  );
}

/** Sincroniza la cola offline de antenas con Supabase */
export async function sincronizarAntenasOffline() {
  const cola = await obtenerColaOffline();
  const pendientes = cola.filter(item => item.tipo === 'antena');
  if (!pendientes.length) return { sincronizados: 0, errores: 0 };

  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { sincronizados: 0, errores: 0 };

  let sincronizados = 0, errores = 0;
  for (const item of pendientes) {
    try {
      const antena = sanitizarObjeto(item.data);
      const { data, error } = await supabase
        .from(TABLA)
        .insert(antenaToRow(antena, user.id))
        .select()
        .single();
      if (error) throw error;
      await eliminarDeColaOffline(item.localId);
      sincronizarSheet('crear_antena', rowToAntena(data));
      sincronizados++;
    } catch {
      errores++;
    }
  }
  return { sincronizados, errores };
}

export async function actualizarAntena(antena) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  antena = sanitizarObjeto(antena);

  const { error } = await supabase
    .from(TABLA)
    .update(antenaToRow(antena, user.id))
    .eq('id', antena.id);

  if (error) throw error;
  sincronizarSheet('actualizar_antena', antena);
}

export async function eliminarAntena(id) {
  const { error } = await supabase
    .from(TABLA)
    .delete()
    .eq('id', id);
  if (error) throw error;
  sincronizarSheet('eliminar_antena', { id });
}
