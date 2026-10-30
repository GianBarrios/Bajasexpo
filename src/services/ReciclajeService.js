/**
 * ReciclajeService.js
 * CRUD de actas de envío de equipos a reciclaje (tabla `reciclaje`),
 * con cola offline (igual patrón que AcService/InventarioService) y
 * búsqueda de datos de equipo por código de activo en las Bajas ya
 * registradas (tabla `registros`).
 */
import { supabase } from './SupabaseService';
import { sanitizarObjeto } from '../utils/sanitizar';
import {
  agregarAColaOffline,
  obtenerColaOffline,
  eliminarDeColaOffline,
} from './OfflineService';

const TABLA = 'reciclaje';

// ─── Utilidades de red ───────────────────────────────────────────────────────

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

// ─── Mapeo app ↔ base de datos ────────────────────────────────────────────────

function rowToReciclaje(row) {
  return {
    id:                    row.id,
    numero:                row.numero,
    creadoEn:              row.created_at,
    fecha:                 row.fecha || '',
    destinatarioEmpresa:   row.destinatario_empresa   || '',
    destinatarioDireccion: row.destinatario_direccion || '',
    destinatarioNombre:    row.destinatario_nombre    || '',
    recibidoPor:           row.recibido_por           || '',
    motivos:               row.motivos                || [],
    motivoOtro:            row.motivo_envio           || '',
    observaciones:         row.observaciones          || '',
    equipos:               row.equipos                || [],
    archivos:              row.archivos               || {},
  };
}

function reciclajeToRow(r, tecnicoId) {
  return {
    tecnico_id:             tecnicoId,
    fecha:                  r.fecha || new Date().toISOString().slice(0, 10),
    destinatario_empresa:   r.destinatarioEmpresa   || '',
    destinatario_direccion: r.destinatarioDireccion || '',
    destinatario_nombre:    r.destinatarioNombre    || '',
    recibido_por:           r.recibidoPor           || '',
    motivos:                r.motivos               || [],
    motivo_envio:           r.motivoOtro            || '',
    observaciones:          r.observaciones         || '',
    equipos:                r.equipos               || [],
    archivos:               r.archivos              || {},
  };
}

// ─── Cola offline ─────────────────────────────────────────────────────────────

async function obtenerReciclajesOffline() {
  const cola = await obtenerColaOffline();
  return cola
    .filter(item => item.tipo === 'reciclaje')
    .map(item => ({
      ...item.data,
      id: `offline_${item.localId}`,
      _offline: true,
      _localId: item.localId,
    }));
}

export async function sincronizarReciclajeOffline() {
  const cola = await obtenerColaOffline();
  const pendientes = cola.filter(item => item.tipo === 'reciclaje');
  if (!pendientes.length) return { sincronizados: 0, errores: 0 };

  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { sincronizados: 0, errores: 0 };

  let sincronizados = 0, errores = 0;
  for (const item of pendientes) {
    try {
      const { error } = await supabase.from(TABLA).insert(reciclajeToRow(item.data, user.id));
      if (error) throw error;
      await eliminarDeColaOffline(item.localId);
      sincronizados++;
    } catch {
      errores++;
    }
  }
  return { sincronizados, errores };
}

// ─── Búsqueda en Bajas por código de activo ──────────────────────────────────

/**
 * Busca una baja ya registrada por código de activo, para autocompletar
 * código y descripción del equipo en la tabla de reciclaje. Si no existe
 * ninguna baja con ese código, retorna null (el usuario llena a mano).
 */
export async function buscarBajaPorActivo(codigoActivo) {
  const codigo = codigoActivo?.toString().trim();
  if (!codigo) return null;
  try {
    const { data, error } = await conTimeout(
      supabase
        .from('registros')
        .select('diagnostico')
        .filter('diagnostico->>codigoActivo', 'eq', codigo)
        .limit(1)
        .maybeSingle()
    );
    if (error || !data) return null;
    const d = data.diagnostico || {};
    return {
      codigo:      d.codigoActivo || codigo,
      descripcion: [d.equipo, d.marcaModelo].filter(Boolean).join(' - '),
    };
  } catch {
    return null;
  }
}

// ─── API pública ──────────────────────────────────────────────────────────────

export async function guardarReciclaje(datos) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  const d = sanitizarObjeto(datos);

  try {
    const { data, error } = await conTimeout(
      supabase.from(TABLA).insert(reciclajeToRow(d, user.id)).select().single()
    );
    if (error) throw error;
    return rowToReciclaje(data);
  } catch (e) {
    if (esErrorDeRed(e)) {
      const localId = await agregarAColaOffline({ tipo: 'reciclaje', userId: user.id, data: d });
      return { ...d, id: `offline_${localId}`, _offline: true, _localId: localId };
    }
    throw e;
  }
}

export async function actualizarReciclaje(id, datos) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  const d = sanitizarObjeto(datos);
  const { error } = await supabase
    .from(TABLA)
    .update(reciclajeToRow(d, user.id))
    .eq('id', id);
  if (error) throw error;
}

export async function obtenerReciclajes() {
  try {
    const { data, error } = await conTimeout(
      supabase.from(TABLA).select('*').order('created_at', { ascending: false })
    );
    if (error) throw error;
    const online = (data || []).map(rowToReciclaje);
    const offline = await obtenerReciclajesOffline();
    if (offline.length > 0) {
      sincronizarReciclajeOffline().catch(() => {});
    }
    return [...offline, ...online];
  } catch (e) {
    if (esErrorDeRed(e)) {
      return await obtenerReciclajesOffline();
    }
    throw e;
  }
}

export async function eliminarReciclaje(id) {
  const { error } = await supabase.from(TABLA).delete().eq('id', id);
  if (error) throw error;
}
