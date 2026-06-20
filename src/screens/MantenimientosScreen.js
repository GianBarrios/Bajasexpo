/**
 * MantenimientosScreen.js
 * Registro de mantenimientos por categoría.
 * Tipos: Computadoras, Aires, Ricoh, Canella
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Modal, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';

/* ── Tipos de mantenimiento ──────────────────────────────────────────────────── */
const TIPOS_MANT = [
  { key: 'Computadoras', emoji: '💻', color: '#1D4ED8', bg: '#EFF6FF', borde: '#BFDBFE' },
  { key: 'Aires',        emoji: '❄️',  color: '#0891B2', bg: '#ECFEFF', borde: '#A5F3FC' },
  { key: 'Ricoh',        emoji: '🖨️',  color: '#7C3AED', bg: '#F5F3FF', borde: '#DDD6FE' },
  { key: 'Canella',      emoji: '🔧',  color: '#EA580C', bg: '#FFF7ED', borde: '#FED7AA' },
];

const ESTADOS_MANT = ['Pendiente', 'En proceso', 'Completado'];

const COLOR_ESTADO = {
  'Pendiente':  { bg: '#FEF3C7', txt: '#92400E', borde: '#FDE68A' },
  'En proceso': { bg: '#DBEAFE', txt: '#1D4ED8', borde: '#BFDBFE' },
  'Completado': { bg: '#D1FAE5', txt: '#065F46', borde: '#A7F3D0' },
};

function tipoInfo(key) {
  return TIPOS_MANT.find(t => t.key === key) || TIPOS_MANT[0];
}

/* ── Helpers ─────────────────────────────────────────────────────────────────── */
function fechaHoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' });
}

