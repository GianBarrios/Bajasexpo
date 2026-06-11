import JSZip from 'jszip';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';

// ─── Utilidades XML ──────────────────────────────────────────────────────────

function escaparXml(str) {
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r\n/g, '\n')   // normalizar saltos de línea Windows
    .replace(/\r/g, '\n')     // normalizar saltos de línea Mac antiguo
    .replace(/\n/g, '&#10;'); // convertir a salto de línea Excel
}

function extraerEstilo(attrs) {
  const m = attrs.match(/s="(\d+)"/);
  return m ? ` s="${m[1]}"` : '';
}

/**
 * Modifica el XML de una hoja para poner un valor en una celda específica.
 * Preserva el atributo de estilo (s="N") de la celda original.
 */
function setCeldaXml(xml, ref, valor) {
  if (!valor || !valor.toString().trim()) return xml;
  const safe = escaparXml(valor.toString());

  const celdaNueva = (attrs) =>
    `<c r="${ref}"${extraerEstilo(attrs)} t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;

  // Caso 1: celda self-closing  <c r="G11" s="5"/>
  const reSC = new RegExp(`<c r="${ref}"([^/]*)/>`);
  if (reSC.test(xml)) return xml.replace(reSC, (_, a) => celdaNueva(a));

  // Caso 2: celda con contenido  <c r="G11" s="5">...</c>
  const reCC = new RegExp(`<c r="${ref}"([^>]*)>[\\s\\S]*?</c>`);
  if (reCC.test(xml)) return xml.replace(reCC, (_, a) => celdaNueva(a));

  // Caso 3: celda no existe pero la fila sí
  const rowNum = ref.match(/\d+$/)[0];
  const reRow = new RegExp(`(<row[^>]+r="${rowNum}"[^>]*>)([\\s\\S]*?)(</row>)`);
  if (reRow.test(xml)) {
    const nuevaCelda = `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;
    return xml.replace(reRow, (_, o, c, e) => `${o}${c}${nuevaCelda}${e}`);
  }

  // Caso 4: ni celda ni fila existen
  const nuevaFila = `<row r="${rowNum}"><c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c></row>`;
  return xml.replace('</sheetData>', `${nuevaFila}</sheetData>`);
}

function setCheckboxXml(xml, ref, checked) {
  return setCeldaXml(xml, ref, checked ? 'X' : null);
}

/**
 * Activa wrapText en las celdas indicadas, preservando todos sus otros atributos
 * de estilo (bordes, fuente, relleno). Modifica xl/styles.xml si es necesario.
 */
async function habilitarWrapText(zip, sheetFile, refs) {
  let sheetXml = await zip.file(sheetFile).async('string');
  let stylesXml = await zip.file('xl/styles.xml').async('string');

  // Extraer lista de <xf> del bloque <cellXfs>
  const cellXfsRe = /(<cellXfs\b[^>]*>)([\s\S]*?)(<\/cellXfs>)/;
  const mXfs = stylesXml.match(cellXfsRe);
  if (!mXfs) return;

  const xfArr = [];
  const reXf = /<xf\b(?:[^>]*\/>|[^>]*>[\s\S]*?<\/xf>)/g;
  let xfM;
  while ((xfM = reXf.exec(mXfs[2])) !== null) xfArr.push(xfM[0]);

  const origCount = xfArr.length;
  const cache = {}; // origIdx → newIdx (con wrapText)

  const ensureWrap = (origIdx) => {
    if (cache[origIdx] !== undefined) return cache[origIdx];
    const xf = xfArr[origIdx] ?? xfArr[0] ?? '<xf/>';
    // Ya tiene wrapText → reutilizar
    if (xf.includes('wrapText="1"')) { cache[origIdx] = origIdx; return origIdx; }
    // Crear copia con wrapText
    let nuevo = xf;
    if (nuevo.includes('<alignment')) {
      nuevo = nuevo.replace('<alignment', '<alignment wrapText="1"');
    } else if (nuevo.endsWith('/>')) {
      nuevo = nuevo.slice(0, -2) + '><alignment wrapText="1"/></xf>';
    } else {
      nuevo = nuevo.replace('</xf>', '<alignment wrapText="1"/></xf>');
    }
    const idx = xfArr.length;
    xfArr.push(nuevo);
    cache[origIdx] = idx;
    return idx;
  };

  for (const ref of refs) {
    const patchAttrs = (attrs) => {
      const mS = attrs.match(/s="(\d+)"/);
      const origIdx = mS ? parseInt(mS[1]) : 0;
      const newIdx = ensureWrap(origIdx);
      if (newIdx === origIdx) return null; // sin cambio
      return mS
        ? attrs.replace(/s="\d+"/, `s="${newIdx}"`)
        : ` s="${newIdx}"` + attrs;
    };

    // Self-closing: <c r="D32" s="5"/>
    sheetXml = sheetXml.replace(
      new RegExp(`<c r="${ref}"([^/]*)\\/>`),
      (orig, attrs) => { const a = patchAttrs(attrs); return a ? `<c r="${ref}"${a}/>` : orig; }
    );
    // Con contenido: <c r="D32" s="5">...</c>
    sheetXml = sheetXml.replace(
      new RegExp(`<c r="${ref}"([^>]*)>([\\s\\S]*?)<\\/c>`),
      (orig, attrs, body) => { const a = patchAttrs(attrs); return a ? `<c r="${ref}"${a}>${body}</c>` : orig; }
    );
  }

  // Reconstruir styles.xml solo si se agregaron nuevos xf
  if (xfArr.length > origCount) {
    const newCellXfs =
      mXfs[1].replace(/count="\d+"/, `count="${xfArr.length}"`) +
      xfArr.join('') +
      mXfs[3];
    stylesXml = stylesXml.replace(cellXfsRe, newCellXfs);
    zip.file('xl/styles.xml', stylesXml);
  }
  zip.file(sheetFile, sheetXml);
}

