import { supabase } from './SupabaseService';
import { WEB_API_URL } from '../config';
import { sanitizarObjeto } from '../utils/sanitizar';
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

// ─── Elementos offline pendientes de este módulo ─────────────────────────────

async function obtenerEquiposOffline() {
  const cola = await obtenerColaOffline();
  return cola
    .filter(item => item.tipo === 'inventario')
    .map(item => ({
      ...item.data,
      id: `offline_${item.localId}`,
      _offline: true,
      _localId: item.localId,
      _guardadoEn: item.guardadoEn,
    }));
}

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

  // Obtener nombre del técnico desde el perfil (puede fallar si no hay internet)
  let tecnicoNombre = equipo.tecnico || '';
  try {
    const { data: perfil } = await supabase
      .from('profiles')
      .select('nombre')
      .eq('id', user.id)
      .maybeSingle();
    tecnicoNombre = perfil?.nombre || tecnicoNombre;
  } catch {
    // Sin internet: usar el nombre que ya tiene el equipo
  }

  equipo = sanitizarObjeto({ ...equipo, tecnico: tecnicoNombre });

  try {
    const { data, error } = await conTimeout(
      supabase.from('inventario').insert(equipoToRow(equipo, user.id)).select().single()
    );

    if (error) throw error;
    const equipoGuardado = rowToEquipo(data);
    sincronizarSheet('crear_inventario', equipoGuardado); // fire-and-forget
    return equipoGuardado;
  } catch (e) {
    if (esErrorDeRed(e)) {
      const localId = await agregarAColaOffline({ tipo: 'inventario', userId: user.id, data: equipo });
      return { ...equipo, id: `offline_${localId}`, _offline: true, _localId: localId };
    }
    throw e;
  }
}

function fechaHace30dias() {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

async function promoverNuevosAActivos() {
  try {
    await supabase.from('inventario')
      .update({ estado: 'Activo' })
      .eq('estado', 'Nuevo')
      .lte('fecha', fechaHace30dias());
  } catch (_) {}
}

export async function obtenerEquipos() {
  promoverNuevosAActivos(); // fire-and-forget
  try {
    const { data, error } = await conTimeout(
      supabase.from('inventario').select('*').order('created_at', { ascending: false })
    );
    if (error) throw error;
    const online = (data || []).map(rowToEquipo);
    const offline = await obtenerEquiposOffline();
    // Si hay pendientes offline y hay internet, sincronizar en background
    if (offline.length > 0) {
      sincronizarInventarioOffline().catch(() => {});
    }
    return [...offline, ...online];
  } catch (e) {
    if (esErrorDeRed(e)) {
      return await obtenerEquiposOffline();
    }
    throw e;
  }
}

export async function buscarEquipos(query) {
  const equipos = await obtenerEquipos();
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

/** Sincroniza la cola offline de inventario con Supabase */
export async function sincronizarInventarioOffline() {
  const cola = await obtenerColaOffline();
  const pendientes = cola.filter(item => item.tipo === 'inventario');
  if (!pendientes.length) return { sincronizados: 0, errores: 0 };

  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { sincronizados: 0, errores: 0 };

  let sincronizados = 0, errores = 0;
  for (const item of pendientes) {
    try {
      const equipo = sanitizarObjeto(item.data);
      const { data, error } = await supabase
        .from('inventario')
        .insert(equipoToRow(equipo, user.id))
        .select()
        .single();
      if (error) throw error;
      await eliminarDeColaOffline(item.localId);
      sincronizarSheet('crear_inventario', rowToEquipo(data));
      sincronizados++;
    } catch {
      errores++;
    }
  }
  return { sincronizados, errores };
}

export const claveActivo = codigo => String(codigo ?? '').trim().toUpperCase();

/** Préstamos sin devolver, por código de activo: { [clave]: préstamo }. Vacío si no hay red. */
export async function prestamosVigentes() {
  try {
    const { data } = await supabase.from('prestamos_equipo')
      .select('id,codigo_activo,nombre_colaborador').eq('estado', 'Prestado').not('codigo_activo', 'is', null);
    return Object.fromEntries((data || []).map(p => [claveActivo(p.codigo_activo), p]));
  } catch {
    return {};
  }
}

/** Bajas, entregas, traslados, préstamos y activaciones de Office de un activo, el más reciente primero */
export async function historialActivo(codigo) {
  const { data, error } = await supabase.rpc('historial_activo', { codigo });
  if (error) throw new Error(esErrorDeRed(error) ? 'El historial necesita conexión a internet.' : `No se pudo cargar el historial: ${error.message}`);
  return data || [];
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
