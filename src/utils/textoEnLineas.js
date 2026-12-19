/**
 * textoEnLineas.js — textos que el formato de baja imprime en renglones
 * (descripción de la falla, causa y solución).
 * Copia idéntica en la app (src/utils/) y en la web (lib/): cambiar ambas.
 *
 * El texto se guarda como siempre, en un solo campo, con un salto de línea entre
 * renglones. Son 3 por texto: caben en su cuadro de la hoja 1 (4 renglones) y los
 * tres juntos en el de la hoja 2.
 */
export const LINEAS = 3;
export const MAX_POR_LINEA = 75; // caben ~84 en el renglón más angosto (418 pt, Helvetica 8)

/** Parte un texto en renglones que cumplan `cabe`, cortando entre palabras */
function partir(texto, cabe) {
  const salida = [];
  let actual = '';
  for (let palabra of texto.split(' ')) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (cabe(prueba)) { actual = prueba; continue; }
    if (actual) salida.push(actual);
    while (!cabe(palabra)) { // palabra más larga que el renglón
      let n = palabra.length - 1;
      while (n > 1 && !cabe(palabra.slice(0, n))) n--;
      salida.push(palabra.slice(0, n));
      palabra = palabra.slice(n);
    }
    actual = palabra;
  }
  if (actual) salida.push(actual);
  return salida;
}

const cabeEnCampo = t => t.length <= MAX_POR_LINEA;

/**
 * Texto guardado → renglones del formulario. Siempre devuelve al menos LINEAS;
 * devuelve más si un registro antiguo traía más texto, para no perderlo.
 */
export function aLineas(texto) {
  const lineas = String(texto || '').split('\n')
    .flatMap(l => (cabeEnCampo(l) ? [l] : partir(l, cabeEnCampo)));
  while (lineas.length < LINEAS) lineas.push('');
  return lineas;
}

/** Renglones → texto guardado (sin saltos sobrantes al final) */
export function aTexto(lineas) {
  return lineas.join('\n').replace(/\n+$/, '');
}

/**
 * Cambia el renglón `i`. Si el texto no cabe, lo que sobra pasa a los renglones
 * siguientes mientras estén vacíos; si no hay espacio, se corta en el límite.
 * @returns {{ lineas: string[], foco: number }} foco: renglón donde sigue escribiendo
 */
export function cambiarLinea(lineas, i, texto) {
  const limpio = texto.replace(/\r?\n/g, ' ');
  const nuevas = [...lineas];
  if (cabeEnCampo(limpio)) { nuevas[i] = limpio; return { lineas: nuevas, foco: i }; }

  const partes = partir(limpio, cabeEnCampo);
  let libres = 1;
  while (i + libres < lineas.length && !lineas[i + libres].trim()) libres++;
  if (libres === 1) { nuevas[i] = limpio.slice(0, MAX_POR_LINEA); return { lineas: nuevas, foco: i }; }

  const usadas = Math.min(partes.length, libres);
  for (let k = 0; k < usadas; k++) nuevas[i + k] = partes[k];
  // Un espacio justo en el límite termina la palabra: la siguiente va al otro renglón
  const sigue = limpio.endsWith(' ') && usadas < libres;
  return { lineas: nuevas, foco: i + usadas - (sigue ? 0 : 1) };
}

/**
 * Acomoda textos en los renglones del PDF: ajusta al ancho y, si aun así no caben
 * en `max` renglones (registros antiguos), reduce la letra lo necesario.
 * @returns {{ lineas: string[], size: number }}
 */
export function ajustarAlPdf(textos, { ancho, max, font, size, sinVacias = false }) {
  let lineas;
  for (let tam = size; tam >= 4.5; tam -= 0.5) {
    const cabe = t => font.widthOfTextAtSize(t, tam) <= ancho;
    lineas = textos.flatMap(t => t.split('\n')).flatMap(l => (l.trim() ? partir(l.trim(), cabe) : (sinVacias ? [] : [''])));
    if (lineas.length <= max) return { lineas, size: tam };
  }
  return { lineas: lineas.slice(0, max), size: 4.5 };
}