// ─── Localizar hojas dentro del ZIP ─────────────────────────────────────────

async function archivoDeHoja(zip, nombreHoja) {
  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const mSheet = wbXml.match(new RegExp(`<sheet[^>]+name="${nombreHoja}"[^>]+r:id="(rId\\d+)"`));
  if (!mSheet) throw new Error(`Hoja "${nombreHoja}" no encontrada en el workbook`);

  const relsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const mRel = relsXml.match(new RegExp(`Id="${mSheet[1]}"[^>]+Target="([^"]+)"`));
  if (!mRel) throw new Error(`Relación "${mSheet[1]}" no encontrada`);

  const target = mRel[1];
  return target.startsWith('worksheets/') ? `xl/${target}` : `xl/worksheets/${target}`;
}

// ─── Incrustar fotos ─────────────────────────────────────────────────────────

// Ancho: 10 cm = 3 600 000 EMU  |  Alto: 8 cm = 2 880 000 EMU
const FOTO_CX = 3600000;
const FOTO_CY = 2880000;

function drawingXml(h1, h2) {
  // oneCellAnchor: ancla en una celda y respeta el tamaño fijo en EMUs
  const pic = (id, rId, col, row) => `
  <xdr:oneCellAnchor>
    <xdr:from>
      <xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff>
      <xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff>
    </xdr:from>
    <xdr:ext cx="${FOTO_CX}" cy="${FOTO_CY}"/>
    <xdr:pic>
      <xdr:nvPicPr>
        <xdr:cNvPr id="${id}" name="Foto ${id - 1}"/>
        <xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr>
      </xdr:nvPicPr>
      <xdr:blipFill>
        <a:blip r:embed="${rId}"/>
        <a:stretch><a:fillRect/></a:stretch>
      </xdr:blipFill>
      <xdr:spPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="${FOTO_CX}" cy="${FOTO_CY}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>`;

  let c = '';
  if (h1) c += pic(2, 'rId1', 1, 2);   // col B, fila 3
  if (h2) c += pic(3, 'rId2', 1, 24);  // col B, fila 25

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${c}
</xdr:wsDr>`;
}

function drawingRels(h1, h2) {
  let r = '';
  if (h1) r += `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/foto1.jpeg"/>`;
  if (h2) r += `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/foto2.jpeg"/>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${r}</Relationships>`;
}