/* ── Modal: selector de tipo ─────────────────────────────────────────────────── */
function ModalSelectorTipo({ visible, onClose, onSeleccionar }) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <TouchableOpacity style={sel.overlay} activeOpacity={1} onPress={onClose}>
        <View style={sel.sheet} onStartShouldSetResponder={() => true}>
          <View style={sel.dragArea}><View style={sel.dragPill} /></View>
          <Text style={sel.titulo}>¿Tipo de mantenimiento?</Text>
          <Text style={sel.sub}>Selecciona la categoría a registrar</Text>

          <View style={sel.grid}>
            {TIPOS_MANT.map(tipo => (
              <TouchableOpacity
                key={tipo.key}
                style={[sel.tipoBtn, { backgroundColor: tipo.bg, borderColor: tipo.borde }]}
                onPress={() => onSeleccionar(tipo.key)}
                activeOpacity={0.75}>
                <Text style={sel.tipoEmoji}>{tipo.emoji}</Text>
                <Text style={[sel.tipoLabel, { color: tipo.color }]}>{tipo.key}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={sel.cancelBtn} onPress={onClose}>
            <Text style={sel.cancelTxt}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

/* ── Modal: formulario de mantenimiento ──────────────────────────────────────── */
const VACIO_FORM = {
  fecha: '', equipo: '', tecnico_asignado: '',
  descripcion: '', estado: 'Pendiente', observaciones: '',
};

function ModalForm({ visible, onClose, tipoKey, registro, onGuardado }) {
  const [form,     setForm]   = useState({ ...VACIO_FORM });
  const [guardando, setG]     = useState(false);
  const [error,    setError]  = useState('');

  const esNuevo = !registro?.id;
  const tipo    = tipoInfo(tipoKey || registro?.tipo || 'Computadoras');

  useEffect(() => {
    if (!visible) return;
    if (registro) setForm({ ...VACIO_FORM, ...registro });
    else          setForm({ ...VACIO_FORM, fecha: fechaHoy() });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.descripcion.trim()) { setError('La descripción es obligatoria.'); return; }
    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id:       session?.user?.id ?? null,
        fecha:            form.fecha            || null,
        tipo:             tipo.key,
        equipo:           form.equipo.trim()           || null,
        descripcion:      form.descripcion.trim(),
        tecnico_asignado: form.tecnico_asignado.trim() || null,
        estado:           form.estado,
        observaciones:    form.observaciones.trim()    || null,
      };
      const { error: err } = esNuevo
        ? await supabase.from('mantenimientos').insert(fila)
        : await supabase.from('mantenimientos').update(fila).eq('id', registro.id);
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
          <View style={[sh.header, { backgroundColor: tipo.color }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>
                  {tipo.emoji}  {esNuevo ? `Nuevo — ${tipo.key}` : `Editar — ${tipo.key}`}
                </Text>
                <Text style={sh.sub}>Registro de mantenimiento técnico</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            {/* INFORMACIÓN GENERAL */}
            <Seccion label="INFORMACIÓN GENERAL" />

            <CampoLabel label="📅 Fecha" />
            <TextInput value={form.fecha} onChangeText={set('fecha')}
              placeholder="AAAA-MM-DD" placeholderTextColor="#94A3B8"
              style={fs.input} keyboardType="numeric" />

            <CampoLabel label="🔧 Equipo / Identificación" />
            <TextInput value={form.equipo} onChangeText={set('equipo')}
              placeholder="Ej: AC Sala Servidores, Laptop ACT-001..."
              placeholderTextColor="#94A3B8" style={fs.input} />

            <CampoLabel label="👤 Técnico responsable" />
            <TextInput value={form.tecnico_asignado} onChangeText={set('tecnico_asignado')}
              placeholder="Nombre del técnico" placeholderTextColor="#94A3B8" style={fs.input} />

            {/* DETALLE */}
            <Seccion label="DETALLE" />

            <CampoLabel label="📝 Descripción del trabajo *" />
            <TextInput value={form.descripcion} onChangeText={set('descripcion')}
              placeholder="Describe el trabajo realizado o a realizar..."
              placeholderTextColor="#94A3B8"
              style={[fs.input, fs.textarea]}
              multiline numberOfLines={3} textAlignVertical="top" />

            <CampoLabel label="📊 Estado" />
            <View style={fs.chipRow}>
              {ESTADOS_MANT.map(e => {
                const activo = form.estado === e;
                return (
                  <TouchableOpacity key={e}
                    style={[fs.chip, activo && { backgroundColor: tipo.color, borderColor: tipo.color }]}
                    onPress={() => set('estado')(e)} activeOpacity={0.7}>
                    <Text style={[fs.chipTxt, activo && { color: '#fff' }]}>{e}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <CampoLabel label="📎 Observaciones" />
            <TextInput value={form.observaciones} onChangeText={set('observaciones')}
              placeholder="Repuestos, notas adicionales..."
              placeholderTextColor="#94A3B8"
              style={[fs.input, fs.textarea]}
              multiline numberOfLines={2} textAlignVertical="top" />

          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: tipo.color }, guardando && sh.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnGuardarTxt}>
                    {esNuevo ? `${tipo.emoji}  Registrar mantenimiento` : '💾  Guardar cambios'}
                  </Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta de mantenimiento ────────────────────────────────────────────────── */
function TarjetaMant({ item, onPress }) {
  const tipo = tipoInfo(item.tipo);
  const est  = COLOR_ESTADO[item.estado] || { bg: '#F1F5F9', txt: '#64748B', borde: '#CBD5E1' };

  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[s.barra, { backgroundColor: tipo.color }]} />
      <View style={s.cuerpo}>
        {/* Top row: tipo + estado */}
        <View style={s.top}>
          <View style={[s.tipoChip, { backgroundColor: tipo.bg, borderColor: tipo.borde }]}>
            <Text style={s.tipoEmoji}>{tipo.emoji}</Text>
            <Text style={[s.tipoLabel, { color: tipo.color }]}>{tipo.key}</Text>
          </View>
          <View style={[s.estadoBadge, { backgroundColor: est.bg, borderColor: est.borde }]}>
            <Text style={[s.estadoTxt, { color: est.txt }]}>{item.estado}</Text>
          </View>
        </View>

        {/* Descripción */}
        <Text style={s.desc} numberOfLines={2}>{item.descripcion || '—'}</Text>

        {/* Meta */}
        {item.equipo           ? <Text style={s.meta}>🔧 {item.equipo}</Text>           : null}
        {item.tecnico_asignado ? <Text style={s.meta}>👤 {item.tecnico_asignado}</Text> : null}

        {/* Fecha */}
        <Text style={s.fecha}>{fmtFecha(item.fecha)}</Text>
      </View>
    </TouchableOpacity>
  );
}

/* ── Componentes de apoyo ────────────────────────────────────────────────────── */
function Seccion({ label }) {
  return (
    <View style={fs.seccion}>
      <View style={fs.seccionLinea} />
      <Text style={fs.seccionLabel}>{label}</Text>
      <View style={fs.seccionLinea} />
    </View>
  );
}
function CampoLabel({ label }) {
  return <Text style={fs.campoLabel}>{label}</Text>;
}

/* ── PANTALLA PRINCIPAL ──────────────────────────────────────────────────────── */
export default function MantenimientosScreen({ onMenuPress }) {
  const [lista,         setLista]         = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [busqueda,      setBusqueda]      = useState('');
  const [filtroTipo,    setFiltroTipo]    = useState('');
  const [modalSelector, setModalSelector] = useState(false);
  const [modalForm,     setModalForm]     = useState(false);
  const [tipoSelec,     setTipoSelec]     = useState('');
  const [registroEdit,  setRegistroEdit]  = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('mantenimientos')
      .select('*').order('created_at', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = lista.filter(r => {
    const q   = busqueda.toLowerCase();
    const okQ = !q || [r.descripcion, r.equipo, r.tecnico_asignado, r.tipo]
      .some(v => (v || '').toLowerCase().includes(q));
    const okT = !filtroTipo || r.tipo === filtroTipo;
    return okQ && okT;
  });

  function abrirNuevo(tipo) {
    setTipoSelec(tipo);
    setRegistroEdit(null);
    setModalSelector(false);
    setModalForm(true);
  }

  function abrirEditar(item) {
    setTipoSelec(item.tipo);
    setRegistroEdit(item);
    setModalForm(true);
  }

  // KPIs
  const total       = lista.length;
  const pendientes  = lista.filter(r => r.estado === 'Pendiente').length;
  const completados = lista.filter(r => r.estado === 'Completado').length;

  return (
    <SafeAreaView style={s.screen} edges={['top','bottom']}>

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn} activeOpacity={0.7}>
          <Text style={{ color: '#fff', fontSize: 18 }}>☰</Text>
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Mantenimientos</Text>
        <TouchableOpacity onPress={() => setModalSelector(true)} style={s.fabBtn} activeOpacity={0.85}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* KPIs */}
      <View style={s.kpiRow}>
        <View style={[s.kpi, { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' }]}>
          <Text style={[s.kpiNum, { color: '#334155' }]}>{total}</Text>
          <Text style={s.kpiLabel}>Total</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
          <Text style={[s.kpiNum, { color: '#92400E' }]}>{pendientes}</Text>
          <Text style={s.kpiLabel}>Pendientes</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#D1FAE5', borderColor: '#A7F3D0' }]}>
          <Text style={[s.kpiNum, { color: '#065F46' }]}>{completados}</Text>
          <Text style={s.kpiLabel}>Completados</Text>
        </View>
      </View>

      {/* Filtros por tipo */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.filtrosWrap}>
        <TouchableOpacity
          style={[s.filtroChip, !filtroTipo && s.filtroChipActivo]}
          onPress={() => setFiltroTipo('')}>
          <Text style={[s.filtroChipTxt, !filtroTipo && s.filtroChipTxtActivo]}>
            Todos ({lista.length})
          </Text>
        </TouchableOpacity>
        {TIPOS_MANT.map(t => {
          const activo = filtroTipo === t.key;
          const cnt    = lista.filter(r => r.tipo === t.key).length;
          return (
            <TouchableOpacity key={t.key}
              style={[s.filtroChip, activo && { backgroundColor: t.color, borderColor: t.color }]}
              onPress={() => setFiltroTipo(activo ? '' : t.key)}>
              <Text style={[s.filtroChipTxt, activo && { color: '#fff' }]}>
                {t.emoji} {t.key} ({cnt})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Buscador */}
      <View style={s.searchWrap}>
        <Text style={{ fontSize: 15 }}>🔍</Text>
        <TextInput
          value={busqueda} onChangeText={setBusqueda}
          placeholder="Buscar por equipo, descripción, técnico..."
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
          <ActivityIndicator size="large" color="#0d2818" />
        </View>
      ) : filtrados.length === 0 ? (
        <View style={s.centrado}>
          <Text style={{ fontSize: 44, marginBottom: 12 }}>🔧</Text>
          <Text style={s.emptyTxt}>Sin mantenimientos</Text>
          <Text style={s.emptySub}>
            {busqueda || filtroTipo ? 'Prueba con otros filtros' : 'Toca ＋ para registrar uno'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <TarjetaMant item={item} onPress={abrirEditar} />}
          contentContainerStyle={{ padding: 14, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Modales */}
      <ModalSelectorTipo
        visible={modalSelector}
        onClose={() => setModalSelector(false)}
        onSeleccionar={abrirNuevo}
      />
      <ModalForm
        visible={modalForm}
        onClose={() => { setModalForm(false); setRegistroEdit(null); }}
        tipoKey={tipoSelec}
        registro={registroEdit}
        onGuardado={() => { setModalForm(false); setRegistroEdit(null); cargar(); }}
      />

    </SafeAreaView>
  );
}

/* ── Estilos pantalla ────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:       { flex: 1, backgroundColor: '#F8FAFC' },
  header:       { backgroundColor: '#0d2818', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center', marginHorizontal: 8 },
  fabBtn:       { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },

  kpiRow:    { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:       { flex: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 10, alignItems: 'center' },
  kpiNum:    { fontSize: 22, fontWeight: '900' },
  kpiLabel:  { fontSize: 10, color: '#64748B', marginTop: 2, fontWeight: '600' },

  filtrosWrap:         { paddingHorizontal: 14, paddingBottom: 8, gap: 6 },
  filtroChip:          { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  filtroChipActivo:    { backgroundColor: '#0d2818', borderColor: '#0d2818' },
  filtroChipTxt:       { fontSize: 12, fontWeight: '700', color: '#64748B' },
  filtroChipTxtActivo: { color: '#fff' },

  searchWrap:  { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginBottom: 4 },
  searchInput: { flex: 1, fontSize: 14, color: '#1E293B' },

  centrado:  { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt:  { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub:  { fontSize: 13, color: '#94A3B8', marginTop: 4, textAlign: 'center' },

  // Tarjeta
  tarjeta:     { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6 },
  barra:       { width: 4 },
  cuerpo:      { flex: 1, padding: 13 },
  top:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 },
  tipoChip:    { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 4 },
  tipoEmoji:   { fontSize: 13 },
  tipoLabel:   { fontSize: 11, fontWeight: '800' },
  estadoBadge: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 4 },
  estadoTxt:   { fontSize: 10, fontWeight: '700' },
  desc:        { fontSize: 14, fontWeight: '700', color: '#1E293B', marginBottom: 5, lineHeight: 20 },
  meta:        { fontSize: 12, color: '#64748B', marginBottom: 2 },
  fecha:       { fontSize: 11, color: '#94A3B8', marginTop: 5 },
});

/* ── Estilos selector de tipo ────────────────────────────────────────────────── */
const sel = StyleSheet.create({
  overlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet:     { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 32 },
  dragArea:  { alignItems: 'center', paddingTop: 12, paddingBottom: 8 },
  dragPill:  { width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1' },
  titulo:    { fontSize: 18, fontWeight: '900', color: '#0F172A', textAlign: 'center', marginTop: 4 },
  sub:       { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 4, marginBottom: 20, paddingHorizontal: 20 },
  grid:      { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 12 },
  tipoBtn:   { width: '47%', borderRadius: 20, borderWidth: 2, paddingVertical: 24, alignItems: 'center', gap: 8 },
  tipoEmoji: { fontSize: 38 },
  tipoLabel: { fontSize: 15, fontWeight: '800' },
  cancelBtn: { marginTop: 20, marginHorizontal: 16, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingVertical: 13, alignItems: 'center' },
  cancelTxt: { fontSize: 14, fontWeight: '700', color: '#64748B' },
});

/* ── Estilos hoja formulario ─────────────────────────────────────────────────── */
const sh = StyleSheet.create({
  sheet:      { height: '85%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  header:     { paddingTop: 4, paddingBottom: 16, paddingHorizontal: 16 },
  dragArea:   { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:   { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  titleRow:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo:     { color: '#fff', fontSize: 17, fontWeight: '800' },
  sub:        { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  closeBtn:   { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  closeTxt:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  body:       { flex: 1, paddingHorizontal: 16 },
  footer:     { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  btnGuardar: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnDisabled:{ opacity: 0.5 },
  btnGuardarTxt: { color: '#fff', fontSize: 15, fontWeight: '800' },
  errorTxt:   { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});

/* ── Estilos campos formulario ───────────────────────────────────────────────── */
const fs = StyleSheet.create({
  input:       { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },
  textarea:    { minHeight: 80, textAlignVertical: 'top' },
  campoLabel:  { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  chipRow:     { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  chip:        { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  chipTxt:     { fontSize: 13, fontWeight: '700', color: '#475569' },
  seccion:     { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea:{ flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel:{ fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },
});
