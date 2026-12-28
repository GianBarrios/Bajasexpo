import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { CampoLabel, Ficha, InfoFila, Seccion } from '../components/ui';
import { UI } from '../theme';

const ACCENT = '#4F46E5';

/* ── Helpers ─────────────────────────────────────────────────────────────────── */


/* ── Modal: formulario nuevo / editar artículo ───────────────────────────────── */
const CATEGORIAS = ['Activo', 'Artículo']; // las mismas de Configuración en la web
const VACIO = { codigo: '', nombre: '', categoria: '', estado: 'Activo' };

function ModalForm({ visible, onClose, registro, onGuardado }) {
  const [form,     setForm]    = useState({ ...VACIO });
  const [guardando, setG]      = useState(false);
  const [error,    setError]   = useState('');
  const esNuevo = !registro?.id;

  useEffect(() => {
    if (!visible) return;
    setForm(registro ? { codigo: registro.codigo || '', nombre: registro.nombre || '', categoria: registro.categoria || '', estado: registro.estado || 'Activo' } : { ...VACIO });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.codigo.trim()) { setError('El código es requerido.'); return; }
    if (!form.nombre.trim()) { setError('El nombre del artículo es requerido.'); return; }
    if (!form.categoria) { setError('Elige la categoría.'); return; }
    setG(true); setError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const fila = {
        tecnico_id: userData?.user?.id ?? null,
        codigo:     form.codigo.trim(),
        nombre:     form.nombre.trim().toUpperCase(),
        categoria:  form.categoria,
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
          <View style={sh.header}>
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

            <Seccion label="CATEGORÍA" />

            <View style={s.estadoRow}>
              {CATEGORIAS.map(cat => {
                const elegida = form.categoria === cat;
                return (
                  <TouchableOpacity key={cat} onPress={() => set('categoria')(cat)} activeOpacity={0.75}
                    style={[s.estadoBtn, elegida && { backgroundColor: '#EEF0FF', borderColor: ACCENT }]}>
                    <Text style={[s.estadoBtnTxt, elegida && { color: ACCENT, fontWeight: '800' }]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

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
              style={[sh.btnGuardar, guardando && sh.btnDisabled]}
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
          <View style={sh.header}>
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
            <InfoFila label="Categoría"   valor={registro.categoria || 'Sin categoría'} />

            <Seccion label="ESTADO" />
            <InfoFila label="🔖 Estado"   valor={registro.estado} />

          </ScrollView>

          <View style={sh.footer}>
            <TouchableOpacity
              style={sh.btnGuardar}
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
  return (
    <Ficha modulo="articulos" onPress={() => onPress(item)}
      id={`#${item.codigo}`} estado={item.estado === 'Activo' ? 'Activo' : 'Deshabilitado'}
      titulo={item.nombre} subtitulo={item.categoria || 'Sin categoría'} />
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
    return [r.codigo, r.nombre, r.categoria, r.estado].some(v => (v || '').toLowerCase().includes(q));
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
        <View style={s.kpi}>
          <Text style={[s.kpiNum, { color: ACCENT }]}>{lista.length}</Text>
          <Text style={s.kpiLabel}>Total</Text>
        </View>
        <View style={s.kpi}>
          <Text style={[s.kpiNum, { color: '#166534' }]}>{totalActivos}</Text>
          <Text style={s.kpiLabel}>Activos</Text>
        </View>
        <View style={s.kpi}>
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
          placeholder="Buscar por código, nombre o categoría..."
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
  header:        { ...UI.cabecera, flexDirection: 'row' },
  menuBtn:       { ...UI.cabeceraBoton },
  headerTitulo:  { ...UI.cabeceraTitulo, flex: 1, marginHorizontal: 8 },
  fabBtn:        { ...UI.cabeceraAccion },

  kpiRow:        { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:           { ...UI.kpi, flex: 1 },
  kpiNum:        { ...UI.kpiValor },
  kpiLabel:      { ...UI.kpiEtiqueta },

  searchWrap:    { ...UI.buscador, marginHorizontal: 14, gap: 8, marginBottom: 4 },
  searchIco:     { fontSize: 16 },
  searchInput:   { ...UI.buscadorTxt, flex: 1 },

  centrado:      { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt:      { ...UI.vacioTitulo },
  emptySub:      { ...UI.vacioTxt, marginTop: 4 },


  // Form
  input:         { ...UI.campo },

  estadoRow:     { flexDirection: 'row', gap: 10, marginTop: 6 },
  estadoBtn:     { ...UI.opcion, flex: 1, alignItems: 'center' },
  estadoBtnTxt:  { ...UI.opcionTxt },


});

const sh = StyleSheet.create({
  sheet:         { ...UI.hoja, height: '85%' },
  header:        { ...UI.hojaCabecera },
  dragArea:      { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:      { ...UI.hojaPastilla },
  titleRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo:        { ...UI.hojaTitulo },
  sub:           { ...UI.hojaSub, marginTop: 2 },
  closeBtn:      { ...UI.hojaCerrar },
  closeTxt:      { ...UI.hojaCerrarTxt },
  body:          { flex: 1, paddingHorizontal: 16 },
  footer:        { ...UI.hojaPie },
  btnGuardar:    { ...UI.boton },
  btnDisabled:   { ...UI.botonInactivo },
  btnGuardarTxt: { ...UI.botonTxt },
  errorTxt:      { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
