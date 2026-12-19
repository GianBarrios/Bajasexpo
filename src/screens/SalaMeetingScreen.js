/**
 * SalaMeetingScreen.js
 * Check List Sala de Reuniones — 3 tabs: Datos, Check, Fotos
 * (Sin firma — solo nombre de quien atendió)
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator, Platform, Image, KeyboardAvoidingView, FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { generarSalaMeetingPDF } from '../services/PdfSalaMeetingService';
import { supabase } from '../services/SupabaseService';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

const ITEMS = [
  { key: 'apagador_luces',    label: 'Apagador de Luces' },
  { key: 'luces_sala',        label: 'Luces de la Sala de Reuniones' },
  { key: 'ac_funciona',       label: 'Aire Acondicionado Funciona' },
  { key: 'control_ac',        label: 'Control de Aire Acondicionado' },
  { key: 'ac_necesita_manto', label: 'Aire Acondicionado Necesita Manto' },
  { key: 'tv_funciona',       label: 'Television Funciona' },
  { key: 'control_tv',        label: 'Control de Television Funciona' },
  { key: 'cable_hdmi',        label: 'Cable HDMI Funciona' },
  { key: 'camara_video',      label: 'Camara de Videoconferencia Funciona' },
  { key: 'conexiones_luz',    label: 'Conexiones de Luz Funcionan' },
  { key: 'puertos_ethernet',  label: 'Puertos Ethernet Funcionan' },
  { key: 'cable_tipo_c',      label: 'Cable Tipo C para Proyectar Funciona' },
  { key: 'prueba_llamada',    label: 'Prueba de Llamada (Audio y Video)' },
  { key: 'bocinas_tv',        label: 'Bocinas de TV Funcionan' },
  { key: 'adjunto_fotos',     label: 'Adjunto Fotografias' },
];

const INICIAL_CHECK = Object.fromEntries(ITEMS.map(i => [i.key, null]));

const TABS = [
  { key: 'datos', label: '📋 Datos' },
  { key: 'check', label: '✅ Check' },
  { key: 'fotos', label: '📷 Fotos' },
];

function CampoFecha({ label, value, onChange }) {
  const [show, setShow] = useState(false);
  const parseDate = (str) => {
    if (!str) return new Date();
    const [y, m, d] = str.split('-').map(Number);
    if (y && m && d) return new Date(y, m - 1, d);
    return new Date();
  };
  const fmt = (date) =>
    `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  return (
    <View style={s.campo}>
      <Text style={s.campoLabel}>{label}</Text>
      <TouchableOpacity
        style={[s.campoInput, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
        onPress={() => setShow(true)} activeOpacity={0.7}>
        <Text style={{ fontSize: 14, color: value ? '#263238' : '#90A4AE' }}>
          {value || 'Seleccionar fecha'}
        </Text>
        <Text style={{ fontSize: 16 }}>📅</Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={parseDate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, date) => {
            setShow(Platform.OS === 'ios');
            if (date) onChange(fmt(date));
          }}
        />
      )}
    </View>
  );
}

function Campo({ label, value, onChange, multiline = false, placeholder = '' }) {
  return (
    <View style={s.campo}>
      <Text style={s.campoLabel}>{label}</Text>
      <TextInput
        style={[s.campoInput, multiline && { height: 80, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={text => onChange(text.toUpperCase())}
        placeholder={placeholder}
        placeholderTextColor="#B0BEC5"
        multiline={multiline}
        autoCapitalize="characters"
      />
    </View>
  );
}

function FilaCheck({ num, label, value, onChange }) {
  return (
    <View style={s.filaCheck}>
      <Text style={s.filaNum}>{num}</Text>
      <Text style={s.filaLabel} numberOfLines={2}>{label}</Text>
      <TouchableOpacity style={[s.btnSiNo, value === true && s.btnSI]} onPress={() => onChange(value === true ? null : true)} activeOpacity={0.7}>
        <Text style={[s.btnSiNoTxt, value === true && s.btnSiNoTxtActivo]}>SI</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[s.btnSiNo, value === false && s.btnNO]} onPress={() => onChange(value === false ? null : false)} activeOpacity={0.7}>
        <Text style={[s.btnSiNoTxt, value === false && s.btnSiNoTxtActivo]}>NO</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function SalaMeetingScreen({ onMenuPress }) {
  const [checklist,     setChecklist]     = useState({ ...INICIAL_CHECK });
  const [tecnico,       setTecnico]       = useState('');
  const [finca,         setFinca]         = useState('');
  const [fecha,         setFecha]         = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [nombre,        setNombre]        = useState('');
  const [fotos,         setFotos]         = useState([null, null, null]);
  const [previews,      setPreviews]      = useState([null, null, null]);
  const [generando,     setGenerando]     = useState(false);
  const [seccion,       setSeccion]       = useState('datos');
  const [verHistorial,  setVerHistorial]  = useState(true);
  const [historial,     setHistorial]     = useState([]);
  const [cargandoHist,  setCargandoHist]  = useState(false);
  const [expandido,     setExpandido]     = useState(null);

  const setItem = (key, val) => setChecklist(p => ({ ...p, [key]: val }));

  const cargarHistorial = useCallback(async () => {
    setCargandoHist(true);
    try {
      const { data, error } = await supabase
        .from('sala_reuniones')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (!error) setHistorial(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setCargandoHist(false);
    }
  }, []);

  useEffect(() => {
    if (verHistorial) cargarHistorial();
  }, [verHistorial, cargarHistorial]);

  const elegirFotoOpciones = (idx) => {
    Alert.alert('Foto ' + (idx + 1), 'Selecciona una opción', [
      { text: 'Cámara',   onPress: () => tomarFoto(idx) },
      { text: 'Galería',  onPress: () => elegirFoto(idx) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const elegirFoto = async (idx) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permiso requerido', 'Necesitamos acceso a la galería.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.6, base64: true });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    const nf = [...fotos]; nf[idx] = asset.base64; setFotos(nf);
    const np = [...previews]; np[idx] = asset.uri; setPreviews(np);
  };

  const tomarFoto = async (idx) => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permiso requerido', 'Necesitamos acceso a la cámara.'); return; }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.6, base64: true });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    const nf = [...fotos]; nf[idx] = asset.base64; setFotos(nf);
    const np = [...previews]; np[idx] = asset.uri; setPreviews(np);
  };

  const handleGenerar = async () => {
    if (!tecnico.trim()) { Alert.alert('Falta información', 'Ingresa el nombre del técnico responsable.'); return; }
    setGenerando(true);
    try {
      await generarSalaMeetingPDF({ checklist, tecnico, finca, fecha, observaciones, nombre_atiende: nombre, fotos });
      // Guardar en historial
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from('sala_reuniones').insert({
        tecnico_id: user?.id ?? null,
        tecnico,
        finca,
        fecha,
        nombre_atiende: nombre,
        observaciones,
        checklist,
      });
      Alert.alert('✅ Listo', 'PDF generado y guardado en historial.');
    } catch (e) {
      console.error(e);
      Alert.alert('Error', e.message || 'No se pudo generar el PDF.');
    } finally {
      setGenerando(false);
    }
  };

  const siCount  = reg => reg.checklist ? Object.values(reg.checklist).filter(v => v === true).length : 0;
  const noCount  = reg => reg.checklist ? Object.values(reg.checklist).filter(v => v === false).length : 0;
  const fmtDate  = iso => { try { return new Date(iso).toLocaleDateString('es-CR', { day:'2-digit', month:'short', year:'numeric' }); } catch { return iso; } };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>

      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn}><Ionicons name="grid-outline" size={18} color="#fff" /></TouchableOpacity>
        <Text style={s.headerTitulo} numberOfLines={1}>Sala de Reuniones</Text>
        <TouchableOpacity
          style={[s.histBtn, verHistorial && s.histBtnActivo]}
          onPress={() => setVerHistorial(v => !v)}
          activeOpacity={0.8}
        >
          <Text style={[s.histBtnTxt, verHistorial && s.histBtnTxtActivo]}>
            {verHistorial ? '✏️ Nuevo' : '📋 Historial'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── MODO HISTORIAL ─────────────────────────────────────────────── */}
      {verHistorial ? (
        <View style={{ flex: 1 }}>
          <View style={s.histHeader}>
            <Text style={s.histHeaderTxt}>Informes guardados</Text>
            <TouchableOpacity onPress={cargarHistorial} style={s.refreshBtn} activeOpacity={0.7}>
              <Text style={s.refreshTxt}>{cargandoHist ? '⏳' : '🔄'}</Text>
            </TouchableOpacity>
          </View>
          {cargandoHist && <ActivityIndicator color="#4F46E5" style={{ marginTop: 32 }} />}
          {!cargandoHist && historial.length === 0 && (
            <View style={s.emptyWrap}>
              <Text style={s.emptyIco}>📋</Text>
              <Text style={s.emptyTxt}>No hay informes guardados aún.</Text>
              <Text style={s.emptyDesc}>Genera tu primer informe y aparecerá aquí.</Text>
            </View>
          )}
          <FlatList
            data={historial}
            keyExtractor={i => i.id}
            contentContainerStyle={{ padding: 14, paddingBottom: 30 }}
            renderItem={({ item }) => {
              const abierto = expandido === item.id;
              const si = siCount(item);
              const no = noCount(item);
              return (
                <TouchableOpacity
                  style={s.histCard}
                  onPress={() => setExpandido(abierto ? null : item.id)}
                  activeOpacity={0.85}
                >
                  <View style={s.histCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.histCardFinca} numberOfLines={1}>{item.finca || 'Sin finca'}</Text>
                      <Text style={s.histCardFecha}>{item.fecha || fmtDate(item.created_at)}</Text>
                    </View>
                    <View style={s.histBadges}>
                      <View style={[s.badge, { backgroundColor: '#DCFCE7' }]}><Text style={[s.badgeTxt, { color: '#166534' }]}>✓ {si}</Text></View>
                      <View style={[s.badge, { backgroundColor: '#FEE2E2' }]}><Text style={[s.badgeTxt, { color: '#991B1B' }]}>✗ {no}</Text></View>
                    </View>
                    <Text style={s.histArrow}>{abierto ? '▲' : '▼'}</Text>
                  </View>
                  <Text style={s.histCardTecnico}>👤 {item.tecnico}</Text>
                  {item.nombre_atiende ? <Text style={s.histCardNombre}>Atendió: {item.nombre_atiende}</Text> : null}
                  {abierto && item.checklist && (
                    <View style={s.histDetalle}>
                      {ITEMS.map(it => {
                        const v = item.checklist[it.key];
                        if (v === null || v === undefined) return null;
                        return (
                          <View key={it.key} style={s.histDetalleRow}>
                            <Text style={[s.histDetalleIco, { color: v ? '#16A34A' : '#DC2626' }]}>{v ? '✓' : '✗'}</Text>
                            <Text style={s.histDetalleLbl} numberOfLines={1}>{it.label}</Text>
                          </View>
                        );
                      })}
                      {item.observaciones ? (
                        <View style={s.histObs}>
                          <Text style={s.histObsLabel}>Observaciones:</Text>
                          <Text style={s.histObsTxt}>{item.observaciones}</Text>
                        </View>
                      ) : null}
                    </View>
                  )}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      ) : (
        <>
          {/* ── MODO FORMULARIO ─────────────────────────────────────────────── */}
          <View style={s.tabs}>
            {TABS.map(t => (
              <TouchableOpacity key={t.key} style={[s.tab, seccion === t.key && s.tabActivo]} onPress={() => setSeccion(t.key)} activeOpacity={0.7}>
                <Text style={[s.tabTxt, seccion === t.key && s.tabTxtActivo]} numberOfLines={1}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {seccion === 'datos' && (
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
              <ScrollView style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
                <Text style={s.secTitulo}>Datos Generales</Text>
                <Campo label="Técnico Responsable *" value={tecnico} onChange={setTecnico} placeholder="NOMBRE DEL TÉCNICO" />
                <Campo label="Finca y Nombre de la Sala" value={finca} onChange={setFinca} placeholder="EJ: FINCA CENTRAL - SALA JUNTAS" />
                <CampoFecha label="Fecha" value={fecha} onChange={setFecha} />
                <Campo label="Persona que Atendió la Visita" value={nombre} onChange={setNombre} placeholder="NOMBRE DE QUIEN ATENDIÓ" />
                <Campo label="Observaciones" value={observaciones} onChange={setObservaciones} multiline placeholder="NOTAS ADICIONALES..." />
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
                <FilaCheck key={item.key} num={i + 1} label={item.label} value={checklist[item.key]} onChange={v => setItem(item.key, v)} />
              ))}
            </ScrollView>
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

          <View style={s.footerBar}>
            <TouchableOpacity style={[s.btnGenerar, generando && s.btnGenerandoStyle]} onPress={handleGenerar} disabled={generando} activeOpacity={0.85}>
              {generando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={s.btnGenerarTxt}>📄  Generar PDF</Text>
              }
            </TouchableOpacity>
          </View>
        </>
      )}

    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F6FB' },
  header: { backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  menuIco: { color: '#fff', fontSize: 18 },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginHorizontal: 8 },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E8EDE8', elevation: 2 },
  tab: { flex: 1, paddingVertical: 11, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActivo: { borderBottomColor: '#4F46E5' },
  tabTxt: { fontSize: 11.5, color: '#78909C', fontWeight: '500' },
  tabTxtActivo: { color: '#4F46E5', fontWeight: '700' },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 24 },
  secTitulo: { fontSize: 15, fontWeight: '800', color: '#1a2a1a', marginBottom: 12, marginTop: 4 },
  secDesc: { fontSize: 12.5, color: '#78909C', marginBottom: 14, lineHeight: 18 },
  campo: { marginBottom: 14 },
  campoLabel: { fontSize: 12.5, fontWeight: '600', color: '#455A64', marginBottom: 5 },
  campoInput: { borderWidth: 1.5, borderColor: '#CFD8DC', borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10, fontSize: 14, color: '#263238', backgroundColor: '#fff' },
  checkHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: '#E0E0E0', marginBottom: 4 },
  checkHeaderTxt: { fontSize: 10, fontWeight: '700', color: '#90A4AE', textTransform: 'uppercase', letterSpacing: 0.8 },
  filaCheck: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: '#F4F6FB', gap: 6 },
  filaNum: { width: 20, fontSize: 11, color: '#90A4AE', fontWeight: '600', textAlign: 'right' },
  filaLabel: { flex: 1, fontSize: 13, color: '#37474F', lineHeight: 18 },
  btnSiNo: { width: 38, height: 30, borderRadius: 8, borderWidth: 1.5, borderColor: '#CFD8DC', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFAFA' },
  btnSI: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  btnNO: { backgroundColor: '#EF5350', borderColor: '#EF5350' },
  btnSiNoTxt: { fontSize: 11, fontWeight: '700', color: '#90A4AE' },
  btnSiNoTxtActivo: { color: '#fff' },
  fotoCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, elevation: 1, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
  fotoLabel: { fontSize: 12.5, fontWeight: '700', color: '#455A64', marginBottom: 8 },
  fotoPrev: { width: '100%', height: 180, borderRadius: 10 },
  fotoCambiar: { textAlign: 'center', color: '#78909C', fontSize: 11.5, marginTop: 5 },
  fotoVacia: { height: 120, borderRadius: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: '#B0BEC5', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#F4F6FB' },
  fotoVaciaIco: { fontSize: 32 },
  fotoVaciaTxt: { fontSize: 13, color: '#90A4AE', fontWeight: '500' },
  footerBar: { padding: 12, paddingBottom: Platform.OS === 'ios' ? 16 : 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E8EDE8', elevation: 4 },
  btnGenerar: { backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 15, alignItems: 'center', elevation: 3, shadowColor: '#4F46E5', shadowOpacity: 0.4, shadowOffset: { width: 0, height: 3 }, shadowRadius: 6 },
  btnGenerandoStyle: { backgroundColor: '#9E9E9E', elevation: 0, shadowOpacity: 0 },
  btnGenerarTxt: { color: '#fff', fontSize: 15, fontWeight: 'bold', letterSpacing: 0.3 },
  // Historial
  histBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  histBtnActivo: { backgroundColor: '#fff' },
  histBtnTxt: { color: '#fff', fontSize: 11, fontWeight: '700' },
  histBtnTxtActivo: { color: '#4F46E5' },
  histHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E8EDE8' },
  histHeaderTxt: { fontSize: 14, fontWeight: '700', color: '#1a2a1a' },
  refreshBtn: { padding: 4 },
  refreshTxt: { fontSize: 16 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyIco: { fontSize: 48, marginBottom: 12 },
  emptyTxt: { fontSize: 15, fontWeight: '700', color: '#37474F', textAlign: 'center', marginBottom: 6 },
  emptyDesc: { fontSize: 12.5, color: '#90A4AE', textAlign: 'center' },
  histCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 5, borderLeftWidth: 3, borderLeftColor: '#4F46E5' },
  histCardTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  histCardFinca: { fontSize: 14, fontWeight: '700', color: '#1a2a1a' },
  histCardFecha: { fontSize: 11.5, color: '#78909C', marginTop: 1 },
  histBadges: { flexDirection: 'row', gap: 4 },
  badge: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  badgeTxt: { fontSize: 11, fontWeight: '700' },
  histArrow: { fontSize: 10, color: '#90A4AE' },
  histCardTecnico: { fontSize: 12, color: '#546E7A', marginTop: 2 },
  histCardNombre: { fontSize: 12, color: '#78909C', marginTop: 1 },
  histDetalle: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F4F6FB', gap: 4 },
  histDetalleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  histDetalleIco: { fontSize: 13, fontWeight: '700', width: 16, textAlign: 'center' },
  histDetalleLbl: { flex: 1, fontSize: 12, color: '#455A64' },
  histObs: { marginTop: 8, padding: 8, backgroundColor: '#F4F6FB', borderRadius: 8 },
  histObsLabel: { fontSize: 11, fontWeight: '700', color: '#546E7A', marginBottom: 2 },
  histObsTxt: { fontSize: 12, color: '#37474F' },
});
