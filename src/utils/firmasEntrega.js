// Quiénes firman la entrega de equipo (formato GAFS-F-236).
// Copia idéntica en la app (src/utils/) y en la web (lib/): cambiar ambas.
import { dibujarFirma } from './firmaPdf';

// `firma` y `nombre` son columnas de `entregas`. Ojo: `firma_tecnico` guarda la firma
// del COLABORADOR (el formato siempre la imprimió ahí); la del técnico es `firma_entrega`.
// `casilla`: espacio en la hoja 2, encima del nombre (línea en y 408).
export const FIRMANTES = [
  { key: 'colaborador', label: 'Colaborador', titulo: 'Colaborador que recibe el equipo', firma: 'firma_tecnico', nombre: 'nombre_colaborador',
    casilla: { x: 96.3, y: 418, w: 151.3, h: 22 } },
  { key: 'tecnico',     label: 'Técnico',     titulo: 'Técnico que entrega el equipo',    firma: 'firma_entrega', nombre: 'nombre_tecnico',
    casilla: { x: 269.1, y: 418, w: 151.3, h: 22 } },
];

export const campoDe = (quien, tipo) => FIRMANTES.find(f => f.key === quien)[tipo];
export const firmasDe  = e => Object.fromEntries(FIRMANTES.map(f => [f.key, e?.[f.firma] || null]));
export const nombresDe = e => Object.fromEntries(FIRMANTES.map(f => [f.key, e?.[f.nombre] || '']));

/** Dibuja en la hoja 2 las firmas que haya. `aBytes` convierte base64 en Uint8Array */
export async function dibujarFirmasEntrega(pdfDoc, page, entrega, aBytes) {
  for (const f of FIRMANTES) {
    const imagen = entrega[f.firma];
    if (!imagen?.includes('base64,')) continue;
    try {
      const [cabecera, b64] = imagen.split('base64,');
      if (cabecera.includes('png')) {
        await dibujarFirma(pdfDoc, page, aBytes(b64), f.casilla);
      } else { // foto de una firma, subida desde la web
        const img = await pdfDoc.embedJpg(aBytes(b64));
        const { width, height } = img.scaleToFit(f.casilla.w, f.casilla.h);
        page.drawImage(img, { x: f.casilla.x + (f.casilla.w - width) / 2, y: f.casilla.y + (f.casilla.h - height) / 2, width, height });
      }
    } catch (e) {
      console.warn('[entrega] No se pudo insertar la firma:', e?.message);
    }
  }
}
