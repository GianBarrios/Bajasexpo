import React, { useState, useEffect, useCallback } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Alert, Modal, ScrollView, ActivityIndicator, StatusBar, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  guardarAntena, obtenerAntenas, buscarAntenas,
  actualizarAntena, eliminarAntena, TIPOS_ANTENA,
} from '../services/AntenasService';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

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
          placeholderTextColor="#B0BAC0"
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
        placeholderTextColor="#B0BAC0"
        keyboardType={ipOnly ? 'decimal-pad' : (keyboard || 'default')}
        autoCapitalize={ipOnly ? 'none' : 'characters'}
      />
    </View>
  );
}

// ── Tarjeta ───────────────────────────────────────────────────────────────────

function TarjetaAntena({ item, onPress }) {
  return (
    <TouchableOpacity style={tst.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={{ height: 3, backgroundColor: '#FF6F00' }} />
      <View style={{ padding: 14 }}>
        <View style={tst.top}>
          <View style={tst.nombreBadge}>
            <Text style={tst.nombreTxt} numberOfLines={1}>{item.nombre || '—'}</Text>
          </View>
          <TipoBadge tipo={item.tipo} />
        </View>
        <Text style={tst.modelo}>{item.modelo || 'Sin modelo'}</Text>
        <Text style={tst.sub}>
          {[item.ubicacion, item.ip && `IP: ${item.ip}`].filter(Boolean).join('  ·  ') || '—'}
        </Text>
      </View>
    </TouchableOpacity>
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
              <View style={det.btnEditInner}><Text style={{ fontSize: 16 }}>✏️</Text></View>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleEliminar} style={det.btnDel}>
            <View style={det.btnDelInner}><Text style={{ fontSize: 16 }}>🗑</Text></View>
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

function Fila({ label, valor }) {
  return (
    <View style={det.fila}>
      <Text style={det.filaLabel}>{label}</Text>
      <Text style={det.filaValor}>{valor || '—'}</Text>
    </View>
  );
}

function FilaPassword({ valor }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={det.fila}>
      <Text style={det.filaLabel}>Contraseña</Text>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[det.filaValor, !visible && { letterSpacing: 3, color: '#888' }]}>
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
          placeholderTextColor="#B0BAC0"
          value={query}
          onChangeText={setQuery}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top:8,bottom:8,left:8,right:8 }}>
            <Text style={{ color: '#B0B8B0', fontSize: 15 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ paddingHorizontal: 16, marginBottom: 4 }}>
        <Text style={{ fontSize: 12, color: '#6B7B6B' }}>
          {cargando ? 'Cargando...' : `${items.length} antena${items.length !== 1 ? 's' : ''}`}
        </Text>
      </View>

      {cargando ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color="#FF6F00" size="large" />
          <Text style={{ color: '#9E9E9E', marginTop: 12 }}>Cargando antenas...</Text>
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
              <View style={{ width: 80, height: 80, borderRadius: 24, backgroundColor: '#FFF3E0', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <Text style={{ fontSize: 40 }}>📡</Text>
              </View>
              <Text style={{ fontSize: 17, fontWeight: 'bold', color: '#3a4a3a', marginBottom: 8 }}>
                {query ? 'Sin resultados' : 'Sin antenas registradas'}
              </Text>
              <Text style={{ fontSize: 13, color: '#8A9A8A', textAlign: 'center', lineHeight: 20, marginBottom: 28 }}>
                {query ? `No se encontraron resultados para "${query}"` : 'Toca "+ Nuevo" para registrar la primera antena.'}
              </Text>
              {!query && (
                <TouchableOpacity
                  style={{ backgroundColor: '#FF6F00', borderRadius: 14, paddingHorizontal: 28, paddingVertical: 13 }}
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
  label:     { fontSize: 12, fontWeight: '700', color: '#555', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  row:       { flexDirection: 'row', gap: 10 },
  btn: {
    flex: 1, paddingVertical: 12, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#D0D8E8',
    backgroundColor: '#F5F7FF', alignItems: 'center',
  },
  btnTxt:    { fontSize: 14, color: '#555', fontWeight: '600' },
  campoWrap: { marginBottom: 14 },
  campoLabel:{ fontSize: 12, fontWeight: '700', color: '#555', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 },
  campoInput:{
    borderWidth: 1, borderColor: '#D8E4D8', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 14, color: '#1a2a1a', backgroundColor: '#FAFCFA',
  },
  pwRow: { flexDirection: 'row', alignItems: 'center' },
  pwToggle: {
    borderWidth: 1, borderColor: '#D8E4D8',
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

const tst = StyleSheet.create({
  tarjeta: {
    backgroundColor: '#fff', borderRadius: 16, marginBottom: 10,
    overflow: 'hidden', elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 1 }, shadowRadius: 4,
  },
  top:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  nombreBadge: { flex: 1, marginRight: 8, backgroundColor: '#FFF3E0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#FFCC80' },
  nombreTxt:   { color: '#E65100', fontSize: 12, fontWeight: 'bold' },
  modelo:      { fontSize: 15, fontWeight: 'bold', color: '#1a2a1a', marginBottom: 3 },
  sub:         { fontSize: 12.5, color: '#5a6a5a' },
});

const lst = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#F5F0EB' },
  header: {
    backgroundColor: '#0B1020', flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 8,
  },
  menuBtn: {},
  menuBtnInner: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  menuIco:      { color: '#fff', fontSize: 18 },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 17, fontWeight: 'bold', textAlign: 'center' },
  nuevoBtn:     { backgroundColor: '#FF6F00', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  nuevoBtnTxt:  { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  buscadorWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', margin: 12,
    borderRadius: 14, borderWidth: 1, borderColor: '#E8DDD8',
    paddingHorizontal: 12, elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 1 }, shadowRadius: 4,
  },
  buscador: { flex: 1, paddingVertical: 11, fontSize: 14, color: '#1a2a2a' },
});

const det = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F0EB' },
  header: {
    backgroundColor: '#0B1020', flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, gap: 8,
  },
  btnBack: {},
  btnBackInner: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  btnBackTxt:   { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  headerTitulo: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  headerSub:    { color: 'rgba(255,255,255,0.55)', fontSize: 11, marginTop: 1 },
  btnEdit: {},
  btnEditInner: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  btnDel: {},
  btnDelInner:  { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(239,68,68,0.2)', alignItems: 'center', justifyContent: 'center' },
  seccion: { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 12, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  seccionTitulo: { fontSize: 11, fontWeight: '700', color: '#8A9A8A', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F4F6FB' },
  fila:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F8FAF8' },
  filaLabel:  { width: '40%', fontSize: 12, color: '#8A9A8A', fontWeight: '500' },
  filaValor:  { flex: 1, fontSize: 12, color: '#2a3a2a', lineHeight: 17 },
  btnGuardar: { backgroundColor: '#FF6F00', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 8, elevation: 2 },
  btnGuardarTxt: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
});
