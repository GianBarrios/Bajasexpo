import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../components/Pantalla';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import {
  obtenerControlDesechos, guardarControlDesechos, actualizarControlDesechos,
  eliminarControlDesechos,
} from '../services/ControlDesechosService';
import { generarControlDesechosExcel, compartirExcelControlDesechos } from '../services/ExcelControlDesechosService';
import { CONTROL_DESECHOS_MAX_REGISTROS, registroVacio } from '../constants/controlDesechosConstantes';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { BotonIcono, CampoLabel, Ficha, Seccion } from '../components/ui';
import { UI } from '../theme';
import CampoListado from '../components/CampoListado';
import { useCatalogos } from '../services/CatalogosService';

const ACCENT = '#4F46E5';

const VACIO = {
  empresa: '', area: '', observaciones: '', responsable: '', reviso: '',
  registros: [registroVacio()],
};

/* ── Helpers visuales ────────────────────────────────────────────────────── */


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
  const { nombresEmpresas } = useCatalogos();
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
          <View style={sh.header}>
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
            <View style={{ marginTop: 12 }}><CampoListado label="Empresa *" value={form.empresa} onChange={set('empresa')} opciones={nombresEmpresas} /></View>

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
              style={[sh.btnGuardar, guardando && sh.btnDis]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnTxt}>
                    {esNuevo ? '💾  Guardar Ficha' : '💾  Guardar cambios'}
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
    <Ficha modulo="control_desechos" onPress={() => onPress(item)}
      id="GAMS-F-213" estado={item._offline ? 'Sin sincronizar' : ''} tono="alerta"
      titulo={item.empresa}
      datos={[['Área', item.area], ['Registros', String(item.registros?.length || 0)]]}
      acciones={(
        <>
          <BotonIcono icono="document-outline" etiqueta="Compartir Excel" cargando={compartiendo} onPress={() => onCompartir(item)} />
          <BotonIcono icono="trash-outline" peligro etiqueta="Eliminar" onPress={() => onEliminar(item.id)} />
        </>
      )} />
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
  header:       { ...UI.cabecera, flexDirection: 'row' },
  menuBtn:      { ...UI.cabeceraBoton },
  headerTitulo: { ...UI.cabeceraTitulo, flex: 1, marginHorizontal: 8 },
  fabBtn:       { ...UI.cabeceraAccion },

  searchWrap:  { ...UI.buscador, marginHorizontal: 14, marginTop: 12, gap: 8, marginBottom: 4 },
  searchInput: { ...UI.buscadorTxt, flex: 1 },

  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt: { ...UI.vacioTitulo },
  emptySub: { ...UI.vacioTxt, marginTop: 4, textAlign: 'center' },

  input:        { ...UI.campo },
  multiline:    { minHeight: 80 },

  filaRegistro:        { ...UI.panel, marginBottom: 12 },
  filaRegistroHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  filaRegistroTitulo:  { fontSize: 12, fontWeight: '800', color: ACCENT, textTransform: 'uppercase', letterSpacing: 0.5 },
  filaRegistroElim:    { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },

  gridKg:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  kgItem:   { width: '31%' },
  kgLabel:  { ...UI.etiqueta, marginBottom: 3 },
  inputKg:  { ...UI.campo, textAlign: 'center' },

  btnAgregar:    { ...UI.botonSecundario, marginBottom: 10 },
  btnAgregarTxt: { ...UI.botonSecundarioTxt },
});

/* ── Estilos tarjeta ─────────────────────────────────────────────────────── */


/* ── Estilos sheet formulario ────────────────────────────────────────────── */
const sh = StyleSheet.create({
  sheet:      { ...UI.hoja, height: '90%' },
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
