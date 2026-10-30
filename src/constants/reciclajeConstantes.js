/**
 * Datos fijos del acta de Reciclaje (FIN-03 Traslado de Equipos),
 * iguales a los de la plantilla template_reciclaje.xlsx.
 */
export const RECICLAJE_TITULO = 'FIN-03 TRASLADO DE EQUIPOS';

export const RECICLAJE_REMITENTE = {
  departamento: 'INFORMATICA',
  empresa:      'Agroservicios el Triunfo S.A',
  direccion:    'Kilometro 151.5 Carretera al Semillero, Tiquisate',
  nombre:       'Cristian Leal',
};

export const RECICLAJE_AUTORIZADO_POR = 'Amner Castillo';
export const RECICLAJE_PREPARADO_POR  = 'Gianfranco Barrios';

// La plantilla solo tiene espacio para 15 equipos (filas 24-38)
export const RECICLAJE_MAX_EQUIPOS = 15;

export function equipoVacio() {
  return { codigoActivo: '', cantidad: '1', um: 'UN', noSerie: '', codigo: '', descripcion: '' };
}
