/**
 * EntregaEquiposScreen.js
 * Lista de entregas de equipo con modal de detalle.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../components/Pantalla';
import { obtenerEntregas, eliminarEntrega } from '../services/EntregaService';
import { compartirPDFEntrega, generarEntregaPDF } from '../services/PdfEntregaService';
import { C, T, R, SH, SHARED, UI } from '../theme';
import { getSrcByKey } from '../constants/fotosEquipo';
import { Text } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { Ficha, FilaDet } from '../components/ui';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtFecha(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

function s(v) { return v ? String(v).trim() : ''; }

// ─── Tarjeta ──────────────────────────────────────────────────────────────────

function TarjetaEntrega({ item, onPress }) {
  return (
    <Ficha modulo="entrega_equipo" onPress={() => onPress(item)}
      id={s(item.no_activo)}
      titulo={s(item.nombre_colaborador) || 'Sin nombre'}
      subtitulo={[s(item.marca), s(item.modelo)].filter(Boolean).join(' · ') || 'Sin equipo'}
      datos={[['Serie', s(item.no_serie)], ['Localidad', s(item.localidad)]]}
      fecha={fmtFecha(item.fechaCreacion)} />
  );
}

// ─── Fila de detalle ──────────────────────────────────────────────────────────


function FilaCheck({ label, value }) {
  return (
    <View style={st.filaCheck}>
      <Text style={[st.filaCheckIco, { color: value ? '#4F46E5' : '#94A3B8' }]}>
        {value ? '✓' : '✗'}
      </Text>
      <Text style={[st.filaCheckLabel, { color: value ? '#0F172A' : '#94A3B8' }]}>{label}</Text>
    </View>
  );
}

// ─── Modal detalle ────────────────────────────────────────────────────────────

function ModalDetalle({ item, onCerrar, onEliminar, onEditar }) {
  const [regenerando, setRegenerando] = useState(false);
  const insets = useSafeAreaInsets();

  if (!item) return null;

  const handleCompartirPDF = async () => {
    try {
      setRegenerando(true);
      // Incluir src de la foto si se guardó el key al crear la entrega
      const fotoKey = item.archivos?.foto_key || null;
      const datosConFoto = {
        ...item,
        foto_equipo_src: getSrcByKey(fotoKey),
      };
      const path = await generarEntregaPDF(datosConFoto);
      setRegenerando(false);
      await compartirPDFEntrega(path);
    } catch (e) {
      setRegenerando(false);
      Alert.alert('Error', e.message);
    }
  };

  const handleEliminar = () => {
    Alert.alert(
      'Eliminar entrega',
      '¿Estás seguro de que deseas eliminar este registro? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: onEliminar },
      ]
    );
  };

  const CHECKLIST = [
    ['dominio',             'Equipo agregado a Dominio'],
    ['correo',              'Configuración de Correo'],
    ['drivers',             'Actualización de Drivers'],
    ['so_actualizado',      'Actualización de Sistema Operativo'],
    ['usuario_admin',       'Usuario Administrador Local'],
    ['usuario_soporte',     'Usuario Local Soporte'],
    ['software_inventario', 'Software de inventario'],
    ['antivirus',           'Antivirus'],
    ['cifrado',             'Cifrado'],
    ['adobe_reader',        'Adobe Reader'],
    ['team_viewer',         'Team Viewer'],
    ['backup',              'Backup (DLO / OneDrive)'],
    ['impresoras',          'Impresoras'],
    ['team_mate',           'Team Mate'],
    ['office',              'Office 365 / Office Standard'],
  ];

  return (
    <Modal visible={!!item} transparent animationType="slide">
      <View style={st.modalOverlay}>
        <View style={st.modalBox}>
          {/* Header */}
          <View style={st.modalHeader}>
            <View>
              <Text style={st.modalTitle}>Entrega de Equipo</Text>
              <Text style={st.modalFecha}>{fmtFecha(item.fechaCreacion)}</Text>
            </View>
            <TouchableOpacity onPress={onCerrar} style={st.modalCerrarBtn}>
              <Text style={st.modalCerrarTxt}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={st.modalScroll} showsVerticalScrollIndicator={false}>

            {/* Datos del colaborador */}
            <Text style={st.secTit}>Datos del colaborador</Text>
            <View style={st.secBox}>
              <FilaDet label="Nombre"        value={s(item.nombre_colaborador)} />
              <FilaDet label="Lugar y Fecha" value={s(item.lugar_fecha)} />
              <FilaDet label="Localidad"     value={s(item.localidad)} />
            </View>

            {/* Equipo */}
            <Text style={st.secTit}>Equipo</Text>
            <View style={st.secBox}>
              <FilaDet label="Marca"      value={s(item.marca)} />
              <FilaDet label="Modelo"     value={s(item.modelo)} />
              <FilaDet label="No. Serie"  value={s(item.no_serie)} />
              <FilaDet label="No. Activo" value={s(item.no_activo)} />
              <FilaDet label="Procesador" value={
                [item.procesador_arquitectura, item.procesador_familia,
                 item.procesador_generacion, item.procesador_frecuencia]
                  .filter(Boolean).join(' / ')
              } />
              <FilaDet label="Disco Duro"    value={s(item.disco_duro) ? `${item.disco_duro} GB/TB` : ''} />
              <FilaDet label="Memoria RAM"   value={s(item.memoria_ram) ? `${item.memoria_ram} GB` : ''} />
              <FilaDet label="S.O. / Prog."  value={s(item.software_so)} />
            </View>

            {/* Checklist */}
            <Text style={st.secTit}>Configuración</Text>
            <View style={[st.secBox, { paddingHorizontal: 8, paddingVertical: 4 }]}>
              <View style={st.checkGrid}>
                {CHECKLIST.map(([key, label]) => (
                  <View key={key} style={st.checkItem}>
                    <FilaCheck label={label} value={item[key]} />
                  </View>
                ))}
              </View>
            </View>

            {/* Orden de compra */}
            {(item.no_orden_compra || item.empresa || item.observaciones) && <>
              <Text style={st.secTit}>Orden de compra</Text>
              <View style={st.secBox}>
                <FilaDet label="No. OC"        value={s(item.no_orden_compra)} />
                <FilaDet label="Empresa"        value={s(item.empresa)} />
                <FilaDet label="Observaciones"  value={s(item.observaciones)} />
              </View>
            </>}

            {/* Entrega */}
            <Text style={st.secTit}>Entrega</Text>
            <View style={st.secBox}>
              <FilaDet label="Estado físico"   value={s(item.estado_fisico)} />
              <FilaDet label="Estado entregado" value={s(item.estado_fisico_entrega)} />
              <FilaDet label="Técnico"          value={s(item.nombre_tecnico)} />
            </View>

          </ScrollView>

          {/* Acciones */}
          {regenerando
            ? <View style={st.regenBox}><ActivityIndicator color="#4F46E5" /><Text style={st.regenTxt}>Generando archivo...</Text></View>
            : <View style={[st.modalActions, { paddingBottom: insets.bottom + 14 }]}>
                <TouchableOpacity style={st.actionBtn} onPress={() => { onCerrar(); onEditar?.(item); }}>
                  <Text style={st.actionBtnIco}>✏️</Text>
                  <Text style={[st.actionBtnTxt, { color: '#4338CA' }]}>Editar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={st.actionBtn} onPress={handleCompartirPDF}>
                  <Text style={st.actionBtnIco}>📄</Text>
                  <Text style={[st.actionBtnTxt, { color: C.primaryDark }]}>PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity style={st.actionBtn} onPress={handleEliminar}>
                  <Text style={st.actionBtnIco}>🗑️</Text>
                  <Text style={[st.actionBtnTxt, { color: C.error }]}>Eliminar</Text>
                </TouchableOpacity>
              </View>
          }
        </View>
      </View>
    </Modal>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function EntregaEquiposScreen({ onNueva, onMenuPress, onEditar }) {
  const [entregas,   setEntregas]   = useState([]);
  const [cargando,   setCargando]   = useState(true);
  const [refresh,    setRefresh]    = useState(false);
  const [seleccion,  setSeleccion]  = useState(null);
  const [busqueda,   setBusqueda]   = useState('');

  const cargar = useCallback(async (slient = false) => {
    if (!slient) setCargando(true);
    try {
      const data = await obtenerEntregas();
      setEntregas(data);
    } catch (e) {
      Alert.alert('Error', `No se pudo cargar: ${e.message}`);
    } finally {
      setCargando(false);
      setRefresh(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const handleEliminar = async () => {
    try {
      await eliminarEntrega(seleccion.id);
      setSeleccion(null);
      cargar(true);
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const filtradas = entregas.filter(e => {
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return (
      (e.nombre_colaborador || '').toLowerCase().includes(q) ||
      (e.marca || '').toLowerCase().includes(q) ||
      (e.modelo || '').toLowerCase().includes(q) ||
      (e.no_activo || '').toLowerCase().includes(q) ||
      (e.no_serie || '').toLowerCase().includes(q)
    );
  });

  return (
    <SafeAreaView style={st.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={st.header}>
        <TouchableOpacity onPress={onMenuPress} style={st.headerBtn}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={st.headerTitle}>Entrega de Equipos</Text>
        <TouchableOpacity onPress={onNueva} style={st.headerNuevaBtn}>
          <Text style={st.headerNuevaTxt}>+ Nueva</Text>
        </TouchableOpacity>
      </View>

      {/* Buscador */}
      <View style={st.buscadorRow}>
        <Text style={st.buscadorIco}>🔍</Text>
        <View style={st.buscadorInput}>
          <Text
            style={st.buscadorPlaceholder}
            onPress={() => {}}
          >
            {busqueda || 'Buscar por nombre, equipo, activo...'}
          </Text>
        </View>
      </View>

      {/* Contador */}
      <View style={st.infoBar}>
        <Text style={st.infoBarTxt}>
          {cargando ? 'Cargando...' : `${filtradas.length} registro${filtradas.length !== 1 ? 's' : ''}`}
        </Text>
      </View>

      {/* Lista */}
      {cargando && entregas.length === 0
        ? <View style={st.center}><ActivityIndicator size="large" color="#4F46E5" /></View>
        : entregas.length === 0
          ? <View style={st.center}>
              <Text style={st.emptyIco}>📦</Text>
              <Text style={st.emptyTxt}>Sin registros de entrega</Text>
              <TouchableOpacity style={st.emptyBtn} onPress={onNueva}>
                <Text style={st.emptyBtnTxt}>+ Crear primera entrega</Text>
              </TouchableOpacity>
            </View>
          : <FlatList
              data={filtradas}
              keyExtractor={i => i.id}
              renderItem={({ item }) => (
                <TarjetaEntrega item={item} onPress={setSeleccion} />
              )}
              contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
              refreshControl={
                <RefreshControl
                  refreshing={refresh}
                  onRefresh={() => { setRefresh(true); cargar(true); }}
                  colors={['#4F46E5']}
                />
              }
            />
      }

      {/* Modal */}
      <ModalDetalle
        item={seleccion}
        onCerrar={() => setSeleccion(null)}
        onEliminar={handleEliminar}
        onEditar={(item) => { setSeleccion(null); onEditar?.(item); }}
      />
    </SafeAreaView>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  // ── Header ──
  header:        { ...UI.cabecera },
  headerBtn:     { ...UI.cabeceraBoton },
  headerTitle:   { ...UI.cabeceraTitulo },
  headerNuevaBtn:{ ...UI.cabeceraAccion },
  headerNuevaTxt:{ ...UI.cabeceraAccionTxt },

  // ── Buscador ──
  buscadorRow: { ...UI.buscador, minHeight: 44, marginHorizontal: 12, marginTop: 10 },
  buscadorIco:         { fontSize: T.base, marginRight: 8, color: C.t3 },
  buscadorInput:       { flex: 1 },
  buscadorPlaceholder: { color: C.disabled, fontSize: T.sm },

  // ── Info bar ──
  infoBar:    { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 2 },
  infoBarTxt: { fontSize: T.xs, color: C.t3, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },

  // ── Empty / center ──
  center:      { ...SHARED.emptyWrap },
  emptyIco:    { ...SHARED.emptyIco },
  emptyTxt:    { ...UI.vacioTitulo, marginBottom: 20 },
  emptyBtn:    { ...UI.boton },
  emptyBtnTxt: { ...UI.botonTxt },

  // ── Tarjeta ──

  // ── Modal ──
  modalOverlay: { flex: 1, backgroundColor: C.overlay, justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: C.surface,
    borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl,
    maxHeight: '88%', ...SH.modal,
  },
  modalHeader: { ...UI.hojaCabecera, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 16 },
  modalTitle:     { ...UI.hojaTitulo },
  modalFecha:     { ...UI.hojaSub, marginTop: 2 },
  modalCerrarBtn: { ...UI.hojaCerrar },
  modalCerrarTxt: { ...UI.hojaCerrarTxt },
  modalScroll:    { padding: 16, paddingBottom: 8 },

  // ── Sección dentro del modal ──
  secTit: { ...UI.tituloSeccion },
  secBox: { ...UI.panel, overflow: 'hidden' },

  // ── Checklist ──
  checkGrid:      { flexDirection: 'row', flexWrap: 'wrap' },
  checkItem:      { width: '50%', paddingHorizontal: 4 },
  filaCheck:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  filaCheckIco:   { fontSize: T.base, marginRight: 6, width: 16, textAlign: 'center' },
  filaCheckLabel: { fontSize: T.xs, flex: 1, color: C.t1 },

  // ── Acciones del modal ──
  modalActions: {
    flexDirection: 'row', padding: 14, gap: 10,
    borderTopWidth: 1, borderTopColor: C.borderL,
  },
  actionBtn: {
    flex: 1, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', paddingVertical: 12,
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 10,
  },
  actionBtnIco: { fontSize: 16 },
  actionBtnTxt: { fontSize: 13, fontWeight: '700' },

  regenBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 18, gap: 10 },
  regenTxt: { color: C.primary, fontWeight: '600', fontSize: T.sm },
});
