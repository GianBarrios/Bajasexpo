import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import {
  obtenerControlDesechos, guardarControlDesechos, actualizarControlDesechos,
  eliminarControlDesechos,
} from '../services/ControlDesechosService';
import { generarControlDesechosExcel, compartirExcelControlDesechos } from '../services/ExcelControlDesechosService';
import { CONTROL_DESECHOS_MAX_REGISTROS, registroVacio } from '../constants/controlDesechosConstantes';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

const ACCENT = '#0D9488';

const VACIO = {
  empresa: '', area: '', observaciones: '', responsable: '', reviso: '',
  registros: [registroVacio()],
};

/* ── Helpers visuales ────────────────────────────────────────────────────── */
function CampoLabel({ label }) {
  return <Text style={s.campoLabel}>{label}</Text>;
}
function Seccion({ label }) {
  return (
    <View style={s.seccion}>
      <View style={s.seccionLinea} />
      <Text style={s.seccionLabel}>{label}</Text>
      <View style={s.seccionLinea} />
    </View>
  );
}

/* ── Fila de registro ─────────────────────────────────────────────────────── */
function FilaRegistro({ item, index, onChange, onEliminar, permiteEliminar }) {
  const set = (campo) => (val) => onChange(index, { ...item, [campo]: val });
  return (
    <View style={s.filaRegistro}>
      <View style={s.filaRegistroHeader}>
        <Text style={s.filaRegistroTitulo}>Registro {index + 1}</Text>
        {permiteEliminar && (
          <TouchableOpacity onPress={() => onEliminar(index)} style={s.filaRegistroElim}>
            <Text style={{ fontSize: 14 }}>🗑</Text>
          </TouchableOpacity>
        )}
      </View>

      <CampoLabel label="📅 Fecha (AAAA-MM-DD)" />
      <TextInput value={item.fecha} onChangeText={set('fecha')}
        placeholderTextColor="#94A3B8" style={s.input} />

      <CampoLabel label="Descripción" />
      <TextInput value={item.descripcion} onChangeText={set('descripcion')}
        placeholder="Ej: Desechos de oficina"
        placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="sentences" />

      <CampoLabel label="Kilogramos por tipo" />
      <View style={s.gridKg}>
        {[
          ['organico', 'Orgánico'], ['papelCarton', 'Papel y Cartón'], ['plastico', 'Plástico'],
          ['metal', 'Metal'], ['vidrio', 'Vidrio'], ['inorganico', 'Inorgánico no reciclable'],
        ].map(([campo, label]) => (
          <View key={campo} style={s.kgItem}>
            <Text style={s.kgLabel}>{label}</Text>
            <TextInput value={item[campo]} onChangeText={set(campo)}
              placeholder="0" placeholderTextColor="#94A3B8" style={s.inputKg} keyboardType="numeric" />
          </View>
        ))}
      </View>

      <CampoLabel label="Tipo de manejo" />
      <TextInput value={item.tipoManejo} onChangeText={set('tipoManejo')}
        placeholder="Ej: Recolección municipal"
        placeholderTextColor="#94A3B8" style={s.input} />

      <CampoLabel label="Disposición final" />
      <TextInput value={item.disposicionFinal} onChangeText={set('disposicionFinal')}
        placeholder="Ej: Relleno sanitario"
        placeholderTextColor="#94A3B8" style={s.input} />
    </View>
  );
}

