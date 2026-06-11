/**
 * ExcelEntregaService.js
 * Genera el reporte Excel de Entrega de Equipo usando template_entrega.xlsx
 * como base (hoja Laptop). Usa el mismo enfoque de JSZip que ExcelService.js.
 */

import JSZip from 'jszip';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';

// ─── Utilidades XML (copiadas de ExcelService) ───────────────────────────────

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

/** Marca SI o NO en la celda de checklist reemplazando el texto original */
function setSiNo(xml, ref, esSi) {
  const valor = esSi ? '✓ SI           NO' : '  SI         ✓ NO';
  return setCeldaXml(xml, ref, valor);
}

// ─── Localizar hoja dentro del ZIP ──────────────────────────────────────────

async function archivoDeHoja(zip, nombreHoja) {
  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const mSheet = wbXml.match(new RegExp(`<sheet[^>]+name="${nombreHoja}"[^>]+r:id="(rId\\d+)"`));
  if (!mSheet) throw new Error(`Hoja "${nombreHoja}" no encontrada`);

  const relsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const mRel = relsXml.match(new RegExp(`Id="${mSheet[1]}"[^>]+Target="([^"]+)"`));
  if (!mRel) throw new Error(`Relación no encontrada`);

  const target = mRel[1];
  return target.startsWith('worksheets/') ? `xl/${target}` : `xl/worksheets/${target}`;
}

// ─── Caché del template (evita leer disco en cada generación) ────────────────
let _templateB64Cache = null;

async function cargarTemplateB64() {
  if (_templateB64Cache) return _templateB64Cache;
  const asset = Asset.fromModule(require('../../assets/template_entrega.xlsx'));
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  if (!uri) throw new Error('No se pudo cargar la plantilla de entrega.');
  _templateB64Cache = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return _templateB64Cache;
}

// ─── Función principal ───────────────────────────────────────────────────────

export async function generarEntregaExcel(datos) {
  // 1. Cargar template (cacheado en memoria)
  const templateB64 = await cargarTemplateB64();
  const zip = await JSZip.loadAsync(templateB64, { base64: true });

  // 2. Localizar hoja Laptop
  const hojaFile = await archivoDeHoja(zip, 'Laptop');
  let xml = await zip.file(hojaFile).async('string');

  // ── Parte 1: Datos generales (filas 7-14) ──
  // AB7 (No. Envío) se deja en blanco intencionalmente
  xml = setCeldaXml(xml, 'A10',  datos.lugar_fecha);
  xml = setCeldaXml(xml, 'A12',  datos.nombre_colaborador);
  xml = setCeldaXml(xml, 'E14',  datos.localidad);

  // ── Descripción del equipo (fila 21) ──
  xml = setCeldaXml(xml, 'A21',  datos.marca);
  xml = setCeldaXml(xml, 'I21',  datos.modelo);
  xml = setCeldaXml(xml, 'Q21',  datos.no_serie);
  xml = setCeldaXml(xml, 'Y21',  datos.no_activo);

  // ── Hardware (fila 28) ──
  xml = setCeldaXml(xml, 'A28',  datos.procesador_arquitectura);
  xml = setCeldaXml(xml, 'F28',  datos.procesador_familia);
  xml = setCeldaXml(xml, 'I28',  datos.procesador_generacion);
  xml = setCeldaXml(xml, 'R28',  datos.procesador_frecuencia);
  xml = setCeldaXml(xml, 'W28',  datos.disco_duro);
  xml = setCeldaXml(xml, 'AB28', datos.memoria_ram);

  // ── Software SO (fila 32) ──
  xml = setCeldaXml(xml, 'I32',  datos.software_so);

  // ── Checklist SI/NO (filas 33-47) ──
  xml = setSiNo(xml, 'Q33', datos.dominio);
  xml = setSiNo(xml, 'Q34', datos.correo);
  xml = setSiNo(xml, 'Q35', datos.drivers);
  xml = setSiNo(xml, 'Q36', datos.so_actualizado);
  xml = setSiNo(xml, 'Q37', datos.usuario_admin);
  xml = setSiNo(xml, 'Q38', datos.usuario_soporte);
  xml = setSiNo(xml, 'Q39', datos.software_inventario);
  xml = setSiNo(xml, 'Q40', datos.antivirus);
  xml = setSiNo(xml, 'Q41', datos.cifrado);
  xml = setSiNo(xml, 'Q42', datos.adobe_reader);
  xml = setSiNo(xml, 'Q43', datos.team_viewer);
  xml = setSiNo(xml, 'Q44', datos.backup);
  xml = setSiNo(xml, 'Q45', datos.impresoras);
  xml = setSiNo(xml, 'Q46', datos.team_mate);
  xml = setSiNo(xml, 'Q47', datos.office);

  // ── Orden de compra y empresa (fila 49) ──
  xml = setCeldaXml(xml, 'I49',  datos.no_orden_compra);
  xml = setCeldaXml(xml, 'U49',  datos.empresa);

  // ── Observaciones (fila 51) ──
  xml = setCeldaXml(xml, 'I51',  datos.observaciones);

  // ── Parte 2: Estado físico y firmas (filas 63-91) ──
  xml = setCeldaXml(xml, 'H63',  datos.estado_fisico || 'EQUIPO NUEVO');
  xml = setCeldaXml(xml, 'B85',  datos.nombre_colaborador);
  xml = setCeldaXml(xml, 'R85',  datos.nombre_tecnico);
  xml = setCeldaXml(xml, 'I91',  datos.estado_fisico_entrega);

  zip.file(hojaFile, xml);

  // 3. Generar archivo final
  const outputB64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE', compressionOptions: { level: 1 } });

  const san = (v) => (v || '').trim().toUpperCase()
    .replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');

  const fileName = `ENTREGA_${san(datos.no_activo || datos.nombre_colaborador)}_${san(datos.modelo)}.xlsx`;
  const filePath = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, outputB64, { encoding: 'base64' });
  return filePath;
}

export async function compartirExcelEntrega(filePath) {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Compartir Entrega Excel',
    });
  }
}
