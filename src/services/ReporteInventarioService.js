import JSZip from 'jszip';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

// ─── Definición de columnas ───────────────────────────────────────────────────

const COLUMNAS = [
  { key: 'activo',            label: 'Activo' },
  { key: 'localidad',         label: 'Localidad' },
  { key: 'fecha',             label: 'Fecha' },
  { key: 'tecnico',           label: 'Técnico' },
  { key: 'ubicacion',         label: 'Ubicación' },
  { key: 'responsableActivo', label: 'Responsable Activo' },
  { key: 'empresa',           label: 'Empresa' },
  { key: 'ordenC',            label: 'Orden C' },
  { key: 'estado',            label: 'Estado' },
  { key: 'garantia',          label: 'Garantía' },
  { key: 'tipo',              label: 'Tipo' },
  { key: 'marca',             label: 'Marca' },
  { key: 'modelo',            label: 'Modelo' },
  { key: 'serie',             label: 'Serie' },
  { key: 'host',              label: 'Host' },
  { key: 'mac',               label: 'MAC' },
  { key: 'ip',                label: 'IP' },
  { key: 'almacenamiento',    label: 'Almacenamiento' },
  { key: 'ram',               label: 'RAM' },
  { key: 'arq',               label: 'Arquitectura' },
  { key: 'familia',           label: 'Familia' },
  { key: 'generacionSKU',     label: 'Generación / SKU / Sufijo' },
  { key: 'frec',              label: 'Frecuencia' },
  { key: 'otros',             label: 'Otros' },
];

// ─── Utilidades ───────────────────────────────────────────────────────────────

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r?\n/g, '&#10;');
}

// Convierte índice 0-based a letra de columna Excel (0=A, 26=AA, …)
function colLetra(idx) {
  let s = '';
  let n = idx + 1;
  while (n > 0) {
    n--;
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26);
  }
  return s;
}

// ─── Construcción del XML de la hoja ─────────────────────────────────────────

function buildSheetXml(equipos) {
  const totalCols = COLUMNAS.length;

  // Fila de encabezado
  const headerCells = COLUMNAS.map((col, ci) => {
    const ref = `${colLetra(ci)}1`;
    const val = esc(col.label);
    return `<c r="${ref}" s="1" t="inlineStr"><is><t>${val}</t></is></c>`;
  }).join('');
  const rows = [`<row r="1" ht="18" customHeight="1">${headerCells}</row>`];

  // Filas de datos
  equipos.forEach((eq, ri) => {
    const rowNum = ri + 2;
    const cells = COLUMNAS.map((col, ci) => {
      const ref = `${colLetra(ci)}${rowNum}`;
      const val = esc(eq[col.key]);
      const s = ci === 0 ? ' s="2"' : ' s="0"'; // activo en verde claro
      if (!val) return `<c r="${ref}"${s}/>`;
      return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${val}</t></is></c>`;
    }).join('');
    rows.push(`<row r="${rowNum}">${cells}</row>`);
  });

  const lastCol = colLetra(totalCols - 1);
  const lastRow = Math.max(equipos.length + 1, 2);

  // Anchos de columna
  const colDefs = COLUMNAS.map((_, i) => {
    const w = i === 0 ? 14 : i <= 7 ? 20 : 16;
    return `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
           xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="15"/>
  <cols>${colDefs}</cols>
  <sheetData>${rows.join('')}</sheetData>
  <autoFilter ref="A1:${lastCol}${lastRow}"/>
  <sheetProtection sheet="0"/>
</worksheet>`;
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="10"/><name val="Calibri"/><color theme="1"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF1B5E20"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1B5E20"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8F5E9"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFB0BEC5"/></left>
      <right style="thin"><color rgb="FFB0BEC5"/></right>
      <top style="thin"><color rgb="FFB0BEC5"/></top>
      <bottom style="thin"><color rgb="FFB0BEC5"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0">
      <alignment vertical="center" wrapText="0"/>
    </xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0">
      <alignment horizontal="center" vertical="center"/>
    </xf>
  </cellXfs>
</styleSheet>`;

// ─── Función principal de exportación ────────────────────────────────────────

export async function exportarInventarioExcel(equipos) {
  if (!equipos || equipos.length === 0) {
    throw new Error('No hay equipos para exportar con los filtros seleccionados.');
  }

  const zip = new JSZip();

  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml"
    ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml"
    ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml"
    ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`);

  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1"
    Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"
    Target="xl/workbook.xml"/>
</Relationships>`);

  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <bookViews><workbookView xWindow="0" yWindow="0" windowWidth="22260" windowHeight="12192"/></bookViews>
  <sheets>
    <sheet name="Inventario" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`);

  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1"
    Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"
    Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2"
    Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"
    Target="styles.xml"/>
</Relationships>`);

  zip.file('xl/worksheets/sheet1.xml', buildSheetXml(equipos));
  zip.file('xl/styles.xml', STYLES_XML);

  const b64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
  const ts = new Date().toISOString().slice(0, 10);
  const fileName = `Inventario_${ts}.xlsx`;
  const filePath = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, b64, { encoding: 'base64' });

  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Exportar Inventario',
    });
  }
  return filePath;
}

// ─── Filtrado de equipos ──────────────────────────────────────────────────────

export function filtrarEquipos(equipos, filtros) {
  const coincide = (valor, filtro) =>
    !filtro?.trim() || valor?.toLowerCase().includes(filtro.toLowerCase().trim());

  return equipos.filter(eq => {
    // Rango de fechas (formato YYYY-MM-DD)
    if (filtros.fechaDesde && eq.fecha && eq.fecha < filtros.fechaDesde) return false;
    if (filtros.fechaHasta && eq.fecha && eq.fecha > filtros.fechaHasta) return false;

    return (
      coincide(eq.tecnico,           filtros.tecnico)    &&
      coincide(eq.empresa,           filtros.empresa)    &&
      coincide(eq.tipo,              filtros.tipo)       &&
      coincide(eq.estado,            filtros.estado)     &&
      coincide(eq.localidad,         filtros.localidad)  &&
      coincide(eq.responsableActivo, filtros.responsable)&&
      coincide(eq.marca,             filtros.marca)
    );
  });
}
