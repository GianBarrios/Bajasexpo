// Dominio de correo interno asociado a cada Área de atención (catálogo en Configuración).
// Debe coincidir con lib/areas.js de la web: define el correo con que entra cada usuario.
// ALAMO y PAHOSA se mantienen fijos para no romper el login de usuarios ya existentes;
// cualquier área nueva recibe un dominio generado a partir de su nombre.
const DOMINIOS_FIJOS = {
  ALAMO:  '@alamo.com',
  PAHOSA: '@pahosa.com',
};

export function dominioDeArea(nombreArea) {
  const nombre = (nombreArea || '').trim().toUpperCase();
  if (DOMINIOS_FIJOS[nombre]) return DOMINIOS_FIJOS[nombre];
  const slug = nombre
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .toLowerCase();
  return `@${slug || 'area'}.pahosa`;
}
