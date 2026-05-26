import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';

// ─── Utilidades ───────────────────────────────────────────────────────────────

function esc(v) {
  return v ? String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '';
}
function val(v)  { return esc(v) || '&nbsp;'; }
function valo(v) { return esc(v) || '';        }

function cb(checked) {
  return checked
    ? '<span class="box checked">&#10003;</span>'
    : '<span class="box"></span>';
}

// Renderiza un bloque multilinea con N líneas horizontales visibles
// (idéntico a las filas de Excel con borde inferior)
function bloqueLineas(texto, nLineas) {
  const lineas = (texto || '').split('\n');
  let html = '<table class="bloque-lineas">';
  for (let i = 0; i < nLineas; i++) {
    const txt = lineas[i] ? `<span class="txt-linea">${esc(lineas[i])}</span>` : '&nbsp;';
    html += `<tr><td class="linea-celda">${txt}</td></tr>`;
  }
  html += '</table>';
  return html;
}

// ─── Assets ──────────────────────────────────────────────────────────────────

async function cargarLogoBase64() {
  try {
    const asset = Asset.fromModule(require('../../assets/logo.png'));
    await asset.downloadAsync();
    const uri = asset.localUri || asset.uri;
    if (!uri) return '';
    return 'data:image/png;base64,' + await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  } catch { return ''; }
}

async function cargarFotoBase64(uri) {
  try {
    return 'data:image/jpeg;base64,' + await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  } catch { return ''; }
}

// ─── CSS ─────────────────────────────────────────────────────────────────────

const CSS = `
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family: Calibri, Arial, sans-serif; font-size: 8.5pt; color: #000; background:#fff; }

/* ─── Página ─── */
.page { width:100%; padding:5px 7px; page-break-after:always; }
.page:last-child { page-break-after:avoid; }

/* ─── Encabezado (logo + título + código/fecha) ─── */
.enc {
  width:100%; border-collapse:collapse;
  border:1.5px solid #000; margin-bottom:0;
}
.enc td { border:1px solid #000; padding:2px 4px; vertical-align:middle; }
.logo-cell { width:20%; text-align:center; }
.logo-cell img { max-height:58px; max-width:100%; }
.titulo-cell {
  text-align:center; font-size:8.5pt; line-height:1.4;
  font-weight:normal;
}
.titulo-cell b { font-size:9pt; display:block; }
.codigo-cell { font-size:8pt; text-align:center; line-height:1.4; }
.fecha-cell  { font-size:7.5pt; text-align:center; line-height:1.4; }

/* ─── Cabecera de sección ─── */
.sec {
  background:#595959; color:#fff; font-weight:bold;
  font-size:8.5pt; text-align:center; padding:3px 5px;
  border:1px solid #000; border-top:none;
  letter-spacing:0.2px;
}
.sec-top { border-top:1px solid #000; }

/* ─── Tabla de campos ─── */
.t { width:100%; border-collapse:collapse; border:1px solid #000; border-top:none; }
.t td { border:1px solid #bbb; padding:2px 4px; vertical-align:middle; font-size:8.5pt; }
.lbl { white-space:nowrap; background:#fff; font-weight:normal; }
.val {
  border-bottom:1.5px solid #555 !important;
  border-top:none !important; border-left:none !important; border-right:none !important;
  background:#fff; min-width:50px;
}
.val-pk { background:#FFE0E0; border:1px solid #bbb !important; min-width:50px; }
.val-full { border:none !important; border-bottom:1.5px solid #555 !important; background:#fff; }

/* ─── Bloque multilinea (idéntico al Excel: celdas apiladas con borde inferior) ─── */
.bloque-wrap {
  border:1px solid #000; border-top:none;
}
.bloque-label {
  font-weight:bold; font-size:8.5pt;
  padding:2px 5px; background:#f5f5f5;
  border-bottom:1px solid #bbb;
}
.bloque-lineas {
  width:100%; border-collapse:collapse; margin:0;
}
.linea-celda {
  border-bottom:1px solid #c8c8c8;
  height:16px; padding:1px 5px;
  font-size:8.5pt; vertical-align:bottom;
}
.linea-celda:last-child { border-bottom:none; }
.txt-linea { display:inline; }

/* ─── Fila de checkboxes ─── */
.cb-fila {
  display:table; width:100%;
  border:1px solid #000; border-top:none;
  padding:3px 5px;
}
.cb-fila-inner { display:flex; flex-wrap:wrap; align-items:center; gap:2px 16px; }
.cb-item { display:flex; align-items:center; gap:3px; font-size:8.5pt; }
.cb-lbl  { font-weight:bold; }

/* ─── Caja de checkbox ─── */
.box {
  display:inline-block; width:12px; height:12px;
  border:1px solid #555; text-align:center;
  line-height:11px; font-size:9pt; font-weight:bold;
  vertical-align:middle;
}
.box.checked { color:#000; }

/* ─── Tabla de documentos ─── */
.docs { width:100%; border-collapse:collapse; border:1px solid #000; border-top:none; }
.docs td { border:1px solid #bbb; padding:2px 5px; font-size:8pt; vertical-align:middle; }
.docs .hdr { font-weight:bold; background:#f0f0f0; text-align:center; }
.docs .lbl-doc { text-align:left; }
.docs .cb-doc  { text-align:center; white-space:nowrap; }

/* ─── Firmas ─── */
.firmas { width:100%; border-collapse:collapse; border:1px solid #000; border-top:none; }
.firmas td { border:1px solid #bbb; padding:3px 5px; font-size:8pt; vertical-align:top; }
.firma-espacio { height:28px; }
.firma-linea { border-top:1px solid #555; text-align:center; font-size:7.5pt; padding-top:1px; }

/* ─── Fotos ─── */
.fotos-wrap { border:1px solid #000; border-top:none; padding:8px; }
.fotos-grid { display:flex; gap:14px; flex-wrap:wrap; }
.foto-box   { border:1px solid #777; padding:4px; text-align:center; }
.foto-box img { width:10cm; height:8cm; object-fit:contain; display:block; }
.foto-lbl   { font-size:8pt; font-weight:bold; margin-bottom:2px; }

@media print {
  .page { page-break-after:always; }
  .page:last-child { page-break-after:avoid; }
}
`;

