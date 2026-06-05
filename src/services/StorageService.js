import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from './SupabaseService';
import { WEB_API_URL } from '../config';
import { sanitizarObjeto } from '../utils/sanitizar';

const FOTOS_DIR = `${FileSystem.documentDirectory}fotos_guardadas/`;

// ─── Internos ────────────────────────────────────────────────────────────────

async function ensureFotosDir() {
  const info = await FileSystem.getInfoAsync(FOTOS_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(FOTOS_DIR, { intermediates: true });
  }
}

async function copiarFotoSegura(uri, id, num) {
  if (!uri) return null;
  try {
    await ensureFotosDir();
    const destino = `${FOTOS_DIR}${id}_foto${num}.jpg`;
    if (uri.startsWith(FOTOS_DIR)) return uri;
    await FileSystem.copyAsync({ from: uri, to: destino });
    return destino;
  } catch {
    return uri;
  }
}

/**
 * Sube una foto a Google Drive a través del servidor web pahosa-web.
 * La clave OAuth vive en el servidor — el celular nunca la ve.
 */
async function subirFotoDrive(uriLocal, fileName) {
  if (!uriLocal) return null;
  try {
    const base64 = await FileSystem.readAsStringAsync(uriLocal, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const res = await fetch(`${WEB_API_URL}/api/upload-foto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64, mimeType: 'image/jpeg', fileName }),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`HTTP ${res.status}: ${txt}`);
    }

    const { driveId } = await res.json();
    console.log('Foto subida a Google Drive:', driveId);
    return driveId;
  } catch (e) {
    console.warn(`[StorageService] No se pudo subir ${fileName} a Drive:`, e.message);
    return null;
  }
}

/** Convierte fila de Supabase al formato que espera la app */
function rowToRegistro(row) {
  return {
    id:            row.id,
    fechaCreacion: row.created_at,
    tecnicoId:     row.tecnico_id,
    diagnostico:   row.diagnostico || {},
    bajas:         { ...(row.bajas || {}), estado: row.estado || 'Pendiente de firmar' },
    fotos:         row.fotos    || {},
    archivos:      row.archivos || {},
  };
}

// ─── API pública ─────────────────────────────────────────────────────────────

export async function guardarRegistro(diagnostico, bajas, fotos, archivos, firma) {
  // getSession() lee desde AsyncStorage sin necesidad de red, más fiable en móvil
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  // Sanitizar todos los campos de texto antes de guardar
  diagnostico = sanitizarObjeto(diagnostico);
  bajas       = sanitizarObjeto(bajas);

  // 1. Copiar fotos a ubicación permanente local (para Excel/PDF en el celular)
  const localId  = Date.now().toString();
  const [foto1Uri, foto2Uri] = await Promise.all([
    copiarFotoSegura(fotos?.foto1?.uri, localId, 1),
    copiarFotoSegura(fotos?.foto2?.uri, localId, 2),
  ]);

  // 2. Subir fotos a Google Drive vía el servidor web en paralelo
  //    (la clave OAuth nunca sale del servidor)
  const ts = localId;
  const [foto1DriveId, foto2DriveId] = await Promise.all([
    subirFotoDrive(foto1Uri, `${ts}_foto1.jpg`),
    subirFotoDrive(foto2Uri, `${ts}_foto2.jpg`),
  ]);

  const { data, error } = await supabase
    .from('registros')
    .insert({
      tecnico_id: user.id,
      diagnostico,
      bajas: { ...bajas, firma: firma || null },
      fotos: {
        // uri     → para generar Excel/PDF localmente en el celular
        // driveId → para mostrar la foto en el dashboard web
        foto1: foto1Uri ? { uri: foto1Uri, driveId: foto1DriveId } : null,
        foto2: foto2Uri ? { uri: foto2Uri, driveId: foto2DriveId } : null,
      },
      archivos: {
        xlsx: archivos?.xlsx || null,
        pdf:  archivos?.pdf  || null,
      },
      estado: bajas?.estado || 'Pendiente de firmar',
    })
    .select()
    .single();

  if (error) throw error;

  // Obtener nombre del técnico para el Sheet
  const { data: perfil } = await supabase
    .from('profiles')
    .select('nombre')
    .eq('id', user.id)
    .maybeSingle();

  // Sincronizar con Google Sheets (no bloquea si falla)
  const registro = rowToRegistro(data);
  fetch(`${WEB_API_URL}/api/sheets-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      accion: 'crear',
      registro: {
        ...registro,
        tecnicoNombre: perfil?.nombre || '',
      },
    }),
  }).catch(e => console.warn('[sheets-sync]', e.message));

  return registro;
}

export async function obtenerRegistros() {
  const { data, error } = await supabase
    .from('registros')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(rowToRegistro);
}

export async function buscarRegistros(query) {
  const { data, error } = await supabase
    .from('registros')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;

  const todos = (data || []).map(rowToRegistro);
  if (!query?.trim()) return todos;

  const q = query.toLowerCase().trim();
  return todos.filter(({ diagnostico: d = {}, bajas: b = {} }) =>
    (d.codigoActivo || '').toLowerCase().includes(q) ||
    (d.nombre       || '').toLowerCase().includes(q) ||
    (d.empresa      || '').toLowerCase().includes(q) ||
    (d.equipo       || '').toLowerCase().includes(q) ||
    (d.marcaModelo  || '').toLowerCase().includes(q) ||
    (b.numCompania  || '').toLowerCase().includes(q) ||
    (b.fechaBaja    || '').toLowerCase().includes(q),
  );
}

export async function actualizarEstadoBaja(id, nuevoEstado) {
  const { error } = await supabase
    .from('registros')
    .update({ estado: nuevoEstado })
    .eq('id', id);
  if (error) throw error;

  // Sincronizar estado con Google Sheets
  fetch(`${WEB_API_URL}/api/sheets-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      accion: 'actualizar_estado',
      registro: { id, estado: nuevoEstado },
    }),
  }).catch(e => console.warn('[sheets-sync estado]', e.message));
}

/**
 * Re-sube a Google Drive las fotos que tienen URI local pero no tienen driveId.
 * Útil para registros creados mientras el token OAuth estaba expirado.
 * Retorna true si se actualizó algo, false si no había fotos pendientes.
 */
export async function resubirFotos(registro) {
  const fotosActualizadas = {
    foto1: registro.fotos?.foto1 ? { ...registro.fotos.foto1 } : null,
    foto2: registro.fotos?.foto2 ? { ...registro.fotos.foto2 } : null,
  };
  let huboActualizacion = false;

  for (const key of ['foto1', 'foto2']) {
    const foto = fotosActualizadas[key];
    if (foto?.uri && !foto?.driveId) {
      const ts = Date.now().toString();
      const driveId = await subirFotoDrive(foto.uri, `${ts}_${key}.jpg`);
      if (driveId) {
        fotosActualizadas[key] = { ...foto, driveId };
        huboActualizacion = true;
      }
    }
  }

  if (!huboActualizacion) return false;

  const { error } = await supabase
    .from('registros')
    .update({ fotos: fotosActualizadas })
    .eq('id', registro.id);

  if (error) throw error;
  return fotosActualizadas;
}

export async function eliminarRegistro(id) {
  const { error } = await supabase
    .from('registros')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

export async function existeArchivo(path) {
  if (!path) return false;
  try {
    const info = await FileSystem.getInfoAsync(path);
    return info.exists;
  } catch {
    return false;
  }
}
