/**
 * DiagnosticoService.js — diagnósticos técnicos de equipos de cómputo (GCTS-F-726).
 * Tabla `diagnosticos_tecnicos`, compartida con la web.
 */
import { crearAlmacen } from './AlmacenRegistros';
import { sanitizarObjeto } from '../utils/sanitizar';
import { ESTADOS, estadoPorFirmas, filaDesdeForm } from '../utils/diagnosticos';

const almacen = crearAlmacen({ tabla: 'diagnosticos_tecnicos', tipo: 'diagnostico', estadoInicial: ESTADOS[0] });

// Las firmas van sin sanitizar: son imágenes data:
function armarFila(form, firmas, anteriores) {
  const estado = estadoPorFirmas(firmas, anteriores);
  return { ...filaDesdeForm(form, sanitizarObjeto), firmas, ...(estado && { estado }) };
}

export const guardarDiagnostico    = (form, firmas, perfil) => almacen.guardar(armarFila(form, firmas), perfil);
export const actualizarDiagnostico = (r, form, firmas) => almacen.actualizar(r.id, armarFila(form, firmas, r.firmas || {}));
export const eliminarDiagnostico   = almacen.eliminar;
export const obtenerDiagnosticos   = almacen.obtener;
export const obtenerDiagnosticosPendientes = almacen.pendientes;
export const sincronizarDiagnosticos = almacen.sincronizar;

/** Cambia el estado a mano (por ejemplo, si se firmó en papel). Devuelve lo que cambió. */
export async function cambiarEstadoDiagnostico(id, estado) {
  await almacen.cambiarEstado(id, { estado });
  return { estado };
}
