// Opciones del formato GCTS-F-1083 (Traslados o cambios de responsables de activos fijos).
// Iguales a lib/traslados.js de la web: cambiar ambas.
export const MOTIVOS_RESPONSABLE = ['Por baja de colaborador', 'Por cambio de puesto', 'Recibe nuevo activo'];
export const UBICACIONES = ['Temporal', 'Definitiva'];

export const ESTADOS = ['Pendiente de firmar', 'Firmado'];
export const TONO_ESTADO = { 'Pendiente de firmar': 'aviso', 'Firmado': 'ok' };

export const VACIO = {
  compania: '', no_compania: '', codigo_activo: '', fecha: '', descripcion: '',
  motivo_responsable: '', ubicacion: '', tiempo_prestamo: '',
  entrega_nombre: '', entrega_codigo: '', entrega_unidad: '', entrega_codigo_unidad: '',
  recibe_nombre: '', recibe_codigo: '', recibe_unidad: '', recibe_codigo_unidad: '',
  envia_autoriza: '', envia_puesto: '', envia_gestor: '',
  recibe_autoriza: '', recibe_puesto: '', recibe_gestor: '',
};

// Las cuatro firmas. `key` es también el campo con el nombre de quien firma
export const FIRMANTES = [
  { key: 'envia_autoriza',  label: 'Autoriza envío',     titulo: 'Persona que autoriza el envío', puesto: 'envia_puesto' },
  { key: 'envia_gestor',    label: 'Gestor que envía',   titulo: 'Gestor de activos fijos que envía' },
  { key: 'recibe_autoriza', label: 'Autoriza recibo',    titulo: 'Persona que autoriza el recibo', puesto: 'recibe_puesto' },
  { key: 'recibe_gestor',   label: 'Gestor que recibe',  titulo: 'Gestor de activos fijos que recibe' },
];

export const firmasHechas = firmas => FIRMANTES.filter(f => firmas?.[f.key]).length;

/** Estado según las firmas, o null si no cambiaron (pudo marcarse a mano porque se firmó en papel) */
export function estadoPorFirmas(firmas, anteriores) {
  if (anteriores && FIRMANTES.every(({ key }) => (firmas[key] || null) === (anteriores[key] || null))) return null;
  return ESTADOS[firmasHechas(firmas) === FIRMANTES.length ? 1 : 0];
}

export const textoUbicacion = r => [r.ubicacion, r.tiempo_prestamo].filter(Boolean).join(', ');
export const textoMotivo    = r => [r.motivo_responsable, r.ubicacion && `Ubicación ${r.ubicacion.toLowerCase()}`].filter(Boolean).join(' / ');

/** Descripción del activo a partir de su ficha de inventario */
export const describirActivo = inv => [inv.tipo, inv.marca, inv.modelo, inv.serie && `S/N ${inv.serie}`].filter(Boolean).join(' ');

/** Lo que se guarda: vacíos como null, y el tiempo solo si la ubicación es temporal */
export function filaDesdeForm(limpio) {
  const fila = Object.fromEntries(Object.keys(VACIO).map(k => [k, limpio[k] || null]));
  if (fila.ubicacion !== 'Temporal') fila.tiempo_prestamo = null;
  return fila;
}

const MAX_DESCRIPCION = 120; // más largo saldría ilegible en el renglón del formato

/** Primera falta del formulario: [mensaje, número de paso] */
export function primeraFalta(f) {
  const reglas = [
    [!f.codigo_activo.trim(),  'Indica el código de activo', 0],
    [!/^\d+$/.test(f.codigo_activo.trim()), 'El código de activo solo debe llevar números', 0],
    [!f.fecha,                 'Indica la fecha de transacción', 0],
    [!f.descripcion.trim(),    'Indica la descripción del activo', 0],
    [f.descripcion.trim().length > MAX_DESCRIPCION, `La descripción debe tener máximo ${MAX_DESCRIPCION} caracteres`, 0],
    [!f.compania.trim(),       'Indica el nombre de la compañía', 0],
    [!f.no_compania.trim(),    'Indica el número de compañía', 0],
    [!f.motivo_responsable && !f.ubicacion, 'Selecciona el cambio de responsable, el de ubicación o ambos', 0],
    [f.ubicacion === 'Temporal' && !f.tiempo_prestamo.trim(), 'Indica el tiempo de préstamo', 0],
    [!f.entrega_nombre.trim(), 'Indica el responsable anterior', 1],
    [!f.recibe_nombre.trim(),  'Indica el nuevo responsable', 1],
    [!f.recibe_codigo.trim(),  'Indica el código de colaborador de quien recibe', 1],
  ];
  return reglas.find(([falta]) => falta)?.slice(1);
}