async function embebidFotos(zip, fotos) {
  const fotosFile = await archivoDeHoja(zip, 'FOTOS');
  const sheetName = fotosFile.split('/').pop().replace('.xml', '');

  const h1 = !!fotos.foto1?.uri;
  const h2 = !!fotos.foto2?.uri;

  if (h1) {
    const b64 = await FileSystem.readAsStringAsync(fotos.foto1.uri, { encoding: 'base64' });
    zip.file('xl/media/foto1.jpeg', b64, { base64: true });
  }
  if (h2) {
    const b64 = await FileSystem.readAsStringAsync(fotos.foto2.uri, { encoding: 'base64' });
    zip.file('xl/media/foto2.jpeg', b64, { base64: true });
  }

  zip.file('xl/drawings/drawing_fotos.xml', drawingXml(h1, h2));
  zip.file('xl/drawings/_rels/drawing_fotos.xml.rels', drawingRels(h1, h2));

  const sheetRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing_fotos.xml"/></Relationships>`;
  zip.file(`xl/worksheets/_rels/${sheetName}.xml.rels`, sheetRels);

  let sheetXml = await zip.file(fotosFile).async('string');
  if (!sheetXml.includes('<drawing')) {
    if (!sheetXml.includes('xmlns:r=')) {
      sheetXml = sheetXml.replace('<worksheet', '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"');
    }
    sheetXml = sheetXml.replace('</worksheet>', '<drawing r:id="rId1"/></worksheet>');
  }
  zip.file(fotosFile, sheetXml);

  let ct = await zip.file('[Content_Types].xml').async('string');
  if (!ct.includes('drawing_fotos.xml')) {
    ct = ct.replace('</Types>', '<Override PartName="/xl/drawings/drawing_fotos.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
  }
  zip.file('[Content_Types].xml', ct);
}

// ─── Caché del template ───────────────────────────────────────────────────────
let _templateB64Cache = null;

async function cargarTemplateB64() {
  if (_templateB64Cache) return _templateB64Cache;
  const asset = Asset.fromModule(require('../../assets/template.xlsx'));
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  if (!uri) throw new Error('No se pudo cargar la plantilla Excel.');
  _templateB64Cache = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return _templateB64Cache;
}

// ─── Función principal ───────────────────────────────────────────────────────

export async function generarReporte(diagnostico, bajas, fotos) {
  // 1. Cargar la plantilla (cacheada en memoria)
  const templateB64 = await cargarTemplateB64();

  // 2. Abrir como ZIP (preserva TODO el formato original)
  const zip = await JSZip.loadAsync(templateB64, { base64: true });

  // 3. Modificar SOLO los valores de celda en DIAGNOSTICO
  const diagFile = await archivoDeHoja(zip, 'DIAGNOSTICO');
  let diagXml = await zip.file(diagFile).async('string');
  diagXml = setCeldaXml(diagXml, 'G11',  diagnostico.nombre);
  diagXml = setCeldaXml(diagXml, 'AK11', diagnostico.codigo);
  diagXml = setCeldaXml(diagXml, 'G13',  diagnostico.empresa);
  diagXml = setCeldaXml(diagXml, 'Z13',  diagnostico.puesto);
  diagXml = setCeldaXml(diagXml, 'K15',  diagnostico.area);
  diagXml = setCeldaXml(diagXml, 'H19',  diagnostico.codigoActivo);
  diagXml = setCeldaXml(diagXml, 'AC19', diagnostico.procesador);
  diagXml = setCeldaXml(diagXml, 'H21',  diagnostico.equipo);
  diagXml = setCeldaXml(diagXml, 'AC21', diagnostico.memoriaRam);
  diagXml = setCeldaXml(diagXml, 'I23',  diagnostico.marcaModelo);
  diagXml = setCeldaXml(diagXml, 'AC23', diagnostico.tarjetaMadre);
  diagXml = setCeldaXml(diagXml, 'J25',  diagnostico.sistemaOperativo);
  diagXml = setCeldaXml(diagXml, 'AF25', diagnostico.discoUsado);
  diagXml = setCeldaXml(diagXml, 'AM25', diagnostico.discoLibre);
  diagXml = setCeldaXml(diagXml, 'C31',  diagnostico.descripcionFalla);
  diagXml = setCeldaXml(diagXml, 'C42',  diagnostico.causaFalla);
  diagXml = setCeldaXml(diagXml, 'C53',  diagnostico.solucion);
  diagXml = setCeldaXml(diagXml, 'C64',  diagnostico.observaciones);
  // Firma: "Nombre del Responsable del AF" = mismo nombre del usuario (P75 tiene fórmula +G11
  // pero el valor cacheado es 0; lo escribimos directo para garantizar que aparezca correctamente)
  diagXml = setCeldaXml(diagXml, 'P75',  diagnostico.nombre);
  zip.file(diagFile, diagXml);
  // Activar wrapText en celdas multilinea de DIAGNOSTICO
  await habilitarWrapText(zip, diagFile, ['C31', 'C42', 'C53', 'C64']);

  // 4. Modificar SOLO los valores de celda en BAJAS
  const bajasFile = await archivoDeHoja(zip, 'BAJAS');
  let bajasXml = await zip.file(bajasFile).async('string');
  // Datos que vienen del diagnóstico (las fórmulas originales tenían caché 0)
  bajasXml = setCeldaXml(bajasXml,   'J13',  diagnostico.codigoActivo);
  bajasXml = setCeldaXml(bajasXml,   'H15',  [diagnostico.equipo, diagnostico.marcaModelo].filter(Boolean).join('  '));
  bajasXml = setCeldaXml(bajasXml,   'K17',  diagnostico.nombre);
  bajasXml = setCeldaXml(bajasXml,   'S9',   diagnostico.empresa);
  // Explicación del motivo (fórmulas con caché 0 → escribir directo)
  bajasXml = setCeldaXml(bajasXml,   'D32',  diagnostico.descripcionFalla);
  bajasXml = setCeldaXml(bajasXml,   'D34',  diagnostico.causaFalla);
  bajasXml = setCeldaXml(bajasXml,   'D36',  diagnostico.solucion);
  // Datos propios de la hoja BAJAS
  bajasXml = setCeldaXml(bajasXml,   'H9',   bajas.numCompania);
  bajasXml = setCeldaXml(bajasXml,   'AB13', bajas.fechaBaja);
  bajasXml = setCheckboxXml(bajasXml,'Q21',  bajas.motivoFuncionalidad);
  bajasXml = setCheckboxXml(bajasXml,'Y21',  bajas.motivoDeterioro);
  bajasXml = setCheckboxXml(bajasXml,'AG21', bajas.motivoVenta);
  bajasXml = setCheckboxXml(bajasXml,'AO21', bajas.motivoRobo);
  bajasXml = setCheckboxXml(bajasXml,'Q23',  bajas.motivoCatastrofe);
  bajasXml = setCheckboxXml(bajasXml,'Y23',  bajas.motivoMalUso);
  bajasXml = setCheckboxXml(bajasXml,'O25',  bajas.procedeSI);
  bajasXml = setCheckboxXml(bajasXml,'Y25',  bajas.procedeNO);
  bajasXml = setCeldaXml(bajasXml,   'K27',  bajas.colaboradorCobrar);
  bajasXml = setCeldaXml(bajasXml,   'AK27', bajas.codigoColaborador);
  bajasXml = setCheckboxXml(bajasXml,'L47',  bajas.denunciaMP);
  bajasXml = setCheckboxXml(bajasXml,'Z47',  bajas.reclamoSeguro);
  bajasXml = setCheckboxXml(bajasXml,'AN47', bajas.actaNotarial);
  bajasXml = setCheckboxXml(bajasXml,'L49',  bajas.facturaVenta);
  bajasXml = setCheckboxXml(bajasXml,'Z49',  bajas.diagnosticoTecnico);
  bajasXml = setCheckboxXml(bajasXml,'AN49', bajas.fotografia);
  zip.file(bajasFile, bajasXml);
  // Activar wrapText en celdas multilinea de BAJAS
  await habilitarWrapText(zip, bajasFile, ['D32', 'D34', 'D36']);

  // 5. Encabezado de la hoja FOTOS: "[Código activo] FOTOGRAFIA DEL ACTIVO"
  const fotosFile = await archivoDeHoja(zip, 'FOTOS');
  let fotosXml = await zip.file(fotosFile).async('string');
  fotosXml = setCeldaXml(fotosXml, 'A1', diagnostico.codigoActivo);
  fotosXml = setCeldaXml(fotosXml, 'A2', 'FOTOGRAFIA DEL ACTIVO');
  zip.file(fotosFile, fotosXml);

  // 6. Incrustar fotos si hay
  if (fotos?.foto1?.uri || fotos?.foto2?.uri) {
    await embebidFotos(zip, fotos);
  }

  // 7. Generar ZIP final (mismo formato, solo celdas cambiadas)
  const outputB64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE', compressionOptions: { level: 1 } });

  const san      = (v) => (v || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const fileName = `AF${san(diagnostico.codigoActivo)}_${san(diagnostico.nombre)}_${san(diagnostico.equipo)}.xlsx`;
  const filePath = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, outputB64, { encoding: 'base64' });
  return filePath;
}

export async function compartirArchivo(filePath) {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Compartir Reporte Excel',
    });
  }
}
