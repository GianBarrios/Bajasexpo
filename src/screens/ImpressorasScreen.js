import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { BotonIcono, CampoLabel, Ficha, Seccion } from '../components/ui';
import { UI } from '../theme';

const ACCENT = '#4F46E5';

const ESTADOS = ['Activo', 'En mantenimiento', 'Fuera de servicio', 'Baja'];

const VACIO = {
  activo: '', ubicacion: '', serie: '',
  modelo: '', ip: '', modelo_toner: '', empresa: '', estado: 'Activo',
};

/* ── Helpers ─────────────────────────────────────────────────────────────────── */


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
          <View style={sh.header}>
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
              style={[sh.btnGuardar, guardando && sh.btnDis]}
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
    <Ficha modulo="inventario_impresoras" onPress={() => onPress(item)}
      id={item.activo ? `#${item.activo}` : ''} estado={item.estado}
      titulo={item.modelo} subtitulo={item.empresa}
      datos={[['IP', item.ip], ['Serie', item.serie], ['Ubicación', item.ubicacion], ['Tóner', item.modelo_toner]]}
      acciones={<BotonIcono icono="trash-outline" peligro etiqueta="Eliminar" onPress={() => onEliminar(item.id)} />} />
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
        <View style={s.kpi}>
          <Text style={[s.kpiNum, { color: ACCENT }]}>{lista.length}</Text>
          <Text style={s.kpiLabel}>Total</Text>
        </View>
        <View style={s.kpi}>
          <Text style={[s.kpiNum, { color: ACCENT }]}>
            {lista.filter(r => r.ip).length}
          </Text>
          <Text style={s.kpiLabel}>Con IP</Text>
        </View>
        <View style={s.kpi}>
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
  header:       { ...UI.cabecera, flexDirection: 'row' },
  menuBtn:      { ...UI.cabeceraBoton },
  headerTitulo: { ...UI.cabeceraTitulo, flex: 1, marginHorizontal: 8 },
  fabBtn:       { ...UI.cabeceraAccion },

  kpiRow:   { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:      { ...UI.kpi, flex: 1 },
  kpiNum:   { ...UI.kpiValor },
  kpiLabel: { ...UI.kpiEtiqueta },

  searchWrap:  { ...UI.buscador, marginHorizontal: 14, gap: 8, marginBottom: 4 },
  searchInput: { ...UI.buscadorTxt, flex: 1 },

  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt: { ...UI.vacioTitulo },
  emptySub: { ...UI.vacioTxt, marginTop: 4, textAlign: 'center' },

  // Form inputs
  input:        { ...UI.campo },
  chipRow:      { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  chip:         { ...UI.opcion },
  chipTxt:      { ...UI.opcionTxt },
});

/* ── Estilos tarjeta ─────────────────────────────────────────────────────────── */


/* ── Estilos sheet formulario ────────────────────────────────────────────────── */
const sh = StyleSheet.create({
  sheet:      { ...UI.hoja, height: '85%' },
  header:     { ...UI.hojaCabecera },
  dragArea:   { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:   { ...UI.hojaPastilla },
  titleRow:   { flexDirection: 'row', alignItems: 'center' },
  titulo:     { ...UI.hojaTitulo },
  sub:        { ...UI.hojaSub, marginTop: 2 },
  closeBtn:   { ...UI.hojaCerrar },
  closeTxt:   { ...UI.hojaCerrarTxt },
  body:       { flex: 1, paddingHorizontal: 16 },
  footer:     { ...UI.hojaPie },
  btnGuardar: { ...UI.boton },
  btnDis:     { ...UI.botonInactivo },
  btnTxt:     { ...UI.botonTxt },
  errorTxt:   { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
