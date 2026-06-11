/**
 * fotosEquipo.js
 * Mapeo centralizado de fotos de equipo.
 * Importar desde aquí para mantener consistencia.
 */

export const FOTOS_EQUIPO = [
  { key: 'laptop',              label: 'Laptop',              src: require('../../assets/equipos/laptop.png') },
  { key: 'desktop',             label: 'Desktop',             src: require('../../assets/equipos/desktop.png') },
  { key: 'impresora_multifunc', label: 'Imp. Multifuncional', src: require('../../assets/equipos/impresora_multifuncional.png') },
  { key: 'impresora_termica',   label: 'Imp. Térmica',        src: require('../../assets/equipos/impresora_termica.png') },
  { key: 'tablet_samsung',      label: 'Tablet Samsung',      src: require('../../assets/equipos/tablet_samsung.png') },
  { key: 'telefono_ip',         label: 'Teléfono IP',         src: require('../../assets/equipos/telefono_ip.png') },
  { key: 'amplificador',        label: 'Amplificador',        src: require('../../assets/equipos/amplificador.png') },
  { key: 'starlink',            label: 'Starlink',            src: require('../../assets/equipos/starlink.png') },
];

/** Devuelve el src (require) correspondiente al key, o null si no se encuentra */
export function getSrcByKey(key) {
  if (!key) return null;
  return FOTOS_EQUIPO.find(f => f.key === key)?.src || null;
}
