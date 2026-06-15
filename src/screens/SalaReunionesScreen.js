/**
 * SalaReunionesScreen.js
 * Formulario de Check List Mantenimiento Preventivo Biométricos.
 * - 15 ítems SI/NO
 * - Campos: Técnico, Finca, Fecha, Observaciones
 * - Nombre + firma de quien atendió
 * - 3 fotos (expo-image-picker)
 * - Genera PDF con PdfSalaService
 */

import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, Platform, Image,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { WebView } from 'react-native-webview';
import { generarSalaPDF } from '../services/PdfSalaService';

/* ─── Items del checklist ──────────────────────────────────────────────────── */
const ITEMS = [
  { key: 'limpieza_gabinete',     label: 'Limpieza Gabinete' },
  { key: 'ups_funcionando',       label: 'UPS Funcionando Correctamente' },
  { key: 'conexiones_electricas', label: 'Revision de Conexiones Electricas' },
  { key: 'conexiones_red',        label: 'Revision de Conexiones de Red' },
  { key: 'alineacion_antena',     label: 'Revision de Alineacion de Antena' },
  { key: 'teclado_numerico',      label: 'Teclado Numerico Funcional' },
  { key: 'mouse_funcional',       label: 'Mouse Funcional' },
  { key: 'switch_estado',         label: 'Switch en buen estado' },
  { key: 'monitor_funcionando',   label: 'Monitor Funcionando Correctamente' },
  { key: 'revision_ups',          label: 'Revision UPS (conexiones)' },
  { key: 'cables_vga',            label: 'Cables VGA Funcionando' },
  { key: 'cables_poder',          label: 'Cables de poder en buen estado' },
  { key: 'depuracion_temp',       label: 'Depuracion de Archivos TEMP' },
  { key: 'antivirus',             label: 'Antivirus Actualizado' },
  { key: 'biometrico_operativo',  label: 'Operatividad del Biometrico' },
];

const INICIAL_CHECK = Object.fromEntries(ITEMS.map(i => [i.key, null]));

/* ─── HTML del canvas de firma (mismo patrón que EntregaFormularioScreen) ─── */
const HTML_FIRMA = `<!DOCTYPE html><html><head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no"/>
<style>
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:#f9fafb;display:flex;align-items:center;justify-content:center;
    height:100vh;overflow:hidden;touch-action:none;}
  #wrap{border:2px dashed #9ca3af;border-radius:12px;overflow:hidden;background:#fff;}
  #canvas{display:block;cursor:crosshair;touch-action:none;}
</style></head><body>
<div id="wrap"><canvas id="canvas"></canvas></div>
<script>
  const canvas=document.getElementById('canvas');
  const ctx=canvas.getContext('2d');
  const wrap=document.getElementById('wrap');
  let trazos=[],trazoActual=null;
  function dibujarGuia(){
    const W=canvas.width,H=canvas.height,guiaY=Math.round(H*0.6);
    ctx.save();ctx.beginPath();ctx.moveTo(W*0.05,guiaY);ctx.lineTo(W*0.95,guiaY);
    ctx.strokeStyle='#b0b0b0';ctx.lineWidth=1.5;ctx.stroke();
    ctx.font='12px sans-serif';ctx.fillStyle='#b0b0b0';
    ctx.fillText('Firme aqui',W*0.05,guiaY-6);ctx.restore();
  }
  function redibujar(){
    ctx.clearRect(0,0,canvas.width,canvas.height);dibujarGuia();
    ctx.strokeStyle='#1a1a2e';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.lineJoin='round';
    for(const t of trazos){if(t.pts.length<2)continue;
      ctx.beginPath();ctx.moveTo(t.pts[0].x,t.pts[0].y);
      for(let i=1;i<t.pts.length;i++)ctx.lineTo(t.pts[i].x,t.pts[i].y);ctx.stroke();}
  }
  function resize(){
    const W=window.innerWidth-24,H=window.innerHeight-16;
    canvas.width=W;canvas.height=H;wrap.style.width=W+'px';wrap.style.height=H+'px';redibujar();}
  resize();window.addEventListener('resize',resize);
  function getPos(e){const r=canvas.getBoundingClientRect(),s=e.touches?e.touches[0]:e;
    return{x:s.clientX-r.left,y:s.clientY-r.top};}
  let drawing=false;
  function start(e){e.preventDefault();drawing=true;const p=getPos(e);
    trazoActual={pts:[p]};ctx.strokeStyle='#1a1a2e';ctx.lineWidth=2.5;
    ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(p.x,p.y);}
  function move(e){e.preventDefault();if(!drawing||!trazoActual)return;
    const p=getPos(e);trazoActual.pts.push(p);ctx.lineTo(p.x,p.y);ctx.stroke();}
  function end(e){e.preventDefault();if(trazoActual){trazos.push(trazoActual);trazoActual=null;}drawing=false;}
  canvas.addEventListener('mousedown',start,{passive:false});
  canvas.addEventListener('mousemove',move,{passive:false});
  canvas.addEventListener('mouseup',end,{passive:false});
  canvas.addEventListener('touchstart',start,{passive:false});
  canvas.addEventListener('touchmove',move,{passive:false});
  canvas.addEventListener('touchend',end,{passive:false});
  function handleMsg(e){
    if(e.data==='limpiar'){trazos=[];trazoActual=null;redibujar();}
    else if(e.data==='exportar'){
      const off=document.createElement('canvas');
      off.width=canvas.width;off.height=canvas.height;
      const c=off.getContext('2d');
      c.strokeStyle='#1a1a2e';c.lineWidth=2.5;c.lineCap='round';c.lineJoin='round';
      for(const t of trazos){if(t.pts.length<2)continue;
        c.beginPath();c.moveTo(t.pts[0].x,t.pts[0].y);
        for(let i=1;i<t.pts.length;i++)c.lineTo(t.pts[i].x,t.pts[i].y);c.stroke();}
      window.ReactNativeWebView.postMessage(JSON.stringify({tipo:'firma',data:off.toDataURL('image/png')}));
    }
  }
  document.addEventListener('message',handleMsg);
  window.addEventListener('message',handleMsg);
</script></body></html>`;

