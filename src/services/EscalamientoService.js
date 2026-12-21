/**
 * EscalamientoService.js — escalamientos de Soporte Técnico a Infraestructura.
 * Tabla `escalamientos`, compartida con la web.
 */
import { crearAlmacen } from './AlmacenRegistros';
import { sanitizarObjeto } from '../utils/sanitizar';
import { ESTADOS } from '../utils/escalamientos';

const almacen = crearAlmacen({ tabla: 'escalamientos', tipo: 'escalamiento', estadoInicial: ESTADOS[0] });

/** Sedes (áreas de atención), o la última lista guardada si no hay red */
export { obtenerAreas as obtenerSedes, areasGuardadas as sedesGuardadas } from './AreasService';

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
