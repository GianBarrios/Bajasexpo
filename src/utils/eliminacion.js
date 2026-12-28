/**
 * Opciones del formato GINFS-F-1621 (Eliminación de Información), en su orden impreso.
 * Los textos se guardan en la base: deben coincidir con lib/eliminacion.js de la web.
 */
export const MOTIVOS = ['Obsolescencia', 'Reasignación', 'Dañado sin reparación', 'Otro'];
export const TIPOS = [
  'Formateo de medio de almacenamiento',
  'Perforación de medio de almacenamiento',
  'Destrucción de medio de almacenamiento',
  'Otro',
];
export const ESTADOS = ['Pendiente de firmar', 'Firmada'];
// Creado por la baja de una computadora (supabase/eliminacion_desde_baja.sql); al completarlo pasa a ESTADOS
export const POR_REALIZAR = 'Por realizar';
export const porRealizar = r => r?.estado === POR_REALIZAR;

// Caracteres que caben en cada renglón impreso (el segundo es más corto)
export const RENGLONES_OTRO = [68, 38];
export const RENGLONES_OBSERVACIONES = [68, 36];

/** 'AAAA-MM-DD' → 'DD/MM/AAAA', sin pasar por Date para no cambiar de día */
export function fechaCorta(iso) {
  const [a, m, d] = String(iso || '').slice(0, 10).split('-');
  return d ? `${d}/${m}/${a}` : '';
}

/** Date → 'AAAA-MM-DD' en hora local */
export function fechaISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const unaLinea = t => (t || '').replace(/\n/g, ' ');
export const textoMotivo = r => (r.motivo === 'Otro' ? `Otro: ${unaLinea(r.motivo_otro)}` : r.motivo);
export const textoTipos  = r => (r.tipos || []).map(t => (t === 'Otro' ? `Otro: ${unaLinea(r.tipo_otro)}` : t)).join('\n');

/**
 * Cambia el renglón `i`. Lo que no cabe pasa al siguiente si está vacío, cortando
 * entre palabras; si no, se corta en el límite.
 */
export function cambiarRenglon(lineas, i, texto, limites) {
  const limpio = texto.replace(/\r?\n/g, ' ');
  const max    = limites[i];
  const nuevas = [...lineas];
  nuevas[i] = limpio.slice(0, max);
  if (limpio.length <= max || i + 1 >= limites.length || lineas[i + 1]) return { lineas: nuevas, foco: i };

  const espacio = limpio.lastIndexOf(' ', max);
  const corte   = espacio > 0 ? espacio : max;
  nuevas[i]     = limpio.slice(0, corte);
  nuevas[i + 1] = limpio.slice(corte).trimStart().slice(0, limites[i + 1]);
  return { lineas: nuevas, foco: i + 1 };
}