/* ─── Componente de campo de texto ─────────────────────────────────────────── */
function Campo({ label, value, onChange, multiline = false, placeholder = '' }) {
  return (
    <View style={s.campo}>
      <Text style={s.campoLabel}>{label}</Text>
      <TextInput
        style={[s.campoInput, multiline && { height: 80, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#B0BEC5"
        multiline={multiline}
        autoCapitalize="words"
      />
    </View>
  );
}

/* ─── Fila del checklist ───────────────────────────────────────────────────── */
function FilaCheck({ num, label, value, onChange }) {
  return (
    <View style={s.filaCheck}>
      <Text style={s.filaNum}>{num}</Text>
      <Text style={s.filaLabel} numberOfLines={2}>{label}</Text>
      <TouchableOpacity
        style={[s.btnSiNo, value === true && s.btnSI]}
        onPress={() => onChange(value === true ? null : true)}
        activeOpacity={0.7}
      >
        <Text style={[s.btnSiNoTxt, value === true && s.btnSiNoTxtActivo]}>SI</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[s.btnSiNo, value === false && s.btnNO]}
        onPress={() => onChange(value === false ? null : false)}
        activeOpacity={0.7}
      >
        <Text style={[s.btnSiNoTxt, value === false && s.btnSiNoTxtActivo]}>NO</Text>
      </TouchableOpacity>
    </View>
  );
}

/* ─── Pantalla principal ───────────────────────────────────────────────────── */
export default function SalaReunionesScreen({ onMenuPress }) {
  const [checklist,     setChecklist]     = useState({ ...INICIAL_CHECK });
  const [tecnico,       setTecnico]       = useState('');
  const [finca,         setFinca]         = useState('');
  const [fecha,         setFecha]         = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [nombre,        setNombre]        = useState('');
  const [firma,         setFirma]         = useState(null);  // base64 sin prefijo
  const [fotos,         setFotos]         = useState([null, null, null]);
  const [previews,      setPreviews]      = useState([null, null, null]);
  const [generando,     setGenerando]     = useState(false);
  const [seccion,       setSeccion]       = useState('datos'); // datos | check | firma | fotos

  const webviewRef = useRef(null);

  const setItem = (key, val) => setChecklist(p => ({ ...p, [key]: val }));

  /* ─── Selector de foto ─────────────────────────────────────────────────── */
  const elegirFoto = async (idx) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a la galería para adjuntar fotos.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.6,
      base64: true,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    const nf = [...fotos];       nf[idx] = asset.base64;    setFotos(nf);
    const np = [...previews];    np[idx] = asset.uri;       setPreviews(np);
  };

  const tomarFoto = async (idx) => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a la cámara.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      base64: true,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    const nf = [...fotos];   nf[idx] = asset.base64;  setFotos(nf);
    const np = [...previews]; np[idx] = asset.uri;    setPreviews(np);
  };

  const elegirFotoOpciones = (idx) => {
    Alert.alert('Foto ' + (idx + 1), 'Selecciona una opción', [
      { text: 'Cámara',  onPress: () => tomarFoto(idx) },
      { text: 'Galería', onPress: () => elegirFoto(idx) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  /* ─── Generar PDF ──────────────────────────────────────────────────────── */
  const handleGenerar = async () => {
    if (!tecnico.trim()) {
      Alert.alert('Falta información', 'Ingresa el nombre del técnico responsable.');
      return;
    }
    setGenerando(true);
    try {
      await generarSalaPDF({
        checklist, tecnico, finca, fecha, observaciones,
        nombre_atiende: nombre, firma, fotos,
      });
    } catch (e) {
      console.error(e);
      Alert.alert('Error', e.message || 'No se pudo generar el PDF.');
    } finally {
      setGenerando(false);
    }
  };

  /* ─── WebView message (firma) ──────────────────────────────────────────── */
  const onWebViewMsg = (e) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.tipo === 'firma' && msg.data) {
        const b64 = msg.data.includes(',') ? msg.data.split(',')[1] : msg.data;
        setFirma(b64);
      }
    } catch {}
  };

  const limpiarFirma = () => {
    webviewRef.current?.injectJavaScript("window.ReactNativeWebView ? window.postMessage('limpiar') : document.dispatchEvent(new MessageEvent('message',{data:'limpiar'})); true;");
    setFirma(null);
  };

  const exportarFirma = () => {
    webviewRef.current?.injectJavaScript("window.ReactNativeWebView ? window.postMessage('exportar') : document.dispatchEvent(new MessageEvent('message',{data:'exportar'})); true;");
  };

  /* ─── Tabs de navegación ───────────────────────────────────────────────── */
  const TABS = [
    { key: 'datos', label: '📋 Datos'   },
    { key: 'check', label: '✅ Check'   },
    { key: 'firma', label: '✍️ Firma'   },
    { key: 'fotos', label: '📷 Fotos'   },
  ];

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>

      {/* ── Header ── */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn}>
          <Text style={s.menuIco}>☰</Text>
        </TouchableOpacity>
        <Text style={s.headerTitulo} numberOfLines={1}>Limpieza de Biométricos</Text>
        <View style={{ width: 42 }} />
      </View>

      {/* ── Tabs ── */}
      <View style={s.tabs}>
        {TABS.map(t => (
          <TouchableOpacity
            key={t.key}
            style={[s.tab, seccion === t.key && s.tabActivo]}
            onPress={() => setSeccion(t.key)}
            activeOpacity={0.7}
          >
            <Text style={[s.tabTxt, seccion === t.key && s.tabTxtActivo]} numberOfLines={1}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Contenido ── */}
      {seccion === 'datos' && (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <Text style={s.secTitulo}>Datos Generales</Text>
            <Campo label="Técnico Responsable *" value={tecnico} onChange={setTecnico} placeholder="Nombre del técnico" />
            <Campo label="Finca / Ubicación"     value={finca}   onChange={setFinca}   placeholder="Nombre de la finca o sucursal" />
            <Campo label="Fecha (AAAA-MM-DD)"    value={fecha}   onChange={setFecha}   placeholder="2026-06-15" />
            <Campo label="Observaciones" value={observaciones} onChange={setObservaciones} multiline placeholder="Notas adicionales..." />
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {seccion === 'check' && (
        <ScrollView style={s.scroll} contentContainerStyle={s.content}>
          <Text style={s.secTitulo}>Check List — 15 ítems</Text>
          <View style={s.checkHeader}>
            <Text style={[s.checkHeaderTxt, { flex: 1 }]}>Ítem</Text>
            <Text style={[s.checkHeaderTxt, { width: 44, textAlign: 'center' }]}>SI</Text>
            <Text style={[s.checkHeaderTxt, { width: 44, textAlign: 'center' }]}>NO</Text>
          </View>
          {ITEMS.map((item, i) => (
            <FilaCheck
              key={item.key}
              num={i + 1}
              label={item.label}
              value={checklist[item.key]}
              onChange={(v) => setItem(item.key, v)}
            />
          ))}
        </ScrollView>
      )}

      {seccion === 'firma' && (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <Text style={s.secTitulo}>Persona que Atendió la Visita</Text>
            <Campo label="Nombre completo" value={nombre} onChange={setNombre} placeholder="Nombre de quien atendió" />

            <Text style={s.secTitulo}>Firma</Text>
            <View style={s.canvasWrap}>
              <WebView
                ref={webviewRef}
                source={{ html: HTML_FIRMA }}
                style={s.canvas}
                onMessage={onWebViewMsg}
                scrollEnabled={false}
                bounces={false}
                javaScriptEnabled
                domStorageEnabled
              />
            </View>

            <View style={s.firmaFooter}>
              <TouchableOpacity style={s.btnLimpiar} onPress={limpiarFirma}>
                <Text style={s.btnLimpiarTxt}>🗑 Limpiar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.btnCapturar, firma && s.btnCapturarOk]}
                onPress={exportarFirma}
              >
                <Text style={s.btnCapturarTxt}>
                  {firma ? '✓ Firma capturada' : '💾 Capturar firma'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {seccion === 'fotos' && (
        <ScrollView style={s.scroll} contentContainerStyle={s.content}>
          <Text style={s.secTitulo}>Fotografías</Text>
          <Text style={s.secDesc}>Las 3 fotos aparecerán en una página adicional en el PDF.</Text>
          {[0, 1, 2].map(i => (
            <View key={i} style={s.fotoCard}>
              <Text style={s.fotoLabel}>Foto {i + 1}</Text>
              {previews[i] ? (
                <TouchableOpacity onPress={() => elegirFotoOpciones(i)} activeOpacity={0.85}>
                  <Image source={{ uri: previews[i] }} style={s.fotoPrev} resizeMode="cover" />
                  <Text style={s.fotoCambiar}>Toca para cambiar</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={s.fotoVacia} onPress={() => elegirFotoOpciones(i)} activeOpacity={0.7}>
                  <Text style={s.fotoVaciaIco}>📷</Text>
                  <Text style={s.fotoVaciaTxt}>Agregar foto</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </ScrollView>
      )}

      {/* ── Botón generar ── */}
      <View style={s.footerBar}>
        <TouchableOpacity
          style={[s.btnGenerar, generando && s.btnGenerandoStyle]}
          onPress={handleGenerar}
          disabled={generando}
          activeOpacity={0.85}
        >
          {generando
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={s.btnGenerarTxt}>📄  Generar PDF</Text>
          }
        </TouchableOpacity>
      </View>

    </SafeAreaView>
  );
}

/* ─── Estilos ──────────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F0F4F0' },

  // Header
  header: {
    backgroundColor: '#0d2818',
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12,
  },
  menuBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  menuIco:      { color: '#fff', fontSize: 18 },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginHorizontal: 8 },

  // Tabs
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#E8EDE8',
    elevation: 2,
  },
  tab: {
    flex: 1, paddingVertical: 11,
    alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabActivo:    { borderBottomColor: '#1A6B35' },
  tabTxt:       { fontSize: 11.5, color: '#78909C', fontWeight: '500' },
  tabTxtActivo: { color: '#1A6B35', fontWeight: '700' },

  // Scroll
  scroll:  { flex: 1 },
  content: { padding: 16, paddingBottom: 24 },

  secTitulo: { fontSize: 15, fontWeight: '800', color: '#1a2a1a', marginBottom: 12, marginTop: 4 },
  secDesc:   { fontSize: 12.5, color: '#78909C', marginBottom: 14, lineHeight: 18 },

  // Campo
  campo: { marginBottom: 14 },
  campoLabel: { fontSize: 12.5, fontWeight: '600', color: '#455A64', marginBottom: 5 },
  campoInput: {
    borderWidth: 1.5, borderColor: '#CFD8DC',
    borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10,
    fontSize: 14, color: '#263238', backgroundColor: '#fff',
  },

  // Check header
  checkHeader: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 8, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: '#E0E0E0',
    marginBottom: 4,
  },
  checkHeaderTxt: { fontSize: 10, fontWeight: '700', color: '#90A4AE', textTransform: 'uppercase', letterSpacing: 0.8 },

  // Fila check
  filaCheck: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 8, paddingHorizontal: 4,
    borderBottomWidth: 1, borderBottomColor: '#F0F4F0',
    gap: 6,
  },
  filaNum:   { width: 20, fontSize: 11, color: '#90A4AE', fontWeight: '600', textAlign: 'right' },
  filaLabel: { flex: 1, fontSize: 13, color: '#37474F', lineHeight: 18 },
  btnSiNo: {
    width: 38, height: 30,
    borderRadius: 8, borderWidth: 1.5, borderColor: '#CFD8DC',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FAFAFA',
  },
  btnSI:          { backgroundColor: '#1A6B35', borderColor: '#1A6B35' },
  btnNO:          { backgroundColor: '#EF5350', borderColor: '#EF5350' },
  btnSiNoTxt:     { fontSize: 11, fontWeight: '700', color: '#90A4AE' },
  btnSiNoTxtActivo: { color: '#fff' },

  // Firma
  canvasWrap: {
    height: 160,
    borderRadius: 14, overflow: 'hidden',
    borderWidth: 1.5, borderColor: '#CFD8DC',
    backgroundColor: '#fff',
    marginBottom: 10,
  },
  canvas: { flex: 1 },
  firmaFooter: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  btnLimpiar: {
    flex: 1, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#EF5350',
    alignItems: 'center',
  },
  btnLimpiarTxt: { color: '#EF5350', fontWeight: '600', fontSize: 13 },
  btnCapturar: {
    flex: 2, paddingVertical: 10, borderRadius: 10,
    backgroundColor: '#E8F5E9', borderWidth: 1.5, borderColor: '#A5D6A7',
    alignItems: 'center',
  },
  btnCapturarOk:  { backgroundColor: '#1A6B35', borderColor: '#1A6B35' },
  btnCapturarTxt: { color: '#2E7D32', fontWeight: '700', fontSize: 13 },

  // Fotos
  fotoCard: {
    backgroundColor: '#fff', borderRadius: 14,
    padding: 14, marginBottom: 12,
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 }, shadowRadius: 4,
  },
  fotoLabel: { fontSize: 12.5, fontWeight: '700', color: '#455A64', marginBottom: 8 },
  fotoPrev:  { width: '100%', height: 180, borderRadius: 10 },
  fotoCambiar: { textAlign: 'center', color: '#78909C', fontSize: 11.5, marginTop: 5 },
  fotoVacia: {
    height: 120, borderRadius: 10,
    borderWidth: 2, borderStyle: 'dashed', borderColor: '#B0BEC5',
    alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#F5F7F5',
  },
  fotoVaciaIco: { fontSize: 32 },
  fotoVaciaTxt: { fontSize: 13, color: '#90A4AE', fontWeight: '500' },

  // Footer botón
  footerBar: {
    padding: 12, paddingBottom: Platform.OS === 'ios' ? 16 : 12,
    backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#E8EDE8',
    elevation: 4,
  },
  btnGenerar: {
    backgroundColor: '#1A6B35', borderRadius: 14,
    paddingVertical: 15, alignItems: 'center',
    elevation: 3, shadowColor: '#1A6B35', shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 3 }, shadowRadius: 6,
  },
  btnGenerandoStyle: { backgroundColor: '#9E9E9E', elevation: 0, shadowOpacity: 0 },
  btnGenerarTxt: { color: '#fff', fontSize: 15, fontWeight: 'bold', letterSpacing: 0.3 },
});
