import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Modal, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';

// ── Constantes ─────────────────────────────────────────────────────────────────
const TIPOS = [
  'Preventivo', 'Correctivo', 'Predictivo', 'Aire Acondicionado',
  'Red / Cableado', 'UPS / Eléctrico', 'Impresora', 'Servidor', 'Otro',
];
const PRIORIDADES = ['Alta', 'Media', 'Baja'];
const ESTADOS     = ['Programado', 'En ejecución', 'Completado', 'Cancelado'];

const COLOR_ESTADO = {
  'Programado':   { bg: '#DBEAFE', txt: '#1D4ED8', borde: '#BFDBFE' },
  'En ejecución': { bg: '#FEF3C7', txt: '#92400E', borde: '#FDE68A' },
  'Completado':   { bg: '#D1FAE5', txt: '#065F46', borde: '#A7F3D0' },
  'Cancelado':    { bg: '#F1F5F9', txt: '#64748B', borde: '#CBD5E1' },
};
const COLOR_PRIO = {
  'Alta':  { bg: '#FEE2E2', txt: '#DC2626' },
  'Media': { bg: '#FEF3C7', txt: '#D97706' },
  'Baja':  { bg: '#F1F5F9', txt: '#64748B' },
};
const BARRA_ESTADO = {
  'Programado':   '#3B82F6',
  'En ejecución': '#F59E0B',
  'Completado':   '#10B981',
  'Cancelado':    '#94A3B8',
};

const VACIO = {
  fecha: '', tipo: '', equipo: '', finca: '', descripcion: '',
  prioridad: 'Media', estado: 'Programado',
  tecnico_asignado: '', proxima_fecha: '', observaciones: '',
};