// ─── Página 1: DIAGNÓSTICO ────────────────────────────────────────────────────
// Celulas Excel referencia:
//  G11=nombre  AK11=codigo  G13=empresa  Z13=puesto  K15=area
//  H19=codigoActivo  AC19=procesador  H21=equipo  AC21=memoriaRam
//  I23=marcaModelo  AC23=tarjetaMadre  J25=sistemaOperativo
//  AF25=discoUsado  AM25=discoLibre
//  C31=descripcionFalla (11 líneas)  C42=causaFalla (11 líneas)
//  C53=solucion (11 líneas)  C64=observaciones (11 líneas)
//  P75=nombre (firma)

function pageDiagnostico(d, logoSrc) {
  return `
<div class="page">

  <!-- ENCABEZADO -->
  <table class="enc">
    <tr>
      <td class="logo-cell" rowspan="2" style="width:20%">
        ${logoSrc
          ? `<img src="${logoSrc}" alt="Logo"/>`
          : '<b style="font-size:11pt">GRUPO<br/>HAME</b>'}
      </td>
      <td class="titulo-cell" style="width:47%">
        FORMATO<br/>
        <b>DIAGNÓSTICO TÉCNICO PARA EQUIPOS DE CÓMPUTO</b><br/>
        CÓDIGO: GCTS-F-726
      </td>
      <td class="codigo-cell" style="width:33%">SISTEMA DE GESTIÓN<br/>DE SOSTENIBILIDAD</td>
    </tr>
    <tr>
      <td class="fecha-cell">Fecha de emisión: 2017-06-23 &nbsp;|&nbsp; No. de edición: 03</td>
      <td class="fecha-cell">Fecha de edición: 2024-06-26</td>
    </tr>
  </table>

  <!-- DATOS DEL USUARIO -->
  <div class="sec">DATOS DEL USUARIO RESPONSABLE DEL ACTIVO FIJO</div>
  <table class="t">
    <tr>
      <td class="lbl" style="width:13%">Nombre:</td>
      <td class="val" style="width:50%">${valo(d.nombre)}</td>
      <td class="lbl" style="width:10%">Código:</td>
      <td class="val" style="width:27%">${valo(d.codigo)}</td>
    </tr>
    <tr>
      <td class="lbl">Empresa:</td>
      <td class="val">${valo(d.empresa)}</td>
      <td class="lbl">Puesto:</td>
      <td class="val">${valo(d.puesto)}</td>
    </tr>
    <tr>
      <td class="lbl">Área en donde labora:</td>
      <td class="val-pk" colspan="3">${valo(d.area)}</td>
    </tr>
  </table>

  <!-- DESCRIPCIÓN DEL EQUIPO -->
  <div class="sec">DESCRIPCIÓN DEL EQUIPO</div>
  <table class="t">
    <tr>
      <td class="lbl" style="width:14%">Código de activo:</td>
      <td class="val" style="width:36%">${valo(d.codigoActivo)}</td>
      <td class="lbl" style="width:11%">Procesador:</td>
      <td class="val" style="width:39%">${valo(d.procesador)}</td>
    </tr>
    <tr>
      <td class="lbl">Equipo:</td>
      <td class="val">${valo(d.equipo)}</td>
      <td class="lbl">Memoria RAM:</td>
      <td class="val">${valo(d.memoriaRam)}</td>
    </tr>
    <tr>
      <td class="lbl">Marca y modelo:</td>
      <td class="val">${valo(d.marcaModelo)}</td>
      <td class="lbl">Tarjeta madre:</td>
      <td class="val">${valo(d.tarjetaMadre)}</td>
    </tr>
    <tr>
      <td class="lbl">Sistema Operativo:</td>
      <td class="val">${valo(d.sistemaOperativo)}</td>
      <td class="lbl" style="white-space:nowrap">Disco Duro &nbsp;Usado:</td>
      <td class="val">
        <table style="width:100%;border:none;border-collapse:collapse"><tr>
          <td style="border:none;padding:0;width:45%;border-bottom:1px solid #555">${valo(d.discoUsado)}</td>
          <td style="border:none;padding:0 4px;width:10%">Libre:</td>
          <td style="border:none;padding:0;width:45%;border-bottom:1px solid #555">${valo(d.discoLibre)}</td>
        </tr></table>
      </td>
    </tr>
  </table>

  <!-- DIAGNÓSTICO: 4 bloques multilinea, cada uno con 10 líneas (≈ filas 31-41 del Excel) -->
  <div class="sec">DIAGNÓSTICO</div>

  <div class="bloque-wrap">
    <div class="bloque-label">Descripción de la Falla</div>
    ${bloqueLineas(d.descripcionFalla, 10)}
  </div>

  <div class="bloque-wrap">
    <div class="bloque-label">Causa de la Falla</div>
    ${bloqueLineas(d.causaFalla, 10)}
  </div>

  <div class="bloque-wrap">
    <div class="bloque-label">Solución</div>
    ${bloqueLineas(d.solucion, 10)}
  </div>

  <div class="bloque-wrap" style="border-bottom:1px solid #000">
    <div class="bloque-label">Observaciones (Listar SW Licenciado)</div>
    ${bloqueLineas(d.observaciones, 10)}
  </div>

  <!-- FIRMAS -->
  <table class="firmas" style="border-top:none">
    <tr>
      <td style="width:34%">
        <div style="font-size:7.5pt">Nombre del Evaluador Técnico:</div>
        <div style="font-weight:bold;font-size:8pt">GIANFRANCO BARRIOS</div>
        <div class="firma-espacio"></div>
        <div class="firma-linea">Firma</div>
      </td>
      <td style="width:34%">
        <div style="font-size:7.5pt">Nombre del Responsable del AF:</div>
        <div style="font-weight:bold;font-size:8pt">${val(d.nombre)}</div>
        <div class="firma-espacio"></div>
        <div class="firma-linea">Firma</div>
      </td>
      <td style="width:32%">
        <div style="font-size:7.5pt">Nombre del Gestor de Activos Fijos:</div>
        <div style="font-weight:bold;font-size:8pt">GERSON W SANTIZO HERNANDEZ</div>
        <div class="firma-espacio"></div>
        <div class="firma-linea">Firma</div>
      </td>
    </tr>
  </table>

</div>`;
}

