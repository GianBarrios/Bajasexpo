// Opciones del formato INFO-DG-FOR-16 (Solicitud de préstamo de equipo de informática).
// Iguales a lib/prestamos.js de la web: cambiar ambas.
export const EQUIPOS = ['Computadora portátil', 'Computadora de escritorio', 'Proyector', 'Teléfono IP'];
export const MOTIVOS = ['Reunión o capacitación', 'Falla de equipo asignado', 'Pruebas con equipo', 'Otro (Teléfono IP)'];

export const ESTADOS = ['Prestado', 'Devuelto'];
// "Vencido" no se guarda: es un préstamo sin devolver cuya fecha ya pasó
export const FILTROS = ['Prestado', 'Vencido', 'Devuelto'];
export const TONO_ESTADO = { 'Prestado': 'info', 'Vencido': 'mal', 'Devuelto': 'ok' };

export const estadoVisible = (r, hoy) => (r.estado === 'Prestado' && r.fecha_devolucion < hoy ? 'Vencido' : r.estado);

// Quienes firman, en el orden impreso. `de`: campo del que se propone el nombre
export const FIRMANTES = [
  { key: 'solicitante',  label: 'Solicitante',  de: 'nombre_colaborador' },
  { key: 'autorizador',  label: 'Autorizador',  de: 'jefe_inmediato' },
  { key: 'service_desk', label: 'Service Desk', de: 'tecnico_entrega' },
];

/** Observaciones del PDF: el formato no tiene casilla para el código de activo, va al inicio */
export const textoObservaciones = r => {
  const obs = (r.observaciones || '').trim();
  return r.codigo_activo && !obs.includes(r.codigo_activo) ? [`Activo ${r.codigo_activo}.`, obs].filter(Boolean).join(' ') : obs;
};

export const firmasHechas = r => FIRMANTES.filter(f => r.autorizaciones?.[f.key]?.firma).length;

/**
 * Propone el nombre de quienes firman. `anterior`: el formulario de la última propuesta;
 * si el nombre sigue siendo el de entonces, sigue la corrección. Uno escrito a mano se respeta.
 */
export function proponerNombres(autorizaciones, form, anterior) {
  return Object.fromEntries(FIRMANTES.map(({ key, de }) => {
    const a = autorizaciones?.[key] || {};
    const propuesto = !a.nombre || a.nombre === anterior?.[de];
    return [key, { nombre: propuesto ? form[de] : a.nombre, firma: a.firma || null, fecha: a.fecha || '' }];
  }));
}

/** Primera falta del formulario: [mensaje, número de paso] */
export function primeraFalta(f) {
  const correo = f.correo.trim();
  const reglas = [
    [!f.solicitud,                 'Selecciona el equipo solicitado', 0],
    [!f.codigo_colaborador.trim(), 'Indica el código de colaborador', 0],
    [!f.nombre_colaborador.trim(), 'Indica el nombre del colaborador', 0],
    [!f.puesto.trim(),             'Indica el puesto', 0],
    [!f.area.trim(),               'Indica el área o departamento', 0],
    [!f.empresa.trim(),            'Indica la empresa', 0],
    [!f.lugar_trabajo.trim(),      'Indica el lugar de trabajo', 0],
    [correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo), 'El correo electrónico no es válido', 0],
    [!f.jefe_inmediato.trim(),     'Indica el jefe inmediato', 0],
    [!f.motivo,                    'Selecciona el motivo del préstamo', 1],
    [!f.tecnico_entrega.trim(),    'Indica el técnico que entrega', 1],
    [!f.fecha_entrega,             'Indica la fecha de entrega', 1],
    [!f.fecha_devolucion,          'Indica la fecha de devolución', 1],
    [f.fecha_devolucion < f.fecha_entrega, 'La fecha de devolución no puede ser anterior a la de entrega', 1],
  ];
  return reglas.find(([falta]) => falta)?.slice(1);
}
