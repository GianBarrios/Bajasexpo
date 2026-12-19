import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

const ACCENT = '#6D28D9';

const ESTADOS = ['Activo', 'En mantenimiento', 'Fuera de servicio', 'Baja'];

const VACIO = {
  activo: '', ubicacion: '', serie: '',
  modelo: '', ip: '', modelo_toner: '', empresa: '', estado: 'Activo',
};

/* ── Helpers ─────────────────────────────────────────────────────────────────── */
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

/* ── Modal formulario ────────────────────────────────────────────────────────── */
function ModalForm({ visible, onClose, registro, onGuardado }) {
  const [form,     setForm]   = useState({ ...VACIO });
  const [guardando, setG]     = useState(false);
  const [error,    setError]  = useState('');
  const esNuevo = !registro?.id;

  useEffect(() => {
    if (!visible) return;
    setForm(registro ? { ...VACIO, ...registro } : { ...VACIO });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.empresa.trim() && !form.modelo.trim()) {
      setError('Ingresa al menos el modelo o la empresa.');
      return;
    }
    setG(true); setError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const fila = {
        tecnico_id:   userData?.user?.id ?? null,
        activo:       form.activo.trim()                    || null,
        ubicacion:    form.ubicacion.trim().toUpperCase()   || null,
        serie:        form.serie.trim().toUpperCase()       || null,
        modelo:       form.modelo.trim().toUpperCase()      || null,
        ip:           form.ip.trim()                        || null,
        modelo_toner: form.modelo_toner.trim().toUpperCase()|| null,
        empresa:      form.empresa.trim().toUpperCase()     || null,
        estado:       form.estado                           || 'Activo',
      };
      const { error: err } = esNuevo
        ? await supabase.from('impresoras').insert(fila)
        : await supabase.from('impresoras').update(fila).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setG(false); }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          {/* Header */}
          <View style={[sh.header, { backgroundColor: ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>
                  🖨️  {esNuevo ? 'Nueva impresora' : 'Editar impresora'}
                </Text>
                <Text style={sh.sub}>Registro de inventario</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>

            <Seccion label="IDENTIFICACIÓN" />

            <CampoLabel label="🏷 Activo (opcional)" />
            <TextInput value={form.activo} onChangeText={set('activo')}
              placeholder="Ej: 12345"
              placeholderTextColor="#94A3B8" style={s.input}
              keyboardType="numeric" />

            <CampoLabel label="🏢 Empresa *" />
            <TextInput value={form.empresa} onChangeText={set('empresa')}
              placeholder="Ej: PAHOSA, PRICESMART..."
              placeholderTextColor="#94A3B8" style={s.input}
              autoCapitalize="characters" />

            <Seccion label="EQUIPO" />

            <CampoLabel label="🖨️ Modelo *" />
            <TextInput value={form.modelo} onChangeText={set('modelo')}
              placeholder="Ej: RICOH MP C3004"
              placeholderTextColor="#94A3B8" style={s.input}
              autoCapitalize="characters" />

            <CampoLabel label="🔢 Serie" />
            <TextInput value={form.serie} onChangeText={set('serie')}
              placeholder="Ej: E123456789"
              placeholderTextColor="#94A3B8" style={s.input}
              autoCapitalize="characters" />

            <CampoLabel label="🖨️ Modelo de tóner" />
            <TextInput value={form.modelo_toner} onChangeText={set('modelo_toner')}
              placeholder="Ej: SP C250DN (opcional)"
              placeholderTextColor="#94A3B8" style={s.input}
              autoCapitalize="characters" />

            <Seccion label="UBICACIÓN Y RED" />

            <CampoLabel label="📍 Ubicación" />
            <TextInput value={form.ubicacion} onChangeText={set('ubicacion')}
              placeholder="Ej: SALA DE IMPRESIÓN, PISO 2"
              placeholderTextColor="#94A3B8" style={s.input}
              autoCapitalize="characters" />

            <CampoLabel label="🌐 IP" />
            <TextInput value={form.ip} onChangeText={set('ip')}
              placeholder="Ej: 192.168.1.50"
              placeholderTextColor="#94A3B8" style={s.input}
              keyboardType="decimal-pad" />

            <Seccion label="ESTADO" />
            <CampoLabel label="📊 Estado" />
            <View style={s.chipRow}>
              {ESTADOS.map(e => {
                const activo = form.estado === e;
                return (
                  <TouchableOpacity key={e}
                    style={[s.chip, activo && { backgroundColor: ACCENT, borderColor: ACCENT }]}
                    onPress={() => set('estado')(e)} activeOpacity={0.7}>
                    <Text style={[s.chipTxt, activo && { color: '#fff' }]}>{e}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: ACCENT }, guardando && sh.btnDis]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnTxt}>
                    {esNuevo ? '🖨️  Registrar impresora' : '💾  Guardar cambios'}
                  </Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta ─────────────────────────────────────────────────────────────────── */
function TarjetaImpresora({ item, onPress, onEliminar }) {
  return (
    <TouchableOpacity style={tc.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[tc.barra, { backgroundColor: ACCENT }]} />
      <View style={tc.cuerpo}>
        <View style={tc.top}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flex: 1 }}>
            {item.activo ? (
              <View style={tc.activoBadge}>
                <Text style={tc.activoTxt}>#{item.activo}</Text>
              </View>
            ) : null}
            {item.estado ? (
              <View style={[tc.estadoBadge, item.estado !== 'Activo' && { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
                <Text style={[tc.estadoTxt, item.estado !== 'Activo' && { color: '#92400E' }]}>{item.estado}</Text>
              </View>
            ) : null}
          </View>
          <TouchableOpacity onPress={() => onEliminar(item.id)} style={tc.elimBtn}>
            <Text style={{ fontSize: 15 }}>🗑</Text>
          </TouchableOpacity>
        </View>

        <Text style={tc.modelo}>{item.modelo || '—'}</Text>
        {item.empresa  ? <Text style={tc.meta}>🏢 {item.empresa}</Text>  : null}
        {item.ubicacion? <Text style={tc.meta}>📍 {item.ubicacion}</Text>: null}
        {item.serie    ? <Text style={tc.meta}>🔢 {item.serie}</Text>    : null}
        {item.ip       ? <Text style={tc.meta}>🌐 {item.ip}</Text>       : null}
        {item.modelo_toner ? <Text style={tc.toner}>🖨️ Tóner: {item.modelo_toner}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

/* ── PANTALLA PRINCIPAL ──────────────────────────────────────────────────────── */
export default function ImpressorasScreen({ onMenuPress }) {
  const insets = useSafeAreaInsets();
  const [lista,       setLista]       = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [busqueda,    setBusqueda]    = useState('');
  const [modalForm,   setModalForm]   = useState(false);
  const [editando,    setEditando]    = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('impresoras')
      .select('*').order('created_at', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtradas = lista.filter(r => {
    const q = busqueda.toLowerCase();
    return !q || [r.activo, r.modelo, r.serie, r.ip, r.empresa, r.ubicacion, r.modelo_toner]
      .some(v => (v || '').toLowerCase().includes(q));
  });

  function abrirNuevo() { setEditando(null); setModalForm(true); }
  function abrirEditar(item) { setEditando(item); setModalForm(true); }

  function confirmarEliminar(id) {
    Alert.alert('Eliminar impresora', '¿Estás seguro? Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          await supabase.from('impresoras').delete().eq('id', id);
          cargar();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={s.screen} edges={['top']}>

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Impresoras</Text>
        <TouchableOpacity onPress={abrirNuevo} style={s.fabBtn} activeOpacity={0.85}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* KPI */}
      <View style={s.kpiRow}>
        <View style={[s.kpi, { backgroundColor: '#EDE9FE', borderColor: '#DDD6FE' }]}>
          <Text style={[s.kpiNum, { color: ACCENT }]}>{lista.length}</Text>
          <Text style={s.kpiLabel}>Total</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#EDE9FE', borderColor: '#DDD6FE' }]}>
          <Text style={[s.kpiNum, { color: ACCENT }]}>
            {lista.filter(r => r.ip).length}
          </Text>
          <Text style={s.kpiLabel}>Con IP</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#EDE9FE', borderColor: '#DDD6FE' }]}>
          <Text style={[s.kpiNum, { color: ACCENT }]}>
            {lista.filter(r => r.modelo_toner).length}
          </Text>
          <Text style={s.kpiLabel}>Con tóner</Text>
        </View>
      </View>

      {/* Buscador */}
      <View style={s.searchWrap}>
        <Text style={{ fontSize: 15 }}>🔍</Text>
        <TextInput
          value={busqueda} onChangeText={setBusqueda}
          placeholder="Buscar por modelo, serie, IP, empresa..."
          placeholderTextColor="#94A3B8" style={s.searchInput}
        />
        {busqueda ? (
          <TouchableOpacity onPress={() => setBusqueda('')}>
            <Text style={{ color: '#94A3B8', fontSize: 15 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Lista */}
      {cargando ? (
        <View style={s.centrado}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      ) : filtradas.length === 0 ? (
        <View style={s.centrado}>
          <Text style={{ fontSize: 44, marginBottom: 12 }}>🖨️</Text>
          <Text style={s.emptyTxt}>Sin impresoras</Text>
          <Text style={s.emptySub}>
            {busqueda ? 'Prueba con otra búsqueda' : 'Toca ＋ para registrar una'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtradas}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TarjetaImpresora item={item} onPress={abrirEditar} onEliminar={confirmarEliminar} />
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

/* ── Estilos pantalla ────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:       { flex: 1, backgroundColor: '#F8FAFC' },
  header:       { backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center', marginHorizontal: 8 },
  fabBtn:       { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },

  kpiRow:   { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:      { flex: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 10, alignItems: 'center' },
  kpiNum:   { fontSize: 22, fontWeight: '900' },
  kpiLabel: { fontSize: 10, color: '#64748B', marginTop: 2, fontWeight: '600' },

  searchWrap:  { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginBottom: 4 },
  searchInput: { flex: 1, fontSize: 14, color: '#1E293B' },

  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt: { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 13, color: '#94A3B8', marginTop: 4, textAlign: 'center' },

  // Form inputs
  input:        { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },
  campoLabel:   { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  seccion:      { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },
  chipRow:      { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  chip:         { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  chipTxt:      { fontSize: 13, fontWeight: '700', color: '#475569' },
});

/* ── Estilos tarjeta ─────────────────────────────────────────────────────────── */
const tc = StyleSheet.create({
  tarjeta:    { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6 },
  barra:      { width: 4 },
  cuerpo:     { flex: 1, padding: 13 },
  top:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  activoBadge:{ backgroundColor: '#EDE9FE', borderRadius: 20, borderWidth: 1, borderColor: '#DDD6FE', paddingHorizontal: 10, paddingVertical: 3 },
  activoTxt:  { fontSize: 11, fontWeight: '800', color: ACCENT },
  estadoBadge:{ backgroundColor: '#D1FAE5', borderRadius: 20, borderWidth: 1, borderColor: '#A7F3D0', paddingHorizontal: 10, paddingVertical: 3 },
  estadoTxt:  { fontSize: 11, fontWeight: '700', color: '#065F46' },
  elimBtn:    { width: 32, height: 32, borderRadius: 8, backgroundColor: '#FFF1F1', alignItems: 'center', justifyContent: 'center' },
  modelo:     { fontSize: 15, fontWeight: '700', color: '#1E293B', marginBottom: 5 },
  meta:       { fontSize: 12, color: '#64748B', marginBottom: 2 },
  toner:      { fontSize: 11, color: '#94A3B8', marginTop: 4 },
});

/* ── Estilos sheet formulario ────────────────────────────────────────────────── */
const sh = StyleSheet.create({
  sheet:      { height: '85%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  header:     { paddingTop: 4, paddingBottom: 16, paddingHorizontal: 16 },
  dragArea:   { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:   { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  titleRow:   { flexDirection: 'row', alignItems: 'center' },
  titulo:     { color: '#fff', fontSize: 17, fontWeight: '800' },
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
