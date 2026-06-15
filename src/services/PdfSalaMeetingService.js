/**
 * PdfSalaMeetingService.js
 * Genera el PDF de Sala de Reuniones usando template_sala.pdf con pdf-lib.
 */

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';

const BLACK = rgb(0,0,0), GRAY = rgb(0.35,0.35,0.35);
const H = 841.7;
const rY = (muY,h)    => H - muY - h;
const tY = (muY,size) => H - muY - size * 0.8;

function winAnsi(str) {
  return String(str??'').trim().replace(/[–—]/g,'-').replace(/['']/g,"'").replace(/[""]/g,'"').replace(/[^\x00-\xFF]/g,'');
}

function b64ToBytes(b64) {
  const clean = b64.includes(',') ? b64.split(',')[1] : b64;
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lut = new Uint8Array(256);
  for (let i=0;i<chars.length;i++) lut[chars.charCodeAt(i)]=i;
  const b=clean.replace(/=+$/,''), n=b.length, out=new Uint8Array((n*3/4)|0);
  let i=0,j=0;
  while(i<n){
    const a=lut[b.charCodeAt(i++)],c=lut[b.charCodeAt(i++)],d=lut[b.charCodeAt(i++)],e=lut[b.charCodeAt(i++)];
    out[j++]=(a<<2)|(c>>4);
    if(d!==undefined&&!isNaN(d))out[j++]=((c&15)<<4)|(d>>2);
    if(e!==undefined&&!isNaN(e))out[j++]=((d&3)<<6)|e;
  }
  return out;
}

async function loadAssetBytes(moduleId) {
  const asset=Asset.fromModule(moduleId); await asset.downloadAsync();
  const uri=asset.localUri||asset.uri;
  return b64ToBytes(await FileSystem.readAsStringAsync(uri,{encoding:'base64'}));
}

function uint8ToBase64(bytes) {
  const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out='',i=0;
  while(i<bytes.length){
    const a=bytes[i++],b=bytes[i++],c=bytes[i++];
    out+=chars[a>>2]+chars[((a&3)<<4)|(b>>4)];
    out+=b===undefined?'==':(chars[((b&15)<<2)|(c>>6)]+(c===undefined?'=':chars[c&63]));
  }
  return out;
}

// Límites Y de cada fila (PyMuPDF)
const ROW_TOP = [269.09,284.45,299.81,315.17,330.53,345.91,361.27,376.63,391.99,407.35,422.71,438.07,453.43,468.79,484.15];
const ROW_BOT = [284.45,299.81,315.17,330.53,345.91,361.27,376.63,391.99,407.35,422.71,438.07,453.43,468.79,484.15,499.51];
const X_SI = 430.5, X_NO = 488.9;

function drawCheck(pg, xLeft, muYCenter, innerH=10) {
  const bottom=rY(muYCenter-innerH/2,innerH);
  pg.drawLine({start:{x:xLeft+2,  y:bottom+innerH*0.42},end:{x:xLeft+3.8,y:bottom+innerH*0.20},thickness:1.2,color:BLACK});
  pg.drawLine({start:{x:xLeft+3.8,y:bottom+innerH*0.20},end:{x:xLeft+7.5,y:bottom+innerH*0.75},thickness:1.2,color:BLACK});
}

const ITEMS_KEYS = ['apagador_luces','luces_sala','ac_funciona','control_ac','ac_necesita_manto','tv_funciona','control_tv','cable_hdmi','camara_video','conexiones_luz','puertos_ethernet','cable_tipo_c','prueba_llamada','bocinas_tv','adjunto_fotos'];

