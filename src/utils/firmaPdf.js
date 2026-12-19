/**
 * firmaPdf.js — dibuja la firma digital dentro de su casilla en el PDF.
 * Copia idéntica en la app (src/utils/) y en la web (lib/): cambiar ambas.
 *
 * La firma se guarda como PNG transparente del lienzo completo, con el trazo en
 * cualquier parte. Por eso se centra y escala el TRAZO, no la imagen: el resto
 * es transparente y no se ve aunque sobresalga de la casilla.
 */
import UPNG from '@pdf-lib/upng';

/** Rectángulo que ocupa el trazo, en píxeles desde la esquina superior izquierda */
function limitesDelTrazo(pngBytes) {
  const buffer = pngBytes.buffer.slice(pngBytes.byteOffset, pngBytes.byteOffset + pngBytes.byteLength);
  const png    = UPNG.decode(buffer);
  const rgba   = new Uint8Array(UPNG.toRGBA8(png)[0]);
  const { width, height } = png;

  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] < 20) continue; // transparente
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Centra la firma en `casilla` ({ x, y, w, h } en puntos, origen abajo-izquierda)
 * al mayor tamaño que quepa, sin deformarla.
 */
export async function dibujarFirma(pdfDoc, page, pngBytes, casilla) {
  const trazo = limitesDelTrazo(pngBytes);
  if (!trazo) return; // lienzo vacío

  const img    = await pdfDoc.embedPng(pngBytes);
  const escala = Math.min(casilla.w / trazo.w, casilla.h / trazo.h);
  const centroX = casilla.x + casilla.w / 2;
  const centroY = casilla.y + casilla.h / 2;

  page.drawImage(img, {
    x: centroX - (trazo.x + trazo.w / 2) * escala,
    y: centroY - (img.height - trazo.y - trazo.h / 2) * escala, // el eje Y del PDF va hacia arriba
    width:  img.width  * escala,
    height: img.height * escala,
  });
}
