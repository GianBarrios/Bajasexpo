// Opciones del formato de Activación de Office.
// Iguales a lib/activaciones.js de la web: cambiar ambas.

// Columnas del formato, en su orden: [campo, título impreso, letras que caben, es del equipo]
export const COLUMNAS = [
  ['nombre',           'Nombre',                    40],
  ['apellido',         'Apellido',                  40],
  ['depto',            'Depto',                     40],
  ['localidad',        'Localidad',                 40],
  ['producto',         'Producto',                  50, true],
  ['ticket',           'Ticket',                    30, true],
  ['service_tag',      'ServiceTag',                30, true],
  ['codigo_activo',    'Código de activo',          20, true],
  ['nombre_equipo',    'Nombre de equipo',          30, true],
  ['fecha_activacion', 'Fecha de activación',       10, true],
  ['empresa',          'Empresa',                   50],
  ['unidad_negocio',   'Unidad de negocio',         40],
  ['cuenta_contable',  'Cuenta contable',           40],
  ['autoriza',         'Nombre de quien autoriza',  60],
  ['tecnico_envia',    'Técnico que envía formato', 60],
];
const LARGO = Object.fromEntries(COLUMNAS.map(([campo, , largo]) => [campo, largo]));

export const VACIO = Object.fromEntries(COLUMNAS.map(([campo]) => [campo, '']));

// Una foto por cada espacio del formato. `key` es su nombre dentro de `fotos`
export const FOTOS = [
  { key: 'teamviewer',   label: 'TeamViewer' },
  { key: 'autorizacion', label: 'Autorización' },
];
export const SIN_FOTOS = { teamviewer: null, autorizacion: null };

export const PRODUCTOS = ['Microsoft 365', 'Office 2024', 'Office 2021', 'Office 2019', 'Office 2016'];

// El estado no se guarda: sale de las fotos que tiene el registro
export const ESTADOS = ['Faltan fotos', 'Completa'];
export const TONO_ESTADO = { 'Faltan fotos': 'aviso', 'Completa': 'ok' };
export const fotosHechas = fotos => FOTOS.filter(f => fotos?.[f.key]).length;
export const estadoDe    = r => ESTADOS[fotosHechas(r.fotos) === FOTOS.length ? 1 : 0];
export const nombreCompleto = r => [r.nombre, r.apellido].filter(Boolean).join(' ');

/** Cambia un campo recortándolo a lo que cabe legible en el formato */
export const cambiarCampo = (form, campo, valor) => ({ ...form, [campo]: (valor || '').slice(0, LARGO[campo]) });

/** 'ANA MARIA LOPEZ RUIZ' → ['ANA MARIA', 'LOPEZ RUIZ']. Es una propuesta: la persona puede corregirla */
function separarNombre(completo) {
  const partes = String(completo || '').trim().split(/\s+/).filter(Boolean);
  const corte  = Math.max(1, Math.floor(partes.length / 2));
  return [partes.slice(0, corte).join(' '), partes.slice(corte).join(' ')];
}

/** Llena el equipo y el usuario con la ficha de inventario; lo que la ficha no trae (o trae como NA) se queda como está */
export function conInventario(form, ficha) {
  const [nombre, apellido] = separarNombre(ficha.responsable_activo || ficha.responsableActivo);
  const datos = {
    service_tag: ficha.serie, nombre_equipo: ficha.host, empresa: ficha.empresa, localidad: ficha.localidad, nombre, apellido,
  };
  return Object.entries(datos).reduce((f, [campo, v]) => (v && !/^n\/?a$/i.test(v) ? cambiarCampo(f, campo, String(v)) : f), form);
}

/** Lo que se guarda: los campos vacíos van como null */
export const filaDesdeForm = limpio => Object.fromEntries(Object.keys(VACIO).map(k => [k, limpio[k] || null]));

/** Primera falta del formulario: [mensaje, número de paso] */
export function primeraFalta(f) {
  const reglas = [
    [!f.codigo_activo.trim(),  'Indica el código de activo', 0],
    [!/^\d+$/.test(f.codigo_activo.trim()), 'El código de activo solo debe llevar números', 0],
    [!f.producto.trim(),       'Indica el producto que se activa', 0],
    [!f.fecha_activacion,      'Indica la fecha de activación', 0],
    [!f.service_tag.trim(),    'Indica el ServiceTag', 0],
    [!f.nombre_equipo.trim(),  'Indica el nombre del equipo', 0],
    [!f.nombre.trim(),         'Indica el nombre del usuario', 1],
    [!f.apellido.trim(),       'Indica el apellido del usuario', 1],
    [!f.depto.trim(),          'Indica el departamento', 1],
    [!f.localidad.trim(),      'Indica la localidad', 1],
    [!f.empresa.trim(),        'Indica la empresa', 1],
    [!f.autoriza.trim(),       'Indica quién autoriza', 1],
    [!f.tecnico_envia.trim(),  'Indica el técnico que envía el formato', 1],
  ];
  return reglas.find(([falta]) => falta)?.slice(1);
}
