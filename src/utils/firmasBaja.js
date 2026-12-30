// Quiénes firman la baja (formatos GCTS-F-726 y GCTS-F-722).
// Copia idéntica en la app (src/utils/) y en la web (lib/): cambiar ambas.
//
// El Gerente de Área firma siempre a mano: su espacio queda en blanco.
// `firma` y `nombre` son los campos dentro de `bajas`; `impreso` es el nombre que
// ya trae el formato, y se usa mientras no se escriba otro.
export const FIRMANTES = [
  { key: 'evaluador',   label: 'Evaluador',   titulo: 'Evaluador técnico',           firma: 'firmaEvaluador', nombre: 'nombreEvaluador', impreso: 'Gianfranco Barrios' },
  { key: 'responsable', label: 'Responsable', titulo: 'Responsable del activo fijo', firma: 'firma' }, // su nombre es el del diagnóstico
  { key: 'gestor',      label: 'Gestor AF',   titulo: 'Gestor de activos fijos',     firma: 'firmaGestor',    nombre: 'nombreGestor',    impreso: 'Gerson W Santizo Hernandez' },
];

export const NOTA_GERENTE = 'El Gerente de Área firma a mano en el documento impreso.';

/** Firma lista para mostrar. Las guardadas antes por la web perdieron el prefijo `data:` */
export const verFirma = v => (!v ? null : v.startsWith('image/') ? `data:${v}` : v);

/** { evaluador, responsable, gestor } con la imagen de cada firma, o null */
export const firmasDe = bajas => Object.fromEntries(FIRMANTES.map(f => [f.key, verFirma(bajas?.[f.firma])]));

/** { evaluador, responsable, gestor } con el nombre de cada quien */
export const nombresDe = (bajas, diagnostico) => Object.fromEntries(FIRMANTES.map(f =>
  [f.key, f.nombre ? bajas?.[f.nombre] ?? f.impreso : diagnostico?.nombre || '']));

/** Nombre que hay que escribir encima del impreso, o null si es el mismo */
export function nombreDistinto(bajas, key) {
  const f = FIRMANTES.find(x => x.key === key);
  const nombre = (bajas?.[f.nombre] || '').trim();
  return nombre && nombre.toUpperCase() !== f.impreso.toUpperCase() ? nombre : null;
}

/** Limpia los textos sin tocar las firmas: son imágenes `data:` y el limpiador las dañaría */
export function limpiarBaja(bajas, limpiar) {
  const firmas = FIRMANTES.filter(f => f.firma in bajas).map(f => [f.firma, verFirma(bajas[f.firma])]);
  return { ...limpiar(bajas), ...Object.fromEntries(firmas) };
}
