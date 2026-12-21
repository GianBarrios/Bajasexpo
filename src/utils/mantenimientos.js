/**
 * Matriz anual de mantenimientos: qué registros caen en cada equipo y mes.
 * Mismas reglas que la web (Web/app/dashboard/mantenimientos/page.js).
 */
export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const TIPOS_MATRIZ = ['Computadoras', 'Aires', 'UPS', 'Ricoh', 'Canella', 'Xerox'];

const mayus = v => String(v || '').toUpperCase();

/** 'DD/MM/YYYY' → año × 12 + mes (0-11), o null */
function mesDeAlta(str) {
  const m = String(str || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m || m[2] < 1 || m[2] > 12 || !Number(m[3])) return null;
  return Number(m[3]) * 12 + Number(m[2]) - 1;
}

function filasDe(tipo, { aires, ups, impresoras }) {
  if (tipo === 'Computadoras') return [{ id: 'computadoras', label: 'COMPUTADORAS' }];
  if (tipo === 'Aires') {
    return aires.filter(a => (a.estado || 'Activo') === 'Activo')
      .sort((a, b) => (Number(a.activo) || 0) - (Number(b.activo) || 0))
      .map(a => ({
        id: a.id, eq: a, label: String(a.activo || 'SIN CÓDIGO'), alta: mesDeAlta(a.anio_servicio),
        detalle: a.ubicacion, extra: [a.marca, a.capacidad && `${a.capacidad} BTU`].filter(Boolean).join(' '),
      }));
  }
  if (tipo === 'UPS') return ups.map(u => ({ id: u.id, eq: u, label: u.nombre || 'SIN NOMBRE', detalle: u.serie }));
  return impresoras.filter(p => mayus(p.empresa).includes(tipo.toUpperCase()))
    .map(p => ({ id: p.id, eq: p, label: p.ubicacion || p.modelo || p.activo || 'SIN UBICACIÓN', detalle: p.modelo, extra: p.activo }));
}

function esRegistroDe(tipo, fila, r) {
  if (tipo === 'Computadoras') return true;
  if (tipo === 'UPS') return r.ups_id === fila.id;
  // Desde la app, los equipos de Aires e impresoras se escriben a mano, sin vínculo al inventario
  const escritos = (Array.isArray(r.equipos) && r.equipos.length ? r.equipos : [r.equipo]).filter(Boolean).map(mayus);
  if (tipo === 'Aires') return r.ac_id ? r.ac_id === fila.id : !!fila.eq.activo && escritos.includes(mayus(fila.eq.activo));
  if (r.impresora_id) return r.impresora_id === fila.id;
  const claves = [fila.eq.activo, fila.eq.modelo].filter(Boolean).map(mayus);
  return escritos.some(t => claves.some(k => t.includes(k) || k.includes(t)));
}

function esIncidenciaDe(tipo, fila, r) {
  if (tipo === 'UPS') return r.ups_id === fila.id;
  if (tipo === 'Aires') return !!fila.eq.activo && mayus(r.codigo_activo) === mayus(fila.eq.activo);
  return r.impresora_id === fila.id;
}

/**
 * datos: { registros, aires, ups, impresoras, incAires, incUps, incImpresoras }
 * → [{ id, label, detalle, extra, alta, meses: [{ regs, incs, valor? }], total, ultimo }]
 */
export function construirMatriz(tipo, anio, datos) {
  const incidencias = ({ Computadoras: [], Aires: datos.incAires, UPS: datos.incUps }[tipo] || datos.incImpresoras).filter(r => r.fecha);
  const registros = datos.registros.filter(r => r.tipo === tipo && r.fecha);
  return filasDe(tipo, datos).map(fila => {
    const propios = registros.filter(r => esRegistroDe(tipo, fila, r));
    const suyas   = incidencias.filter(r => esIncidenciaDe(tipo, fila, r));
    const meses   = MESES.map((_, m) => {
      const mes  = `${anio}-${String(m + 1).padStart(2, '0')}`;
      const regs = propios.filter(r => r.fecha.startsWith(mes));
      return {
        regs, incs: suyas.filter(r => r.fecha.startsWith(mes)),
        // Computadoras registra cuántas se atendieron, no un equipo por registro
        valor: tipo === 'Computadoras' && regs.length ? regs.reduce((s, r) => s + (r.cantidad ?? 1), 0) : undefined,
      };
    });
    return {
      ...fila, meses, total: meses.reduce((s, c) => s + cuantos(c), 0),
      ultimo: propios.reduce((max, r) => (r.fecha > max ? r.fecha : max), ''),
    };
  });
}

export const cuantos = celda => celda.valor ?? celda.regs.length;
export const abierta = incs => incs.some(i => i.estado === 'abierto');
// Un equipo instalado después del año elegido no cuenta como pendiente
export const sinMantenimiento = (fila, anio) => fila.total === 0 && !(fila.alta && fila.alta >= (anio + 1) * 12);
export const conIncidencia = fila => fila.meses.some(m => m.incs.length > 0);

/** Días del mes de una lista: "14", "03, 22" o, si son más, cuántos hay: "×4" */
export function dias(lista) {
  const d = [...new Set(lista.map(r => r.fecha.slice(8, 10)))].sort();
  return d.length <= 2 ? d.join(', ') : `×${lista.length}`;
}
