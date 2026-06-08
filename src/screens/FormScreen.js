import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, Modal, ScrollView,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DiagnosticoTab from './DiagnosticoTab';
import BajasTab from './BajasTab';
import FotosTab from './FotosTab';
import FirmaTab from './FirmaTab';
import { generarReporte, compartirArchivo } from '../services/ExcelService';
import { generarPDF, compartirPDF } from '../services/PdfService';
import { guardarRegistro } from '../services/StorageService';

const diagnosticoInicial = {
  nombre: '', codigo: '', empresa: '', puesto: '', area: '',
  codigoActivo: '', procesador: '', equipo: '', memoriaRam: '',
  marcaModelo: '', tarjetaMadre: '', sistemaOperativo: '',
  discoUsado: '', discoLibre: '',
  descripcionFalla: '', causaFalla: '', solucion: '', observaciones: '',
};

const bajasInicial = {
  numCompania: '', fechaBaja: '', estado: 'Pendiente de firmar',
  motivoFuncionalidad: false, motivoDeterioro: false, motivoVenta: false,
  motivoRobo: false, motivoCatastrofe: false, motivoMalUso: false,
  procedeSI: false, procedeNO: false,
  colaboradorCobrar: '', codigoColaborador: '',
  denunciaMP: false, reclamoSeguro: false, actaNotarial: false,
  facturaVenta: false, diagnosticoTecnico: false, fotografia: false,
};

const TABS = [
  { label: '🔧 Diagnóstico', key: 'diag' },
  { label: '📋 Baja AF', key: 'baja' },
  { label: '📷 Fotos', key: 'fotos' },
  { label: '✍️ Firma', key: 'firma' },
];

