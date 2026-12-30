import React, { useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Modal, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
import DiagnosticoTab from './DiagnosticoTab';
import BajasTab from './BajasTab';
import FotosTab from './FotosTab';
import PanelFirmas from '../components/PanelFirmas';
import { FIRMANTES, NOTA_GERENTE, firmasDe, nombresDe, verFirma } from '../utils/firmasBaja';
import { generarPDF, compartirPDF } from '../services/PdfService';
import { guardarRegistro, actualizarRegistro } from '../services/StorageService';
import { supabase } from '../services/SupabaseService';
import { numeroDeEmpresa, useCatalogos } from '../services/CatalogosService';
import { C, T, R, SH, SHARED, UI } from '../theme';
import { Text } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { sinIconos } from '../constants/iconos';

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
  { label: '✍️ Firmas', key: 'firma' },
];

export default function FormScreen({ onVolver, onMenuPress, registroEditar }) {
  const modoEdicion = !!registroEditar;
  const [tabActiva, setTabActiva] = useState(0);
  const [diagnostico, setDiagnostico] = useState(
    registroEditar?.diagnostico ? { ...diagnosticoInicial, ...registroEditar.diagnostico } : { ...diagnosticoInicial }
  );
  const [bajas, setBajas] = useState(
    registroEditar?.bajas ? { ...bajasInicial, ...registroEditar.bajas } : { ...bajasInicial }
  );
  const [fotos, setFotos] = useState(
    registroEditar?.fotos
      ? { foto1: registroEditar.fotos.foto1 || null, foto2: registroEditar.fotos.foto2 || null }
      : { foto1: null, foto2: null }
  );
  const [firma, setFirma] = useState(
    verFirma(registroEditar?.bajas?.firma)
  );
  const [generando, setGenerando] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [archivos, setArchivos] = useState({ pdf: null });
  const [modoOffline, setModoOffline] = useState(false);

  const { empresas, nombresEmpresas, ubicaciones } = useCatalogos();

  // Al cambiar la empresa, el N° de compañía pasa a ser el que está registrado con ella
  const cambiarDiagnostico = (nuevo) => {
    if (empresas.length && nuevo.empresa !== diagnostico.empresa) {
      setBajas(b => ({ ...b, numCompania: numeroDeEmpresa(empresas, nuevo.empresa) }));
    }
    setDiagnostico(nuevo);
  };

  // La firma del responsable va aparte (`firma`); las otras dos, dentro de `bajas`
  const cambiarFirma = (quien, imagen) => {
    if (quien === 'responsable') return setFirma(imagen);
    const campo = FIRMANTES.find(f => f.key === quien).firma;
    setBajas(b => ({ ...b, [campo]: imagen }));
  };
  const cambiarNombre = (quien, nombre) => {
    const campo = FIRMANTES.find(f => f.key === quien).nombre;
    if (campo) setBajas(b => ({ ...b, [campo]: nombre.slice(0, 50) }));
    else setDiagnostico(d => ({ ...d, nombre }));
  };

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

    // Validar activo duplicado (solo en registros nuevos)
    if (!modoEdicion && diagnostico.codigoActivo?.trim()) {
      try {
        const { data: dup } = await supabase
          .from('registros')
          .select('id')
          .filter('diagnostico->>codigoActivo', 'eq', diagnostico.codigoActivo.trim())
          .maybeSingle();
        if (dup) {
          Alert.alert(
            'Activo duplicado',
            `Ya existe una baja registrada para el activo "${diagnostico.codigoActivo.trim()}".\n\nVerifica el número antes de continuar.`,
            [{ text: 'Entendido' }]
          );
          setTabActiva(0);
          return;
        }
      } catch {
        // Si falla la consulta por red, se permite continuar
      }
    }

    setGenerando(true);
    try {
      // 1. Generar PDF
      const pdfPath = await generarPDF(diagnostico, bajas, fotos, firma);

      if (modoEdicion) {
        // 2a. Actualizar registro existente
        await actualizarRegistro(registroEditar.id, diagnostico, bajas, fotos, firma);
        setModoOffline(false);
      } else {
        // 2b. Guardar nuevo registro (online o en cola offline)
        const resultado = await guardarRegistro(diagnostico, bajas, fotos, { pdf: pdfPath }, firma);
        setModoOffline(resultado?.offline === true);
      }

      setArchivos({ pdf: pdfPath });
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
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{modoEdicion ? 'Editar Reporte de Baja' : 'Nuevo Reporte de Baja'}</Text>
        <TouchableOpacity onPress={onVolver} style={styles.volverBtn}>
          <Text style={styles.volverTxt}>← Volver</Text>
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
              {sinIconos(tab.label)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <View style={styles.content}>
          {tabActiva === 0 && <DiagnosticoTab data={diagnostico} onChange={cambiarDiagnostico} nombresEmpresas={nombresEmpresas} ubicaciones={ubicaciones} />}
          {tabActiva === 1 && <BajasTab data={bajas} onChange={setBajas} empresa={diagnostico.empresa} empresas={empresas} />}
          {tabActiva === 2 && <FotosTab fotos={fotos} onChange={setFotos} />}
          {tabActiva === 3 && (
            <PanelFirmas firmantes={FIRMANTES} nota={NOTA_GERENTE}
              firmas={firmasDe({ ...bajas, firma })} nombres={nombresDe(bajas, diagnostico)}
              onFirma={cambiarFirma} onNombre={cambiarNombre} />
          )}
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
              {modoEdicion ? '¡Registro Actualizado!' : modoOffline ? 'Guardado sin conexión' : '¡Reporte Guardado!'}
            </Text>
            {modoEdicion ? (
              <Text style={styles.modalSub}>El registro fue actualizado. Comparte el PDF si necesitas una copia.</Text>
            ) : modoOffline ? (
              <View style={styles.offlineBanner}>
                <Text style={styles.offlineBannerTxt}>
                  ⚠ No había conexión a internet. El reporte quedó guardado en el dispositivo y se sincronizará automáticamente cuando recuperes señal.
                </Text>
              </View>
            ) : (
              <Text style={styles.modalSub}>Puedes buscarlo luego en el módulo "Buscar". ¿Deseas compartirlo ahora?</Text>
            )}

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
  container:      { flex: 1, backgroundColor: C.bg },
  header:         { ...UI.cabecera },
  backBtn:        { ...UI.cabeceraBoton },
  volverBtn:      { ...SHARED.headerBackBtn },
  volverTxt:      { ...SHARED.headerBackTxt },
  headerTitle:    { ...UI.cabeceraTitulo },
  tabBar:         { ...UI.pestanas },
  tab:            { ...UI.pestana },
  tabActiva:      { ...UI.pestanaActiva },
  tabTxt:         { ...UI.pestanaTxt },
  tabTxtActivo:   { ...UI.pestanaTxtActiva },
  content:        { flex: 1 },
  fabBtn: { ...UI.boton, marginHorizontal: 16, marginTop: 8, marginBottom: 12 },
  fabBtnDisabled: { ...UI.botonInactivo },
  fabRow:         { flexDirection: 'row', alignItems: 'center' },
  fabTxt:         { ...UI.botonTxt },

  // Modal de éxito
  modalOverlay: { flex: 1, backgroundColor: C.overlay, justifyContent: 'center', alignItems: 'center' },
  modalBox: {
    backgroundColor: C.surface, borderRadius: R.xl,
    padding: 26, marginHorizontal: 22,
    alignItems: 'center', width: '90%', ...SH.modal,
  },
  modalIcon:  { fontSize: 46, marginBottom: 8 },
  modalTitle: { fontSize: T.xl, fontWeight: '800', color: C.primary, marginBottom: 4 },
  modalSub:   { fontSize: T.sm, color: C.t3, marginBottom: 18, textAlign: 'center', lineHeight: 18 },

  btnArchivoPDF: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.errorBg, borderRadius: R.md,
    padding: 14, marginBottom: 12, width: '100%', gap: 12,
    borderWidth: 1, borderColor: '#FCA5A5',
  },
  btnArchivoIcono:  { fontSize: 28 },
  btnArchivoTitulo: { fontSize: T.base, fontWeight: '700', color: C.t1 },
  btnArchivoSub:    { fontSize: T.xs, color: C.t3, marginTop: 2 },

  btnCerrar:    { paddingVertical: 10, paddingHorizontal: 20 },
  btnCerrarTxt: { color: C.t3, fontSize: T.base },

  offlineBanner: {
    backgroundColor: C.warningBg, borderRadius: R.md,
    padding: 13, marginBottom: 16,
    borderWidth: 1, borderColor: '#FCD34D', width: '100%',
  },
  offlineBannerTxt: { fontSize: T.sm, color: C.warning, lineHeight: 19, textAlign: 'center' },
});
