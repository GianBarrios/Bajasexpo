import React, { useState, useEffect, useCallback } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Alert, Modal, ScrollView, ActivityIndicator, StatusBar, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
import DateTimePicker from '@react-native-community/datetimepicker';
import { CampoForm, SeccionHeader } from '../components/FormField';
import CampoListado from '../components/CampoListado';
import { useCatalogos } from '../services/CatalogosService';
import {
  guardarEquipo, buscarEquipos, actualizarEquipo, eliminarEquipo,
  obtenerEquipos, claveActivo, prestamosVigentes,
} from '../services/InventarioService';
import { exportarInventarioExcel, filtrarEquipos } from '../services/ReporteInventarioService';
import { C, T, R, SH, SHARED, UI } from '../theme';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { BotonIcono, Ficha, Marca } from '../components/ui';
import HistorialActivo from '../components/HistorialActivo';

// ─── Estado inicial del formulario ───────────────────────────────────────────

const VACIO = {
  activo: '', localidad: '', fecha: '', tecnico: '', ubicacion: '',
  responsableActivo: '', empresa: '', ordenC: '', estado: 'Activo', garantia: '',
  tipo: '', marca: '', modelo: '', serie: '', host: '', mac: '', ip: '',
  almacenamiento: '', ram: '', arq: '', familia: '',
  generacionSKU: '', frec: '', otros: '',
};

// ─── Selector de fecha ───────────────────────────────────────────────────────

