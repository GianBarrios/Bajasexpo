/**
 * formatoActivacion.js — dibuja el formato de Activación de Office (A4 horizontal, en puntos,
 * origen abajo-izquierda): la tabla de datos y los espacios TEAMVIEWER y AUTORIZACION.
 * Copia idéntica en la app (src/utils/) y en la web (lib/): cambiar ambas.
 */
import { StandardFonts, rgb } from 'pdf-lib';
import { COLUMNAS, FOTOS } from './activaciones';

const HOJA   = [841.89, 595.28];
const MARGEN = 30;
const NEGRO  = rgb(0, 0, 0);
const VERDE  = rgb(0.663, 0.816, 0.557); // A9D08E, datos del usuario
const AZUL   = rgb(0, 0.69, 0.941);      // 00B0F0, datos del equipo
// Ancho relativo de cada columna, en el orden de COLUMNAS
const ANCHOS = [14, 15, 13, 14, 14, 13, 15, 13, 16, 14, 16, 13, 13, 15, 15];
const RELLENO = 2.5;

/** Reparte el texto en renglones; una palabra más larga que la celda se parte */
function renglones(texto, font, size, ancho) {
  const mide = t => font.widthOfTextAtSize(t, size);
  const salida = [];
  let linea = '';
  for (let palabra of texto.split(' ')) {
    if (linea && mide(`${linea} ${palabra}`) <= ancho) { linea += ` ${palabra}`; continue; }
    if (linea) salida.push(linea);
    while (mide(palabra) > ancho) {
      let n = palabra.length - 1;
      while (n > 1 && mide(palabra.slice(0, n)) > ancho) n--;
      salida.push(palabra.slice(0, n));
      palabra = palabra.slice(n);
    }
    linea = palabra;
  }
  if (linea) salida.push(linea);
  return salida;
}

/** La letra más grande con que ninguna palabra se parte y el texto ocupa pocos renglones */
function ajustar(texto, font, ancho) {
  let size = 8;
  while (size > 5.5 && (texto.split(' ').some(p => font.widthOfTextAtSize(p, size) > ancho) || renglones(texto, font, size, ancho).length > 4)) size -= 0.25;
  return { size, lineas: renglones(texto, font, size, ancho) };
}

function celda(page, { x, y, w, h }, { size, lineas }, font, fondo) {
  page.drawRectangle({ x, y, width: w, height: h, borderColor: NEGRO, borderWidth: 0.6, ...(fondo && { color: fondo }) });
  const alto = size * 1.2;
  const arriba = y + (h + lineas.length * alto) / 2;
  lineas.forEach((l, i) => page.drawText(l, {
    x: x + (w - font.widthOfTextAtSize(l, size)) / 2, y: arriba - (i + 1) * alto + size * 0.32, size, font, color: NEGRO,
  }));
}

/**
 * Agrega la hoja con los datos. `datos` es { campo: texto } y `limpio(texto, font)` quita lo
 * que la letra del PDF no tiene. Devuelve la hoja y la caja de cada foto, por su clave.
 */
export async function dibujarFormato(pdf, datos, limpio) {
  pdf.setTitle('Activación de Office');
  const page  = pdf.addPage(HOJA);
  const font  = await pdf.embedFont(StandardFonts.Helvetica);
  const negra = await pdf.embedFont(StandardFonts.HelveticaBold);

  const util   = HOJA[0] - MARGEN * 2;
  const unidad = util / ANCHOS.reduce((a, b) => a + b, 0);
  const altoDe = textos => Math.max(...textos.map(t => t.lineas.length * t.size * 1.2)) + 10;

  const titulos = COLUMNAS.map(([, titulo], i) => ajustar(titulo, font, ANCHOS[i] * unidad - RELLENO * 2));
  const valores = COLUMNAS.map(([campo], i) => ajustar(limpio(datos[campo], font).replace(/\s+/g, ' '), font, ANCHOS[i] * unidad - RELLENO * 2));
  const altoTitulos = Math.max(30, altoDe(titulos));
  const altoValores = Math.max(24, altoDe(valores));

  const yTitulos = HOJA[1] - MARGEN - altoTitulos;
  const yValores = yTitulos - altoValores;
  let x = MARGEN;
  COLUMNAS.forEach(([, , , esEquipo], i) => {
    const w = ANCHOS[i] * unidad;
    celda(page, { x, y: yTitulos, w, h: altoTitulos }, titulos[i], font, esEquipo ? AZUL : VERDE);
    celda(page, { x, y: yValores, w, h: altoValores }, valores[i], font);
    x += w;
  });

  // Dos espacios iguales debajo de la tabla, cada uno con su título
  const SEPARACION = 24, TITULO = 16;
  const ancho = (util - SEPARACION * (FOTOS.length - 1)) / FOTOS.length;
  const yRotulo = yValores - 34;
  const cajas = {};
  FOTOS.forEach(({ key, label }, i) => {
    const cx = MARGEN + i * (ancho + SEPARACION);
    const rotulo = label.toUpperCase();
    page.drawText(rotulo, { x: cx + (ancho - negra.widthOfTextAtSize(rotulo, TITULO)) / 2, y: yRotulo, size: TITULO, font: negra, color: NEGRO });
    cajas[key] = { x: cx, y: MARGEN, w: ancho, h: yRotulo - 12 - MARGEN };
  });
  return { page, cajas };
}