// ─── Página 2: BAJAS ──────────────────────────────────────────────────────────
// Celdas Excel referencia:
//  H9=numCompania  S9=empresa
//  J13=codigoActivo  AB13=fechaBaja
//  H15=descripcion  K17=nombre  (codigo=d.codigo)
//  Q21=motivoFuncionalidad  Y21=motivoDeterioro  AG21=motivoVenta  AO21=motivoRobo
//  Q23=motivoCatastrofe  Y23=motivoMalUso
//  O25=procedeSI  Y25=procedeNO
//  K27=colaboradorCobrar  AK27=codigoColaborador
//  D32=descripcionFalla (3 líneas)  D34=causaFalla (3 líneas)  D36=solucion (3 líneas)
//  L47=denunciaMP  Z47=reclamoSeguro  AN47=actaNotarial
//  L49=facturaVenta  Z49=diagnosticoTecnico  AN49=fotografia

function pageBajas(d, b, logoSrc) {
  const desc = [d.equipo, d.marcaModelo].filter(Boolean).join('  ');
  return `
<div class="page">

  <!-- ENCABEZADO -->
  <table class="enc">
    <tr>
      <td class="logo-cell" rowspan="2" style="width:20%">
        ${logoSrc
          ? `<img src="${logoSrc}" alt="Logo"/>`
          : '<b style="font-size:11pt">GRUPO<br/>HAME</b>'}
      </td>
      <td class="titulo-cell" style="width:47%">
        FORMATO<br/>
        <b>REPORTE DE BAJA DE ACTIVO</b><br/>
        CÓDIGO: GCTS-F-722
      </td>
      <td class="codigo-cell" style="width:33%">SISTEMA DE GESTIÓN<br/>DE SOSTENIBILIDAD</td>
    </tr>
    <tr>
      <td class="fecha-cell">Fecha de emisión: 2017-06-23 &nbsp;|&nbsp; No. de edición: 03</td>
      <td class="fecha-cell">Fecha de edición: 2021-08-2017</td>
    </tr>
  </table>

  <!-- N° COMPAÑÍA (fila 9 del Excel: H9=numCompania, S9=empresa) -->
  <table class="t" style="border-top:1px solid #000">
    <tr>
      <td class="lbl" style="width:17%">N° de compañía</td>
      <td class="val-pk" style="width:18%">${valo(b.numCompania)}</td>
      <td class="lbl" style="width:10%">Compañía</td>
      <td class="val" style="width:55%">${valo(d.empresa)}</td>
    </tr>
  </table>

  <!-- DATOS DEL ACTIVO -->
  <div class="sec">DATOS DEL ACTIVO</div>
  <table class="t">
    <tr>
      <td class="lbl" style="width:17%">Código de Activo:</td>
      <td class="val" style="width:33%">${valo(d.codigoActivo)}</td>
      <td class="lbl" style="width:15%">Fecha de Baja:</td>
      <td class="val-pk" style="width:35%">${valo(b.fechaBaja)}</td>
    </tr>
    <tr>
      <td class="lbl">Descripción:</td>
      <td class="val" colspan="3">${valo(desc)}</td>
    </tr>
    <tr>
      <td class="lbl">Nombre del responsable:</td>
      <td class="val">${valo(d.nombre)}</td>
      <td class="lbl">Código:</td>
      <td class="val">${valo(d.codigo)}</td>
    </tr>
  </table>

  <!-- POR BAJA DE ACTIVO FIJO -->
  <div class="sec">POR BAJA DE ACTIVO FIJO</div>

  <!-- Motivo de baja – fila 21 del Excel -->
  <div class="cb-fila" style="border-top:1px solid #000">
    <div class="cb-fila-inner">
      <span class="cb-item cb-lbl">Motivo de baja:</span>
      <span class="cb-item">${cb(b.motivoFuncionalidad)} Funcionalidad</span>
      <span class="cb-item">${cb(b.motivoDeterioro)} Deterioro</span>
      <span class="cb-item">${cb(b.motivoVenta)} Venta</span>
      <span class="cb-item">${cb(b.motivoRobo)} Robo</span>
      <span class="cb-item">${cb(b.motivoCatastrofe)} Catástrofe natural</span>
      <span class="cb-item">${cb(b.motivoMalUso)} Mal uso</span>
    </div>
  </div>

  <!-- Procede cobro – fila 25 del Excel -->
  <div class="cb-fila">
    <div class="cb-fila-inner">
      <span class="cb-item cb-lbl">Procede cobro:</span>
      <span class="cb-item">${cb(b.procedeSI)} SI</span>
      <span class="cb-item">${cb(b.procedeNO)} NO</span>
    </div>
  </div>

  <!-- Colaborador – fila 27 del Excel -->
  <table class="t">
    <tr>
      <td class="lbl" style="width:20%">Colaborador a cobrar:</td>
      <td class="val" style="width:50%">${valo(b.colaboradorCobrar)}</td>
      <td class="lbl" style="width:10%">Código:</td>
      <td class="val" style="width:20%">${valo(b.codigoColaborador)}</td>
    </tr>
  </table>

  <!-- EXPLICACIÓN DEL MOTIVO – D32, D34, D36 del Excel (3 líneas c/u) -->
  <div class="sec">EXPLICACIÓN DEL MOTIVO DE LA SOLICITUD DE BAJA DEL ACTIVO</div>

  <div class="bloque-wrap">
    <div class="bloque-label">Descripción de la Falla</div>
    ${bloqueLineas(d.descripcionFalla, 3)}
  </div>
  <div class="bloque-wrap">
    <div class="bloque-label">Causa de la Falla</div>
    ${bloqueLineas(d.causaFalla, 3)}
  </div>
  <div class="bloque-wrap" style="border-bottom:1px solid #000">
    <div class="bloque-label">Solución</div>
    ${bloqueLineas(d.solucion, 3)}
  </div>

  <!-- DOCUMENTOS QUE ACOMPAÑAN – filas 47-49 del Excel -->
  <div class="sec">DOCUMENTOS QUE ACOMPAÑAN</div>
  <table class="docs">
    <tr>
      <td class="hdr" style="width:8%">Si</td>
      <td class="hdr" style="width:8%">No</td>
      <td class="lbl-doc" style="width:17%">Denuncia en MP</td>
      <td class="hdr" style="width:8%">Si</td>
      <td class="hdr" style="width:8%">No</td>
      <td class="lbl-doc" style="width:17%">Reclamo de seguro</td>
      <td class="hdr" style="width:8%">Si</td>
      <td class="hdr" style="width:8%">No</td>
      <td class="lbl-doc" style="width:18%">Acta notarial</td>
    </tr>
    <tr>
      <td class="cb-doc">${cb(b.denunciaMP)}</td>
      <td class="cb-doc">${cb(!b.denunciaMP)}</td>
      <td class="lbl-doc"></td>
      <td class="cb-doc">${cb(b.reclamoSeguro)}</td>
      <td class="cb-doc">${cb(!b.reclamoSeguro)}</td>
      <td class="lbl-doc"></td>
      <td class="cb-doc">${cb(b.actaNotarial)}</td>
      <td class="cb-doc">${cb(!b.actaNotarial)}</td>
      <td class="lbl-doc"></td>
    </tr>
    <tr>
      <td class="hdr">Si</td>
      <td class="hdr">No</td>
      <td class="lbl-doc">Factura por venta</td>
      <td class="hdr">Si</td>
      <td class="hdr">No</td>
      <td class="lbl-doc">Diagnóstico técnico</td>
      <td class="hdr">Si</td>
      <td class="hdr">No</td>
      <td class="lbl-doc">Fotografía</td>
    </tr>
    <tr>
      <td class="cb-doc">${cb(b.facturaVenta)}</td>
      <td class="cb-doc">${cb(!b.facturaVenta)}</td>
      <td class="lbl-doc"></td>
      <td class="cb-doc">${cb(b.diagnosticoTecnico)}</td>
      <td class="cb-doc">${cb(!b.diagnosticoTecnico)}</td>
      <td class="lbl-doc"></td>
      <td class="cb-doc">${cb(b.fotografia)}</td>
      <td class="cb-doc">${cb(!b.fotografia)}</td>
      <td class="lbl-doc"></td>
    </tr>
  </table>

  <!-- DATOS DE QUIENES REQUIEREN Y AUTORIZAN LA BAJA -->
  <div class="sec">DATOS DE QUIENES REQUIEREN Y AUTORIZAN LA BAJA</div>
  <table class="firmas">
    <tr>
      <td colspan="2" style="padding-bottom:2px">
        <span style="font-size:7.5pt">Nombre del Gerente de Área:</span>
        <b> CARLOS ENRIQUE GARCIA HERNANDEZ</b>
        &nbsp;&nbsp;
        <span style="font-size:7.5pt">Código:</span> <b>3002796</b>
      </td>
    </tr>
    <tr>
      <td style="width:50%">
        <div style="font-size:7.5pt">Puesto del Gerente de Área:</div>
        <b>GERENTE INFORMATICA</b>
        <div class="firma-espacio"></div>
        <div class="firma-linea">Firma</div>
      </td>
      <td style="width:50%">
        <div class="firma-espacio" style="height:38px"></div>
        <div class="firma-linea">&nbsp;</div>
      </td>
    </tr>
    <tr>
      <td colspan="2">
        <div style="font-size:7.5pt">Nombre Gestor de Activos Fijos:</div>
        <b>GERSON W SANTIZO HERNANDEZ</b>
        <div class="firma-espacio"></div>
        <div class="firma-linea">Firma y sello</div>
      </td>
    </tr>
  </table>

</div>`;
}

