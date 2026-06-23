import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Modal, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';

const ACCENT  = '#D97706';
const ACCENT2 = '#FEF3C7';

const ESTADOS_ARTICULO = ['Disponible', 'Asignado', 'En reparación', 'Dañado', 'Dado de baja'];

const VACIO = { codigo: '', nombre: '', estado: 'Disponible' };

/* ── Modal formulario ────────────────────────────────────────────────────────── */
function ModalForm({ visible, onClose, registro, onGuardado }) {
  const [form,     setForm]    = useState({ ...VACIO });
  const [guardando, setG]      = useState(false);
  const [error,    setError]   = useState('');
  const esNuevo = !registro?.id;

  useEffect(() => {
    if (!visible) return;
    setForm(registro ? { ...VACIO, ...registro } : { ...VACIO });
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
        estado:     form.estado || 'Disponible',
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
          {/* Header */}
          <View style={[sh.header, { backgroundColor: ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>📦 {esNuevo ? 'Nuevo Artículo' : 'Editar Artículo'}</Text>
                <Text style={sh.sub}>{esNuevo ? 'Registrar artículo' : `Editando: ${registro?.nombre || ''}`}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>

            {/* Código */}
            <View style={sh.campo}>
              <Text style={sh.campoLabel}>🔢 Código</Text>
              <TextInput
                style={sh.input}
                value={form.codigo}
                onChangeText={set('codigo')}
                placeholder="Ej: ART-001"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
              />
            </View>

            {/* Nombre */}
            <View style={sh.campo}>
              <Text style={sh.campoLabel}>📝 Nombre del artículo</Text>
              <TextInput
                style={sh.input}
                value={form.nombre}
                onChangeText={v => set('nombre')(v.toUpperCase())}
                placeholder="Ej: MONITOR 24 PULGADAS"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
              />
            </View>

            {/* Estado */}
            <View style={sh.campo}>
              <Text style={sh.campoLabel}>🔖 Estado</Text>
              <View style={sh.estadoGrid}>
                {ESTADOS_ARTICULO.map(est => (
                  <TouchableOpacity
                    key={est}
                    style={[sh.estadoBtn, form.estado === est && { backgroundColor: ACCENT, borderColor: ACCENT }]}
                    onPress={() => set('estado')(est)}
                    activeOpacity={0.75}
                  >
                    <Text style={[sh.estadoBtnTxt, form.estado === est && { color: '#fff', fontWeight: '700' }]}>
                      {est}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
          </ScrollView>

          <View style={sh.footer}>
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: ACCENT }, guardando && sh.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnGuardarTxt}>💾 {esNuevo ? 'Guardar artículo' : 'Guardar cambios'}</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta de artículo ─────────────────────────────────────────────────────── */
const ESTADO_COLOR = {
  'Disponible':    { bg: '#ECFDF5', txt: '#065F46', borde: '#6EE7B7' },
  'Asignado':      { bg: '#EFF6FF', txt: '#1E40AF', borde: '#93C5FD' },
  'En reparación': { bg: '#FFFBEB', txt: '#92400E', borde: '#FCD34D' },
  'Dañado':        { bg: '#FFF1F2', txt: '#9F1239', borde: '#FDA4AF' },
  'Dado de baja':  { bg: '#F8FAFC', txt: '#475569', borde: '#CBD5E1' },
};

function TarjetaArticulo({ item, onPress }) {
  const ec = ESTADO_COLOR[item.estado] || ESTADO_COLOR['Disponible'];
  return (
    <TouchableOpacity style={s.tarjeta} onPress={onPress} activeOpacity={0.75}>
      <View style={[s.tarjetaBarra, { backgroundColor: ACCENT }]} />
      <View style={{ flex: 1, paddingLeft: 12 }}>
        <View style={s.tarjetaTop}>
          <Text style={s.tarjetaCodigo}>#{item.codigo}</Text>
          <View style={[s.estadoBadge, { backgroundColor: ec.bg, borderColor: ec.borde }]}>
            <Text style={[s.estadoBadgeTxt, { color: ec.txt }]}>{item.estado}</Text>
          </View>
        </View>
        <Text style={s.tarjetaNombre} numberOfLines={2}>{item.nombre}</Text>
      </View>
    </TouchableOpacity>
  );
}

/* ── Pantalla principal ──────────────────────────────────────────────────────── */
export default function ArticulosScreen({ onMenuPress }) {
  const [articulos,   setArticulos]  = useState([]);
  const [cargando,    setCargando]   = useState(true);
  const [busqueda,    setBusqueda]   = useState('');
  const [modalForm,   setModalForm]  = useState(false);
  const [seleccion,   setSeleccion]  = useState(null);
  const [filtroEstado, setFiltro]    = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase
      .from('articulos')
      .select('*')
      .order('nombre', { ascending: true });
    setArticulos(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = articulos.filter(a => {
    const q = busqueda.toLowerCase();
    const matchQ = !q || a.nombre?.toLowerCase().includes(q) || a.codigo?.toLowerCase().includes(q);
    const matchE = !filtroEstado || a.estado === filtroEstado;
    return matchQ && matchE;
  });

  function abrirNuevo() { setSeleccion(null); setModalForm(true); }
  function abrirEditar(item) { setSeleccion(item); setModalForm(true); }

  function confirmarEliminar(item) {
    Alert.alert(
      'Eliminar artículo',
      `¿Eliminar "${item.nombre}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive',
          onPress: async () => {
            await supabase.from('articulos').delete().eq('id', item.id);
            cargar();
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={s.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn}>
          <View style={s.menuBtnInner}><Text style={s.menuIco}>☰</Text></View>
        </TouchableOpacity>
        <Text style={s.headerTitle}>📦 Artículos</Text>
        <TouchableOpacity onPress={abrirNuevo} style={s.addBtn} activeOpacity={0.8}>
          <Text style={s.addBtnTxt}>+ Nuevo</Text>
        </TouchableOpacity>
      </View>

      {/* Buscador */}
      <View style={s.searchWrap}>
        <TextInput
          style={s.searchInput}
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Buscar por nombre o código..."
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
        />
        {busqueda.length > 0 && (
          <TouchableOpacity onPress={() => setBusqueda('')} style={s.searchClear}>
            <Text style={s.searchClearTxt}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filtro por estado */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={s.filtroScroll} contentContainerStyle={s.filtroContent}>
        {['', ...ESTADOS_ARTICULO].map(est => (
          <TouchableOpacity
            key={est || 'todos'}
            style={[s.filtroChip, filtroEstado === est && s.filtroChipActivo]}
            onPress={() => setFiltro(est)}
            activeOpacity={0.7}
          >
            <Text style={[s.filtroChipTxt, filtroEstado === est && s.filtroChipTxtActivo]}>
              {est || 'Todos'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Contador */}
      <View style={s.contadorRow}>
        <Text style={s.contadorTxt}>
          {filtrados.length} artículo{filtrados.length !== 1 ? 's' : ''}
          {filtroEstado ? ` · ${filtroEstado}` : ''}
        </Text>
      </View>

      {/* Lista */}
      {cargando ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={ACCENT} />
          <Text style={s.loadingTxt}>Cargando artículos...</Text>
        </View>
      ) : filtrados.length === 0 ? (
        <View style={s.emptyWrap}>
          <Text style={s.emptyIco}>📦</Text>
          <Text style={s.emptyTxt}>
            {busqueda || filtroEstado ? 'Sin resultados' : 'Sin artículos registrados'}
          </Text>
          {!busqueda && !filtroEstado && (
            <TouchableOpacity style={[s.emptyBtn, { backgroundColor: ACCENT }]} onPress={abrirNuevo}>
              <Text style={s.emptyBtnTxt}>+ Agregar primer artículo</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={item => String(item.id)}
          renderItem={({ item }) => (
            <TarjetaArticulo
              item={item}
              onPress={() => abrirEditar(item)}
            />
          )}
          contentContainerStyle={s.lista}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        />
      )}

      <ModalForm
        visible={modalForm}
        onClose={() => setModalForm(false)}
        registro={seleccion}
        onGuardado={() => { setModalForm(false); cargar(); }}
      />
    </SafeAreaView>
  );
}

/* ── Estilos ─────────────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },

  header: {
    backgroundColor: '#0d2818',
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12,
  },
  menuBtn: {},
  menuBtnInner: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  menuIco:     { color: '#fff', fontSize: 18 },
  headerTitle: { flex: 1, color: '#fff', fontSize: 16, fontWeight: 'bold', textAlign: 'center' },
  addBtn: {
    backgroundColor: ACCENT, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  addBtnTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },

  searchWrap: {
    marginHorizontal: 14, marginTop: 14,
    position: 'relative',
  },
  searchInput: {
    backgroundColor: '#fff', borderRadius: 12,
    borderWidth: 1.5, borderColor: '#E2E8F0',
    paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 14, color: '#1e293b',
  },
  searchClear: { position: 'absolute', right: 12, top: 11 },
  searchClearTxt: { fontSize: 14, color: '#94A3B8' },

  filtroScroll:   { marginTop: 10 },
  filtroContent:  { paddingHorizontal: 14, gap: 8 },
  filtroChip: {
    borderRadius: 20, borderWidth: 1.5, borderColor: '#E2E8F0',
    backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 6,
  },
  filtroChipActivo: { backgroundColor: ACCENT, borderColor: ACCENT },
  filtroChipTxt:    { fontSize: 12, fontWeight: '600', color: '#64748B' },
  filtroChipTxtActivo: { color: '#fff' },

  contadorRow: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  contadorTxt: { fontSize: 12, color: '#94A3B8', fontWeight: '500' },

  lista: { paddingHorizontal: 14, paddingBottom: 20, paddingTop: 4 },

  tarjeta: {
    backgroundColor: '#fff', borderRadius: 14,
    flexDirection: 'row', alignItems: 'stretch',
    elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 }, shadowRadius: 5,
    overflow: 'hidden',
  },
  tarjetaBarra: { width: 4 },
  tarjetaTop:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  tarjetaCodigo:{ fontSize: 11, fontWeight: '700', color: '#94A3B8' },
  tarjetaNombre:{ fontSize: 14, fontWeight: '700', color: '#1e293b', paddingVertical: 10, paddingRight: 10 },

  estadoBadge: {
    borderRadius: 20, borderWidth: 1,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  estadoBadgeTxt: { fontSize: 10, fontWeight: '700' },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingTxt:  { fontSize: 14, color: '#64748B' },

  emptyWrap:   { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  emptyIco:    { fontSize: 52, marginBottom: 12 },
  emptyTxt:    { fontSize: 16, fontWeight: '700', color: '#64748B', textAlign: 'center', marginBottom: 20 },
  emptyBtn:    { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
  emptyBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
});

const sh = StyleSheet.create({
  sheet: { height: '85%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', flex: 1 },
  header: { paddingBottom: 14 },
  dragArea:  { alignItems: 'center', paddingTop: 10, paddingBottom: 4 },
  dragPill:  { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.4)' },
  titleRow:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6 },
  titulo:    { fontSize: 17, fontWeight: '800', color: '#fff' },
  sub:       { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  closeBtn:  { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  closeTxt:  { color: '#fff', fontSize: 14, fontWeight: '700' },

  body:      { flex: 1, paddingHorizontal: 16, paddingTop: 16 },
  campo:     { marginBottom: 16 },
  campoLabel:{ fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  input: {
    backgroundColor: '#F8FAFC', borderRadius: 12,
    borderWidth: 1.5, borderColor: '#E2E8F0',
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#1e293b',
  },

  estadoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  estadoBtn: {
    borderRadius: 20, borderWidth: 1.5, borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC', paddingHorizontal: 14, paddingVertical: 8,
  },
  estadoBtnTxt: { fontSize: 13, color: '#64748B', fontWeight: '600' },

  errorTxt: { fontSize: 13, color: '#EF4444', textAlign: 'center', marginTop: 8 },

  footer: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  btnGuardar: {
    borderRadius: 14, paddingVertical: 15,
    alignItems: 'center', justifyContent: 'center',
  },
  btnDisabled: { opacity: 0.5 },
  btnGuardarTxt: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
