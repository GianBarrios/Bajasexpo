import { supabase } from './SupabaseService';
import { sanitizarObjeto } from '../utils/sanitizar';
import { WEB_API_URL } from '../config';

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

  const { data, error } = await supabase
    .from(TABLA)
    .insert(antenaToRow(antena, user.id))
    .select()
    .single();

  if (error) throw error;
  const guardada = rowToAntena(data);
  sincronizarSheet('crear_antena', guardada);
  return guardada;
}

export async function obtenerAntenas() {
  const { data, error } = await supabase
    .from(TABLA)
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(rowToAntena);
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
