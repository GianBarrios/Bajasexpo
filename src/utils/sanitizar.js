function limpiarTexto(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/on[a-z]+\s*=\s*/gi, '')
    .replace(/data\s*:/gi, '')
    .replace(/\s{3,}/g, '  ')
    .trim();
}

export function sanitizarObjeto(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') return limpiarTexto(obj);
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizarObjeto);

  const resultado = {};
  for (const [clave, valor] of Object.entries(obj)) {
    resultado[clave] = sanitizarObjeto(valor);
  }
  return resultado;
}
