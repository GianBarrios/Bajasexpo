/**
 * PrestamoService.js — préstamos de equipo de informática (INFO-DG-FOR-16).
 * Tabla `prestamos_equipo`, compartida con la web.
 */
import { crearAlmacen } from './AlmacenRegistros';
import { sanitizarObjeto } from '../utils/sanitizar';
import { fechaISO } from '../utils/eliminacion';
import { ESTADOS, FIRMANTES } from '../utils/prestamos';

const almacen = crearAlmacen({ tabla: 'prestamos_equipo', tipo: 'prestamo', estadoInicial: ESTADOS[0] });

function armarFila(form, firmas) {
  const limpio = sanitizarObjeto(form);
  return {
    ...limpio,
    codigo_activo: limpio.codigo_activo || null,
    correo: limpio.correo || null,
    ticket: limpio.ticket || null,
    // Sin sanitizar: juntaría los saltos de línea. Solo se muestra como texto.
    observaciones: form.observaciones.trim() || null,
    // La firma va sin sanitizar: es una imagen data:
    autorizaciones: Object.fromEntries(FIRMANTES.map(({ key }) => [key, {
      nombre: sanitizarObjeto(firmas[key]?.nombre || ''), firma: firmas[key]?.firma || null, fecha: firmas[key]?.fecha || null,
    }])),
  };
}

export const guardarPrestamo    = (form, firmas, perfil) => almacen.guardar(armarFila(form, firmas), perfil);
export const actualizarPrestamo = (id, form, firmas) => almacen.actualizar(id, armarFila(form, firmas));
export const eliminarPrestamo   = almacen.eliminar;
export const obtenerPrestamos   = almacen.obtener;
export const obtenerPrestamosPendientes = almacen.pendientes;
export const sincronizarPrestamos = almacen.sincronizar;

/** Cambia el estado y anota el día de la devolución. Devuelve lo que cambió. */
export async function cambiarEstadoPrestamo(id, estado) {
  const cambios = { estado, devuelto_el: estado === 'Devuelto' ? fechaISO() : null };
  await almacen.cambiarEstado(id, cambios);
  return cambios;
}