// ─── Página 3: FOTOS ──────────────────────────────────────────────────────────

function pageFotos(d, foto1Src, foto2Src, logoSrc) {
  if (!foto1Src && !foto2Src) return '';
  return `
<div class="page">
  <table class="enc">
    <tr>
      <td class="logo-cell" style="width:20%">
        ${logoSrc ? `<img src="${logoSrc}" alt="Logo"/>` : '<b>GRUPO HAME</b>'}
      </td>
      <td class="titulo-cell" style="width:47%">
        <b>${val(d.codigoActivo)}&nbsp; FOTOGRAFÍA DEL ACTIVO</b>
      </td>
      <td class="fecha-cell" style="width:33%">
        ${val(d.equipo)}&nbsp; ${val(d.marcaModelo)}
      </td>
    </tr>
  </table>
  <div class="sec sec-top">FOTOS DEL EQUIPO</div>
  <div class="fotos-wrap">
    <div class="fotos-grid">
      ${foto1Src ? `<div class="foto-box"><div class="foto-lbl">Foto 1</div><img src="${foto1Src}"/></div>` : ''}
      ${foto2Src ? `<div class="foto-box"><div class="foto-lbl">Foto 2</div><img src="${foto2Src}"/></div>` : ''}
    </div>
  </div>
</div>`;
}

