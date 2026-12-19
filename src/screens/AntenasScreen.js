import React, { useState, useEffect, useCallback } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Alert, Modal, ScrollView, ActivityIndicator, StatusBar, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
import {
  guardarAntena, obtenerAntenas, buscarAntenas,
  actualizarAntena, eliminarAntena, TIPOS_ANTENA,
} from '../services/AntenasService';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { Ficha, Fila } from '../components/ui';
import { UI } from '../theme';

const TIPO_COLOR = {
  AP:          { bg: '#E3F2FD', txt: '#1565C0', border: '#90CAF9' },
  ST:          { bg: '#E8F5E9', txt: '#2E7D32', border: '#A5D6A7' },
  REPETIDORA:  { bg: '#FFF3E0', txt: '#E65100', border: '#FFCC80' },
};

const VACIO = { nombre: '', ubicacion: '', modelo: '', ip: '', tipo: '', contrasena: '' };

// ── Selector de tipo ──────────────────────────────────────────────────────────

function SelectorTipo({ valor, onChange }) {
  return (
    <View style={sf.wrap}>
      <Text style={sf.label}>Tipo *</Text>
      <View style={sf.row}>
        {TIPOS_ANTENA.map(t => {
          const activo = valor === t;
          const cfg    = TIPO_COLOR[t] || {};
          return (
            <TouchableOpacity
              key={t}
              style={[sf.btn, activo && { backgroundColor: cfg.bg, borderColor: cfg.border }]}
              onPress={() => onChange(t)}
              activeOpacity={0.7}
            >
              <Text style={[sf.btnTxt, activo && { color: cfg.txt, fontWeight: '800' }]}>
                {t}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ── Campo contraseña con toggle visibilidad ───────────────────────────────────

function CampoPassword({ value, onChange }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={sf.campoWrap}>
      <Text style={sf.campoLabel}>Contraseña</Text>
      <View style={sf.pwRow}>
        <TextInput
          style={[sf.campoInput, { flex: 1, borderTopRightRadius: 0, borderBottomRightRadius: 0, borderRightWidth: 0 }]}
          value={value}
          onChangeText={onChange}
          placeholder="Contraseña del equipo"
          placeholderTextColor="#94A3B8"
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={sf.pwToggle}
          onPress={() => setVisible(v => !v)}
          activeOpacity={0.7}
        >
          <Text style={sf.pwToggleIco}>{visible ? '🙈' : '👁️'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Badge de tipo ─────────────────────────────────────────────────────────────

function TipoBadge({ tipo }) {
  if (!tipo) return null;
  const cfg = TIPO_COLOR[tipo] || { bg: '#F5F5F5', txt: '#666', border: '#E0E0E0' };
  return (
    <View style={[tb.badge, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <Text style={[tb.txt, { color: cfg.txt }]}>{tipo}</Text>
    </View>
  );
}

// ── Campo simple ──────────────────────────────────────────────────────────────

function Campo({ label, value, onChange, placeholder, required, keyboard, ipOnly }) {
  const handleChange = (txt) => {
    if (ipOnly) onChange(txt.replace(/[^0-9.]/g, ''));
    else onChange(txt);
  };
  return (
    <View style={sf.campoWrap}>
      <Text style={sf.campoLabel}>{label}{required && ' *'}</Text>
      <TextInput
        style={sf.campoInput}
        value={value}
        onChangeText={handleChange}
        placeholder={placeholder || ''}
        placeholderTextColor="#94A3B8"
        keyboardType={ipOnly ? 'decimal-pad' : (keyboard || 'default')}
        autoCapitalize={ipOnly ? 'none' : 'characters'}
      />
    </View>
  );
}

// ── Tarjeta ───────────────────────────────────────────────────────────────────

function TarjetaAntena({ item, onPress }) {
  return (
    <Ficha modulo="inventario_antenas" onPress={() => onPress(item)}
      id={item.ip || 'SIN IP'} estado={item.tipo} tono="marca"
      titulo={item.nombre} subtitulo={item.modelo || 'Sin modelo'}
      datos={[['Ubicación', item.ubicacion, true]]} />
  );
}

// ── Formulario compartido ─────────────────────────────────────────────────────

function FormAntena({ form, setForm, onGuardar, guardando, labelBoton }) {
  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));
  return (
    <>
      <Campo label="Nombre"    value={form.nombre}    onChange={set('nombre')}    required />
      <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} />
      <Campo label="Modelo"    value={form.modelo}    onChange={set('modelo')}    />
      <Campo label="IP"        value={form.ip}        onChange={set('ip')}        ipOnly />
      <SelectorTipo valor={form.tipo} onChange={set('tipo')} />
      <CampoPassword value={form.contrasena} onChange={set('contrasena')} />
      <TouchableOpacity
        style={[det.btnGuardar, guardando && { opacity: 0.6 }]}
        onPress={onGuardar}
        disabled={guardando}
        activeOpacity={0.8}
      >
        {guardando
          ? <ActivityIndicator color="#fff" />
          : <Text style={det.btnGuardarTxt}>{labelBoton}</Text>}
      </TouchableOpacity>
    </>
  );
}

// ── Modal detalle ─────────────────────────────────────────────────────────────

function ModalDetalle({ item, visible, onClose, onGuardado, onEliminado }) {
  const [modo,      setModo]      = useState('ver');
  const [form,      setForm]      = useState(VACIO);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (item) { setForm({ ...item }); setModo('ver'); }
  }, [item]);

  if (!item) return null;

  const handleGuardar = async () => {
    if (!form.nombre.trim()) return Alert.alert('Campo requerido', 'Ingresa el Nombre.');
    if (!form.tipo)          return Alert.alert('Campo requerido', 'Selecciona el Tipo.');
    setGuardando(true);
    try {
      await actualizarAntena(form);
      onGuardado({ ...form });
      setModo('ver');
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardando(false); }
  };

  const handleEliminar = () =>
    Alert.alert('Eliminar antena', `¿Eliminar "${item.nombre || 'esta antena'}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        await eliminarAntena(item.id);
        onEliminado(item.id);
        onClose();
      }},
    ]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={det.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor="#0B1020" />
        <View style={det.header}>
          <TouchableOpacity onPress={onClose} style={det.btnBack}>
            <View style={det.btnBackInner}><Text style={det.btnBackTxt}>←</Text></View>
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 8 }}>
            <Text style={det.headerTitulo} numberOfLines={1}>{item.nombre || 'Antena'}</Text>
            <Text style={det.headerSub}>{item.tipo || 'Sin tipo'}</Text>
          </View>
          {modo === 'ver' && (
            <TouchableOpacity onPress={() => setModo('editar')} style={det.btnEdit}>
              <View style={det.btnEditInner}><Text style={{ fontSize: 16, color: '#fff' }}>✏️</Text></View>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleEliminar} style={det.btnDel}>
            <View style={det.btnDelInner}><Text style={{ fontSize: 16, color: '#fff' }}>🗑</Text></View>
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {modo === 'ver' ? (
            <View style={det.seccion}>
              <Text style={det.seccionTitulo}>Datos de la Antena</Text>
              <Fila label="Nombre"    valor={item.nombre} />
              <Fila label="Ubicación" valor={item.ubicacion} />
              <Fila label="Modelo"    valor={item.modelo} />
              <Fila label="IP"        valor={item.ip} />
              <View style={det.fila}>
                <Text style={det.filaLabel}>Tipo</Text>
                <TipoBadge tipo={item.tipo} />
              </View>
              {!!item.contrasena && <FilaPassword valor={item.contrasena} />}
            </View>
          ) : (
            <FormAntena
              form={form} setForm={setForm}
              onGuardar={handleGuardar} guardando={guardando}
              labelBoton="Guardar cambios"
            />
          )}
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}


function FilaPassword({ valor }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={det.fila}>
      <Text style={det.filaLabel}>Contraseña</Text>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[det.filaValor, !visible && { letterSpacing: 3, color: '#64748B' }]}>
          {visible ? valor : '●●●●●●●●'}
        </Text>
        <TouchableOpacity onPress={() => setVisible(v => !v)} hitSlop={{ top:8,bottom:8,left:8,right:8 }}>
          <Text style={{ fontSize: 16 }}>{visible ? '🙈' : '👁️'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Modal nuevo ───────────────────────────────────────────────────────────────

function ModalNuevo({ visible, onClose, onGuardado }) {
  const [form,      setForm]      = useState(VACIO);
  const [guardando, setGuardando] = useState(false);

  const handleGuardar = async () => {
    if (!form.nombre.trim()) return Alert.alert('Campo requerido', 'Ingresa el Nombre.');
    if (!form.tipo)          return Alert.alert('Campo requerido', 'Selecciona el Tipo.');
    setGuardando(true);
    try {
      const nueva = await guardarAntena(form);
      onGuardado(nueva);
      setForm(VACIO);
      onClose();
    } catch (e) { Alert.alert('Error al guardar', e.message); }
    finally { setGuardando(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => { setForm(VACIO); onClose(); }}>
      <SafeAreaView style={det.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor="#0B1020" />
        <View style={det.header}>
          <TouchableOpacity onPress={() => { setForm(VACIO); onClose(); }} style={det.btnBack}>
            <View style={det.btnBackInner}><Text style={det.btnBackTxt}>✕</Text></View>
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 8 }}>
            <Text style={det.headerTitulo}>Nueva Antena</Text>
            <Text style={det.headerSub}>Registro de inventario</Text>
          </View>
        </View>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <FormAntena
            form={form} setForm={setForm}
            onGuardar={handleGuardar} guardando={guardando}
            labelBoton="➕  Guardar antena"
          />
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// ── Pantalla principal ────────────────────────────────────────────────────────

export default function AntenasScreen({ onMenuPress }) {
  const [items,       setItems]       = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [query,       setQuery]       = useState('');
  const [seleccion,   setSeleccion]   = useState(null);
  const [modalDet,    setModalDet]    = useState(false);
  const [modalNuevo,  setModalNuevo]  = useState(false);

  const cargar = useCallback(async (texto = '') => {
    setCargando(true);
    try {
      const res = texto.trim() ? await buscarAntenas(texto) : await obtenerAntenas();
      setItems(res);
    } catch (e) { Alert.alert('Error', e.message); setItems([]); }
    finally { setCargando(false); }
  }, []);

  useEffect(() => { cargar(''); }, [cargar]);
  useEffect(() => {
    const t = setTimeout(() => cargar(query), 300);
    return () => clearTimeout(t);
  }, [query, cargar]);

  return (
    <SafeAreaView style={lst.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0B1020" />

      <View style={lst.header}>
        <TouchableOpacity onPress={onMenuPress} style={lst.menuBtn} hitSlop={{ top:8,bottom:8,left:8,right:8 }}>
          <View style={lst.menuBtnInner}><Ionicons name="grid-outline" size={18} color="#fff" /></View>
        </TouchableOpacity>
        <Text style={lst.headerTitulo}>Inventario Antenas</Text>
        <TouchableOpacity style={lst.nuevoBtn} onPress={() => setModalNuevo(true)}>
          <Text style={lst.nuevoBtnTxt}>＋ Nuevo</Text>
        </TouchableOpacity>
      </View>

      <View style={lst.buscadorWrap}>
        <Text style={{ fontSize: 16, marginRight: 8, opacity: 0.5 }}>🔍</Text>
        <TextInput
          style={lst.buscador}
          placeholder="Nombre, modelo, IP, tipo..."
          placeholderTextColor="#94A3B8"
          value={query}
          onChangeText={setQuery}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top:8,bottom:8,left:8,right:8 }}>
            <Text style={{ color: '#94A3B8', fontSize: 15 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ paddingHorizontal: 16, marginBottom: 4 }}>
        <Text style={{ fontSize: 12, color: '#64748B' }}>
          {cargando ? 'Cargando...' : `${items.length} antena${items.length !== 1 ? 's' : ''}`}
        </Text>
      </View>

      {cargando ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color="#4F46E5" size="large" />
          <Text style={{ color: '#94A3B8', marginTop: 12 }}>Cargando antenas...</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => String(item.id)}
          renderItem={({ item }) => (
            <TarjetaAntena item={item} onPress={a => { setSeleccion(a); setModalDet(true); }} />
          )}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 30 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={() => (
            <View style={{ alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 }}>
              <View style={{ width: 80, height: 80, borderRadius: 24, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <Text style={{ fontSize: 40 }}>📡</Text>
              </View>
              <Text style={{ fontSize: 17, fontWeight: 'bold', color: '#0F172A', marginBottom: 8 }}>
                {query ? 'Sin resultados' : 'Sin antenas registradas'}
              </Text>
              <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 20, marginBottom: 28 }}>
                {query ? `No se encontraron resultados para "${query}"` : 'Toca "+ Nuevo" para registrar la primera antena.'}
              </Text>
              {!query && (
                <TouchableOpacity
                  style={{ backgroundColor: '#4F46E5', borderRadius: 14, paddingHorizontal: 28, paddingVertical: 13 }}
                  onPress={() => setModalNuevo(true)}
                >
                  <Text style={{ color: '#fff', fontSize: 14, fontWeight: 'bold' }}>＋ Registrar antena</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}

      <ModalNuevo
        visible={modalNuevo}
        onClose={() => setModalNuevo(false)}
        onGuardado={nueva => setItems(prev => [nueva, ...prev])}
      />
      <ModalDetalle
        item={seleccion}
        visible={modalDet}
        onClose={() => setModalDet(false)}
        onGuardado={act => setItems(prev => prev.map(i => i.id === act.id ? act : i))}
        onEliminado={id => setItems(prev => prev.filter(i => i.id !== id))}
      />
    </SafeAreaView>
  );
}

// ── Estilos ───────────────────────────────────────────────────────────────────

const sf = StyleSheet.create({
  wrap:      { marginBottom: 14 },
  label:     { ...UI.etiqueta, marginBottom: 8 },
  row:       { flexDirection: 'row', gap: 10 },
  btn: { ...UI.opcion, flex: 1 },
  btnTxt:    { ...UI.opcionTxt },
  campoWrap: { marginBottom: 14 },
  campoLabel:{ ...UI.etiqueta, marginBottom: 5 },
  campoInput:{ ...UI.campo },
  pwRow: { flexDirection: 'row', alignItems: 'center' },
  pwToggle: {
    borderWidth: 1, borderColor: '#E2E8F0',
    borderTopRightRadius: 12, borderBottomRightRadius: 12,
    paddingHorizontal: 12, paddingVertical: 11,
    backgroundColor: '#F4F6FB',
    alignItems: 'center', justifyContent: 'center',
  },
  pwToggleIco: { fontSize: 18 },
});

const tb = StyleSheet.create({
  badge: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4 },
  txt:   { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
});


const lst = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#F8FAFC' },
  header: { ...UI.cabecera, flexDirection: 'row' },
  menuBtn: {},
  menuBtnInner: { ...UI.cabeceraBoton },
  headerTitulo: { ...UI.cabeceraTitulo, flex: 1 },
  nuevoBtn:     { ...UI.cabeceraAccion },
  nuevoBtnTxt:  { ...UI.cabeceraAccionTxt },
  buscadorWrap: { ...UI.buscador, margin: 12 },
  buscador: { ...UI.buscadorTxt, flex: 1 },
});

const det = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { ...UI.cabecera, flexDirection: 'row' },
  btnBack: {},
  btnBackInner: { ...UI.cabeceraBoton },
  btnBackTxt:   { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  headerTitulo: { ...UI.cabeceraTitulo },
  headerSub:    { ...UI.cabeceraSub, marginTop: 1 },
  btnEdit: {},
  btnEditInner: { ...UI.cabeceraBoton },
  btnDel: {},
  btnDelInner:  { ...UI.cabeceraBoton },
  seccion: { ...UI.panel, marginBottom: 12 },
  seccionTitulo: { ...UI.tituloPanel },
  fila:       { ...UI.dato },
  filaLabel:  { ...UI.datoEtiqueta },
  filaValor:  { ...UI.datoValor },
  btnGuardar: { ...UI.boton, marginTop: 8 },
  btnGuardarTxt: { ...UI.botonTxt },
});
