import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import {
  obtenerReciclajes, guardarReciclaje, actualizarReciclaje,
  eliminarReciclaje, buscarBajaPorActivo,
} from '../services/ReciclajeService';
import { generarReciclajeExcel, compartirExcelReciclaje } from '../services/ExcelReciclajeService';
import { RECICLAJE_MAX_EQUIPOS, MOTIVOS_RECICLAJE, equipoVacio } from '../constants/reciclajeConstantes';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

const ACCENT = '#16A34A';

const VACIO = {
  fecha: new Date().toISOString().slice(0, 10),
  destinatarioEmpresa: '', destinatarioDireccion: '',
  destinatarioNombre: '', recibidoPor: '',
  motivos: [], motivoOtro: '', observaciones: '',
  equipos: [equipoVacio()],
};

/* ── Helpers visuales ────────────────────────────────────────────────────── */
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

/* ── Fila de equipo (con búsqueda por código de activo) ─────────────────── */
function FilaEquipo({ item, index, onChange, onEliminar, permiteEliminar }) {
  const [buscando, setBuscando] = useState(false);
  const debounceRef = useRef(null);

  const set = (campo) => (val) => onChange(index, { ...item, [campo]: val });

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!item.codigoActivo?.trim()) return;
    debounceRef.current = setTimeout(async () => {
      setBuscando(true);
      const baja = await buscarBajaPorActivo(item.codigoActivo);
      setBuscando(false);
      if (baja) {
        onChange(index, { ...item, codigo: baja.codigo, descripcion: baja.descripcion });
      }
    }, 600);
    return () => clearTimeout(debounceRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.codigoActivo]);

  return (
    <View style={s.filaEquipo}>
      <View style={s.filaEquipoHeader}>
        <Text style={s.filaEquipoTitulo}>Equipo {index + 1}</Text>
        {permiteEliminar && (
          <TouchableOpacity onPress={() => onEliminar(index)} style={s.filaEquipoElim}>
            <Text style={{ fontSize: 14 }}>🗑</Text>
          </TouchableOpacity>
        )}
      </View>

      <CampoLabel label="🏷 Código de activo (opcional)" />
      <TextInput value={item.codigoActivo} onChangeText={set('codigoActivo')}
        placeholder="Ej: 12345" placeholderTextColor="#94A3B8" style={s.input}
        keyboardType="numeric" />
      {buscando && (
        <View style={s.buscandoWrap}>
          <ActivityIndicator size="small" color={ACCENT} />
          <Text style={s.buscandoTxt}>Buscando en bajas registradas...</Text>
        </View>
      )}

      <View style={s.row}>
        <View style={s.col}>
          <CampoLabel label="Cantidad" />
          <TextInput value={item.cantidad} onChangeText={set('cantidad')}
            placeholderTextColor="#94A3B8" style={s.input} keyboardType="numeric" />
        </View>
        <View style={s.col}>
          <CampoLabel label="U/M" />
          <TextInput value={item.um} onChangeText={set('um')}
            placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />
        </View>
      </View>

      <CampoLabel label="No. de serie" />
      <TextInput value={item.noSerie} onChangeText={set('noSerie')}
        placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />

      <CampoLabel label="Código" />
      <TextInput value={item.codigo} onChangeText={set('codigo')}
        placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />

      <CampoLabel label="Descripción" />
      <TextInput value={item.descripcion} onChangeText={set('descripcion')}
        placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />
    </View>
  );
}

