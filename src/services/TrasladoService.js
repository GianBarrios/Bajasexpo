/**
 * TrasladoService.js — traslados o cambios de responsable de activos (GCTS-F-1083).
 * Tabla `traslados_activos`, compartida con la web.
 */
import { crearAlmacen } from './AlmacenRegistros';
import { sanitizarObjeto } from '../utils/sanitizar';
import { ESTADOS, estadoPorFirmas, filaDesdeForm } from '../utils/traslados';

const almacen = crearAlmacen({ tabla: 'traslados_activos', tipo: 'traslado', estadoInicial: ESTADOS[0] });

// Las firmas van sin sanitizar: son imágenes data:
function armarFila(form, firmas, anteriores) {
  const estado = estadoPorFirmas(firmas, anteriores);
  return { ...filaDesdeForm(sanitizarObjeto(form)), firmas, ...(estado && { estado }) };
}

export const guardarTraslado    = (form, firmas, perfil) => almacen.guardar(armarFila(form, firmas), perfil);
export const actualizarTraslado = (r, form, firmas) => almacen.actualizar(r.id, armarFila(form, firmas, r.firmas || {}));
export const eliminarTraslado   = almacen.eliminar;
export const obtenerTraslados   = almacen.obtener;
export const obtenerTrasladosPendientes = almacen.pendientes;
export const sincronizarTraslados = almacen.sincronizar;

/** Cambia el estado a mano (por ejemplo, si se firmó en papel). Devuelve lo que cambió. */
export async function cambiarEstadoTraslado(id, estado) {
  await almacen.cambiarEstado(id, { estado });
  return { estado };
}
