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

// Opciones de "Motivo del envío" — son los 12 checkboxes reales de la
// plantilla (shapes _x0000_s5121..5132 del control de formulario). El
// id de cada shape = 5120 + la posición (1-based) en este arreglo.
export const MOTIVOS_RECICLAJE = [
  'Compra',
  'Préstamo',
  'Traslado',
  'Reclamo de Garantía',
  'Cotización de Reparación',
  'Reparación',
  'Devolución',
  'Cambio',
  'Inservible desechos informáticos',
  'Inventario',
  'Comisión',
  'Otros',
];

export function shapeIdDeMotivo(motivo) {
  const idx = MOTIVOS_RECICLAJE.indexOf(motivo);
  return idx === -1 ? null : 5121 + idx;
}

// Las actas anteriores tenían aparte el código de activo
export const conCodigo = ({ codigoActivo, ...eq }) => ({ ...eq, codigo: eq.codigo || codigoActivo || '' });

export function equipoVacio() {
  return { cantidad: '1', um: 'UN', noSerie: '', codigo: '', descripcion: '' };
}