/* ── Modal formulario ────────────────────────────────────────────────────── */
function ModalForm({ visible, onClose, registro, onGuardado }) {
  const [form,      setForm]  = useState({ ...VACIO });
  const [guardando, setG]     = useState(false);
  const [error,     setError] = useState('');
  const esNuevo = !registro?.id;

  useEffect(() => {
    if (!visible) return;
    setForm(registro
      ? { ...VACIO, ...registro, equipos: registro.equipos?.length ? registro.equipos : [equipoVacio()] }
      : { ...VACIO, equipos: [equipoVacio()] });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function toggleMotivo(motivo) {
    setForm(f => {
      const activo = f.motivos.includes(motivo);
      const motivos = activo ? f.motivos.filter(m => m !== motivo) : [...f.motivos, motivo];
      return { ...f, motivos, motivoOtro: motivos.includes('Otros') ? f.motivoOtro : '' };
    });
  }

  function cambiarEquipo(index, nuevo) {
    setForm(f => {
      const equipos = [...f.equipos];
      equipos[index] = nuevo;
      return { ...f, equipos };
    });
  }

  function agregarEquipo() {
    if (form.equipos.length >= RECICLAJE_MAX_EQUIPOS) {
      Alert.alert('Límite alcanzado', `El acta admite hasta ${RECICLAJE_MAX_EQUIPOS} equipos.`);
      return;
    }
    setForm(f => ({ ...f, equipos: [...f.equipos, equipoVacio()] }));
  }

  function eliminarEquipo(index) {
    setForm(f => ({ ...f, equipos: f.equipos.filter((_, i) => i !== index) }));
  }

  async function guardar() {
    if (!form.destinatarioEmpresa.trim()) {
      setError('La empresa destinataria es obligatoria.');
      return;
    }
    const equiposValidos = form.equipos.filter(eq =>
      eq.descripcion?.trim() || eq.codigo?.trim() || eq.noSerie?.trim()
    );
    if (equiposValidos.length === 0) {
      setError('Agrega al menos un equipo con código, serie o descripción.');
      return;
    }

    setG(true); setError('');
    try {
      const datos = { ...form, equipos: equiposValidos };
      if (esNuevo) {
        await guardarReciclaje(datos);
      } else {
        await actualizarReciclaje(registro.id, datos);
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
          <View style={[sh.header, { backgroundColor: ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>
                  ♻️  {esNuevo ? 'Nueva Acta de Reciclaje' : 'Editar Acta de Reciclaje'}
                </Text>
                <Text style={sh.sub}>Envío de desechos informáticos</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>

            <Seccion label="FECHA" />
            <CampoLabel label="📅 Fecha del envío (AAAA-MM-DD)" />
            <TextInput value={form.fecha} onChangeText={set('fecha')}
              placeholder="2026-10-30" placeholderTextColor="#94A3B8" style={s.input} />

            <Seccion label="DESTINATARIO" />
            <CampoLabel label="🏢 Empresa *" />
            <TextInput value={form.destinatarioEmpresa} onChangeText={set('destinatarioEmpresa')}
              placeholder="Ej: Recicladora Guatemala S.A."
              placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />

            <CampoLabel label="📍 Dirección" />
            <TextInput value={form.destinatarioDireccion} onChangeText={set('destinatarioDireccion')}
              placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />

            <CampoLabel label="👤 Destinatario (nombre)" />
            <TextInput value={form.destinatarioNombre} onChangeText={set('destinatarioNombre')}
              placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />

            <CampoLabel label="✍️ Recibido por" />
            <TextInput value={form.recibidoPor} onChangeText={set('recibidoPor')}
              placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />

            <Seccion label="MOTIVO DEL ENVÍO (puedes elegir varios)" />
            <View style={s.motivosWrap}>
              {MOTIVOS_RECICLAJE.map(motivo => {
                const activo = form.motivos.includes(motivo);
                return (
                  <TouchableOpacity key={motivo} onPress={() => toggleMotivo(motivo)}
                    style={[s.motivoChip, activo && s.motivoChipActivo]} activeOpacity={0.75}>
                    <Text style={s.motivoCheck}>{activo ? '☑' : '☐'}</Text>
                    <Text style={[s.motivoTxt, activo && s.motivoTxtActivo]}>{motivo}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {form.motivos.includes('Otros') && (
              <TextInput value={form.motivoOtro} onChangeText={set('motivoOtro')}
                placeholder="Especifica el motivo..."
                placeholderTextColor="#94A3B8" style={[s.input, { marginTop: 8 }]}
                autoCapitalize="sentences" />
            )}

            <Seccion label="OBSERVACIONES" />
            <TextInput value={form.observaciones} onChangeText={set('observaciones')}
              placeholderTextColor="#94A3B8" style={[s.input, s.multiline]}
              multiline numberOfLines={3} textAlignVertical="top" />

            <Seccion label={`EQUIPOS (${form.equipos.length}/${RECICLAJE_MAX_EQUIPOS})`} />
            {form.equipos.map((eq, i) => (
              <FilaEquipo
                key={i} item={eq} index={i}
                onChange={cambiarEquipo} onEliminar={eliminarEquipo}
                permiteEliminar={form.equipos.length > 1}
              />
            ))}
            <TouchableOpacity style={s.btnAgregarEquipo} onPress={agregarEquipo}>
              <Text style={s.btnAgregarEquipoTxt}>＋ Agregar equipo</Text>
            </TouchableOpacity>

          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: ACCENT }, guardando && sh.btnDis]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnTxt}>
                    {esNuevo ? '♻️  Guardar Acta' : '💾  Guardar cambios'}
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
function TarjetaReciclaje({ item, onPress, onEliminar, onCompartir, compartiendo }) {
  return (
    <TouchableOpacity style={tc.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[tc.barra, { backgroundColor: ACCENT }]} />
      <View style={tc.cuerpo}>
        <View style={tc.top}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flex: 1 }}>
            {item.numero ? (
              <View style={tc.numeroBadge}>
                <Text style={tc.numeroTxt}>No. {item.numero}</Text>
              </View>
            ) : item._offline ? (
              <View style={[tc.numeroBadge, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
                <Text style={[tc.numeroTxt, { color: '#92400E' }]}>📴 Sin conexión</Text>
              </View>
            ) : null}
            <Text style={tc.fecha}>{item.fecha}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity onPress={() => onCompartir(item)} style={tc.accionBtn} disabled={compartiendo}>
              {compartiendo ? <ActivityIndicator size="small" color={ACCENT} /> : <Text style={{ fontSize: 15 }}>📄</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onEliminar(item.id)} style={tc.elimBtn}>
              <Text style={{ fontSize: 15 }}>🗑</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={tc.empresa}>{item.destinatarioEmpresa || '—'}</Text>
        {item.destinatarioNombre ? <Text style={tc.meta}>👤 {item.destinatarioNombre}</Text> : null}
        <Text style={tc.meta}>📦 {item.equipos?.length || 0} equipo(s)</Text>
      </View>
    </TouchableOpacity>
  );
}

/* ── PANTALLA PRINCIPAL ──────────────────────────────────────────────────── */
export default function ReciclajeScreen({ onMenuPress }) {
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
      const data = await obtenerReciclajes();
      setLista(data);
    } catch (e) {
      Alert.alert('Error', `No se pudo cargar el listado:\n${e.message}`);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtradas = lista.filter(r => {
    const q = busqueda.toLowerCase();
    return !q || [
      r.destinatarioEmpresa, r.destinatarioNombre, (r.motivos || []).join(' '), String(r.numero || ''),
      ...(r.equipos || []).map(eq => eq.descripcion),
    ].some(v => (v || '').toLowerCase().includes(q));
  });

  function abrirNuevo()      { setEditando(null); setModalForm(true); }
  function abrirEditar(item) { setEditando(item); setModalForm(true); }

  function confirmarEliminar(id) {
    Alert.alert('Eliminar acta', '¿Estás seguro? Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          try {
            await eliminarReciclaje(id);
            cargar();
          } catch (e) {
            Alert.alert('Error', e.message);
          }
        },
      },
    ]);
  }

  async function compartir(item) {
    if (!item.numero) {
      Alert.alert('Aún sin sincronizar', 'Esta acta está guardada sin conexión y todavía no tiene número asignado. Intenta de nuevo cuando recuperes señal.');
      return;
    }
    setCompartiendoId(item.id);
    try {
      const path = await generarReciclajeExcel(item);
      await compartirExcelReciclaje(path);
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
        <Text style={s.headerTitulo} numberOfLines={1} adjustsFontSizeToFit>Envío Desechos Informáticos</Text>
        <TouchableOpacity onPress={abrirNuevo} style={s.fabBtn} activeOpacity={0.85}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>＋</Text>
        </TouchableOpacity>
      </View>

      <View style={s.searchWrap}>
        <Text style={{ fontSize: 15 }}>🔍</Text>
        <TextInput
          value={busqueda} onChangeText={setBusqueda}
          placeholder="Buscar por empresa, destinatario, equipo..."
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
          <Text style={{ fontSize: 44, marginBottom: 12 }}>♻️</Text>
          <Text style={s.emptyTxt}>Sin actas de reciclaje</Text>
          <Text style={s.emptySub}>
            {busqueda ? 'Prueba con otra búsqueda' : 'Toca ＋ para registrar un envío'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtradas}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TarjetaReciclaje
              item={item} onPress={abrirEditar} onEliminar={confirmarEliminar}
              onCompartir={compartir} compartiendo={compartiendoId === item.id}
            />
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

/* ── Estilos pantalla ────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:       { flex: 1, backgroundColor: '#F8FAFC' },
  header:       { backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center', marginHorizontal: 8 },
  fabBtn:       { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },

  searchWrap:  { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, marginTop: 12, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginBottom: 4 },
  searchInput: { flex: 1, fontSize: 14, color: '#1E293B' },

  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt: { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 13, color: '#94A3B8', marginTop: 4, textAlign: 'center' },

  input:        { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },
  multiline:    { minHeight: 80 },
  campoLabel:   { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  seccion:      { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },
  row:          { flexDirection: 'row', gap: 10 },
  col:          { flex: 1 },

  buscandoWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  buscandoTxt:  { fontSize: 11, color: '#888' },

  filaEquipo:        { backgroundColor: '#F8FAFC', borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', padding: 12, marginBottom: 12 },
  filaEquipoHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  filaEquipoTitulo:  { fontSize: 12, fontWeight: '800', color: ACCENT, textTransform: 'uppercase', letterSpacing: 0.5 },
  filaEquipoElim:    { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FFF1F1', alignItems: 'center', justifyContent: 'center' },

  btnAgregarEquipo:    { borderWidth: 1.5, borderColor: ACCENT, borderStyle: 'dashed', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginBottom: 10 },
  btnAgregarEquipoTxt: { color: ACCENT, fontWeight: '800', fontSize: 13 },

  motivosWrap:      { gap: 6 },
  motivoChip:       { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12 },
  motivoChipActivo: { backgroundColor: '#ECFDF5', borderColor: ACCENT },
  motivoCheck:      { fontSize: 15, color: '#94A3B8' },
  motivoTxt:        { fontSize: 13, color: '#475569', flex: 1 },
  motivoTxtActivo:  { color: ACCENT, fontWeight: '700' },
});

/* ── Estilos tarjeta ─────────────────────────────────────────────────────── */
const tc = StyleSheet.create({
  tarjeta:    { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6 },
  barra:      { width: 4 },
  cuerpo:     { flex: 1, padding: 13 },
  top:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  numeroBadge:{ backgroundColor: '#ECFDF5', borderRadius: 20, borderWidth: 1, borderColor: '#A7F3D0', paddingHorizontal: 10, paddingVertical: 3 },
  numeroTxt:  { fontSize: 11, fontWeight: '800', color: ACCENT },
  fecha:      { fontSize: 11, color: '#64748B', fontWeight: '600' },
  accionBtn:  { width: 32, height: 32, borderRadius: 8, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' },
  elimBtn:    { width: 32, height: 32, borderRadius: 8, backgroundColor: '#FFF1F1', alignItems: 'center', justifyContent: 'center' },
  empresa:    { fontSize: 15, fontWeight: '700', color: '#1E293B', marginBottom: 5 },
  meta:       { fontSize: 12, color: '#64748B', marginBottom: 2 },
});

/* ── Estilos sheet formulario ────────────────────────────────────────────── */
const sh = StyleSheet.create({
  sheet:      { height: '90%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  header:     { paddingTop: 4, paddingBottom: 16, paddingHorizontal: 16 },
  dragArea:   { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:   { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  titleRow:   { flexDirection: 'row', alignItems: 'center' },
  titulo:     { color: '#fff', fontSize: 16, fontWeight: '800' },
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
