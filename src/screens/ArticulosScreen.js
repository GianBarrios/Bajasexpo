import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

const ACCENT = '#D97706';

/* ── Helpers ─────────────────────────────────────────────────────────────────── */
function Seccion({ label }) {
  return (
    <View style={s.seccion}>
      <View style={s.seccionLinea} />
      <Text style={s.seccionLabel}>{label}</Text>
      <View style={s.seccionLinea} />
    </View>
  );
}
function CampoLabel({ label }) {
  return <Text style={s.label}>{label}</Text>;
}
function InfoFila({ label, valor }) {
  if (!valor) return null;
  return (
    <View style={s.infoFila}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoVal}>{valor}</Text>
    </View>
  );
}

/* ── Modal: formulario nuevo / editar artículo ───────────────────────────────── */
const VACIO = { codigo: '', nombre: '', estado: 'Activo' };

function ModalForm({ visible, onClose, registro, onGuardado }) {
  const [form,     setForm]    = useState({ ...VACIO });
  const [guardando, setG]      = useState(false);
  const [error,    setError]   = useState('');
  const esNuevo = !registro?.id;

  useEffect(() => {
    if (!visible) return;
    setForm(registro ? { codigo: registro.codigo || '', nombre: registro.nombre || '', estado: registro.estado || 'Activo' } : { ...VACIO });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.codigo.trim()) { setError('El código es requerido.'); return; }
    if (!form.nombre.trim()) { setError('El nombre del artículo es requerido.'); return; }
    setG(true); setError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const fila = {
        tecnico_id: userData?.user?.id ?? null,
        codigo:     form.codigo.trim(),
        nombre:     form.nombre.trim().toUpperCase(),
        estado:     form.estado,
      };
      const { error: err } = esNuevo
        ? await supabase.from('articulos').insert(fila)
        : await supabase.from('articulos').update(fila).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setG(false); }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={[sh.header, { backgroundColor: ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>📦 {esNuevo ? 'Nuevo Artículo' : 'Editar Artículo'}</Text>
                <Text style={sh.sub}>{esNuevo ? 'Registrar artículo' : registro?.nombre || ''}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            <Seccion label="IDENTIFICACIÓN" />

            <CampoLabel label="🔢 Código" />
            <TextInput
              style={s.input}
              value={form.codigo}
              onChangeText={set('codigo')}
              placeholder="Ej: 001"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
            />

            <CampoLabel label="📝 Nombre del artículo" />
            <TextInput
              style={s.input}
              value={form.nombre}
              onChangeText={v => set('nombre')(v.toUpperCase())}
              placeholder="Ej: MONITOR 24 PULGADAS"
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
            />

            <Seccion label="ESTADO" />

            <View style={s.estadoRow}>
              {['Activo', 'Deshabilitado'].map(est => {
                const activo = form.estado === est;
                const isActivo = est === 'Activo';
                return (
                  <TouchableOpacity
                    key={est}
                    style={[
                      s.estadoBtn,
                      activo && { backgroundColor: isActivo ? '#DCFCE7' : '#FEE2E2', borderColor: isActivo ? '#22C55E' : '#EF4444' },
                    ]}
                    onPress={() => set('estado')(est)}
                    activeOpacity={0.75}
                  >
                    <Text style={[
                      s.estadoBtnTxt,
                      activo && { color: isActivo ? '#166534' : '#991B1B', fontWeight: '800' },
                    ]}>
                      {isActivo ? '✅ Activo' : '🚫 Deshabilitado'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: ACCENT }, guardando && sh.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnGuardarTxt}>💾  {esNuevo ? 'Guardar artículo' : 'Guardar cambios'}</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: ver detalle de artículo ─────────────────────────────────────────── */
function ModalVer({ visible, onClose, registro, onEditar }) {
  if (!registro) return null;
  const activo = registro.estado === 'Activo';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={[sh.header, { backgroundColor: activo ? '#166534' : '#7F1D1D' }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo} numberOfLines={2}>📦 {registro.nombre}</Text>
                <Text style={sh.sub}>{activo ? '✅ Activo' : '🚫 Deshabilitado'}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}>

            <Seccion label="IDENTIFICACIÓN" />
            <InfoFila label="🔢 Código"   valor={registro.codigo} />
            <InfoFila label="📝 Nombre"   valor={registro.nombre} />

            <Seccion label="ESTADO" />
            <InfoFila label="🔖 Estado"   valor={registro.estado} />

          </ScrollView>

          <View style={sh.footer}>
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: ACCENT }]}
              onPress={onEditar} activeOpacity={0.85}>
              <Text style={sh.btnGuardarTxt}>✏️  Editar artículo</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta de artículo ─────────────────────────────────────────────────────── */
function TarjetaArticulo({ item, onPress }) {
  const activo = item.estado === 'Activo';
  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[s.barra, { backgroundColor: activo ? '#22C55E' : '#EF4444' }]} />
      <View style={s.cuerpo}>
        <View style={s.top}>
          <Text style={[s.codigoTag, { color: ACCENT }]}>📦 #{item.codigo}</Text>
          <View style={[s.badge, { backgroundColor: activo ? '#DCFCE7' : '#FEE2E2' }]}>
            <Text style={[s.badgeTxt, { color: activo ? '#166534' : '#991B1B' }]}>
              {activo ? '✅ Activo' : '🚫 Deshabilitado'}
            </Text>
          </View>
        </View>
        <Text style={s.nombreTxt}>{item.nombre}</Text>
      </View>
    </TouchableOpacity>
  );
}

/* ── PANTALLA PRINCIPAL ──────────────────────────────────────────────────────── */
export default function ArticulosScreen({ onMenuPress }) {
  const [lista,      setLista]      = useState([]);
  const [cargando,   setCargando]   = useState(true);
  const [busqueda,   setBusqueda]   = useState('');
  const [modalForm,  setModalForm]  = useState(false);
  const [modalVer,   setModalVer]   = useState(false);
  const [seleccion,  setSeleccion]  = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase
      .from('articulos').select('*').order('nombre', { ascending: true });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = lista.filter(r => {
    const q = busqueda.toLowerCase();
    if (!q) return true;
    return [r.codigo, r.nombre, r.estado].some(v => (v || '').toLowerCase().includes(q));
  });

  const totalActivos       = lista.filter(r => r.estado === 'Activo').length;
  const totalDeshabilitados = lista.filter(r => r.estado === 'Deshabilitado').length;

  function abrirTarjeta(item) {
    setSeleccion(item);
    setModalVer(true);
  }

  function abrirEditar() {
    setModalVer(false);
    setModalForm(true);
  }

  function abrirNuevo() {
    setSeleccion(null);
    setModalForm(true);
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Artículos</Text>
        <TouchableOpacity onPress={abrirNuevo} style={s.fabBtn} activeOpacity={0.85}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* KPIs */}
      <View style={s.kpiRow}>
        <View style={[s.kpi, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
          <Text style={[s.kpiNum, { color: ACCENT }]}>{lista.length}</Text>
          <Text style={s.kpiLabel}>Total</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}>
          <Text style={[s.kpiNum, { color: '#166534' }]}>{totalActivos}</Text>
          <Text style={s.kpiLabel}>Activos</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#FEE2E2', borderColor: '#FECACA' }]}>
          <Text style={[s.kpiNum, { color: '#991B1B' }]}>{totalDeshabilitados}</Text>
          <Text style={s.kpiLabel}>Deshabilitados</Text>
        </View>
      </View>

      {/* Buscador */}
      <View style={s.searchWrap}>
        <Text style={s.searchIco}>🔍</Text>
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Buscar por código, nombre o estado..."
          placeholderTextColor="#94A3B8"
          style={s.searchInput}
        />
        {busqueda ? (
          <TouchableOpacity onPress={() => setBusqueda('')}>
            <Text style={{ color: '#94A3B8', fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Lista */}
      {cargando ? (
        <View style={s.centrado}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      ) : filtrados.length === 0 ? (
        <View style={s.centrado}>
          <Text style={{ fontSize: 40, marginBottom: 12 }}>📦</Text>
          <Text style={s.emptyTxt}>Sin artículos</Text>
          <Text style={s.emptySub}>
            {busqueda ? 'Prueba con otros términos' : 'Toca ＋ para registrar uno'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={item => String(item.id)}
          renderItem={({ item }) => <TarjetaArticulo item={item} onPress={abrirTarjeta} />}
          contentContainerStyle={{ padding: 14, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Modales */}
      <ModalForm
        visible={modalForm}
        onClose={() => setModalForm(false)}
        registro={seleccion}
        onGuardado={() => { setModalForm(false); setSeleccion(null); cargar(); }}
      />
      <ModalVer
        visible={modalVer}
        onClose={() => { setModalVer(false); setSeleccion(null); }}
        registro={seleccion}
        onEditar={abrirEditar}
      />
    </SafeAreaView>
  );
}

/* ── Estilos ─────────────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: '#F8FAFC' },
  header:        { backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn:       { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitulo:  { flex: 1, color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center', marginHorizontal: 8 },
  fabBtn:        { width: 36, height: 36, borderRadius: 10, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },

  kpiRow:        { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:           { flex: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 10, alignItems: 'center' },
  kpiNum:        { fontSize: 22, fontWeight: '900' },
  kpiLabel:      { fontSize: 10, color: '#64748B', marginTop: 2, fontWeight: '600' },

  searchWrap:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginBottom: 4 },
  searchIco:     { fontSize: 16 },
  searchInput:   { flex: 1, fontSize: 14, color: '#1E293B' },

  centrado:      { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt:      { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub:      { fontSize: 13, color: '#94A3B8', marginTop: 4 },

  tarjeta:       { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10, overflow: 'hidden', elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
  barra:         { height: 4 },
  cuerpo:        { padding: 14 },
  top:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  codigoTag:     { fontSize: 11, fontWeight: '700' },
  badge:         { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  badgeTxt:      { fontSize: 10, fontWeight: '700' },
  nombreTxt:     { fontSize: 15, fontWeight: '800', color: '#1E293B' },

  // Form
  label:         { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  input:         { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },

  estadoRow:     { flexDirection: 'row', gap: 10, marginTop: 6 },
  estadoBtn:     { flex: 1, borderRadius: 12, borderWidth: 1.5, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC', paddingVertical: 14, alignItems: 'center' },
  estadoBtnTxt:  { fontSize: 13, color: '#64748B', fontWeight: '600' },

  seccion:       { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea:  { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel:  { fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },

  infoFila:      { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  infoLabel:     { width: 110, fontSize: 12, fontWeight: '700', color: '#64748B' },
  infoVal:       { flex: 1, fontSize: 13, color: '#1E293B', fontWeight: '500' },
});

const sh = StyleSheet.create({
  sheet:         { height: '85%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  header:        { paddingTop: 4, paddingBottom: 16, paddingHorizontal: 16 },
  dragArea:      { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:      { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  titleRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo:        { color: '#fff', fontSize: 17, fontWeight: '800' },
  sub:           { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  closeBtn:      { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  closeTxt:      { color: '#fff', fontSize: 16, fontWeight: '700' },
  body:          { flex: 1, paddingHorizontal: 16 },
  footer:        { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  btnGuardar:    { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnDisabled:   { opacity: 0.5 },
  btnGuardarTxt: { color: '#fff', fontSize: 15, fontWeight: '800' },
  errorTxt:      { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
