import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../components/Pantalla';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import {
  obtenerReciclajes, guardarReciclaje, actualizarReciclaje,
  eliminarReciclaje, buscarEquipo,
} from '../services/ReciclajeService';
import { generarReciclajeExcel, compartirExcelReciclaje } from '../services/ExcelReciclajeService';
import { RECICLAJE_MAX_EQUIPOS, MOTIVOS_RECICLAJE, conCodigo, equipoVacio } from '../constants/reciclajeConstantes';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { BotonIcono, CampoLabel, Ficha, Seccion } from '../components/ui';
import CampoListado from '../components/CampoListado';
import ResumenReciclaje from '../components/ResumenReciclaje';
import { destinoDeProveedor, useProveedores } from '../services/CatalogosService';
import { C, UI } from '../theme';

const ACCENT = '#4F46E5';

const VACIO = {
  fecha: new Date().toISOString().slice(0, 10),
  destinatarioEmpresa: '', destinatarioDireccion: '',
  destinatarioNombre: '', recibidoPor: '',
  motivos: [], motivoOtro: '', observaciones: '',
  equipos: [equipoVacio()],
};

/* ── Helpers visuales ────────────────────────────────────────────────────── */


/* ── Fila de equipo (con búsqueda por código de activo) ─────────────────── */
function FilaEquipo({ item, index, onChange, onEliminar, permiteEliminar }) {
  const [busqueda, setBusqueda] = useState(''); // '' | 'buscando' | 'no'
  const espera  = useRef(null);
  const llenado = useRef(null); // lo que puso la última búsqueda, para quitarlo si cambia el código
  const set = (campo) => (val) => onChange(index, eq => ({ ...eq, [campo]: val }));

  useEffect(() => () => clearTimeout(espera.current), []);

  function cambiarCodigo(codigo) {
    const antes = llenado.current;
    llenado.current = null;
    onChange(index, eq => ({
      ...eq, codigo,
      noSerie:     antes && eq.noSerie === antes.noSerie ? '' : eq.noSerie,
      descripcion: antes && eq.descripcion === antes.descripcion ? '' : eq.descripcion,
    }));
    clearTimeout(espera.current);
    setBusqueda('');
    const buscado = codigo.trim();
    if (!buscado || /^n\/?a?$/i.test(buscado)) return; // NA: equipo sin activo, se llena a mano
    const turno = setTimeout(async () => {
      setBusqueda('buscando');
      const hallado = await buscarEquipo(buscado);
      if (espera.current !== turno) return; // el código cambió mientras se buscaba
      setBusqueda(hallado ? '' : 'no');
      if (!hallado) return;
      llenado.current = hallado;
      onChange(index, eq => ({ ...eq, noSerie: hallado.noSerie || eq.noSerie, descripcion: hallado.descripcion || eq.descripcion }));
    }, 600);
    espera.current = turno;
  }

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

      <CampoLabel label="Código" />
      <TextInput value={item.codigo} onChangeText={cambiarCodigo}
        placeholder="Código de activo, o NA si no tiene" placeholderTextColor="#94A3B8" style={s.input}
        autoCapitalize="characters" autoCorrect={false} />
      {busqueda === 'buscando' && (
        <View style={s.buscandoWrap}>
          <ActivityIndicator size="small" color={ACCENT} />
          <Text style={s.buscandoTxt}>Buscando el activo...</Text>
        </View>
      )}
      {busqueda === 'no' && <Text style={s.nota}>No se encontró ese activo. Escribe la serie y la descripción.</Text>}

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
      ? { ...VACIO, ...registro, equipos: registro.equipos?.length ? registro.equipos.map(conCodigo) : [equipoVacio()] }
      : { ...VACIO, equipos: [equipoVacio()] });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  // Destinatario: se elige un proveedor de Configuración y de ahí salen su dirección y su nombre
  const proveedores = useProveedores(visible);
  const destino = destinoDeProveedor(proveedores, form.destinatarioEmpresa);
  const sinElegir = proveedores.length > 0 && !form.destinatarioEmpresa;
  // Solo se bloquea lo que coincide con el proveedor: un acta antigua con otros datos los conserva y se puede corregir
  const direccionFija = sinElegir || (!!destino?.direccion && form.destinatarioDireccion === destino.direccion);
  const nombreFijo    = sinElegir || (!!destino && form.destinatarioNombre === destino.nombre);

  function elegirEmpresa(valor) {
    const d = proveedores.length ? destinoDeProveedor(proveedores, valor) : null;
    setForm(f => proveedores.length
      ? { ...f, destinatarioEmpresa: d?.empresa ?? valor, destinatarioDireccion: d?.direccion ?? '', destinatarioNombre: d?.nombre ?? '' }
      : { ...f, destinatarioEmpresa: valor });
  }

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
      equipos[index] = nuevo(equipos[index]);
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
          <View style={sh.header}>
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
            <View style={{ marginTop: 12 }}>
              <CampoListado label="Empresa *" value={form.destinatarioEmpresa} onChange={elegirEmpresa} opciones={proveedores.map(p => p.nombre)} />
            </View>

            <CampoLabel label="📍 Dirección" />
            <TextInput value={form.destinatarioDireccion} onChangeText={set('destinatarioDireccion')}
              editable={!direccionFija} multiline placeholder={sinElegir ? 'Se llena al elegir la empresa' : ''}
              placeholderTextColor="#94A3B8" style={[s.input, direccionFija && s.fijo]} autoCapitalize="characters" />
            {!!destino && !destino.direccion && <Text style={s.nota}>Este proveedor no tiene dirección registrada en Configuración.</Text>}

            <CampoLabel label="👤 Destinatario (nombre)" />
            <TextInput value={form.destinatarioNombre} onChangeText={set('destinatarioNombre')}
              editable={!nombreFijo} placeholder={sinElegir ? 'Se llena al elegir la empresa' : ''}
              placeholderTextColor="#94A3B8" style={[s.input, nombreFijo && s.fijo]} autoCapitalize="characters" />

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
              style={[sh.btnGuardar, guardando && sh.btnDis]}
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
function TarjetaReciclaje({ item, onPress, onEliminar, onCompartir, compartiendo, marcada, onMarcar }) {
  return (
    <Ficha modulo="reciclaje" onPress={() => onPress(item)}
      id={item.numero ? `No. ${item.numero}` : ''} estado={!item.numero && item._offline ? 'Sin sincronizar' : ''} tono="alerta"
      titulo={item.destinatarioEmpresa}
      datos={[['Destinatario', item.destinatarioNombre], ['Equipos', String(item.equipos?.length || 0)]]}
      fecha={item.fecha}
      acciones={(
        <>
          <BotonIcono icono={marcada ? 'checkbox' : 'square-outline'} etiqueta={marcada ? 'Quitar del resumen' : 'Elegir para el resumen'} onPress={() => onMarcar(item.id)} />
          <BotonIcono icono="document-outline" etiqueta="Compartir Excel" cargando={compartiendo} onPress={() => onCompartir(item)} />
          <BotonIcono icono="trash-outline" peligro etiqueta="Eliminar" onPress={() => onEliminar(item.id)} />
        </>
      )} />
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
  const [marcadas,     setMarcadas]     = useState([]); // actas elegidas para el resumen
  const [resumen,      setResumen]      = useState(false);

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
      r.destinatarioEmpresa, r.destinatarioNombre, (r.motivos || []).join(' '), String(r.numero || ''), r.fecha,
      ...(r.equipos || []).map(eq => eq.descripcion),
    ].some(v => (v || '').toLowerCase().includes(q));
  });

  const elegidas = lista.filter(r => marcadas.includes(r.id));
  const marcar = id => setMarcadas(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id]));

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
          placeholder="Buscar por empresa, equipo o fecha (2026-12)..."
          placeholderTextColor="#94A3B8" style={s.searchInput}
        />
        {busqueda ? (
          <TouchableOpacity onPress={() => setBusqueda('')}>
            <Text style={{ color: '#94A3B8', fontSize: 15 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {!cargando && (elegidas.length > 0 || filtradas.length > 0) && (
        <View style={s.barraResumen}>
          <Text style={s.barraTxt}>{elegidas.length ? `${elegidas.length} elegida(s)` : `${filtradas.length} acta(s)`}</Text>
          {elegidas.length > 0 && (
            <TouchableOpacity onPress={() => setMarcadas([])} hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}>
              <Text style={s.barraLink}>Quitar</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={s.barraBtn} onPress={() => setResumen(true)} activeOpacity={0.8} accessibilityRole="button">
            <Ionicons name="stats-chart-outline" size={15} color={C.primary} />
            <Text style={s.barraBtnTxt}>{elegidas.length ? 'Ver resumen' : 'Resumen de todas'}</Text>
          </TouchableOpacity>
        </View>
      )}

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
          extraData={marcadas}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TarjetaReciclaje
              item={item} onPress={abrirEditar} onEliminar={confirmarEliminar}
              onCompartir={compartir} compartiendo={compartiendoId === item.id}
              marcada={marcadas.includes(item.id)} onMarcar={marcar}
            />
          )}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 20 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {resumen && <ResumenReciclaje actas={elegidas.length ? elegidas : filtradas} onClose={() => setResumen(false)} />}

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

  barraResumen: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 14, marginTop: 8 },
  barraTxt:     { flex: 1, fontSize: 12, color: C.t2 },
  barraLink:    { fontSize: 12, fontWeight: '700', color: C.primary },
  barraBtn:     { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.primarySoft },
  barraBtnTxt:  { fontSize: 12.5, fontWeight: '700', color: C.primary },

  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt: { ...UI.vacioTitulo },
  emptySub: { ...UI.vacioTxt, marginTop: 4, textAlign: 'center' },

  input:        { ...UI.campo },
  fijo:         { backgroundColor: '#F1F5F9', color: C.t2 },
  nota:         { fontSize: 11, color: '#B45309', marginTop: 4 },
  multiline:    { minHeight: 80 },
  row:          { flexDirection: 'row', gap: 10 },
  col:          { flex: 1 },

  buscandoWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  buscandoTxt:  { fontSize: 11, color: '#64748B' },

  filaEquipo:        { ...UI.panel, marginBottom: 12 },
  filaEquipoHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  filaEquipoTitulo:  { fontSize: 12, fontWeight: '800', color: ACCENT, textTransform: 'uppercase', letterSpacing: 0.5 },
  filaEquipoElim:    { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },

  btnAgregarEquipo:    { ...UI.botonSecundario, marginBottom: 10 },
  btnAgregarEquipoTxt: { ...UI.botonSecundarioTxt },

  motivosWrap:      { gap: 6 },
  motivoChip:       { ...UI.opcion, flexDirection: 'row', alignItems: 'center', gap: 8 },
  motivoChipActivo: { ...UI.opcionActiva },
  motivoCheck:      { fontSize: 15, color: '#94A3B8' },
  motivoTxt:        { ...UI.opcionTxt, flex: 1 },
  motivoTxtActivo:  { ...UI.opcionTxtActiva },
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
