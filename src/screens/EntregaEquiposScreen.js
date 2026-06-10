/**
 * EntregaEquiposScreen.js
 * Lista de entregas de equipo con modal de detalle.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, StyleSheet,
  Modal, ScrollView, Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { obtenerEntregas, eliminarEntrega } from '../services/EntregaService';
import { compartirExcelEntrega }            from '../services/ExcelEntregaService';
import { compartirPDFEntrega }              from '../services/PdfEntregaService';
import { generarEntregaExcel }              from '../services/ExcelEntregaService';
import { generarEntregaPDF }                from '../services/PdfEntregaService';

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
    <TouchableOpacity style={st.tarjeta} onPress={() => onPress(item)} activeOpacity={0.8}>
      <View style={st.tarjetaLeft}>
        <Text style={st.tarjetaIco}>💻</Text>
      </View>
      <View style={st.tarjetaInfo}>
        <Text style={st.tarjetaNombre} numberOfLines={1}>
          {s(item.nombre_colaborador) || 'Sin nombre'}
        </Text>
        <Text style={st.tarjetaEquipo} numberOfLines={1}>
          {[s(item.marca), s(item.modelo)].filter(Boolean).join(' · ') || 'Sin equipo'}
        </Text>
        <Text style={st.tarjetaMeta}>
          {s(item.no_activo) && `Activo: ${item.no_activo}  `}
          {fmtFecha(item.fechaCreacion)}
        </Text>
      </View>
      <View style={st.tarjetaRight}>
        <Text style={st.tarjetaArrow}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

// ─── Fila de detalle ──────────────────────────────────────────────────────────

function FilaDet({ label, value }) {
  if (!value) return null;
  return (
    <View style={st.filaDet}>
      <Text style={st.filaDetLabel}>{label}</Text>
      <Text style={st.filaDetVal}>{value}</Text>
    </View>
  );
}

function FilaCheck({ label, value }) {
  return (
    <View style={st.filaCheck}>
      <Text style={[st.filaCheckIco, { color: value ? '#2E7D32' : '#9E9E9E' }]}>
        {value ? '✓' : '✗'}
      </Text>
      <Text style={[st.filaCheckLabel, { color: value ? '#1a2a1a' : '#9E9E9E' }]}>{label}</Text>
    </View>
  );
}

// ─── Modal detalle ────────────────────────────────────────────────────────────

function ModalDetalle({ item, onCerrar, onEliminar }) {
  const [regenerando, setRegenerando] = useState(false);
  const insets = useSafeAreaInsets();

  if (!item) return null;

  const handleCompartirExcel = async () => {
    try {
      setRegenerando(true);
      const path = await generarEntregaExcel(item);
      setRegenerando(false);
      await compartirExcelEntrega(path);
    } catch (e) {
      setRegenerando(false);
      Alert.alert('Error', e.message);
    }
  };

  const handleCompartirPDF = async () => {
    try {
      setRegenerando(true);
      const path = await generarEntregaPDF(item);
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
            <Text style={st.secTit}>📋 Datos del colaborador</Text>
            <View style={st.secBox}>
              <FilaDet label="Nombre"        value={s(item.nombre_colaborador)} />
              <FilaDet label="Lugar y Fecha" value={s(item.lugar_fecha)} />
              <FilaDet label="Localidad"     value={s(item.localidad)} />
            </View>

            {/* Equipo */}
            <Text style={st.secTit}>💻 Equipo</Text>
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
            <Text style={st.secTit}>✅ Configuración</Text>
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
              <Text style={st.secTit}>📦 Orden de compra</Text>
              <View style={st.secBox}>
                <FilaDet label="No. OC"        value={s(item.no_orden_compra)} />
                <FilaDet label="Empresa"        value={s(item.empresa)} />
                <FilaDet label="Observaciones"  value={s(item.observaciones)} />
              </View>
            </>}

            {/* Entrega */}
            <Text style={st.secTit}>📝 Entrega</Text>
            <View style={st.secBox}>
              <FilaDet label="Estado físico"   value={s(item.estado_fisico)} />
              <FilaDet label="Estado entregado" value={s(item.estado_fisico_entrega)} />
              <FilaDet label="Técnico"          value={s(item.nombre_tecnico)} />
            </View>

          </ScrollView>

          {/* Acciones */}
          {regenerando
            ? <View style={st.regenBox}><ActivityIndicator color="#2E7D32" /><Text style={st.regenTxt}>Generando archivo...</Text></View>
            : <View style={[st.modalActions, { paddingBottom: insets.bottom + 14 }]}>
                <TouchableOpacity style={[st.actionBtn, { backgroundColor: '#E8F5E9' }]} onPress={handleCompartirExcel}>
                  <Text style={st.actionBtnIco}>📊</Text>
                  <Text style={[st.actionBtnTxt, { color: '#1B5E20' }]}>Excel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[st.actionBtn, { backgroundColor: '#FEE2E2' }]} onPress={handleCompartirPDF}>
                  <Text style={st.actionBtnIco}>📄</Text>
                  <Text style={[st.actionBtnTxt, { color: '#991B1B' }]}>PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[st.actionBtn, { backgroundColor: '#FFF3E0' }]} onPress={handleEliminar}>
                  <Text style={st.actionBtnIco}>🗑️</Text>
                  <Text style={[st.actionBtnTxt, { color: '#E65100' }]}>Eliminar</Text>
                </TouchableOpacity>
              </View>
          }
        </View>
      </View>
    </Modal>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function EntregaEquiposScreen({ onNueva, onMenuPress }) {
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
          <Text style={st.headerBtnTxt}>☰</Text>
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
        ? <View style={st.center}><ActivityIndicator size="large" color="#2E7D32" /></View>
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
                  colors={['#2E7D32']}
                />
              }
              ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            />
      }

      {/* Modal */}
      <ModalDetalle
        item={seleccion}
        onCerrar={() => setSeleccion(null)}
        onEliminar={handleEliminar}
      />
    </SafeAreaView>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7F5' },

  header: {
    backgroundColor: '#0d2818',
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 12,
  },
  headerBtn:     { padding: 4 },
  headerBtnTxt:  { color: '#fff', fontSize: 18 },
  headerTitle:   { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  headerNuevaBtn:{ backgroundColor: '#2E7D32', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  headerNuevaTxt:{ color: '#fff', fontWeight: 'bold', fontSize: 13 },

  buscadorRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', marginHorizontal: 12, marginTop: 10,
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: '#E0E8E0',
  },
  buscadorIco:        { fontSize: 14, marginRight: 8 },
  buscadorInput:      { flex: 1 },
  buscadorPlaceholder:{ color: '#B0B8B0', fontSize: 13 },

  infoBar: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 2 },
  infoBarTxt: { fontSize: 11, color: '#888', fontWeight: '600', textTransform: 'uppercase' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIco: { fontSize: 48, marginBottom: 8 },
  emptyTxt: { fontSize: 16, color: '#888', marginBottom: 16 },
  emptyBtn: { backgroundColor: '#2E7D32', borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10 },
  emptyBtnTxt: { color: '#fff', fontWeight: 'bold' },

  tarjeta: {
    backgroundColor: '#fff', borderRadius: 14,
    flexDirection: 'row', alignItems: 'center',
    padding: 12, elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  tarjetaLeft:   { marginRight: 12 },
  tarjetaIco:    { fontSize: 28 },
  tarjetaInfo:   { flex: 1 },
  tarjetaNombre: { fontSize: 14, fontWeight: 'bold', color: '#1a2a1a', marginBottom: 2 },
  tarjetaEquipo: { fontSize: 12, color: '#5a6a5a', marginBottom: 2 },
  tarjetaMeta:   { fontSize: 11, color: '#9aaa9a' },
  tarjetaRight:  { marginLeft: 8 },
  tarjetaArrow:  { fontSize: 22, color: '#ccc' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    padding: 18, borderBottomWidth: 1, borderBottomColor: '#F0F4F0',
  },
  modalTitle:    { fontSize: 17, fontWeight: 'bold', color: '#1a2a1a' },
  modalFecha:    { fontSize: 12, color: '#888', marginTop: 2 },
  modalCerrarBtn:{ padding: 4 },
  modalCerrarTxt:{ fontSize: 20, color: '#aaa' },
  modalScroll:   { padding: 16, paddingBottom: 8 },

  secTit: {
    fontSize: 11, fontWeight: '800', color: '#2E7D32',
    textTransform: 'uppercase', letterSpacing: 0.5,
    marginBottom: 6, marginTop: 14,
    borderLeftWidth: 3, borderLeftColor: '#4CAF50', paddingLeft: 8,
  },
  secBox: {
    backgroundColor: '#F8FBF8', borderRadius: 10,
    borderWidth: 1, borderColor: '#E8F0E8',
    overflow: 'hidden',
  },
  filaDet: {
    flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: '#EEF4EE',
  },
  filaDetLabel: { fontSize: 11, fontWeight: '700', color: '#5a6a5a', width: 100 },
  filaDetVal:   { flex: 1, fontSize: 12, color: '#1a2a1a' },

  checkGrid:  { flexDirection: 'row', flexWrap: 'wrap' },
  checkItem:  { width: '50%', paddingHorizontal: 4 },
  filaCheck:  { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  filaCheckIco:   { fontSize: 14, marginRight: 6, width: 16, textAlign: 'center' },
  filaCheckLabel: { fontSize: 11, flex: 1 },

  modalActions: {
    flexDirection: 'row', padding: 14, gap: 10,
    borderTopWidth: 1, borderTopColor: '#F0F4F0',
  },
  actionBtn: {
    flex: 1, borderRadius: 12, paddingVertical: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  actionBtnIco: { fontSize: 22, marginBottom: 2 },
  actionBtnTxt: { fontSize: 11, fontWeight: 'bold' },

  regenBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 18, gap: 10 },
  regenTxt: { color: '#2E7D32', fontWeight: '600' },
});
