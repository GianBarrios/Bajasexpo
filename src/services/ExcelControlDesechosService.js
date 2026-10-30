/**
 * ExcelControlDesechosService.js
 * Llena la plantilla template_control_desechos.xlsx (hoja "GAMS-F-213")
 * con los datos de la ficha de Control de Desechos Ordinarios, usando
 * JSZip igual que ExcelReciclajeService.js.
 *
 * Mapa de celdas de la plantilla (confirmado revisando el .xlsx original):
 *   C7        → Empresa
 *   J7        → Área
 *   filas 13-32 → tabla (20 filas): B=Fecha, C(+D)=Descripción,
 *                 E=Orgánico, F=Papel y Cartón, G=Plástico, H=Metal,
 *                 I=Vidrio, J=Inorgánico no reciclable (todo en kg),
 *                 K=Tipo Manejo, L(+M)=Disposición final
 *   B36       → Observaciones
 *   D38       → Responsable (nombre)
 *   J38       → Revisó (nombre)
 */
import JSZip from 'jszip';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';

const HOJA = 'GAMS-F-213';
const FILAS_REGISTRO = Array.from({ length: 20 }, (_, i) => 13 + i);

// ─── Utilidades XML (idénticas a ExcelReciclajeService) ─────────────────────

function escaparXml(str) {
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '&#10;');
}

function extraerEstilo(attrs) {
  const m = attrs.match(/s="(\d+)"/);
  return m ? ` s="${m[1]}"` : '';
}

function setCeldaXml(xml, ref, valor) {
  if (valor === null || valor === undefined || valor.toString().trim() === '') return xml;
  const safe = escaparXml(valor.toString());
  const celdaNueva = (attrs) =>
    `<c r="${ref}"${extraerEstilo(attrs)} t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;

  const reSC = new RegExp(`<c r="${ref}"([^/]*)/>`);
  if (reSC.test(xml)) return xml.replace(reSC, (_, a) => celdaNueva(a));

  const reCC = new RegExp(`<c r="${ref}"([^>]*)>[\\s\\S]*?</c>`);
  if (reCC.test(xml)) return xml.replace(reCC, (_, a) => celdaNueva(a));

  const rowNum = ref.match(/\d+$/)[0];
  const reRow = new RegExp(`(<row[^>]+r="${rowNum}"[^>]*>)([\\s\\S]*?)(</row>)`);
  if (reRow.test(xml)) {
    const nuevaCelda = `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;
    return xml.replace(reRow, (_, o, c, e) => `${o}${c}${nuevaCelda}${e}`);
  }

  const nuevaFila = `<row r="${rowNum}"><c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c></row>`;
  return xml.replace('</sheetData>', `${nuevaFila}</sheetData>`);
}

async function archivoDeHoja(zip) {
  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const mSheet = wbXml.match(new RegExp(`<sheet[^>]+name="${HOJA}"[^>]+r:id="(rId\\d+)"`));
  if (!mSheet) throw new Error(`Hoja "${HOJA}" no encontrada`);

  const relsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const mRel = relsXml.match(new RegExp(`Id="${mSheet[1]}"[^>]+Target="([^"]+)"`));
  if (!mRel) throw new Error('Relación no encontrada');

  const target = mRel[1];
  return target.startsWith('worksheets/') ? `xl/${target}` : `xl/worksheets/${target}`;
}

let _templateB64Cache = null;

async function cargarTemplateB64() {
  if (_templateB64Cache) return _templateB64Cache;
  const asset = Asset.fromModule(require('../../assets/template_control_desechos.xlsx'));
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  if (!uri) throw new Error('No se pudo cargar la plantilla de control de desechos.');
  _templateB64Cache = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return _templateB64Cache;
}

function fechaDDMMYYYY(fechaISO) {
  if (!fechaISO) return '';
  const [y, m, d] = fechaISO.split('-');
  return d && m && y ? `${d}/${m}/${y}` : fechaISO;
}

export async function generarControlDesechosExcel(f) {
  const templateB64 = await cargarTemplateB64();
  const zip = await JSZip.loadAsync(templateB64, { base64: true });
  const hojaFile = await archivoDeHoja(zip);
  let xml = await zip.file(hojaFile).async('string');

  xml = setCeldaXml(xml, 'C7', f.empresa);
  xml = setCeldaXml(xml, 'J7', f.area);

  (f.registros || []).slice(0, FILAS_REGISTRO.length).forEach((r, i) => {
    const fila = FILAS_REGISTRO[i];
    xml = setCeldaXml(xml, `B${fila}`, fechaDDMMYYYY(r.fecha));
    xml = setCeldaXml(xml, `C${fila}`, r.descripcion);
    xml = setCeldaXml(xml, `E${fila}`, r.organico);
    xml = setCeldaXml(xml, `F${fila}`, r.papelCarton);
    xml = setCeldaXml(xml, `G${fila}`, r.plastico);
    xml = setCeldaXml(xml, `H${fila}`, r.metal);
    xml = setCeldaXml(xml, `I${fila}`, r.vidrio);
    xml = setCeldaXml(xml, `J${fila}`, r.inorganico);
    xml = setCeldaXml(xml, `K${fila}`, r.tipoManejo);
    xml = setCeldaXml(xml, `L${fila}`, r.disposicionFinal);
  });

  xml = setCeldaXml(xml, 'B36', f.observaciones);
  xml = setCeldaXml(xml, 'D38', f.responsable);
  xml = setCeldaXml(xml, 'J38', f.reviso);

  zip.file(hojaFile, xml);

  const outputB64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE', compressionOptions: { level: 1 } });

  const san = (v) => (v || '').toString().trim().toUpperCase()
    .replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');

  const fileName = `DESECHOS_${san(f.empresa)}_${san(f.area)}.xlsx`;
  const filePath = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, outputB64, { encoding: 'base64' });
  return filePath;
}

export async function compartirExcelControlDesechos(filePath) {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Compartir Control de Desechos Excel',
    });
  }
}