export default function FormScreen({ onVolver, onMenuPress }) {
  const [tabActiva, setTabActiva] = useState(0);
  const [diagnostico, setDiagnostico] = useState({ ...diagnosticoInicial });
  const [bajas, setBajas] = useState({ ...bajasInicial });
  const [fotos, setFotos] = useState({ foto1: null, foto2: null });
  const [firma, setFirma] = useState(null);
  const [generando, setGenerando] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [archivos, setArchivos] = useState({ xlsx: null, pdf: null });
  const [modoOffline, setModoOffline] = useState(false);

  const validar = () => {
    // ── Pestaña 0: Diagnóstico ──
    const requeriodosDiag = [
      ['nombre',           'Nombre del responsable'],
      ['codigo',           'Código del responsable'],
      ['empresa',          'Empresa'],
      ['area',             'Área'],
      ['codigoActivo',     'Código de Activo'],
      ['equipo',           'Equipo (tipo)'],
      ['marcaModelo',      'Marca y Modelo'],
      ['sistemaOperativo', 'Sistema Operativo'],
      ['descripcionFalla', 'Descripción de la Falla'],
      ['causaFalla',       'Causa de la Falla'],
      ['solucion',         'Solución'],
    ];
    for (const [campo, etiqueta] of requeriodosDiag) {
      if (!diagnostico[campo]?.trim()) {
        Alert.alert('Campo requerido', `Completa: ${etiqueta}\n(pestaña Diagnóstico)`);
        setTabActiva(0);
        return false;
      }
    }

    // ── Pestaña 1: Baja AF ──
    if (!bajas.numCompania?.trim()) {
      Alert.alert('Campo requerido', 'Ingresa el N° de Compañía\n(pestaña Baja AF)');
      setTabActiva(1);
      return false;
    }
    if (!bajas.fechaBaja) {
      Alert.alert('Campo requerido', 'Selecciona la Fecha de Baja\n(pestaña Baja AF)');
      setTabActiva(1);
      return false;
    }
    const tieneMotivo =
      bajas.motivoFuncionalidad || bajas.motivoDeterioro || bajas.motivoVenta ||
      bajas.motivoRobo || bajas.motivoCatastrofe || bajas.motivoMalUso;
    if (!tieneMotivo) {
      Alert.alert('Campo requerido', 'Selecciona un Motivo de Baja\n(pestaña Baja AF)');
      setTabActiva(1);
      return false;
    }
    if (!bajas.procedeSI && !bajas.procedeNO) {
      Alert.alert('Campo requerido', 'Indica si Procede Cobro\n(pestaña Baja AF)');
      setTabActiva(1);
      return false;
    }

    // ── Pestaña 2: Fotos ──
    if (!fotos.foto1 && !fotos.foto2) {
      Alert.alert('Foto requerida', 'Agrega al menos una fotografía\n(pestaña Fotos)');
      setTabActiva(2);
      return false;
    }
    if (fotos.foto1?.uploading || fotos.foto2?.uploading) {
      Alert.alert('Espera', 'Las fotos aún se están subiendo. Intenta de nuevo en unos segundos.');
      return false;
    }

    return true;
  };

  const handleGuardar = async () => {
    if (!validar()) return;
    setGenerando(true);
    try {
      // 1. Generar ambos archivos en paralelo
      const [xlsxPath, pdfPath] = await Promise.all([
        generarReporte(diagnostico, bajas, fotos),
        generarPDF(diagnostico, bajas, fotos, firma),
      ]);

      // 2. Guardar el registro (online o en cola offline si no hay conexión)
      const resultado = await guardarRegistro(diagnostico, bajas, fotos, { xlsx: xlsxPath, pdf: pdfPath }, firma);

      // 3. Mostrar modal de éxito (con indicador si fue offline)
      setModoOffline(resultado?.offline === true);
      setArchivos({ xlsx: xlsxPath, pdf: pdfPath });
      setModalVisible(true);
    } catch (e) {
      Alert.alert('Error', `No se pudo guardar el reporte:\n${e.message}`);
    } finally {
      setGenerando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onMenuPress} style={styles.backBtn}>
          <Text style={styles.backTxt}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nuevo Reporte de Baja</Text>
        <TouchableOpacity onPress={onVolver} style={styles.backBtn}>
          <Text style={styles.backTxt}>← Volver</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        {TABS.map((tab, i) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, tabActiva === i && styles.tabActiva]}
            onPress={() => setTabActiva(i)}
          >
            <Text style={[styles.tabTxt, tabActiva === i && styles.tabTxtActivo]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <View style={styles.content}>
          {tabActiva === 0 && <DiagnosticoTab data={diagnostico} onChange={setDiagnostico} />}
          {tabActiva === 1 && <BajasTab data={bajas} onChange={setBajas} />}
          {tabActiva === 2 && <FotosTab fotos={fotos} onChange={setFotos} />}
          {tabActiva === 3 && <FirmaTab firma={firma} onChange={setFirma} />}
        </View>

        <TouchableOpacity
          style={[styles.fabBtn, generando && styles.fabBtnDisabled]}
          onPress={handleGuardar}
          disabled={generando}
        >
          {generando ? (
            <View style={styles.fabRow}>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={[styles.fabTxt, { marginLeft: 8 }]}>Guardando reportes...</Text>
            </View>
          ) : (
            <Text style={styles.fabTxt}>💾  Guardar y Generar Reportes</Text>
          )}
        </TouchableOpacity>
      </KeyboardAvoidingView>

      {/* Modal de éxito */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalIcon}>{modoOffline ? '📴' : '✅'}</Text>
            <Text style={[styles.modalTitle, modoOffline && { color: '#B45309' }]}>
              {modoOffline ? 'Guardado sin conexión' : '¡Reporte Guardado!'}
            </Text>
            {modoOffline ? (
              <View style={styles.offlineBanner}>
                <Text style={styles.offlineBannerTxt}>
                  ⚠ No había conexión a internet. El reporte quedó guardado en el dispositivo y se sincronizará automáticamente cuando recuperes señal.
                </Text>
              </View>
            ) : (
              <Text style={styles.modalSub}>Puedes buscarlo luego en el módulo "Buscar". ¿Deseas compartirlo ahora?</Text>
            )}

            <TouchableOpacity
              style={styles.btnArchivo}
              onPress={() => { setModalVisible(false); compartirArchivo(archivos.xlsx); }}
            >
              <Text style={styles.btnArchivoIcono}>📊</Text>
              <View>
                <Text style={styles.btnArchivoTitulo}>Compartir Excel (.xlsx)</Text>
                <Text style={styles.btnArchivoSub}>Con formato, fórmulas y fotos</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnArchivo, styles.btnArchivoPDF]}
              onPress={() => { setModalVisible(false); compartirPDF(archivos.pdf); }}
            >
              <Text style={styles.btnArchivoIcono}>📄</Text>
              <View>
                <Text style={styles.btnArchivoTitulo}>Compartir PDF</Text>
                <Text style={styles.btnArchivoSub}>Listo para imprimir o enviar</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.btnAmbos}
              onPress={() => {
                setModalVisible(false);
                compartirArchivo(archivos.xlsx);
                setTimeout(() => compartirPDF(archivos.pdf), 1500);
              }}
            >
              <Text style={styles.btnAmbosTxt}>📤  Compartir ambos</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnCerrar} onPress={() => setModalVisible(false)}>
              <Text style={styles.btnCerrarTxt}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  header: {
    backgroundColor: '#1B5E20',
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 12,
  },
  backBtn: { padding: 4 },
  backTxt: { color: '#fff', fontSize: 14 },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold', textAlign: 'center', flex: 1 },
  tabBar: { flexDirection: 'row', backgroundColor: '#2E7D32' },
  tab: {
    flex: 1, paddingVertical: 10, alignItems: 'center',
    borderBottomWidth: 3, borderBottomColor: 'transparent',
  },
  tabActiva: { borderBottomColor: '#fff' },
  tabTxt: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '500' },
  tabTxtActivo: { color: '#fff', fontWeight: 'bold' },
  content: { flex: 1 },
  fabBtn: {
    backgroundColor: '#2E7D32',
    marginHorizontal: 16, marginTop: 8, marginBottom: 12,
    borderRadius: 12, paddingVertical: 14, alignItems: 'center',
    elevation: 4, shadowColor: '#000',
    shadowOpacity: 0.2, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4,
  },
  fabBtnDisabled: { backgroundColor: '#aaa' },
  fabRow: { flexDirection: 'row', alignItems: 'center' },
  fabTxt: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center', alignItems: 'center',
  },
  modalBox: {
    backgroundColor: '#fff', borderRadius: 16,
    padding: 24, marginHorizontal: 24,
    alignItems: 'center', elevation: 8, width: '88%',
  },
  modalIcon: { fontSize: 44, marginBottom: 6 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#2E7D32', marginBottom: 4 },
  modalSub: { fontSize: 13, color: '#777', marginBottom: 16, textAlign: 'center' },
  btnArchivo: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#E8F5E9', borderRadius: 10,
    padding: 12, marginBottom: 10, width: '100%', gap: 12,
    borderWidth: 1, borderColor: '#A5D6A7',
  },
  btnArchivoPDF: { backgroundColor: '#E3F2FD', borderColor: '#90CAF9' },
  btnArchivoIcono: { fontSize: 28 },
  btnArchivoTitulo: { fontSize: 14, fontWeight: 'bold', color: '#1B5E20' },
  btnArchivoSub: { fontSize: 11, color: '#666', marginTop: 1 },
  btnAmbos: {
    backgroundColor: '#2E7D32', borderRadius: 10,
    paddingVertical: 12, paddingHorizontal: 20,
    marginBottom: 10, width: '100%', alignItems: 'center',
  },
  btnAmbosTxt: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  btnCerrar: { paddingVertical: 8 },
  btnCerrarTxt: { color: '#888', fontSize: 14 },

  // Banner offline en modal
  offlineBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10, padding: 12, marginBottom: 16,
    borderWidth: 1, borderColor: '#FCD34D', width: '100%',
  },
  offlineBannerTxt: {
    fontSize: 13, color: '#92400E', lineHeight: 19, textAlign: 'center',
  },
});
