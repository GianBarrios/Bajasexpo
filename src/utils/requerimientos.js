// Reglas de las solicitudes de equipo. Copia idéntica en la web (lib/) y la app (src/utils/).
// Un renglón de categoría Artículo solo lleva cantidad; los demás (Activo o sin categoría)
// llevan responsable y, al completar la solicitud, sus códigos de activo.

export const esArticulo = item => item?.categoria === 'Artículo';

export const cantidadDe = item => (esArticulo(item) ? Number(item.cantidad) || 1 : 1);

/** Primera falta de la solicitud, o '' si está completa */
export function faltaEnSolicitud({ fecha, autoriza, items }) {
  if (!fecha) return 'Selecciona la fecha.';
  if (!autoriza.trim() && items.some(i => esArticulo(i.articulo))) return 'Ingresa el nombre de quien autoriza.';
  for (const [i, item] of items.entries()) {
    if (!item.articulo) return `Selecciona el artículo ${i + 1}.`;
    if (esArticulo(item.articulo)) {
      if (!(Number(item.cantidad) > 0)) return `Ingresa la cantidad del artículo ${i + 1}.`;
    } else if (!item.nombre_responsable.trim()) return `Ingresa el responsable del artículo ${i + 1}.`;
  }
  return '';
}

/** Lo que se guarda en `requerimientos` */
export function filaDeSolicitud({ fecha, autoriza, items, tecnicoId }) {
  const texto = v => v.trim().toUpperCase() || null;
  const guardar = items.map(({ articulo, ...it }) => {
    const base = {
      articulo_id: articulo.id, codigo_articulo: articulo.codigo, tipo: articulo.nombre, categoria: articulo.categoria || null,
      nombre_responsable: null, codigo_responsable: null, unidad_negocio: null, codigo_principal: null, codigo_secundario: null,
    };
    return esArticulo(articulo) ? { ...base, cantidad: Number(it.cantidad) } : {
      ...base,
      nombre_responsable: texto(it.nombre_responsable),
      codigo_responsable: it.codigo_responsable.trim() || null,
      unidad_negocio:     texto(it.unidad_negocio),
    };
  });
  const conResponsable = guardar.find(i => i.nombre_responsable);
  return {
    tecnico_id:         tecnicoId,
    fecha,
    tipo:               guardar.map(i => i.tipo).join(', '),
    items:              guardar,
    // Columna de resumen, solo para buscar: si nadie es responsable queda quien autoriza
    nombre_responsable: conResponsable?.nombre_responsable || texto(autoriza),
    codigo_responsable: conResponsable?.codigo_responsable || null,
    unidad_negocio:     conResponsable?.unidad_negocio || null,
    nombre_autoriza:    texto(autoriza),
    estado:             'pendiente',
  };
}
