/**
 * PdfEntregaService.js
 * Genera el PDF de Entrega de Equipo usando expo-print (HTML → PDF).
 * El HTML replica fielmente la estructura del formato GAFS-F-236.
 * Incluye la foto del equipo seleccionada desde el selector de la pestaña Entrega.
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';

function s(v) {
  return v ? String(v).trim() : '';
}

function check(val) {
  return val ? '&#10003;' : '';
}

function siNo(val) {
  if (val) return '<span style="font-weight:bold;color:#1a5e20;">&#10003; SI</span>&nbsp;&nbsp;&nbsp;NO';
  return 'SI&nbsp;&nbsp;&nbsp;<span style="font-weight:bold;color:#1a5e20;">&#10003; NO</span>';
}

// Convierte un require() de asset a data URI base64
async function assetToDataUri(src) {
  try {
    const asset = Asset.fromModule(src);
    await asset.downloadAsync();
    const uri = asset.localUri || asset.uri;
    if (!uri) { console.warn('[assetToDataUri] URI nulo'); return null; }

    // Usar string literal 'base64' en lugar de FileSystem.EncodingType.Base64
    // (EncodingType puede ser undefined en la API legacy)
    const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
    if (!b64) { console.warn('[assetToDataUri] b64 vacío'); return null; }

    // Extraer extensión limpia (el URI puede tener query string: laptop.png?12345)
    const extRaw = uri.split('.').pop() || 'png';
    const ext = extRaw.split('?')[0].toLowerCase();
    const mime = (ext === 'jpg' || ext === 'jpeg') ? 'image/jpeg' : 'image/png';

    console.log(`[assetToDataUri] OK: ${ext}, ${b64.length} chars`);
    return `data:${mime};base64,${b64}`;
  } catch (e) {
    console.warn('[assetToDataUri] error:', e?.message);
    return null;
  }
}

function generarHtml(datos, fotoDataUri) {
  const now = new Date();
  const fechaImpresion = `${now.getDate().toString().padStart(2,'0')}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getFullYear()}`;

  const fotoHtml = fotoDataUri
    ? `<td style="width:22%; border:1px solid #888; text-align:center; vertical-align:middle; padding:4px;">
         <img src="${fotoDataUri}" style="max-width:100%; max-height:70px; object-fit:contain;" />
       </td>`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family: Arial, sans-serif; font-size: 7.5pt; color:#000; }
.page { padding: 8mm 10mm; }
table { width:100%; border-collapse:collapse; }
td, th { border:1px solid #888; padding:2px 4px; vertical-align:middle; }
.header-main { text-align:center; font-weight:bold; font-size:8.5pt; line-height:1.4; }
.header-right { text-align:center; font-size:6.5pt; }
.section-bar { background:#c8c8c8; font-weight:bold; padding:2px 4px; border:1px solid #888;
               margin:4px 0 0 0; font-size:7.5pt; }
.label { background:#f0f0f0; font-weight:bold; width:35%; white-space:nowrap; }
.value { width:65%; }
.full-value { }
.check-label { width:55%; }
.check-val { width:45%; }
.si-no-row td { padding: 1.5px 4px; font-size:7pt; }
.hw-sub { font-size:6.5pt; background:#f8f8f8; font-weight:bold; text-align:center; }
.footer-line { margin-top:12px; }
.sig-table td { border:none; text-align:center; padding:4px; }
.sig-name { font-weight:bold; font-size:8pt; }
.sig-underline { border-top:1px solid #000 !important; padding-top:3px !important; font-size:6.5pt; color:#555; }
.conditions { font-size:6pt; line-height:1.5; border:1px solid #888; padding:5px; margin:5px 0; }
.conditions-title { font-weight:bold; font-size:7pt; margin-bottom:2px; }
.page-break { page-break-after:always; }
</style>
</head>
<body>

<!-- ════ PARTE 1: DATOS TÉCNICOS ════ -->
<div class="page">

  <!-- Encabezado -->
  <table style="margin-bottom:5px;">
    <tr>
      <td style="width:22%; font-size:6.5pt;">Fecha emisión:<br>2017-09-28</td>
      <td class="header-main">FORMATO<br>ENTREGA DE EQUIPO DE CÓMPUTO<br>CÓDIGO: GAFS-F-236</td>
      <td class="header-right" style="width:28%;">SISTEMA DE GESTIÓN<br>DE SOSTENIBILIDAD<br>No. edición: 05<br>Fecha edición: 2025-07-22</td>
    </tr>
  </table>

  <!-- Datos del colaborador -->
  <table style="margin-bottom:4px;">
    <tr>
      <td class="label">Lugar y Fecha</td>
      <td class="value" colspan="3">${s(datos.lugar_fecha)}</td>
    </tr>
    <tr>
      <td class="label">Nombre del colaborador</td>
      <td class="full-value" colspan="3">${s(datos.nombre_colaborador)}</td>
    </tr>
    <tr>
      <td class="label">Localidad</td>
      <td class="full-value" colspan="3">${s(datos.localidad)}</td>
    </tr>
  </table>

  <p style="margin:3px 0; font-size:7pt;">Por medio de la presente se hace entrega del equipo que a continuación se detalla:</p>

  <!-- Descripción del equipo -->
  <div class="section-bar">Descripción del equipo:</div>
  <table style="margin-bottom:4px;">
    <tr>
      <th class="hw-sub" style="width:25%;">Marca</th>
      <th class="hw-sub" style="width:35%;">Modelo</th>
      <th class="hw-sub" style="width:25%;">No. Serie</th>
      <th class="hw-sub" style="width:15%;">No. Activo</th>
    </tr>
    <tr>
      <td style="text-align:center;">${s(datos.marca)}</td>
      <td style="text-align:center;">${s(datos.modelo)}</td>
      <td style="text-align:center;">${s(datos.no_serie)}</td>
      <td style="text-align:center;">${s(datos.no_activo)}</td>
    </tr>
  </table>

  <!-- Hardware -->
  <div class="section-bar">Características del Hardware:</div>
  <table style="margin-bottom:4px;">
    <tr>
      <th class="hw-sub" colspan="4">Procesador</th>
      <th class="hw-sub" style="width:16%;">Disco Duro<br>(GB, TB)</th>
      <th class="hw-sub" style="width:14%;">Memoria RAM<br>(GB)</th>
    </tr>
    <tr>
      <th class="hw-sub" style="width:12%;">Arquitectura</th>
      <th class="hw-sub" style="width:18%;">Familia</th>
      <th class="hw-sub" style="width:30%;">Generación, SKU y Sufijo</th>
      <th class="hw-sub" style="width:10%;">Frecuencia</th>
      <td></td>
      <td></td>
    </tr>
    <tr>
      <td style="text-align:center;">${s(datos.procesador_arquitectura)}</td>
      <td style="text-align:center;">${s(datos.procesador_familia)}</td>
      <td style="text-align:center;">${s(datos.procesador_generacion)}</td>
      <td style="text-align:center;">${s(datos.procesador_frecuencia)}</td>
      <td style="text-align:center;">${s(datos.disco_duro)}</td>
      <td style="text-align:center;">${s(datos.memoria_ram)}</td>
    </tr>
  </table>

  <!-- Software -->
  <div class="section-bar">Software Instalado:</div>
  <table style="margin-bottom:2px;">
    <tr>
      <td class="label">Programas o Sistema Operativo</td>
      <td class="value">${s(datos.software_so)}</td>
    </tr>
  </table>

  <!-- Checklist -->
  <table class="si-no-row">
    <tr><td class="check-label">Equipo agregado a Dominio</td><td class="check-val">${siNo(datos.dominio)}</td></tr>
    <tr><td class="check-label">Configuración de Correo</td><td class="check-val">${siNo(datos.correo)}</td></tr>
    <tr><td class="check-label">Actualización de Drivers</td><td class="check-val">${siNo(datos.drivers)}</td></tr>
    <tr><td class="check-label">Actualización de Sistema Operativo</td><td class="check-val">${siNo(datos.so_actualizado)}</td></tr>
    <tr><td class="check-label">Usuario Administrador Local</td><td class="check-val">${siNo(datos.usuario_admin)}</td></tr>
    <tr><td class="check-label">Usuario Local Soporte</td><td class="check-val">${siNo(datos.usuario_soporte)}</td></tr>
    <tr><td class="check-label">Software de inventario</td><td class="check-val">${siNo(datos.software_inventario)}</td></tr>
    <tr><td class="check-label">Antivirus</td><td class="check-val">${siNo(datos.antivirus)}</td></tr>
    <tr><td class="check-label">Cifrado</td><td class="check-val">${siNo(datos.cifrado)}</td></tr>
    <tr><td class="check-label">Adobe Reader</td><td class="check-val">${siNo(datos.adobe_reader)}</td></tr>
    <tr><td class="check-label">Team Viewer</td><td class="check-val">${siNo(datos.team_viewer)}</td></tr>
    <tr><td class="check-label">Backup (DLO / OneDrive)</td><td class="check-val">${siNo(datos.backup)}</td></tr>
    <tr><td class="check-label">Impresoras</td><td class="check-val">${siNo(datos.impresoras)}</td></tr>
    <tr><td class="check-label">Team Mate (Jefaturas, Gerencias y Subdirecciones)</td><td class="check-val">${siNo(datos.team_mate)}</td></tr>
    <tr><td class="check-label">Office 365 / Office Standard</td><td class="check-val">${siNo(datos.office)}</td></tr>
  </table>

  <!-- OC y empresa -->
  <table style="margin-top:4px; margin-bottom:4px;">
    <tr>
      <td class="label" style="width:25%;">No. Orden de Compra</td>
      <td style="width:25%;">${s(datos.no_orden_compra)}</td>
      <td class="label" style="width:15%;">Empresa</td>
      <td>${s(datos.empresa)}</td>
    </tr>
    <tr>
      <td class="label">Observaciones</td>
      <td colspan="3" style="min-height:28px;">${s(datos.observaciones)}</td>
    </tr>
  </table>

</div><!-- fin page 1 -->

<!-- ════ PARTE 2: CONDICIONES Y FIRMAS ════ -->
<div class="page page-break" style="padding-top:8mm;">

  <!-- Encabezado (igual) -->
  <table style="margin-bottom:5px;">
    <tr>
      <td style="width:22%; font-size:6.5pt;">Fecha emisión:<br>2017-09-28</td>
      <td class="header-main">FORMATO<br>ENTREGA DE EQUIPO DE CÓMPUTO<br>CÓDIGO: GAFS-F-236</td>
      <td class="header-right" style="width:28%;">SISTEMA DE GESTIÓN<br>DE SOSTENIBILIDAD<br>No. edición: 05<br>Fecha edición: 2025-07-22</td>
    </tr>
  </table>

  <!-- Estado físico -->
  <table style="margin-bottom:5px;">
    <tr>
      <td class="label" style="width:25%;">Estado Físico</td>
      <td style="font-weight:bold;">${s(datos.estado_fisico) || 'EQUIPO NUEVO'}</td>
    </tr>
  </table>

  <!-- Condiciones de uso -->
  <div class="conditions">
    <div class="conditions-title">Condiciones de uso:</div>
    Se hace entrega de este equipo tal y como se describe en la presente carta, cualquier modificación que se haga, tanto de Hardware como de Software, así como la instalación de programas sin la previa autorización y consentimiento del departamento de informática del Grupo HAME y esto ocasionará repercusiones legales o fallas en el uso del mismo, las reparaciones serán responsabilidad de la persona a que se le hizo entrega del equipo.
  </div>

  <div class="conditions">
    <div class="conditions-title">Soporte al equipo:</div>
    Cuando el equipo en mención sufriera algún desperfecto de hardware o software por el uso continuo del mismo y no haya sufrido modificación o instalación alguna (Hardware, software) por parte del usuario, se debe notificar inmediatamente al departamento de informática (Service Desk) a través de ticket, para proceder a dicha reparación.
  </div>

  <div class="conditions">
    <div class="conditions-title">Garantía del equipo:</div>
    El equipo goza de un periodo de (3 años) de garantía, el cual se debe de verificar en su momento con el departamento de informática (Service Desk) cuando el equipo sufra algún desperfecto de fábrica y que no fuera causado por mal uso por parte del usuario.
  </div>

  <!-- Estado físico en que se entregó (+ foto del equipo centrada) -->
  <table style="margin:6px 0;">
    <tr>
      <td class="label" style="width:38%; vertical-align:top; padding-top:6px;">Estado físico en que se entregó el equipo</td>
      <td style="text-align:center; vertical-align:middle; padding:8px; height:${fotoDataUri ? '110px' : '28px'};">
        ${fotoDataUri
          ? `<img src="${fotoDataUri}" style="max-width:140px; max-height:96px; object-fit:contain; display:block; margin:0 auto;" />
             ${s(datos.estado_fisico_entrega) ? `<div style="font-size:7pt; margin-top:4px; color:#333;">${s(datos.estado_fisico_entrega)}</div>` : ''}`
          : s(datos.estado_fisico_entrega)
        }
      </td>
    </tr>
  </table>

  <!-- Firmas -->
  <table class="footer-line">
    <tr>
      <td style="width:50%; border:none; padding:0 8px 0 0;">
        <div style="border-top:1px solid #000; padding-top:4px; text-align:center;">
          ${datos.firma_tecnico
            ? `<img src="${datos.firma_tecnico}" style="height:48px; max-width:100%; object-fit:contain;" />`
            : '<div style="height:48px;"></div>'
          }
          <div class="sig-name">${s(datos.nombre_colaborador)}</div>
          <div style="font-size:6.5pt; color:#555;">Nombre y firma de aceptado</div>
        </div>
      </td>
      <td style="width:50%; border:none; padding:0 0 0 8px;">
        <div style="border-top:1px solid #000; padding-top:4px; text-align:center;">
          <div style="height:48px;"></div>
          <div class="sig-name">${s(datos.nombre_tecnico)}</div>
          <div style="font-size:6.5pt; color:#555;">Nombre y firma del Usuario</div>
        </div>
      </td>
    </tr>
  </table>

  <p style="margin-top:12px; font-size:6pt; color:#999; text-align:right;">
    Generado el ${fechaImpresion} · GAFS-F-236 · No. edición 05
  </p>

</div>
</body>
</html>`;
}

// Intenta obtener URI directamente del asset (fallback si base64 falla)
async function assetUri(src) {
  try {
    const asset = Asset.fromModule(src);
    await asset.downloadAsync();
    return asset.localUri || asset.uri || null;
  } catch {
    return null;
  }
}

// ─── API pública ──────────────────────────────────────────────────────────────

export async function generarEntregaPDF(datos) {
  // Convertir foto de equipo a base64 si se proporcionó
  let fotoDataUri = null;
  if (datos.foto_equipo_src) {
    // Intento 1: convertir a base64 data URI (más compatible)
    fotoDataUri = await assetToDataUri(datos.foto_equipo_src);
    // Intento 2: usar URI local directamente (fallback)
    if (!fotoDataUri) {
      fotoDataUri = await assetUri(datos.foto_equipo_src);
      if (fotoDataUri) console.log('[generarEntregaPDF] usando URI directa:', fotoDataUri);
    }
  }

  const html = generarHtml(datos, fotoDataUri);

  const { uri: tmpUri } = await Print.printToFileAsync({
    html,
    base64: false,
  });

  const san = (v) => (v || '').trim().toUpperCase()
    .replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');

  const fileName = `ENTREGA_${san(datos.no_activo || datos.nombre_colaborador)}_${san(datos.modelo)}.pdf`;
  const destino  = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.moveAsync({ from: tmpUri, to: destino });
  return destino;
}

export async function compartirPDFEntrega(filePath) {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/pdf',
      dialogTitle: 'Compartir Entrega PDF',
    });
  }
}
