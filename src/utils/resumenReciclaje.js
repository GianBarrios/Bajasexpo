// Resumen de lo enviado a reciclaje: cuenta los equipos de las actas por tipo de insumo.
// El tipo se deduce de la descripción, porque el acta solo guarda texto libre.
// Este archivo es igual en la web y en la app.

const TIPOS = [
  ['Mouse',                     /\b(MOUSES?|MAUSE?S?|MICE|RATON(ES)?)\b/],
  ['Teclado',                   /\b(TECLADOS?|KEYBOARDS?)\b/],
  ['Monitor',                   /\b(MONITOR(ES)?)\b/],
  ['Pantalla',                  /\b(PANTALLAS?|DISPLAYS?)\b/],
  ['Televisor',                 /\b(TELEVISOR(ES)?|TELEVISION(ES)?|TV|SMART TV)\b/],
  ['UPS',                       /\b(UPS|NO ?BREAKS?)\b/],
  ['Laptop',                    /\b(LAPTOPS?|NOTEBOOKS?|PORTATIL(ES)?|COMPUTADORAS? PORTATIL(ES)?)\b/],
  ['Computadora de escritorio', /\b(DESKTOPS?|CPUS?|PCS?|COMPUTADORAS? (DE )?ESCRITORIO|ALL IN ONE)\b/],
  ['Computadora',               /\b(COMPUTADORAS?|COMPUTADOR(ES)?)\b/],
  ['Servidor',                  /\b(SERVIDOR(ES)?|SERVERS?)\b/],
  ['Tablet',                    /\b(TABLETS?|IPADS?)\b/],
  ['Impresora',                 /\b(IMPRESORAS?|MULTIFUNCIONAL(ES)?|PRINTERS?)\b/],
  ['Escáner',                   /\b(ESCANER(ES)?|SCANNERS?|LECTOR(ES)?)\b/],
  ['Tóner',                     /\b(TONER(S|ES)?|TINTAS?|CARTUCHOS?)\b/],
  ['Biométrico',                /\b(BIOMETRICOS?|HUELLEROS?)\b/],
  ['Teléfono',                  /\b(TELEFONOS?|CELULAR(ES)?|SMARTPHONES?)\b/],
  ['Radio',                     /\b(RADIOS?)\b/],
  ['Antena',                    /\b(ANTENAS?)\b/],
  ['Switch',                    /\b(SWITCH(ES)?|SWITHC?H?)\b/],
  ['Router',                    /\b(ROUTERS?|RUTEADOR(ES)?)\b/],
  ['Access point',              /\b(ACCESS ?POINTS?|PUNTOS? DE ACCESO)\b/],
  ['Cámara',                    /\b(CAMARAS?|WEBCAMS?)\b/],
  ['DVR / NVR',                 /\b(DVRS?|NVRS?)\b/],
  ['Proyector',                 /\b(PROYECTOR(ES)?|CANONERAS?)\b/],
  ['Batería',                   /\b(BATERIAS?)\b/],
  ['Cargador',                  /\b(CARGADOR(ES)?|ADAPTADOR(ES)?)\b/],
  ['Fuente de poder',           /\b(FUENTES?( DE PODER)?|POWER SUPPLY)\b/],
  ['Regulador',                 /\b(REGULADOR(ES)?)\b/],
  ['Regleta',                   /\b(REGLETAS?|MULTITOMAS?)\b/],
  ['Disco duro',                /\b(DISCOS?( DUROS?)?|HDDS?|SSDS?)\b/],
  ['Memoria',                   /\b(MEMORIAS?|RAM|USB)\b/],
  ['Tarjeta',                   /\b(TARJETAS?|MOTHERBOARDS?)\b/],
  ['Bocina',                    /\b(BOCINAS?|PARLANTES?|AMPLIFICADOR(ES)?)\b/],
  ['Audífonos',                 /\b(AUDIFONOS?|HEADSETS?|DIADEMAS?)\b/],
  ['Cable',                     /\b(CABLES?|PATCH CORDS?)\b/],
];

const limpiar = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

/** Manda lo primero que se nombra: "CARGADOR DE LAPTOP" es un cargador, no una laptop. */
export function tipoDeInsumo(descripcion) {
  const texto = limpiar(descripcion);
  if (!texto) return 'Sin descripción';
  let mejor = null;
  TIPOS.forEach(([tipo, patron]) => {
    const m = patron.exec(texto);
    if (!m) return;
    if (!mejor || m.index < mejor.i || (m.index === mejor.i && m[0].length > mejor.largo)) mejor = { tipo, i: m.index, largo: m[0].length };
  });
  return mejor ? mejor.tipo : texto; // lo que no se reconoce sale con su propia descripción
}

/** El formato imprime 1 cuando la cantidad está vacía; aquí se cuenta igual. */
function cantidadDe(v) {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 1;
}

const sumar = (lista, campo) => Math.round(lista.reduce((t, x) => t + x[campo], 0) * 100) / 100;

/** [{ tipo, medida, cantidad, detalle: [{ descripcion, cantidad }], equipos: [...] }], de mayor a menor cantidad */
export function resumirActas(actas) {
  const grupos = new Map();
  actas.forEach(a => (a.equipos || []).forEach(eq => {
    const um = limpiar(eq.um);
    // Libras o metros no se suman con unidades
    const medida = /^((UN|UND|UNI|UNIDAD|UNIDADES|U|PZA?|PIEZAS?)\.?)?$/.test(um) ? '' : um;
    const tipo = tipoDeInsumo(eq.descripcion) + (medida && ` (${medida})`);
    if (!grupos.has(tipo)) grupos.set(tipo, []);
    grupos.get(tipo).push({
      acta: a.numero, fecha: a.fecha, empresa: a.destinatario_empresa || a.destinatarioEmpresa || '',
      cantidad: cantidadDe(eq.cantidad), um: eq.um || 'UN', medida, codigo: eq.codigo || eq.codigoActivo || '', noSerie: eq.noSerie || '',
      descripcion: limpiar(eq.descripcion) || 'SIN DESCRIPCIÓN',
    });
  }));
  return [...grupos].map(([tipo, equipos]) => {
    const porDescripcion = new Map();
    equipos.forEach(e => porDescripcion.set(e.descripcion, (porDescripcion.get(e.descripcion) || 0) + e.cantidad));
    return {
      tipo, equipos, medida: equipos[0].medida, cantidad: sumar(equipos, 'cantidad'),
      detalle: [...porDescripcion].map(([descripcion, cantidad]) => ({ descripcion, cantidad })).sort((x, y) => y.cantidad - x.cantidad),
    };
  }).sort((x, y) => y.cantidad - x.cantidad || x.tipo.localeCompare(y.tipo, 'es'));
}

/** Total de unidades; lo que va en otra medida se suma aparte: "9 + 2.5 LB" */
export function totalDe(grupos) {
  const medidas = [...new Set(grupos.map(g => g.medida))].sort();
  const partes = medidas.map(m => [sumar(grupos.filter(g => g.medida === m), 'cantidad'), m]);
  if (partes.length <= 1 && !partes[0]?.[1]) return partes[0]?.[0] ?? 0;
  return partes.map(([n, m]) => (m ? `${n} ${m}` : n)).join(' + ');
}

/** Texto listo para pegar en un correo o en WhatsApp */
export function textoResumen(grupos, numActas) {
  return [
    'Resumen de envío de desechos informáticos',
    `Actas: ${numActas}`, '',
    ...grupos.map(g => `${g.tipo}: ${g.cantidad}`), '',
    `Total: ${totalDe(grupos)}`,
  ].join('\n');
}
