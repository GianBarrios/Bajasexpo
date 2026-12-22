/**
 * Catálogo de módulos de la app. Lo usan la pantalla de inicio y el menú lateral,
 * así ambos muestran siempre las mismas secciones, íconos y colores.
 *
 * `icono` es un nombre de Ionicons (@expo/vector-icons).
 * `key` es la pantalla que abre App.js.
 */
export const SECCIONES = [
  {
    key: 'inventario',
    titulo: 'Inventario',
    desc: 'Equipos y activos',
    icono: 'cube-outline',
    color: '#6366F1',
    soft: '#EEF0FF',
    items: [
      { key: 'inventario_computo',    label: 'Cómputo',            icono: 'laptop-outline' },
      { key: 'inventario_ac',         label: 'Aire Acondicionado', icono: 'snow-outline' },
      { key: 'inventario_antenas',    label: 'Antenas',            icono: 'radio-outline' },
      { key: 'inventario_impresoras', label: 'Impresoras',         icono: 'print-outline' },
      { key: 'inventario_ups',        label: 'UPS',                icono: 'battery-charging-outline' },
    ],
  },
  {
    key: 'formatos',
    titulo: 'Formatos',
    desc: 'Documentos oficiales',
    icono: 'document-text-outline',
    color: '#0EA5E9',
    soft: '#E0F2FE',
    items: [
      { key: 'bajas',            label: 'Bajas',                      icono: 'trending-down-outline' },
      { key: 'entrega_equipo',   label: 'Entrega de Equipo',          icono: 'swap-horizontal-outline' },
      { key: 'prestamo_equipo',  label: 'Préstamo de Equipo',         icono: 'time-outline' },
      { key: 'traslado_activos', label: 'Traslado de Activos',        icono: 'repeat-outline' },
      { key: 'diagnostico_tecnico', label: 'Diagnóstico Técnico',     icono: 'hardware-chip-outline' },
      { key: 'activacion_office', label: 'Activación de Office',      icono: 'key-outline' },
      { key: 'eliminacion_info', label: 'Eliminación de Información', icono: 'shield-checkmark-outline' },
    ],
  },
  {
    key: 'seguimiento',
    titulo: 'Seguimiento',
    desc: 'Casos, tareas y proyectos',
    icono: 'pulse-outline',
    color: '#F59E0B',
    soft: '#FEF3C7',
    items: [
      { key: 'incidencias',    label: 'Incidencias',    icono: 'alert-circle-outline' },
      { key: 'mantenimientos', label: 'Mantenimientos', icono: 'construct-outline' },
      { key: 'requerimiento',  label: 'Requerimientos', icono: 'clipboard-outline' },
      { key: 'escalamientos',  label: 'Escalamientos',  icono: 'trending-up-outline' },
      { key: 'proyectos',      label: 'Proyectos',      icono: 'git-branch-outline' },
    ],
  },
  {
    key: 'reciclaje',
    titulo: 'Reciclaje',
    desc: 'Desechos y envíos',
    icono: 'leaf-outline',
    color: '#10B981',
    soft: '#D1FAE5',
    items: [
      { key: 'reciclaje',        label: 'Envío Desechos Informáticos',    icono: 'leaf-outline' },
      { key: 'control_desechos', label: 'Control de Desechos Ordinarios', icono: 'trash-outline' },
    ],
  },
  {
    key: 'informes',
    titulo: 'Informes',
    desc: 'Inspecciones y limpieza',
    icono: 'bar-chart-outline',
    color: '#A855F7',
    soft: '#F3E8FF',
    items: [
      { key: 'sala_reuniones',     label: 'Sala de Reuniones',  icono: 'easel-outline' },
      { key: 'limpieza_gabinetes', label: 'Limpieza Gabinetes', icono: 'sparkles-outline' },
    ],
  },
  {
    key: 'catalogos',
    titulo: 'Catálogos',
    desc: 'Referencias del sistema',
    icono: 'albums-outline',
    color: '#EC4899',
    soft: '#FCE7F3',
    items: [
      { key: 'articulos', label: 'Artículos', icono: 'pricetags-outline' },
    ],
  },
];

/** Accesos rápidos de la pantalla de inicio */
export const ACCESOS_RAPIDOS = [
  { key: 'bajas',              label: 'Nueva baja',  icono: 'add-circle-outline' },
  { key: 'incidencias',        label: 'Incidencias', icono: 'alert-circle-outline' },
  { key: 'proyectos',          label: 'Proyectos',   icono: 'git-branch-outline' },
  { key: 'inventario_computo', label: 'Cómputo',     icono: 'laptop-outline' },
];

/** Busca un módulo por su key (para títulos e íconos) */
export function buscarModulo(key) {
  for (const s of SECCIONES) {
    const item = s.items.find(i => i.key === key);
    if (item) return { ...item, seccion: s };
  }
  return null;
}

/** Iniciales para el avatar del usuario */
export function iniciales(nombre) {
  return (nombre || 'U').trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() || '').join('');
}