export async function generarSalaMeetingPDF(datos) {
  const templateBytes = await loadAssetBytes(require('../../assets/template_sala.pdf'));
  const pdfDoc = await PDFDocument.load(templateBytes, {ignoreEncryption:true});
  pdfDoc.registerFontkit(fontkit);

  let fnt, fntB;
  try {
    const [cb,cbb] = await Promise.all([loadAssetBytes(require('../../assets/calibri.ttf')),loadAssetBytes(require('../../assets/calibrib.ttf'))]);
    fnt=await pdfDoc.embedFont(cb); fntB=await pdfDoc.embedFont(cbb);
  } catch { fnt=await pdfDoc.embedFont(StandardFonts.Helvetica); fntB=await pdfDoc.embedFont(StandardFonts.HelveticaBold); }

  const [p1]=pdfDoc.getPages();
  const dt=(text,x,muY,size,bold=false)=>{const v=winAnsi(text);if(!v)return;p1.drawText(v,{x,y:tY(muY,size),size,font:bold?fntB:fnt,color:BLACK});};

  // Checkmarks
  ITEMS_KEYS.forEach((key,i)=>{
    const val=datos.checklist[key];
    if(val===null||val===undefined)return;
    const centerY=(ROW_TOP[i]+ROW_BOT[i])/2;
    drawCheck(p1, val?X_SI-4:X_NO-4, centerY);
  });

  // Texto
  dt(datos.tecnico, 228, 531.4, 8.5);
  dt(datos.finca,   273, 560.5, 8.5);
  dt(datos.fecha?datos.fecha.split('-').reverse().join('/'):'', 151, 593.5, 8.5);
  const obs=winAnsi(datos.observaciones||'');
  [0,1,2,3].forEach(li=>{const s=obs.slice(li*68,(li+1)*68);if(s)dt(s,113,668+li*13,8.0);});

  // Nombre
  p1.drawRectangle({x:109.9,y:rY(720,37),width:409.2,height:37,borderColor:BLACK,borderWidth:0.5});
  p1.drawText(winAnsi('Persona que atendio la visita:'),{x:113,y:tY(724,7.5),size:7.5,font:fnt,color:GRAY});
  dt(datos.nombre_atiende||'',113,735,9.5,true);

  // Firma
  p1.drawRectangle({x:109.9,y:rY(759,74),width:409.2,height:74,borderColor:BLACK,borderWidth:0.5});
  p1.drawText(winAnsi('Firma:'),{x:113,y:tY(763,7.5),size:7.5,font:fnt,color:GRAY});
  if (datos.firma) {
    try {
      const img=await pdfDoc.embedPng(b64ToBytes(datos.firma));
      const scale=Math.min(390/img.width,58/img.height);
      p1.drawImage(img,{x:109.9+(409.2-img.width*scale)/2,y:rY(771,img.height*scale),width:img.width*scale,height:img.height*scale});
    } catch(e){console.warn('[PdfSalaMeetingService] firma:',e?.message);}
  }

  // Página 2: fotos
  const PW=595.28,PH=841.89,fp=pdfDoc.addPage([PW,PH]);
  fp.drawText(winAnsi('FOTOGRAFIAS'),{x:PW/2-45,y:PH-35,size:13,font:fntB,color:BLACK});
  const MARGIN=40,IW=PW-MARGIN*2,SH=230;
  const SLOTS=[{label:'Foto 1',yB:522},{label:'Foto 2',yB:281},{label:'Foto 3',yB:40}];
  for(let i=0;i<3;i++){
    const{label,yB}=SLOTS[i];
    fp.drawText(winAnsi(label),{x:MARGIN,y:yB+SH+5,size:9,font:fntB,color:GRAY});
    fp.drawRectangle({x:MARGIN,y:yB,width:IW,height:SH,borderColor:rgb(0.8,0.8,0.8),borderWidth:0.5});
    if(!datos.fotos[i])continue;
    try{
      const imgB=b64ToBytes(datos.fotos[i]);
      let img;try{img=await pdfDoc.embedJpg(imgB);}catch{img=await pdfDoc.embedPng(imgB);}
      const sc=Math.min(IW/img.width,SH/img.height);
      fp.drawImage(img,{x:MARGIN+(IW-img.width*sc)/2,y:yB+(SH-img.height*sc)/2,width:img.width*sc,height:img.height*sc});
    }catch(e){console.warn(`foto ${i+1}:`,e?.message);}
  }

  const pdfBytes=await pdfDoc.save();
  const nombre=`SALA_${(datos.finca||'informe').replace(/\s+/g,'_').toUpperCase()}_${datos.fecha||''}.pdf`;
  const uri=FileSystem.documentDirectory+nombre;
  await FileSystem.writeAsStringAsync(uri,uint8ToBase64(pdfBytes),{encoding:'base64'});
  await Sharing.shareAsync(uri,{mimeType:'application/pdf',dialogTitle:'Compartir informe de sala'});
}
