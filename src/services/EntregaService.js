import { supabase } from './SupabaseService';
import { WEB_API_URL } from '../config';
import { sanitizarObjeto } from '../utils/sanitizar';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function rowToEntrega(row) {
  return {
    id:            row.id,
    fechaCreacion: row.created_at,
    tecnicoId:     row.tecnico_id,
    ...row,
  };
}

// ─── API pública ──────────────────────────────────────────────────────────────

export async function guardarEntrega(datos, archivos) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('No autenticado');

  const d = sanitizarObjeto({ ...datos });

  const { data, error } = await supabase
    .from('entregas')
    .insert({
      tecnico_id:              user.id,
      lugar_fecha:             d.lugar_fecha             || '',
      nombre_colaborador:      d.nombre_colaborador      || '',
      localidad:               d.localidad               || '',
      marca:                   d.marca                   || '',
      modelo:                  d.modelo                  || '',
      no_serie:                d.no_serie                || '',
      no_activo:               d.no_activo               || '',
      procesador_arquitectura: d.procesador_arquitectura || '',
      procesador_familia:      d.procesador_familia      || '',
      procesador_generacion:   d.procesador_generacion   || '',
      procesador_frecuencia:   d.procesador_frecuencia   || '',
      disco_duro:              d.disco_duro              || '',
      memoria_ram:             d.memoria_ram             || '',
      software_so:             d.software_so             || '',
      dominio:                 !!d.dominio,
      correo:                  !!d.correo,
      drivers:                 !!d.drivers,
      so_actualizado:          !!d.so_actualizado,
      usuario_admin:           !!d.usuario_admin,
      usuario_soporte:         !!d.usuario_soporte,
      software_inventario:     !!d.software_inventario,
      antivirus:               !!d.antivirus,
      cifrado:                 !!d.cifrado,
      adobe_reader:            !!d.adobe_reader,
      team_viewer:             !!d.team_viewer,
      backup:                  !!d.backup,
      impresoras:              !!d.impresoras,
      team_mate:               !!d.team_mate,
      office:                  !!d.office,
      no_orden_compra:         d.no_orden_compra         || '',
      empresa:                 d.empresa                 || '',
      observaciones:           d.observaciones           || '',
      estado_fisico:           d.estado_fisico           || 'EQUIPO NUEVO',
      estado_fisico_entrega:   d.estado_fisico_entrega   || '',
      nombre_tecnico:          d.nombre_tecnico          || '',
      firma_tecnico:           datos.firma_tecnico        || null, // colaborador. Sin sanitizar: es base64 data URL
      firma_entrega:           datos.firma_entrega        || null, // técnico
      archivos: {
        xlsx:        archivos?.xlsx        || null,
        pdf:         archivos?.pdf         || null,
        foto_key:    archivos?.foto_key    || null,
        foto_imagen: archivos?.foto_imagen || null,
        foto_label:  archivos?.foto_label  || null,
      },
    })
    .select()
    .single();

  if (error) throw error;

  // Sincronizar con Google Sheets (no bloquea)
  fetch(`${WEB_API_URL}/api/sheets-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accion: 'crear_entrega', entrega: data }),
  }).catch(e => console.warn('[sheets-sync entrega]', e.message));

  return rowToEntrega(data);
}

/**
 * Actualiza una entrega existente en Supabase.
 * @param {string}      id       - ID de la entrega
 * @param {object}      datos    - Todos los campos del formulario
 * @param {string|null} foto_key - Key de la foto del equipo seleccionada (ej. 'laptop')
 */
export async function actualizarEntrega(id, datos, foto_key) {
  const d = sanitizarObjeto({ ...datos });

  const update = {
    lugar_fecha:             d.lugar_fecha             || '',
    nombre_colaborador:      d.nombre_colaborador      || '',
    localidad:               d.localidad               || '',
    marca:                   d.marca                   || '',
    modelo:                  d.modelo                  || '',
    no_serie:                d.no_serie                || '',
    no_activo:               d.no_activo               || '',
    procesador_arquitectura: d.procesador_arquitectura || '',
    procesador_familia:      d.procesador_familia      || '',
    procesador_generacion:   d.procesador_generacion   || '',
    procesador_frecuencia:   d.procesador_frecuencia   || '',
    disco_duro:              d.disco_duro              || '',
    memoria_ram:             d.memoria_ram             || '',
    software_so:             d.software_so             || '',
    dominio:                 !!d.dominio,
    correo:                  !!d.correo,
    drivers:                 !!d.drivers,
    so_actualizado:          !!d.so_actualizado,
    usuario_admin:           !!d.usuario_admin,
    usuario_soporte:         !!d.usuario_soporte,
    software_inventario:     !!d.software_inventario,
    antivirus:               !!d.antivirus,
    cifrado:                 !!d.cifrado,
    adobe_reader:            !!d.adobe_reader,
    team_viewer:             !!d.team_viewer,
    backup:                  !!d.backup,
    impresoras:              !!d.impresoras,
    team_mate:               !!d.team_mate,
    office:                  !!d.office,
    no_orden_compra:         d.no_orden_compra         || '',
    empresa:                 d.empresa                 || '',
    observaciones:           d.observaciones           || '',
    estado_fisico:           d.estado_fisico           || 'EQUIPO NUEVO',
    estado_fisico_entrega:   d.estado_fisico_entrega   || '',
    nombre_tecnico:          d.nombre_tecnico          || '',
    firma_tecnico:           datos.firma_tecnico        || null, // colaborador
    firma_entrega:           datos.firma_entrega        || null, // técnico
    // Actualizar foto en el objeto archivos cuando se proporciona
    ...(foto_key !== undefined && {
      archivos: {
        foto_key:    foto_key             || null,
        foto_imagen: datos.foto_imagen    || null,
        foto_label:  datos.foto_label     || null,
      },
    }),
  };

  const { error } = await supabase
    .from('entregas')
    .update(update)
    .eq('id', id);

  if (error) throw error;
}

export async function obtenerEntregas() {
  const { data, error } = await supabase
    .from('entregas')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(rowToEntrega);
}

export async function eliminarEntrega(id) {
  const { error } = await supabase
    .from('entregas')
    .delete()
    .eq('id', id);
  if (error) throw error;
}