/* ── Modal formulario ────────────────────────────────────────────────────── */
function ModalForm({ visible, onClose, registro, onGuardado }) {
  const [form,      setForm]  = useState({ ...VACIO });
  const [guardando, setG]     = useState(false);
  const [error,     setError] = useState('');
  const esNuevo = !registro?.id;

  useEffect(() => {
    if (!visible) return;
    setForm(registro
      ? { ...VACIO, ...registro, registros: registro.registros?.length ? registro.registros : [registroVacio()] }
      : { ...VACIO, registros: [registroVacio()] });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function cambiarRegistro(index, nuevo) {
    setForm(f => {
      const registros = [...f.registros];
      registros[index] = nuevo;
      return { ...f, registros };
    });
  }

  function agregarRegistro() {
    if (form.registros.length >= CONTROL_DESECHOS_MAX_REGISTROS) {
      Alert.alert('Límite alcanzado', `La ficha admite hasta ${CONTROL_DESECHOS_MAX_REGISTROS} registros.`);
      return;
    }
    setForm(f => ({ ...f, registros: [...f.registros, registroVacio()] }));
  }

  function eliminarRegistro(index) {
    setForm(f => ({ ...f, registros: f.registros.filter((_, i) => i !== index) }));
  }

  async function guardar() {
    if (!form.empresa.trim()) {
      setError('La empresa es obligatoria.');
      return;
    }
    const registrosValidos = form.registros.filter(r =>
      r.descripcion?.trim() || r.organico || r.papelCarton || r.plastico || r.metal || r.vidrio || r.inorganico
    );
    if (registrosValidos.length === 0) {
      setError('Agrega al menos un registro con descripción o cantidad.');
      return;
    }

    setG(true); setError('');
    try {
      const datos = { ...form, registros: registrosValidos };
      if (esNuevo) {
        await guardarControlDesechos(datos);
      } else {
        await actualizarControlDesechos(registro.id, datos);
      }
      onGuardado();
    } catch (e) {
      setError(e.message);
    } finally {
      setG(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={[sh.header, { backgroundColor: ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>
                  🗑️  {esNuevo ? 'Nueva Ficha de Desechos' : 'Editar Ficha de Desechos'}
                </Text>
                <Text style={sh.sub}>Control de Desechos Ordinarios</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>

            <Seccion label="DATOS GENERALES" />
            <CampoLabel label="🏢 Empresa *" />
            <TextInput value={form.empresa} onChangeText={set('empresa')}
              placeholder="Ej: Agroservicios el Triunfo"
              placeholderTextColor="#94A3B8" style={s.input} />

            <CampoLabel label="📍 Área" />
            <TextInput value={form.area} onChangeText={set('area')}
              placeholder="Ej: Informática"
              placeholderTextColor="#94A3B8" style={s.input} />

            <Seccion label={`REGISTROS (${form.registros.length}/${CONTROL_DESECHOS_MAX_REGISTROS})`} />
            {form.registros.map((r, i) => (
              <FilaRegistro
                key={i} item={r} index={i}
                onChange={cambiarRegistro} onEliminar={eliminarRegistro}
                permiteEliminar={form.registros.length > 1}
              />
            ))}
            <TouchableOpacity style={s.btnAgregar} onPress={agregarRegistro}>
              <Text style={s.btnAgregarTxt}>＋ Agregar registro</Text>
            </TouchableOpacity>

            <Seccion label="OBSERVACIONES" />
            <TextInput value={form.observaciones} onChangeText={set('observaciones')}
              placeholderTextColor="#94A3B8" style={[s.input, s.multiline]}
              multiline numberOfLines={3} textAlignVertical="top" />

            <Seccion label="FIRMAS" />
            <CampoLabel label="✍️ Responsable" />
            <TextInput value={form.responsable} onChangeText={set('responsable')}
              placeholderTextColor="#94A3B8" style={s.input} />
            <CampoLabel label="✍️ Revisó" />
            <TextInput value={form.reviso} onChangeText={set('reviso')}
              placeholderTextColor="#94A3B8" style={s.input} />

          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: ACCENT }, guardando && sh.btnDis]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnTxt}>
                    {esNuevo ? '🗑️  Guardar Ficha' : '💾  Guardar cambios'}
                  </Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta ─────────────────────────────────────────────────────────────── */
function TarjetaFicha({ item, onPress, onEliminar, onCompartir, compartiendo }) {
  return (
    <TouchableOpacity style={tc.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[tc.barra, { backgroundColor: ACCENT }]} />
      <View style={tc.cuerpo}>
        <View style={tc.top}>
          <Text style={tc.empresa} numberOfLines={1}>{item.empresa || '—'}</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity onPress={() => onCompartir(item)} style={tc.accionBtn} disabled={compartiendo}>
              {compartiendo ? <ActivityIndicator size="small" color={ACCENT} /> : <Text style={{ fontSize: 15 }}>📄</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onEliminar(item.id)} style={tc.elimBtn}>
              <Text style={{ fontSize: 15 }}>🗑</Text>
            </TouchableOpacity>
          </View>
        </View>
        {item.area ? <Text style={tc.meta}>📍 {item.area}</Text> : null}
        <Text style={tc.meta}>📦 {item.registros?.length || 0} registro(s)</Text>
        {item._offline ? <Text style={[tc.meta, { color: '#B45309' }]}>📴 Sin conexión</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

/* ── PANTALLA PRINCIPAL ──────────────────────────────────────────────────── */
export default function ControlDesechosScreen({ onMenuPress }) {
  const insets = useSafeAreaInsets();
  const [lista,        setLista]        = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [modalForm,    setModalForm]    = useState(false);
  const [editando,     setEditando]     = useState(null);
  const [compartiendoId, setCompartiendoId] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const data = await obtenerControlDesechos();
      setLista(data);
    } catch (e) {
      Alert.alert('Error', `No se pudo cargar el listado:\n${e.message}`);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtradas = lista.filter(f => {
    const q = busqueda.toLowerCase();
    return !q || [
      f.empresa, f.area, ...(f.registros || []).map(r => r.descripcion),
    ].some(v => (v || '').toLowerCase().includes(q));
  });

  function abrirNuevo()      { setEditando(null); setModalForm(true); }
  function abrirEditar(item) { setEditando(item); setModalForm(true); }

  function confirmarEliminar(id) {
    Alert.alert('Eliminar ficha', '¿Estás seguro? Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          try {
            await eliminarControlDesechos(id);
            cargar();
          } catch (e) {
            Alert.alert('Error', e.message);
          }
        },
      },
    ]);
  }

  async function compartir(item) {
    setCompartiendoId(item.id);
    try {
      const path = await generarControlDesechosExcel(item);
      await compartirExcelControlDesechos(path);
    } catch (e) {
      Alert.alert('Error', `No se pudo generar el Excel:\n${e.message}`);
    } finally {
      setCompartiendoId(null);
    }
  }

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={s.headerTitulo} numberOfLines={1} adjustsFontSizeToFit>Control de Desechos Ordinarios</Text>
        <TouchableOpacity onPress={abrirNuevo} style={s.fabBtn} activeOpacity={0.85}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>＋</Text>
        </TouchableOpacity>
      </View>

      <View style={s.searchWrap}>
        <Text style={{ fontSize: 15 }}>🔍</Text>
        <TextInput
          value={busqueda} onChangeText={setBusqueda}
          placeholder="Buscar por empresa, área, descripción..."
          placeholderTextColor="#94A3B8" style={s.searchInput}
        />
        {busqueda ? (
          <TouchableOpacity onPress={() => setBusqueda('')}>
            <Text style={{ color: '#94A3B8', fontSize: 15 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {cargando ? (
        <View style={s.centrado}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      ) : filtradas.length === 0 ? (
        <View style={s.centrado}>
          <Text style={{ fontSize: 44, marginBottom: 12 }}>🗑️</Text>
          <Text style={s.emptyTxt}>Sin fichas de desechos</Text>
          <Text style={s.emptySub}>
            {busqueda ? 'Prueba con otra búsqueda' : 'Toca ＋ para registrar una ficha'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtradas}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TarjetaFicha
              item={item} onPress={abrirEditar} onEliminar={confirmarEliminar}
              onCompartir={compartir} compartiendo={compartiendoId === item.id}
            />
          )}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 20 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          showsVerticalScrollIndicator={false}
        />
      )}

      <ModalForm
        visible={modalForm}
        onClose={() => { setModalForm(false); setEditando(null); }}
        registro={editando}
        onGuardado={() => { setModalForm(false); setEditando(null); cargar(); }}
      />
    </SafeAreaView>
  );
}

/* ── Estilos pantalla ────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:       { flex: 1, backgroundColor: '#F8FAFC' },
  header:       { backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 16, fontWeight: '800', textAlign: 'center', marginHorizontal: 8 },
  fabBtn:       { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },

  searchWrap:  { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, marginTop: 12, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginBottom: 4 },
  searchInput: { flex: 1, fontSize: 14, color: '#1E293B' },

  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt: { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 13, color: '#94A3B8', marginTop: 4, textAlign: 'center' },

  input:        { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },
  multiline:    { minHeight: 80 },
  campoLabel:   { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  seccion:      { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },

  filaRegistro:        { backgroundColor: '#F8FAFC', borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', padding: 12, marginBottom: 12 },
  filaRegistroHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  filaRegistroTitulo:  { fontSize: 12, fontWeight: '800', color: ACCENT, textTransform: 'uppercase', letterSpacing: 0.5 },
  filaRegistroElim:    { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FFF1F1', alignItems: 'center', justifyContent: 'center' },

  gridKg:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  kgItem:   { width: '31%' },
  kgLabel:  { fontSize: 10, color: '#64748B', marginBottom: 3 },
  inputKg:  { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 8, fontSize: 13, color: '#1E293B', textAlign: 'center' },

  btnAgregar:    { borderWidth: 1.5, borderColor: ACCENT, borderStyle: 'dashed', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginBottom: 10 },
  btnAgregarTxt: { color: ACCENT, fontWeight: '800', fontSize: 13 },
});

/* ── Estilos tarjeta ─────────────────────────────────────────────────────── */
const tc = StyleSheet.create({
  tarjeta:    { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6 },
  barra:      { width: 4 },
  cuerpo:     { flex: 1, padding: 13 },
  top:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 },
  empresa:    { fontSize: 15, fontWeight: '700', color: '#1E293B', flex: 1 },
  accionBtn:  { width: 32, height: 32, borderRadius: 8, backgroundColor: '#F0FDFA', alignItems: 'center', justifyContent: 'center' },
  elimBtn:    { width: 32, height: 32, borderRadius: 8, backgroundColor: '#FFF1F1', alignItems: 'center', justifyContent: 'center' },
  meta:       { fontSize: 12, color: '#64748B', marginBottom: 2 },
});

/* ── Estilos sheet formulario ────────────────────────────────────────────── */
const sh = StyleSheet.create({
  sheet:      { height: '90%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  header:     { paddingTop: 4, paddingBottom: 16, paddingHorizontal: 16 },
  dragArea:   { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:   { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  titleRow:   { flexDirection: 'row', alignItems: 'center' },
  titulo:     { color: '#fff', fontSize: 16, fontWeight: '800' },
  sub:        { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  closeBtn:   { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  closeTxt:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  body:       { flex: 1, paddingHorizontal: 16 },
  footer:     { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  btnGuardar: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnDis:     { opacity: 0.5 },
  btnTxt:     { color: '#fff', fontSize: 15, fontWeight: '800' },
  errorTxt:   { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