function CampoFecha({ label, value, onChangeText }) {
  const [show, setShow] = useState(false);
  const parseDate = (str) => {
    if (!str) return new Date();
    const [y, m, d] = str.split('-').map(Number);
    if (y && m && d) return new Date(y, m - 1, d);
    return new Date();
  };
  const fmt = (date) =>
    `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={UI.etiqueta}>{label}</Text>
      <TouchableOpacity
        style={UI.campoFila}
        onPress={() => setShow(true)} activeOpacity={0.7}>
        <Text style={{ fontSize: 14, color: value ? '#1e293b' : '#94a3b8' }}>
          {value || 'Seleccionar fecha'}
        </Text>
        <Text style={{ fontSize: 16 }}>📅</Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={parseDate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, date) => {
            setShow(Platform.OS === 'ios');
            if (date) onChangeText(fmt(date));
          }}
        />
      )}
    </View>
  );
}

// ─── Estados de inventario ───────────────────────────────────────────────────

const ESTADOS_INV = [
  { label: 'Nuevo',           color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
  { label: 'Activo',          color: '#166534', bg: '#DCFCE7', border: '#BBF7D0' },
  { label: 'Reparación',      color: '#92400E', bg: '#FEF3C7', border: '#FDE68A' },
  { label: 'Proceso de baja', color: '#C2410C', bg: '#FEF0E7', border: '#FDBA74' },
  { label: 'Baja',            color: '#991B1B', bg: '#FEE2E2', border: '#FECACA' },
];

function SelectorEstado({ value, onChange }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={UI.etiqueta}>Estado</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ESTADOS_INV.map(e => {
          const sel = value === e.label;
          return (
            <TouchableOpacity
              key={e.label}
              onPress={() => onChange(e.label)}
              activeOpacity={0.75}
              style={{
                paddingHorizontal: 14, paddingVertical: 9,
                borderRadius: 10, borderWidth: 1.5,
                borderColor: sel ? e.color : '#E2E8F0',
                backgroundColor: sel ? e.bg : '#F8FAFC',
              }}>
              <Text style={{
                fontSize: 12, fontWeight: sel ? '800' : '500',
                color: sel ? e.color : '#64748B',
              }}>
                {e.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─── Selector de estado para filtros (incluye opción "Todos") ─────────────────

function SelectorEstadoFiltro({ value, onChange }) {
  const opciones = [{ label: 'Todos', color: '#475569', bg: '#F1F5F9', border: '#CBD5E1' }, ...ESTADOS_INV];
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={UI.etiqueta}>Estado</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {opciones.map(e => {
          const sel = (value === e.label) || (e.label === 'Todos' && !value);
          return (
            <TouchableOpacity
              key={e.label}
              onPress={() => onChange(e.label === 'Todos' ? '' : e.label)}
              activeOpacity={0.75}
              style={{
                paddingHorizontal: 12, paddingVertical: 8,
                borderRadius: 10, borderWidth: 1.5,
                borderColor: sel ? e.color : '#E2E8F0',
                backgroundColor: sel ? e.bg : '#F8FAFC',
              }}>
              <Text style={{
                fontSize: 12, fontWeight: sel ? '800' : '500',
                color: sel ? e.color : '#64748B',
              }}>
                {e.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─── Tarjeta de equipo en la lista ───────────────────────────────────────────

function TarjetaEquipo({ equipo, prestamo, onVer, onEliminar }) {
  return (
    <Ficha modulo="inventario_computo" onPress={() => onVer(equipo)}
      id={equipo.activo || '—'}
      estado={equipo._offline ? 'Sin sincronizar' : equipo.estado} tono={equipo._offline ? 'alerta' : undefined}
      titulo={[equipo.marca, equipo.modelo].filter(Boolean).join(' ') || 'Sin descripción'}
      subtitulo={[equipo.empresa, equipo.responsableActivo].filter(Boolean).join('  ·  ')}
      datos={[['Tipo', equipo.tipo], ['Serie', equipo.serie], ['Host', equipo.host], ['IP', equipo.ip]]}
      fecha={equipo.fecha}
      pie={prestamo && <Marca icono="time-outline" texto={`Prestado a ${prestamo.nombre_colaborador}`} tono="info" />}
      acciones={<BotonIcono icono="trash-outline" peligro etiqueta="Eliminar" onPress={() => onEliminar(equipo.id)} />} />
  );
}

// ─── Formulario de registro / edición ────────────────────────────────────────

function FormularioEquipo({ visible, inicial, nombreTecnico, onGuardar, onCerrar }) {
  const [datos, setDatos] = useState({ ...VACIO });
  const { nombresEmpresas, ubicaciones, areas } = useCatalogos();
  const set = (campo) => (valor) => setDatos(prev => ({ ...prev, [campo]: valor }));

  useEffect(() => {
    setDatos(inicial
      ? { ...VACIO, ...inicial }
      : { ...VACIO, tecnico: nombreTecnico || '' }
    );
  }, [inicial, visible, nombreTecnico]);

  const handleGuardar = () => {
    if (!datos.activo.trim()) {
      Alert.alert('Campo requerido', 'El campo "Activo" es obligatorio.');
      return;
    }
    onGuardar(datos);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>

        {/* Header del modal */}
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onCerrar} style={styles.modalCancelar}>
            <Text style={styles.modalCancelarTxt}>✕ Cancelar</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitulo}>
            {inicial?.id ? 'Editar Equipo' : 'Registrar Equipo'}
          </Text>
          <TouchableOpacity onPress={handleGuardar} style={styles.modalGuardar}>
            <Text style={styles.modalGuardarTxt}>Guardar</Text>
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
        >
        <ScrollView
          style={styles.formScroll}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {!!inicial?.id && !inicial._offline && !!inicial.activo && (
            <>
              <SeccionHeader titulo="HISTORIAL" />
              <HistorialActivo codigo={inicial.activo} />
            </>
          )}
          {/* ── IDENTIFICACIÓN ── */}
          <SeccionHeader titulo="IDENTIFICACIÓN" icono="🏷️" />
          <CampoForm label="Activo *"            value={datos.activo}            onChangeText={set('activo')} numeric />
          <CampoListado label="Localidad"        value={datos.localidad}         onChange={set('localidad')} opciones={areas} placeholder="Seleccionar localidad" />
          <CampoFecha label="Fecha"              value={datos.fecha}             onChangeText={set('fecha')} />
          {/* Técnico se asigna automáticamente desde el perfil del usuario logueado */}
          <View style={{ marginBottom: 12 }}>
            <Text style={UI.etiqueta}>Técnico</Text>
            <View style={[UI.campoLectura, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
              <Text style={{ fontSize: 14, color: '#94a3b8' }}>👤  </Text>
              <Text style={{ fontSize: 14, color: '#64748b' }}>{datos.tecnico || 'Se asigna automáticamente'}</Text>
            </View>
          </View>
          <CampoListado label="Ubicación"        value={datos.ubicacion}         onChange={set('ubicacion')} opciones={ubicaciones} placeholder="Seleccionar ubicación" />
          <CampoForm label="Responsable Activo"  value={datos.responsableActivo} onChangeText={set('responsableActivo')} />
          <CampoListado label="Empresa"          value={datos.empresa}           onChange={set('empresa')} opciones={nombresEmpresas} placeholder="Seleccionar empresa" />
          <CampoForm label="Orden C"             value={datos.ordenC}            onChangeText={set('ordenC')} />

          {/* ── ESTADO ── */}
          <SeccionHeader titulo="ESTADO" icono="📋" />
          <SelectorEstado value={datos.estado} onChange={v => set('estado')(v)} />
          <CampoForm label="Garantía"  value={datos.garantia} onChangeText={set('garantia')} placeholder="ej: Hasta 2026-12-01" />

          {/* ── EQUIPO ── */}
          <SeccionHeader titulo="EQUIPO" icono="🖥️" />
          <CampoForm label="Tipo"    value={datos.tipo}   onChangeText={set('tipo')}   placeholder="ej: Laptop, Desktop, Impresora" />
          <CampoForm label="Marca"   value={datos.marca}  onChangeText={set('marca')}  placeholder="ej: HP, Dell, Lenovo" />
          <CampoForm label="Modelo"  value={datos.modelo} onChangeText={set('modelo')} />
          <CampoForm label="Serie"   value={datos.serie}  onChangeText={set('serie')} />

          {/* ── RED ── */}
          <SeccionHeader titulo="RED" icono="🌐" />
          <CampoForm label="Host" value={datos.host} onChangeText={set('host')} />
          <CampoForm label="MAC"  value={datos.mac}  onChangeText={set('mac')}  placeholder="ej: AA:BB:CC:DD:EE:FF" />
          <CampoForm label="IP"   value={datos.ip}   onChangeText={set('ip')}   placeholder="ej: 192.168.1.100" keyboardType="numeric" />

          {/* ── ESPECIFICACIONES ── */}
          <SeccionHeader titulo="ESPECIFICACIONES TÉCNICAS" icono="⚙️" />
          <CampoForm label="Almacenamiento"          value={datos.almacenamiento} onChangeText={set('almacenamiento')} placeholder="ej: 512 GB SSD" />
          <CampoForm label="RAM"                     value={datos.ram}            onChangeText={set('ram')}            placeholder="ej: 16 GB DDR4" />
          <CampoForm label="Arquitectura (Arq)"      value={datos.arq}            onChangeText={set('arq')}            placeholder="ej: 64-bit" />
          <CampoForm label="Familia"                 value={datos.familia}        onChangeText={set('familia')}        placeholder="ej: Core i5" />
          <CampoForm label="Generación / SKU / Sufijo" value={datos.generacionSKU} onChangeText={set('generacionSKU')} placeholder="ej: 12th Gen, U-series" />
          <CampoForm label="Frecuencia (Frec)"       value={datos.frec}           onChangeText={set('frec')}           placeholder="ej: 2.40 GHz" />

          {/* ── OTROS ── */}
          <SeccionHeader titulo="OTROS" icono="📝" />
          <CampoForm label="Observaciones" value={datos.otros} onChangeText={set('otros')} multiline lines={4} />

          {/* Espacio extra para que el campo no quede bajo el teclado */}
          <View style={{ height: 120 }} />
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Modal de Reportería ─────────────────────────────────────────────────────

const FILTROS_VACIO = {
  fechaDesde: '', fechaHasta: '',
  tecnico: '', empresa: '', tipo: '',
  estado: '', localidad: '', responsable: '', marca: '',
};

function ModalReporte({ visible, onCerrar }) {
  const [filtros, setFiltros] = useState({ ...FILTROS_VACIO });
  const [todosEquipos, setTodosEquipos] = useState([]);
  const [generando, setGenerando] = useState(false);

  const set = (campo) => (valor) => setFiltros(prev => ({ ...prev, [campo]: valor }));

  useEffect(() => {
    if (visible) obtenerEquipos().then(setTodosEquipos);
  }, [visible]);

  const equiposFiltrados = filtrarEquipos(todosEquipos, filtros);
  const tieneFiltros = Object.values(filtros).some(v => v.trim() !== '');

  const handleExportar = async () => {
    setGenerando(true);
    try {
      await exportarInventarioExcel(equiposFiltrados);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setGenerando(false);
    }
  };

  const handleLimpiar = () => setFiltros({ ...FILTROS_VACIO });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>

        {/* Header */}
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onCerrar} style={styles.modalCancelar}>
            <Text style={styles.modalCancelarTxt}>✕ Cerrar</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitulo}>📊 Reportería</Text>
          <TouchableOpacity onPress={handleLimpiar} style={styles.modalLimpiar}>
            <Text style={styles.modalLimpiarTxt}>Limpiar</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.formScroll}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Resultado en tiempo real ── */}
          <View style={styles.contadorReporte}>
            <Text style={styles.contadorReporteNum}>{equiposFiltrados.length}</Text>
            <Text style={styles.contadorReporteLbl}>
              equipo{equiposFiltrados.length !== 1 ? 's' : ''} coinciden con los filtros
            </Text>
          </View>

          {/* ── Rango de fechas ── */}
          <SeccionHeader titulo="RANGO DE FECHAS" icono="📅" />
          <View style={styles.rowDoble}>
            <View style={styles.mitad}>
              <CampoFecha label="Desde" value={filtros.fechaDesde} onChangeText={set('fechaDesde')} />
            </View>
            <View style={{ width: 10 }} />
            <View style={styles.mitad}>
              <CampoFecha label="Hasta" value={filtros.fechaHasta} onChangeText={set('fechaHasta')} />
            </View>
          </View>

          {/* ── Filtros de texto ── */}
          <SeccionHeader titulo="FILTRAR POR" icono="🔽" />
          <CampoForm label="Técnico"           value={filtros.tecnico}     onChangeText={set('tecnico')}     placeholder="Nombre del técnico" />
          <CampoForm label="Empresa"           value={filtros.empresa}     onChangeText={set('empresa')}     placeholder="Nombre de empresa" />
          <CampoForm label="Localidad"         value={filtros.localidad}   onChangeText={set('localidad')}   placeholder="Ciudad o localidad" />
          <CampoForm label="Responsable Activo" value={filtros.responsable} onChangeText={set('responsable')} placeholder="Nombre del responsable" />
          <CampoForm label="Tipo de Equipo"    value={filtros.tipo}        onChangeText={set('tipo')}        placeholder="ej: Laptop, Desktop" />
          <CampoForm label="Marca"             value={filtros.marca}       onChangeText={set('marca')}       placeholder="ej: HP, Dell, Lenovo" />
          <SelectorEstadoFiltro value={filtros.estado} onChange={v => set('estado')(v)} />

          {/* ── Nota ── */}
          {!tieneFiltros && (
            <View style={styles.notaWrap}>
              <Text style={styles.notaTxt}>
                💡 Sin filtros se exportarán <Text style={{ fontWeight: 'bold' }}>todos</Text> los equipos registrados.
              </Text>
            </View>
          )}

          <View style={{ height: 20 }} />

          {/* ── Botón exportar ── */}
          <TouchableOpacity
            style={[styles.btnExportar, (generando || equiposFiltrados.length === 0) && styles.btnExportarDis]}
            onPress={handleExportar}
            disabled={generando || equiposFiltrados.length === 0}
          >
            {generando ? (
              <View style={styles.btnRow}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={[styles.btnExportarTxt, { marginLeft: 8 }]}>Generando Excel...</Text>
              </View>
            ) : (
              <Text style={styles.btnExportarTxt}>
                📥  Descargar Excel ({equiposFiltrados.length} equipos)
              </Text>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function InventarioScreen({ onMenuPress }) {
  const [equipos, setEquipos] = useState([]);
  const [prestados, setPrestados] = useState({}); // por código de activo
  const [query, setQuery] = useState('');
  const [cargando, setCargando] = useState(true);
  const [modalForm, setModalForm] = useState(false);
  const [equipoEditar, setEquipoEditar] = useState(null);
  const [modalReporte, setModalReporte] = useState(false);
  const [nombreTecnico, setNombreTecnico] = useState('');

  // Cargar nombre del técnico logueado para mostrarlo en el formulario
  useEffect(() => {
    import('../services/SupabaseService').then(({ supabase }) => {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (!session?.user) return;
        supabase.from('profiles').select('nombre').eq('id', session.user.id).maybeSingle()
          .then(({ data }) => { if (data?.nombre) setNombreTecnico(data.nombre); });
      });
    });
  }, []);

  const cargar = useCallback(async (q) => {
    setCargando(true);
    const lista = await buscarEquipos(q);
    setEquipos(lista);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(''); prestamosVigentes().then(setPrestados); }, [cargar]);

  const handleBuscar = (txt) => {
    setQuery(txt);
    cargar(txt);
  };

  const handleGuardar = async (datos) => {
    try {
      let resultado;
      if (datos.id) {
        await actualizarEquipo(datos);
      } else {
        resultado = await guardarEquipo(datos);
      }
      setModalForm(false);
      setEquipoEditar(null);
      cargar(query);
      if (resultado?._offline) {
        Alert.alert(
          'Guardado sin internet',
          'El equipo se guardó en el dispositivo y se sincronizará automáticamente cuando recuperes la conexión.',
          [{ text: 'Entendido' }]
        );
      }
    } catch (e) {
      Alert.alert('Error', `No se pudo guardar: ${e.message}`);
    }
  };

  const handleEliminar = (id) => {
    Alert.alert(
      'Eliminar equipo',
      '¿Estás seguro? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive',
          onPress: async () => { await eliminarEquipo(id); cargar(query); },
        },
      ]
    );
  };

  const handleVer = (equipo) => {
    setEquipoEditar(equipo);
    setModalForm(true);
  };

  const handleNuevo = () => {
    setEquipoEditar(null);
    setModalForm(true);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0B1020" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onMenuPress} style={styles.menuBtn}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitulo}>Inventario</Text>
        <View style={styles.headerBtns}>
          <TouchableOpacity onPress={() => setModalReporte(true)} style={styles.reporteBtn}>
            <Text style={styles.reporteBtnTxt}>📊</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleNuevo} style={styles.nuevoBtn}>
            <Text style={styles.nuevoBtnTxt}>＋ Nuevo</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Buscador */}
      <View style={styles.buscadorWrap}>
        <Text style={styles.buscadorIco}>🔍</Text>
        <TextInput
          style={styles.buscador}
          placeholder="Buscar por activo, marca, serie, IP..."
          placeholderTextColor="#94A3B8"
          value={query}
          onChangeText={handleBuscar}
          autoCapitalize="characters"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => handleBuscar('')} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
            <Text style={styles.clearTxt}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Contador */}
      <View style={styles.contadorWrap}>
        <Text style={styles.contadorTxt}>
          {cargando
            ? 'Cargando...'
            : `${equipos.length} equipo${equipos.length !== 1 ? 's' : ''} registrado${equipos.length !== 1 ? 's' : ''}`}
        </Text>
      </View>

      {/* Contenido */}
      {cargando ? (
        <ActivityIndicator color="#4F46E5" size="large" style={{ marginTop: 40 }} />
      ) : equipos.length === 0 ? (
        <View style={styles.vacio}>
          <Text style={styles.vacioIco}>🖥️</Text>
          <Text style={styles.vacioTxt}>
            {query ? 'Sin resultados para esa búsqueda' : 'No hay equipos registrados aún'}
          </Text>
          {!query && (
            <TouchableOpacity style={styles.vacioBtnNuevo} onPress={handleNuevo}>
              <Text style={styles.vacioBtnTxt}>＋ Registrar primer equipo</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={equipos}
          keyExtractor={(e) => String(e.id)}
          renderItem={({ item }) => (
            <TarjetaEquipo
              equipo={item}
              prestamo={prestados[claveActivo(item.activo)]}
              onVer={handleVer}
              onEliminar={handleEliminar}
            />
          )}
          contentContainerStyle={styles.lista}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Formulario modal */}
      <FormularioEquipo
        visible={modalForm}
        inicial={equipoEditar}
        nombreTecnico={nombreTecnico}
        onGuardar={handleGuardar}
        onCerrar={() => { setModalForm(false); setEquipoEditar(null); }}
      />

      {/* Modal de reportería */}
      <ModalReporte
        visible={modalReporte}
        onCerrar={() => setModalReporte(false)}
      />
    </SafeAreaView>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  // ── Header ──
  header: { ...UI.cabecera, flexDirection: 'row' },
  menuBtn: { ...UI.cabeceraBoton },
  headerTitulo: { ...UI.cabeceraTitulo, flex: 1 },
  headerBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reporteBtn: { ...UI.cabeceraBoton },
  reporteBtnTxt: { fontSize: 17, color: C.white },
  nuevoBtn: { ...UI.cabeceraAccion },
  nuevoBtnTxt: { ...UI.cabeceraAccionTxt },

  // ── Buscador ──
  buscadorWrap: { ...UI.buscador, margin: 12 },
  buscadorIco: { fontSize: 16, marginRight: 8, color: C.t3 },
  buscador:    { ...UI.buscadorTxt, flex: 1 },
  clearTxt:    { color: C.disabled, fontSize: 15, paddingLeft: 8 },

  // ── Contador ──
  contadorWrap: { paddingHorizontal: 16, marginBottom: 4 },
  contadorTxt:  { fontSize: T.sm, color: C.t3, fontWeight: '500' },

  // ── Lista ──
  lista: { paddingHorizontal: 12, paddingBottom: 30 },

  // ── Tarjeta ──

  // ── Estado vacío ──
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  vacioIco: { fontSize: 52, marginBottom: 16 },
  vacioTxt: { ...UI.vacioTitulo, marginBottom: 28 },
  vacioBtnNuevo: { ...UI.boton },
  vacioBtnTxt: { ...UI.botonTxt },

  // ── Modal formulario y reporte ──
  modalContainer: { flex: 1, backgroundColor: C.bg },
  modalHeader: { ...UI.cabecera, flexDirection: 'row' },
  modalCancelar:    { paddingHorizontal: 4, paddingVertical: 6 },
  modalCancelarTxt: { color: 'rgba(255,255,255,0.7)', fontSize: T.sm },
  modalTitulo:      { ...UI.cabeceraTitulo, flex: 1 },
  modalGuardar: { ...UI.cabeceraAccion },
  modalGuardarTxt: { ...UI.cabeceraAccionTxt },
  modalLimpiar:    { paddingHorizontal: 4, paddingVertical: 6 },
  modalLimpiarTxt: { color: 'rgba(255,255,255,0.8)', fontSize: T.sm },
  formScroll:      { flex: 1 },
  formContent:     { padding: 16 },

  // ── Reportería ──
  rowDoble: { flexDirection: 'row' },
  mitad: { flex: 1 },
  contadorReporte: { ...UI.panel, alignItems: 'center', paddingVertical: 16 },
  contadorReporteNum: { fontSize: 44, fontWeight: '800', color: C.primary },
  contadorReporteLbl: { fontSize: T.sm, color: C.primary, marginTop: 2 },
  notaWrap: {
    backgroundColor: C.warningBg, borderRadius: R.md,
    padding: 12, marginTop: 8, borderWidth: 1, borderColor: '#FCD34D',
  },
  notaTxt: { fontSize: T.sm, color: C.warning, lineHeight: 19 },
  btnExportar: { ...UI.boton },
  btnExportarDis: { ...UI.botonInactivo },
  btnExportarTxt: { ...UI.botonTxt },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
