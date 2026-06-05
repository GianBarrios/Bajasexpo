import { supabase } from './SupabaseService';
import { sanitizarObjeto } from '../utils/sanitizar';
import { WEB_API_URL } from '../config';

async function sincronizarSheet(accion, ac) {
  try {
    await fetch(`${WEB_API_URL}/api/sheets-sync`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ accion, registro: ac }),
    });
  } catch (e) {
    console.warn('[AcService] Sheet sync error:', e.message);
  }
}

// ── Tabla en Supabase ─────────────────────────────────────────────────────────
const TABLA = 'inventario_ac';

// ── Capacidad → gramos de refrigerante ───────────────────────────────────────
export const CAPACIDADES = ['12000', '18000', '24000', '36000', '60000'];

export const REFRIGERANTE_GRS = {
  '12000': 480,
  '18000': 560,
  '24000': 910,
  '36000': 1850,
  '60000': 2200,
};

export function grsDesdeCapacidad(capacidad) {
  return REFRIGERANTE_GRS[capacidad] ?? 0;
}

// ── Conversión de tipos ────────────────────────────────────────────────────────

/** "123" → 123 | "" → null */
function toInt(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = parseInt(String(val), 10);
  return isNaN(n) ? null : n;
}

/** 123 → "123" | null → "" */
function fromInt(val) {
  return val !== null && val !== undefined ? String(val) : '';
}

/** "DD/MM/YYYY" → "YYYY-MM-DD" para Supabase | "" → null */
function toISODate(str) {
  if (!str) return null;
  const p = str.split('/');
  if (p.length === 3 && p[2].length === 4) return `${p[2]}-${p[1]}-${p[0]}`;
  return null;
}

/** "YYYY-MM-DD" → "DD/MM/YYYY" para mostrar en la app */
function fromISODate(str) {
  if (!str) return '';
  const p = str.split('-');
  if (p.length === 3) return `${p[2]}/${p[1]}/${p[0]}`;
  return str;
}

// ── Mapeo app ↔ base de datos ─────────────────────────────────────────────────

function acToRow(ac, tecnicoId) {
  return {
    tecnico_id:       tecnicoId,
    activo:           toInt(ac.activo),
    responsable:      ac.responsable   || '',
    ubicacion:        ac.ubicacion     || '',
    anio_servicio:    toISODate(ac.anioServicio),
    empresa:          toInt(ac.empresa),
    unidad_negocio:   toInt(ac.unidadNegocio),
    marca:            ac.marca         || '',
    capacidad:        ac.capacidad     || '',
    cultivo:          ac.cultivo       || '',
    refrigerante:     ac.refrigerante  || '',
    refrigerante_grs: grsDesdeCapacidad(ac.capacidad),
  };
}

function rowToAc(row) {
  return {
    id:              row.id,
    creadoEn:        row.created_at,
    activo:          fromInt(row.activo),
    responsable:     row.responsable      || '',
    ubicacion:       row.ubicacion        || '',
    anioServicio:    fromISODate(row.anio_servicio),
    empresa:         fromInt(row.empresa),
    unidadNegocio:   fromInt(row.unidad_negocio),
    marca:           row.marca            || '',
    capacidad:       row.capacidad        || '',
    cultivo:         row.cultivo          || '',
    refrigerante:    row.refrigerante     || '',
    refrigeranteGrs: row.refrigerante_grs ?? 0,
  };
}

// ── API pública ───────────────────────────────────────────────────────────────

export async function guardarAc(ac) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  ac = sanitizarObjeto(ac);

  const { data, error } = await supabase
    .from(TABLA)
    .insert(acToRow(ac, user.id))
    .select()
    .single();

  if (error) throw error;
  const acGuardado = rowToAc(data);
  sincronizarSheet('crear_ac', acGuardado); // fire-and-forget
  return acGuardado;
}

export async function obtenerAcs() {
  const { data, error } = await supabase
    .from(TABLA)
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(rowToAc);
}

export async function buscarAcs(query) {
  const todos = await obtenerAcs();
  if (!query?.trim()) return todos;
  const q = query.toLowerCase();
  return todos.filter(a =>
    [a.activo, a.empresa, a.marca, a.ubicacion, a.cultivo, a.refrigerante, String(a.capacidad)]
      .some(v => v?.toLowerCase().includes(q))
  );
}

export async function actualizarAc(ac) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  ac = sanitizarObjeto(ac);

  const { error } = await supabase
    .from(TABLA)
    .update(acToRow(ac, user.id))
    .eq('id', ac.id);

  if (error) throw error;
  sincronizarSheet('actualizar_ac', ac); // fire-and-forget
}

export async function eliminarAc(id) {
  const { error } = await supabase
    .from(TABLA)
    .delete()
    .eq('id', id);
  if (error) throw error;
  sincronizarSheet('eliminar_ac', { id }); // fire-and-forget
}
