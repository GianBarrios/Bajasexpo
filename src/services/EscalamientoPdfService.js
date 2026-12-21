/**
 * EscalamientoPdfService.js — llena template_escalamiento.pdf (Soporte Técnico –
 * Infraestructura, carta 612 × 792 pt, origen abajo-izquierda).
 * Mismas coordenadas que lib/generarPdfEscalamiento.js de la web: cambiar ambas.
 */
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { escribir, limpio } from './EliminacionPdfService';
import { fechaCorta } from '../utils/eliminacion';
import { hora12 } from '../utils/escalamientos';

// Las cuatro columnas de las filas de arriba y los datos de la derecha
const COL = [{ x0: 54, x1: 168.5 }, { x0: 169.5, x1: 268.5 }, { x0: 269.5, x1: 404.5 }, { x0: 405.5, x1: 551.5 }];
const ANCHA = { x0: 269.5, x1: 551.5 };
const CAMPOS = {
  sede:               { ...COL[0], y: 617.9 },
  ticket:             { ...COL[1], y: 617.9 },
  fecha:              { ...COL[2], y: 617.9 },
  tipo_requerimiento: { ...COL[3], y: 617.9 },
  tecnico_asignado:   { ...ANCHA,  y: 601 },
  telefono:           { ...ANCHA,  y: 582.5 },
  area_afectada:      { ...ANCHA,  y: 564.2 },
  equipo_afectado:    { ...ANCHA,  y: 546 },
  prioridad:          { ...COL[0], y: 497.7 },
  ip_equipo:          { ...COL[1], y: 497.7 },
  servicio_afectado:  { ...COL[2], y: 497.7 },
  hora_escalamiento:  { ...COL[3], y: 497.7 },
};
const CUADROS = {
  descripcion: { x: 59, w: 487, arriba: 471, abajo: 374 },
  pruebas:     { x: 59, w: 487, arriba: 349, abajo: 199 },
};
const TAM_MAX = 10, TAM_MIN = 7;

/** Parte el texto en renglones que caben en `ancho`, respetando los saltos de línea */
function renglones(texto, font, size, ancho) {
  const salida = [];
  for (const parrafo of String(texto || '').trim().split(/\r?\n/)) {
    let linea = '';
    for (let palabra of limpio(parrafo, font, false).split(/ +/)) {
      const junta = linea ? `${linea} ${palabra}` : palabra;
      if (font.widthOfTextAtSize(junta, size) <= ancho) { linea = junta; continue; }
      if (linea) salida.push(linea);
      // Una palabra más larga que el renglón (una ruta, un enlace) se corta
      while (font.widthOfTextAtSize(palabra, size) > ancho) {
        let n = palabra.length - 1;
        while (n > 1 && font.widthOfTextAtSize(palabra.slice(0, n), size) > ancho) n--;
        salida.push(palabra.slice(0, n));
        palabra = palabra.slice(n);
      }
      linea = palabra;
    }
    salida.push(linea);
  }
  return salida;
}

/** Busca la letra más grande con la que el texto cabe en el cuadro; null si no cabe */
export function acomodar(texto, font, { w, arriba, abajo }) {
  for (let size = TAM_MAX; size >= TAM_MIN; size -= 0.5) {
    const lineas = renglones(texto, font, size, w);
    if (lineas.length * size * 1.25 <= arriba - abajo) return { lineas, size };
  }
  return null;
}

/** Nombres de los textos que no caben en su cuadro del formato */
export async function textosQueNoCaben(r) {
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  return Object.keys(CUADROS).filter(campo => !acomodar(r[campo], font, CUADROS[campo]));
}

/** Genera el PDF con los datos del registro y devuelve su ruta */
export async function generarPdfEscalamiento(r) {
  const asset = Asset.fromModule(require('../../assets/template_escalamiento.pdf'));
  await asset.downloadAsync();
  const plantilla = await FileSystem.readAsStringAsync(asset.localUri || asset.uri, { encoding: 'base64' });

  const pdf  = await PDFDocument.load(plantilla);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.getPage(0);

  const valores = { ...r, fecha: fechaCorta(r.fecha), hora_escalamiento: hora12(r.hora_escalamiento) };
  for (const [campo, caja] of Object.entries(CAMPOS)) escribir(page, valores[campo], caja, font);

  for (const [campo, cuadro] of Object.entries(CUADROS)) {
    const texto = acomodar(r[campo], font, cuadro);
    if (!texto) throw new Error('Un texto es demasiado largo para el formato, edítalo para acortarlo.');
    texto.lineas.forEach((linea, i) => {
      page.drawText(linea, { x: cuadro.x, y: cuadro.arriba - texto.size * (1 + i * 1.25), size: texto.size, font });
    });
  }

  const nombre = String(r.ticket || r.sede || '').replace(/[^A-Za-z0-9]+/g, '_');
  const path   = `${FileSystem.cacheDirectory}Escalamiento_${nombre}_${r.fecha || ''}.pdf`;
  await FileSystem.writeAsStringAsync(path, await pdf.saveAsBase64(), { encoding: 'base64' });
  return path;
}
