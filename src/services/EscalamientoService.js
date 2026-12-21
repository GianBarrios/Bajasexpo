/**
 * EscalamientoService.js — escalamientos de Soporte Técnico a Infraestructura.
 * Tabla `escalamientos`, compartida con la web.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './SupabaseService';
import { crearAlmacen } from './AlmacenRegistros';
import { sanitizarObjeto } from '../utils/sanitizar';
import { ESTADOS } from '../utils/escalamientos';

const almacen = crearAlmacen({ tabla: 'escalamientos', tipo: 'escalamiento', estadoInicial: ESTADOS[0] });
const CACHE_SEDES = '@bajasexpo_areas_atencion';

/** Sedes (áreas de atención), o la última lista guardada si no hay red */
export async function obtenerSedes() {
  const { data } = await supabase.from('areas_atencion').select('nombre').order('nombre');
  if (data?.length) {
    const sedes = data.map(a => a.nombre).filter(Boolean);
    AsyncStorage.setItem(CACHE_SEDES, JSON.stringify(sedes)).catch(() => {});
    return sedes;
  }
  return sedesGuardadas();
}

export async function sedesGuardadas() {
  try { return JSON.parse(await AsyncStorage.getItem(CACHE_SEDES)) || []; } catch { return []; }
}

function armarFila(form) {
  const limpio = sanitizarObjeto(form);
  return {
    ...limpio,
    ticket:    limpio.ticket || null,
    ip_equipo: limpio.ip_equipo || null,
    // Sin sanitizar: quitaría lecturas como "<1 ms" y saltos de línea. Solo se muestran como texto.
    descripcion: form.descripcion.trim(),
    pruebas:     form.pruebas.trim(),
  };
}

export const guardarEscalamiento       = (form, perfil) => almacen.guardar(armarFila(form), perfil);
export const actualizarEscalamiento    = (id, form) => almacen.actualizar(id, armarFila(form));
export const cambiarEstadoEscalamiento = (id, estado) => almacen.cambiarEstado(id, { estado });
export const eliminarEscalamiento      = almacen.eliminar;
export const obtenerEscalamientos      = almacen.obtener;
export const obtenerEscalamientosPendientes = almacen.pendientes;
export const sincronizarEscalamientos  = almacen.sincronizar;
