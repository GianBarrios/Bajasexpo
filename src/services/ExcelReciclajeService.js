/**
 * ExcelReciclajeService.js
 * Llena la plantilla template_reciclaje.xlsx (hoja "FSG-03 AUTORIZACION
 * ACTIVOS") con los datos del acta de reciclaje, usando JSZip igual que
 * ExcelEntregaService.js.
 *
 * Mapa de celdas de la plantilla (confirmado revisando el .xlsx original):
 *   W3 / Y8   → No. consecutivo (aparece duplicado en dos lugares del encabezado)
 *   U3 / U8   → Fecha            (idem, duplicada)
 *   F11       → Remitente · Departamento (fijo)
 *   F12       → Remitente · Empresa      (fijo)
 *   E13       → Remitente · Dirección    (fijo)
 *   F14       → Remitente · Nombre       (fijo)
 *   R11..R14  → Destinatario: Empresa, Dirección, Nombre, Recibido por
 *   C18       → Motivo del envío
 *   C21       → Observaciones
 *   filas 24-38 → tabla de equipos: C=Cantidad, E=U/M, F=No. Serie, J=Código, L=Descripción
 *   C40 / K40 → Autorizado por / Preparado por (fijos)
 */
import JSZip from 'jszip';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';
import {
  RECICLAJE_REMITENTE,
  RECICLAJE_AUTORIZADO_POR,
  RECICLAJE_PREPARADO_POR,
} from '../constants/reciclajeConstantes';

const HOJA = 'FSG-03 AUTORIZACION ACTIVOS';
const FILAS_EQUIPO = [24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38];

// ─── Utilidades XML (copiadas de ExcelEntregaService) ───────────────────────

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

// ─── Localizar hoja dentro del ZIP ──────────────────────────────────────────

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

// ─── Caché del template ──────────────────────────────────────────────────────
let _templateB64Cache = null;

async function cargarTemplateB64() {
  if (_templateB64Cache) return _templateB64Cache;
  const asset = Asset.fromModule(require('../../assets/template_reciclaje.xlsx'));
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  if (!uri) throw new Error('No se pudo cargar la plantilla de reciclaje.');
  _templateB64Cache = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return _templateB64Cache;
}

function fechaDDMMYYYY(fechaISO) {
  if (!fechaISO) return '';
  const [y, m, d] = fechaISO.split('-');
  return d && m && y ? `${d}/${m}/${y}` : fechaISO;
}

// ─── Función principal ───────────────────────────────────────────────────────

export async function generarReciclajeExcel(r) {
  const templateB64 = await cargarTemplateB64();
  const zip = await JSZip.loadAsync(templateB64, { base64: true });
  const hojaFile = await archivoDeHoja(zip);
  let xml = await zip.file(hojaFile).async('string');

  // No. y Fecha (duplicados en dos lugares del encabezado)
  xml = setCeldaXml(xml, 'W3', r.numero);
  xml = setCeldaXml(xml, 'Y8', r.numero);
  xml = setCeldaXml(xml, 'U3', fechaDDMMYYYY(r.fecha));
  xml = setCeldaXml(xml, 'U8', fechaDDMMYYYY(r.fecha));

  // Remitente (fijo)
  xml = setCeldaXml(xml, 'F11', RECICLAJE_REMITENTE.departamento);
  xml = setCeldaXml(xml, 'F12', RECICLAJE_REMITENTE.empresa);
  xml = setCeldaXml(xml, 'E13', RECICLAJE_REMITENTE.direccion);
  xml = setCeldaXml(xml, 'F14', RECICLAJE_REMITENTE.nombre);

  // Destinatario (variable)
  xml = setCeldaXml(xml, 'R11', r.destinatarioEmpresa);
  xml = setCeldaXml(xml, 'R12', r.destinatarioDireccion);
  xml = setCeldaXml(xml, 'R13', r.destinatarioNombre);
  xml = setCeldaXml(xml, 'R14', r.recibidoPor);

  // Motivo y observaciones
  xml = setCeldaXml(xml, 'C18', r.motivoEnvio);
  xml = setCeldaXml(xml, 'C21', r.observaciones);

  // Tabla de equipos
  (r.equipos || []).slice(0, FILAS_EQUIPO.length).forEach((eq, i) => {
    const fila = FILAS_EQUIPO[i];
    xml = setCeldaXml(xml, `C${fila}`, eq.cantidad || '1');
    xml = setCeldaXml(xml, `E${fila}`, eq.um || 'UN');
    xml = setCeldaXml(xml, `F${fila}`, eq.noSerie);
    xml = setCeldaXml(xml, `J${fila}`, eq.codigo);
    xml = setCeldaXml(xml, `L${fila}`, eq.descripcion);
  });

  // Firmas (fijas)
  xml = setCeldaXml(xml, 'C40', RECICLAJE_AUTORIZADO_POR);
  xml = setCeldaXml(xml, 'K40', RECICLAJE_PREPARADO_POR);

  zip.file(hojaFile, xml);

  const outputB64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE', compressionOptions: { level: 1 } });

  const san = (v) => (v || '').toString().trim().toUpperCase()
    .replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');

  const fileName = `RECICLAJE_${san(r.numero)}_${san(r.destinatarioEmpresa)}.xlsx`;
  const filePath = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, outputB64, { encoding: 'base64' });
  return filePath;
}

export async function compartirExcelReciclaje(filePath) {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Compartir Reciclaje Excel',
    });
  }
}