// ── Chip selector ──────────────────────────────────────────────────────────────
function ChipRow({ label, opciones, valor, onChange, colorActivo = '#7c2d12' }) {
  return (
    <View style={sf.chipWrap}>
      <Text style={sf.campoLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {opciones.map(o => {
          const activo = valor === o;
          return (
            <TouchableOpacity key={o} onPress={() => onChange(activo ? '' : o)}
              style={[sf.chip, activo && { backgroundColor: colorActivo, borderColor: colorActivo }]}>
              <Text style={[sf.chipTxt, activo && { color: '#fff' }]}>{o}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ── Tarjeta de mantenimiento ───────────────────────────────────────────────────
function TarjetaMant({ item, onEditar }) {
  const cEstado = COLOR_ESTADO[item.estado] || COLOR_ESTADO['Programado'];
  const cPrio   = COLOR_PRIO[item.prioridad] || COLOR_PRIO['Media'];
  const fecha   = item.fecha
    ? new Date(item.fecha + 'T00:00:00').toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';
  const proxima = item.proxima_fecha
    ? new Date(item.proxima_fecha + 'T00:00:00').toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;

  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onEditar(item)} activeOpacity={0.75}>
      <View style={[s.tarjetaBarra, { backgroundColor: BARRA_ESTADO[item.estado] || '#94A3B8' }]} />
      <View style={s.tarjetaCuerpo}>
        <View style={s.tarjetaTop}>
          <Text style={s.tarjetaDesc} numberOfLines={2}>{item.descripcion || '—'}</Text>
          <View style={[s.badge, { backgroundColor: cPrio.bg }]}>
            <Text style={[s.badgeTxt, { color: cPrio.txt }]}>{item.prioridad}</Text>
          </View>
        </View>
        {item.equipo ? <Text style={s.tarjetaSub}>🔧 {item.equipo}</Text> : null}
        {item.tecnico_asignado ? <Text style={s.tarjetaSub}>👤 {item.tecnico_asignado}</Text> : null}
        {proxima ? (
          <Text style={s.tarjetaProxima}>📅 Próximo: {proxima}</Text>
        ) : null}
        <View style={s.tarjetaFooter}>
          <View style={[s.estadoBadge, { backgroundColor: cEstado.bg, borderColor: cEstado.borde }]}>
            <Text style={[s.estadoBadgeTxt, { color: cEstado.txt }]}>{item.estado}</Text>
          </View>
          {item.tipo ? <Text style={s.tarjetaTipo} numberOfLines={1}>{item.tipo}</Text> : null}
          <Text style={s.tarjetaFecha}>{fecha}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ── Modal de formulario ────────────────────────────────────────────────────────
function ModalForm({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form, setForm]       = useState(VACIO);
  const [guardando, setGuard] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (registro) setForm({ ...VACIO, ...registro });
    else {
      const hoy = new Date().toISOString().split('T')[0];
      setForm({ ...VACIO, fecha: hoy });
    }
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.descripcion.trim()) {
      Alert.alert('Campo requerido', 'La descripción es obligatoria.');
      return;
    }
    setGuard(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No autenticado');
      const fila = {
        tecnico_id:       session.user.id,
        fecha:            form.fecha || null,
        tipo:             form.tipo,
        equipo:           form.equipo,
        finca:            form.finca,
        descripcion:      form.descripcion,
        prioridad:        form.prioridad,
        estado:           form.estado,
        tecnico_asignado: form.tecnico_asignado,
        proxima_fecha:    form.proxima_fecha || null,
        observaciones:    form.observaciones,
      };
      const { error } = esNuevo
        ? await supabase.from('mantenimientos').insert(fila)
        : await supabase.from('mantenimientos').update(fila).eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setGuard(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
          <View style={sf.sheet}>
            {/* Cabecera */}
            <View style={sf.sheetHeader}>
              <View>
                <Text style={sf.sheetTitulo}>{esNuevo ? 'Nuevo Mantenimiento' : 'Editar Mantenimiento'}</Text>
                <Text style={sf.sheetSub}>Registro de mantenimientos técnicos</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>

              {/* Fecha */}
              <View style={sf.campo}>
                <Text style={sf.campoLabel}>Fecha de mantenimiento</Text>
                <TextInput style={sf.input} value={form.fecha} onChangeText={set('fecha')}
                  placeholder="YYYY-MM-DD" placeholderTextColor="#94A3B8" />
              </View>

              {/* Finca */}
              <View style={sf.campo}>
                <Text style={sf.campoLabel}>Finca / Localidad</Text>
                <TextInput style={sf.input} value={form.finca} onChangeText={set('finca')}
                  placeholder="Nombre de la finca" placeholderTextColor="#94A3B8" />
              </View>

              {/* Tipo */}
              <ChipRow label="Tipo de mantenimiento" opciones={TIPOS} valor={form.tipo} onChange={set('tipo')} />

              {/* Equipo y técnico */}
              <View style={sf.campo}>
                <Text style={sf.campoLabel}>Equipo / Activo</Text>
                <TextInput style={sf.input} value={form.equipo} onChangeText={set('equipo')}
                  placeholder="Ej: AC Sala de Servidores" placeholderTextColor="#94A3B8" />
              </View>
              <View style={sf.campo}>
                <Text style={sf.campoLabel}>Técnico asignado</Text>
                <TextInput style={sf.input} value={form.tecnico_asignado} onChangeText={set('tecnico_asignado')}
                  placeholder="Nombre del técnico" placeholderTextColor="#94A3B8" />
              </View>

              {/* Descripción */}
              <View style={sf.campo}>
                <Text style={sf.campoLabel}>Descripción del mantenimiento *</Text>
                <TextInput style={[sf.input, sf.textarea]} value={form.descripcion} onChangeText={set('descripcion')}
                  placeholder="Describe el trabajo realizado o a realizar..." placeholderTextColor="#94A3B8"
                  multiline numberOfLines={3} textAlignVertical="top" />
              </View>

              {/* Prioridad y Estado */}
              <ChipRow label="Prioridad" opciones={PRIORIDADES} valor={form.prioridad} onChange={set('prioridad')} />
              <ChipRow label="Estado" opciones={ESTADOS} valor={form.estado} onChange={set('estado')} />

              {/* Próxima fecha */}
              <View style={sf.campo}>
                <Text style={sf.campoLabel}>Próxima fecha programada</Text>
                <TextInput style={sf.input} value={form.proxima_fecha} onChangeText={set('proxima_fecha')}
                  placeholder="YYYY-MM-DD" placeholderTextColor="#94A3B8" />
              </View>

              {/* Observaciones */}
              <View style={sf.campo}>
                <Text style={sf.campoLabel}>Observaciones / Notas</Text>
                <TextInput style={[sf.input, sf.textarea]} value={form.observaciones} onChangeText={set('observaciones')}
                  placeholder="Repuestos utilizados, notas adicionales..." placeholderTextColor="#94A3B8"
                  multiline numberOfLines={3} textAlignVertical="top" />
              </View>

              <TouchableOpacity style={[sf.btnGuardar, guardando && sf.btnDisabled]} onPress={guardar} disabled={guardando}>
                {guardando
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={sf.btnGuardarTxt}>{esNuevo ? '🔧  Registrar mantenimiento' : '💾  Guardar cambios'}</Text>
                }
              </TouchableOpacity>
            </ScrollView>
          </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

// ── Pantalla principal ─────────────────────────────────────────────────────────
export default function MantenimientosScreen({ onMenuPress }) {
  const [lista,        setLista]        = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modal,        setModal]        = useState(false);
  const [seleccion,    setSeleccion]    = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('mantenimientos').select('*').order('created_at', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    Alert.alert('Eliminar', '¿Deseas eliminar este mantenimiento?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          await supabase.from('mantenimientos').delete().eq('id', id);
          cargar();
        },
      },
    ]);
  }

  const filtrados = lista.filter(r => {
    const q = busqueda.toLowerCase();
    const okQ = !q || [r.descripcion, r.equipo, r.finca, r.tipo, r.tecnico_asignado]
      .some(v => (v || '').toLowerCase().includes(q));
    const okE = !filtroEstado || r.estado === filtroEstado;
    return okQ && okE;
  });

  const stats = {
    programados: lista.filter(r => r.estado === 'Programado').length,
    ejecucion:   lista.filter(r => r.estado === 'En ejecución').length,
    completados: lista.filter(r => r.estado === 'Completado').length,
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <View style={s.menuBtnInner}><Text style={s.menuIco}>☰</Text></View>
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Mantenimientos</Text>
        <TouchableOpacity onPress={() => { setSeleccion(null); setModal(true); }} style={s.fabMini}>
          <Text style={s.fabMiniTxt}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* KPIs */}
      <View style={s.kpiRow}>
        {[
          { label: 'Programados', val: stats.programados, color: '#3B82F6', bg: '#EFF6FF' },
          { label: 'Ejecución',   val: stats.ejecucion,   color: '#F59E0B', bg: '#FFFBEB' },
          { label: 'Completados', val: stats.completados, color: '#10B981', bg: '#ECFDF5' },
        ].map(k => (
          <View key={k.label} style={[s.kpi, { backgroundColor: k.bg }]}>
            <Text style={[s.kpiVal, { color: k.color }]}>{k.val}</Text>
            <Text style={s.kpiLabel}>{k.label}</Text>
          </View>
        ))}
      </View>

      {/* Buscador */}
      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Text style={s.searchIco}>🔍</Text>
          <TextInput style={s.searchInput} value={busqueda} onChangeText={setBusqueda}
            placeholder="Buscar..." placeholderTextColor="#94A3B8" />
          {busqueda ? (
            <TouchableOpacity onPress={() => setBusqueda('')}>
              <Text style={s.searchClear}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Filtros de estado */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.filtrosRow}>
        {['', ...ESTADOS].map(e => (
          <TouchableOpacity key={e || 'todos'} onPress={() => setFiltroEstado(e)}
            style={[s.filtroChip, filtroEstado === e && s.filtroChipActivo]}>
            <Text style={[s.filtroChipTxt, filtroEstado === e && s.filtroChipTxtActivo]}>
              {e || 'Todos'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Lista */}
      {cargando ? (
        <View style={s.loader}>
          <ActivityIndicator size="large" color="#7c2d12" />
        </View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={i => i.id}
          renderItem={({ item }) => (
            <TarjetaMant item={item}
              onEditar={i => { setSeleccion(i); setModal(true); }} />
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyIco}>🔧</Text>
              <Text style={s.emptyTxt}>{busqueda || filtroEstado ? 'Sin resultados' : 'Sin mantenimientos'}</Text>
              <Text style={s.emptySub}>{busqueda || filtroEstado ? 'Prueba con otros filtros' : 'Toca ＋ para registrar uno'}</Text>
            </View>
          }
          contentContainerStyle={{ padding: 12, paddingBottom: 80 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB */}
      <TouchableOpacity style={s.fab}
        onPress={() => { setSeleccion(null); setModal(true); }}
        activeOpacity={0.85}>
        <Text style={s.fabTxt}>＋</Text>
      </TouchableOpacity>

      <ModalForm visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </SafeAreaView>
  );
}

// ── Estilos ────────────────────────────────────────────────────────────────────
const ACCENT = '#7c2d12';

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },

  header: {
    backgroundColor: ACCENT,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12,
  },
  menuBtn: {},
  menuBtnInner: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  menuIco:      { color: '#fff', fontSize: 18 },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 17, fontWeight: 'bold', textAlign: 'center' },
  fabMini: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  fabMiniTxt: { color: '#fff', fontSize: 22, lineHeight: 26 },

  kpiRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 12 },
  kpi: { flex: 1, borderRadius: 14, padding: 10, alignItems: 'center' },
  kpiVal:   { fontSize: 22, fontWeight: '800' },
  kpiLabel: { fontSize: 10, color: '#64748B', marginTop: 2, fontWeight: '600' },

  searchRow: { paddingHorizontal: 12, paddingTop: 10 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 12,
    borderWidth: 1, borderColor: '#E2E8F0',
    paddingHorizontal: 12, paddingVertical: 8, gap: 8,
  },
  searchIco:   { fontSize: 14 },
  searchInput: { flex: 1, fontSize: 14, color: '#1e293b', padding: 0 },
  searchClear: { color: '#94A3B8', fontSize: 14, paddingLeft: 4 },

  filtrosRow: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, gap: 6 },
  filtroChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0',
  },
  filtroChipActivo:    { backgroundColor: ACCENT, borderColor: ACCENT },
  filtroChipTxt:       { fontSize: 12, color: '#64748B', fontWeight: '600' },
  filtroChipTxtActivo: { color: '#fff' },

  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  tarjeta: {
    backgroundColor: '#fff', borderRadius: 14,
    flexDirection: 'row', overflow: 'hidden',
    elevation: 2, shadowColor: '#000',
    shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6,
  },
  tarjetaBarra:  { width: 4 },
  tarjetaCuerpo: { flex: 1, padding: 12 },
  tarjetaTop:    { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 4 },
  tarjetaDesc:   { flex: 1, fontSize: 14, fontWeight: '700', color: '#1e293b', lineHeight: 20 },
  badge:         { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  badgeTxt:      { fontSize: 10, fontWeight: '700' },
  tarjetaSub:    { fontSize: 12, color: '#64748B', marginBottom: 2 },
  tarjetaProxima: {
    fontSize: 11, color: '#3B82F6',
    backgroundColor: '#EFF6FF', borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 3,
    alignSelf: 'flex-start', marginBottom: 6, marginTop: 4,
  },
  tarjetaFooter:   { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  estadoBadge:     { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1 },
  estadoBadgeTxt:  { fontSize: 10, fontWeight: '700' },
  tarjetaTipo:     { flex: 1, fontSize: 10, color: '#64748B' },
  tarjetaFecha:    { fontSize: 10, color: '#94A3B8' },

  empty:    { alignItems: 'center', paddingTop: 60 },
  emptyIco: { fontSize: 44, marginBottom: 12 },
  emptyTxt: { fontSize: 16, fontWeight: '700', color: '#334155', marginBottom: 6 },
  emptySub: { fontSize: 13, color: '#94A3B8', textAlign: 'center' },

  fab: {
    position: 'absolute', right: 20, bottom: 24,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: ACCENT,
    alignItems: 'center', justifyContent: 'center',
    elevation: 6, shadowColor: '#000',
    shadowOpacity: 0.25, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8,
  },
  fabTxt: { color: '#fff', fontSize: 28, lineHeight: 32 },
});

// ── Estilos del formulario ─────────────────────────────────────────────────────
const sf = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    maxHeight: '92%',
  },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: ACCENT,
    paddingHorizontal: 20, paddingVertical: 16,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  sheetTitulo: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  sheetSub:    { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 2 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  closeTxt: { color: '#fff', fontSize: 14, fontWeight: 'bold' },

  body: { paddingHorizontal: 18, paddingTop: 16 },

  campo:      { marginBottom: 14 },
  campoLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 14, color: '#1e293b', backgroundColor: '#F8FAFC',
  },
  textarea: { minHeight: 80 },

  chipWrap: { marginBottom: 14 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1.5, borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  chipTxt: { fontSize: 12, fontWeight: '600', color: '#475569' },

  btnGuardar: {
    backgroundColor: ACCENT, borderRadius: 14,
    paddingVertical: 15, alignItems: 'center', marginTop: 8,
  },
  btnDisabled: { backgroundColor: '#CBD5E1' },
  btnGuardarTxt: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
});
