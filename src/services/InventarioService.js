import { supabase } from './SupabaseService';
import { WEB_API_URL } from '../config';
import { sanitizarObjeto } from '../utils/sanitizar';

// ─── Sincronización con Google Sheets ────────────────────────────────────────

async function sincronizarSheet(accion, equipo) {
  try {
    await fetch(`${WEB_API_URL}/api/sheets-sync`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ accion, registro: equipo }),
    });
  } catch (e) {
    // No bloquear la operación si el sync falla
    console.warn('[InventarioService] Sheet sync error:', e.message);
  }
}

// ─── Mapeo app ↔ base de datos ───────────────────────────────────────────────

function equipoToRow(equipo, tecnicoId) {
  return {
    tecnico_id:        tecnicoId,
    activo:            equipo.activo            || '',
    localidad:         equipo.localidad         || '',
    fecha:             equipo.fecha             || '',
    tecnico_nombre:    equipo.tecnico           || '',
    ubicacion:         equipo.ubicacion         || '',
    responsable_activo:equipo.responsableActivo || '',
    empresa:           equipo.empresa           || '',
    orden_c:           equipo.ordenC            || '',
    estado:            equipo.estado            || '',
    garantia:          equipo.garantia          || '',
    tipo:              equipo.tipo              || '',
    marca:             equipo.marca             || '',
    modelo:            equipo.modelo            || '',
    serie:             equipo.serie             || '',
    host:              equipo.host              || '',
    mac:               equipo.mac               || '',
    ip:                equipo.ip                || '',
    almacenamiento:    equipo.almacenamiento    || '',
    ram:               equipo.ram               || '',
    arq:               equipo.arq               || '',
    familia:           equipo.familia           || '',
    generacion_sku:    equipo.generacionSKU     || '',
    frec:              equipo.frec              || '',
    otros:             equipo.otros             || '',
  };
}

function rowToEquipo(row) {
  return {
    id:               row.id,
    activo:           row.activo            || '',
    localidad:        row.localidad         || '',
    fecha:            row.fecha             || '',
    tecnico:          row.tecnico_nombre    || '',
    ubicacion:        row.ubicacion         || '',
    responsableActivo:row.responsable_activo|| '',
    empresa:          row.empresa           || '',
    ordenC:           row.orden_c           || '',
    estado:           row.estado            || '',
    garantia:         row.garantia          || '',
    tipo:             row.tipo              || '',
    marca:            row.marca             || '',
    modelo:           row.modelo            || '',
    serie:            row.serie             || '',
    host:             row.host              || '',
    mac:              row.mac               || '',
    ip:               row.ip                || '',
    almacenamiento:   row.almacenamiento    || '',
    ram:              row.ram               || '',
    arq:              row.arq               || '',
    familia:          row.familia           || '',
    generacionSKU:    row.generacion_sku    || '',
    frec:             row.frec              || '',
    otros:            row.otros             || '',
  };
}

// ─── API pública ─────────────────────────────────────────────────────────────

export async function guardarEquipo(equipo) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  // Obtener nombre del técnico desde el perfil del usuario logueado
  const { data: perfil } = await supabase
    .from('profiles')
    .select('nombre')
    .eq('id', user.id)
    .maybeSingle();

  // Forzar técnico = nombre del usuario logueado
  equipo = sanitizarObjeto({ ...equipo, tecnico: perfil?.nombre || equipo.tecnico || '' });

  const { data, error } = await supabase
    .from('inventario')
    .insert(equipoToRow(equipo, user.id))
    .select()
    .single();

  if (error) throw error;
  const equipoGuardado = rowToEquipo(data);
  sincronizarSheet('crear_inventario', equipoGuardado); // fire-and-forget
  return equipoGuardado;
}

export async function obtenerEquipos() {
  const { data, error } = await supabase
    .from('inventario')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(rowToEquipo);
}

export async function buscarEquipos(query) {
  const { data, error } = await supabase
    .from('inventario')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;

  const equipos = (data || []).map(rowToEquipo);
  if (!query?.trim()) return equipos;

  const q = query.toLowerCase();
  return equipos.filter(e =>
    [e.activo, e.marca, e.modelo, e.serie, e.host, e.ip, e.mac,
     e.responsableActivo, e.empresa, e.tecnico, e.localidad, e.ubicacion]
      .some(v => v?.toLowerCase().includes(q))
  );
}

export async function actualizarEquipo(equipo) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  // Mantener el técnico como el usuario logueado que está editando
  const { data: perfil } = await supabase
    .from('profiles')
    .select('nombre')
    .eq('id', user.id)
    .maybeSingle();

  equipo = sanitizarObjeto({ ...equipo, tecnico: perfil?.nombre || equipo.tecnico || '' });

  const { error } = await supabase
    .from('inventario')
    .update(equipoToRow(equipo, user.id))
    .eq('id', equipo.id);

  if (error) throw error;
  sincronizarSheet('actualizar_inventario', equipo); // fire-and-forget
}

export async function eliminarEquipo(id) {
  const { error } = await supabase
    .from('inventario')
    .delete()
    .eq('id', id);
  if (error) throw error;
  sincronizarSheet('eliminar_inventario', { id }); // fire-and-forget
}

/** Busca un equipo exacto por código de activo (para autocompletar en el formulario) */
export async function buscarEquipoPorActivo(codigoActivo) {
  if (!codigoActivo?.trim()) return null;
  const { data, error } = await supabase
    .from('inventario')
    .select('*')
    .ilike('activo', codigoActivo.trim())
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return rowToEquipo(data);
}
