/**
 * escalamientos.js — opciones del formato de escalamientos de Soporte Técnico a
 * Infraestructura. Iguales a lib/escalamientos.js de la web: cambiar ambas.
 */
export const ESTADOS = ['Escalado', 'En proceso', 'Resuelto'];

export const PRIORIDADES = ['Baja', 'Media', 'Alta', 'Crítica'];
export const TONO_PRIORIDAD = { 'Baja': 'neutro', 'Media': 'info', 'Alta': 'alerta', 'Crítica': 'error' };

// Sugerencias: el formato deja estos campos libres
export const TIPOS_REQUERIMIENTO = ['Incidente', 'Solicitud', 'Cambio', 'Consulta'];
export const SERVICIOS = [
  'Internet', 'Red local', 'Red inalámbrica', 'VPN', 'Telefonía IP', 'Correo', 'Servidores',
  'Carpetas compartidas', 'Dominio y usuarios', 'Cámaras', 'Impresión',
];

export const esIP = v => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(v);

/** Date → 'HH:MM' en 24 horas */
export function horaISO(d = new Date()) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** '14:30' → '02:30 PM' */
export function hora12(hora) {
  const [h, m] = String(hora || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || m === undefined) return '';
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** Un supervisor con áreas asignadas solo ve los escalamientos de esas sedes */
export function filtrarPorSede(lista, perfil) {
  const areas = perfil?.rol === 'supervisor' && Array.isArray(perfil.areas_permitidas) ? perfil.areas_permitidas : [];
  if (!areas.length) return lista;
  const permitidas = areas.map(a => (a || '').toUpperCase());
  return lista.filter(r => !r.sede || permitidas.includes(r.sede.toUpperCase()));
}
