/**
 * ActivacionService.js — activaciones de Office.
 * Tabla `activaciones_office`, compartida con la web.
 */
import { crearAlmacen } from './AlmacenRegistros';
import { sanitizarObjeto } from '../utils/sanitizar';
import { FOTOS, filaDesdeForm } from '../utils/activaciones';

const almacen = crearAlmacen({ tabla: 'activaciones_office', tipo: 'activacion', fotos: FOTOS.map(f => f.key) });

// Las fotos van sin sanitizar: pueden ser imágenes data:
const armarFila = (form, fotos) => ({ ...filaDesdeForm(sanitizarObjeto(form)), fotos });

export const guardarActivacion    = (form, fotos, perfil) => almacen.guardar(armarFila(form, fotos), perfil);
export const actualizarActivacion = (r, form, fotos) => almacen.actualizar(r.id, armarFila(form, fotos));
export const eliminarActivacion   = almacen.eliminar;
export const obtenerActivaciones  = almacen.obtener;
export const obtenerActivacionesPendientes = almacen.pendientes;
export const sincronizarActivaciones = almacen.sincronizar;