// ─── HTML completo ────────────────────────────────────────────────────────────

function buildHtml(d, b, logoSrc, foto1Src, foto2Src) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<style>${CSS}</style>
</head>
<body>
${pageDiagnostico(d, logoSrc)}
${pageBajas(d, b, logoSrc)}
${pageFotos(d, foto1Src, foto2Src, logoSrc)}
</body>
</html>`;
}

// ─── API pública ──────────────────────────────────────────────────────────────

export async function generarPDF(diagnostico, bajas, fotos) {
  const logoSrc  = await cargarLogoBase64();
  const foto1Src = fotos?.foto1?.uri ? await cargarFotoBase64(fotos.foto1.uri) : '';
  const foto2Src = fotos?.foto2?.uri ? await cargarFotoBase64(fotos.foto2.uri) : '';

  const html = buildHtml(diagnostico, bajas ?? {}, logoSrc, foto1Src, foto2Src);

  const { uri } = await Print.printToFileAsync({ html, base64: false });

  const codigo   = (diagnostico.codigoActivo || 'AF').replace(/[^a-zA-Z0-9]/g, '_');
  const ts       = new Date().toISOString().slice(0, 10);
  const fileName = `Baja_${codigo}_${ts}.pdf`;
  const filePath = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.moveAsync({ from: uri, to: filePath });
  return filePath;
}

export async function compartirPDF(filePath) {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/pdf',
      dialogTitle: 'Compartir Reporte PDF',
    });
  }
}
