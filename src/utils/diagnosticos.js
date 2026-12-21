// Opciones del formato GCTS-F-726 (Diagnóstico técnico para equipos de cómputo).
// Iguales a lib/diagnosticos.js de la web: cambiar ambas.
import { ESTADOS, TONO_ESTADO } from './traslados';

export { ESTADOS, TONO_ESTADO };

export const VACIO = {
  codigo_activo: '', fecha: '', equipo: '', marca_modelo: '', procesador: '', memoria_ram: '',
  tarjeta_madre: '', sistema_operativo: '', disco_usado: '', disco_libre: '',
  nombre: '', codigo_empleado: '', empresa: '', puesto: '', area: '',
  descripcion_falla: '', causa_falla: '', solucion: '', observaciones: '',
  evaluador: '', responsable: '', gestor: '',
};

// Las tres firmas. `key` es también el campo con el nombre de quien firma
export const FIRMANTES = [
  { key: 'evaluador',   label: 'Evaluador',   titulo: 'Evaluador técnico' },
  { key: 'responsable', label: 'Responsable', titulo: 'Responsable del activo fijo' },
  { key: 'gestor',      label: 'Gestor AF',   titulo: 'Gestor de activos fijos' },
];

// Cada texto del diagnóstico tiene cuatro renglones en el formato, de 75 letras
export const RENGLONES = [75, 75, 75, 75];
export const TEXTOS = [
  { key: 'descripcion_falla', label: 'Descripción de la falla' },
  { key: 'causa_falla',       label: 'Causa de la falla' },
  { key: 'solucion',          label: 'Solución' },
  { key: 'observaciones',     label: 'Observaciones, lista el software licenciado (opcional)' },
];

// Letras que caben legibles en cada espacio del formato
const LARGO = {
  disco_usado: 12, disco_libre: 12, empresa: 45, puesto: 45, nombre: 80, area: 75,
  evaluador: 50, responsable: 50, gestor: 50,
};

/** Cambia un campo recortándolo a lo que cabe en el formato. El responsable que firma sigue al usuario del equipo. */
export function cambiarCampo(form, campo, valor) {
  const texto = campo in LARGO || ['equipo', 'marca_modelo', 'procesador', 'memoria_ram', 'tarjeta_madre', 'sistema_operativo'].includes(campo)
    ? (valor || '').slice(0, LARGO[campo] || 40)
    : valor || '';
  const nuevo = { ...form, [campo]: texto };
  if (campo === 'nombre' && form.responsable === form.nombre.slice(0, LARGO.responsable)) {
    nuevo.responsable = texto.slice(0, LARGO.responsable);
  }
  return nuevo;
}

/** Llena el equipo y el usuario con la ficha de inventario; lo que la ficha no trae se queda como está */
export function conInventario(form, ficha) {
  const unir = (...v) => v.filter(Boolean).join(' ');
  const datos = {
    equipo: ficha.tipo, marca_modelo: unir(ficha.marca, ficha.modelo),
    procesador: unir(ficha.familia, ficha.frec), memoria_ram: ficha.ram,
    empresa: ficha.empresa, nombre: ficha.responsable_activo || ficha.responsableActivo,
  };
  return Object.entries(datos).reduce((f, [campo, v]) => (v ? cambiarCampo(f, campo, String(v)) : f), form);
}

export const firmasHechas = firmas => FIRMANTES.filter(f => firmas?.[f.key]).length;

/** Estado según las firmas, o null si no cambiaron (pudo marcarse a mano porque se firmó en papel) */
export function estadoPorFirmas(firmas, anteriores) {
  if (anteriores && FIRMANTES.every(({ key }) => (firmas[key] || null) === (anteriores[key] || null))) return null;
  return ESTADOS[firmasHechas(firmas) === FIRMANTES.length ? 1 : 0];
}

/**
 * Lo que se guarda, con `limpiar` (sanitizarObjeto) aplicado; los campos vacíos van como null.
 * Los textos se limpian renglón por renglón: limpiarlos enteros borraría los renglones en blanco.
 */
export function filaDesdeForm(form, limpiar) {
  const fila = Object.fromEntries(Object.keys(VACIO).map(k => [k, limpiar(form[k]) || null]));
  TEXTOS.forEach(({ key }) => { fila[key] = form[key].split('\n').map(limpiar).join('\n').trimEnd() || null; });
  return fila;
}

/** Primera falta del formulario: [mensaje, número de paso] */
export function primeraFalta(f) {
  const reglas = [
    [!f.codigo_activo.trim(),     'Indica el código de activo', 0],
    [!/^\d+$/.test(f.codigo_activo.trim()), 'El código de activo solo debe llevar números', 0],
    [!f.fecha,                    'Indica la fecha', 0],
    [!f.equipo.trim(),            'Indica el tipo de equipo', 0],
    [!f.marca_modelo.trim(),      'Indica la marca y modelo', 0],
    [!f.nombre.trim(),            'Indica el nombre del responsable del equipo', 1],
    [!f.codigo_empleado.trim(),   'Indica el código del empleado', 1],
    [!f.empresa.trim(),           'Indica la empresa', 1],
    [!f.area.trim(),              'Indica el área en donde labora', 1],
    [!f.descripcion_falla.trim(), 'Indica la descripción de la falla', 2],
    [!f.causa_falla.trim(),       'Indica la causa de la falla', 2],
    [!f.solucion.trim(),          'Indica la solución', 2],
  ];
  return reglas.find(([falta]) => falta)?.slice(1);
}
