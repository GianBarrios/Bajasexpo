import React, { useState } from 'react';
import {
  ScrollView, View, TouchableOpacity, Platform, StyleSheet,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { CampoForm, SeccionHeader, CasillaCheck } from '../components/FormField';
import { Text } from '../components/AppText';
import CampoListado from '../components/CampoListado';
import { numerosDeEmpresa } from '../services/CatalogosService';
import { UI } from '../theme';

export default function BajasTab({ data, onChange, empresa, empresas }) {
  const [mostrarFecha, setMostrarFecha] = useState(false);
  const set = (campo) => (valor) => onChange({ ...data, [campo]: valor });
  const toggle = (campo) => () => onChange({ ...data, [campo]: !data[campo] });

  // Motivo de baja: solo uno puede estar activo (radio)
  const setMotivo = (campo) => () => onChange({
    ...data,
    motivoFuncionalidad: false,
    motivoDeterioro:     false,
    motivoVenta:         false,
    motivoRobo:          false,
    motivoCatastrofe:    false,
    motivoMalUso:        false,
    [campo]: true,
  });

  const onFechaChange = (_, selectedDate) => {
    setMostrarFecha(Platform.OS === 'ios');
    if (selectedDate) {
      const d = selectedDate;
      const dia = String(d.getDate()).padStart(2, '0');
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      const anio = d.getFullYear();
      onChange({ ...data, fechaBaja: `${dia}/${mes}/${anio}` });
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

      <SeccionHeader titulo="DATOS DEL ACTIVO" icono="📋" />
      <CampoListado label="N° de Compañía" value={data.numCompania} onChange={set('numCompania')} opciones={numerosDeEmpresa(empresas, empresa)}
        libre={!empresas.length} placeholder={empresa ? 'Seleccionar número' : 'Se llena al elegir la empresa'}
        vacioTexto="Elige primero la empresa en la pestaña Diagnóstico." />

      <Text style={styles.label}>Fecha de Baja</Text>
      <TouchableOpacity style={styles.dateBtn} onPress={() => setMostrarFecha(true)}>
        <Text style={styles.dateBtnText}>
          {data.fechaBaja || '  Seleccionar fecha  '}
        </Text>
        <Text style={styles.dateIcon}>📅</Text>
      </TouchableOpacity>
      {mostrarFecha && (
        <DateTimePicker
          value={new Date()}
          mode="date"
          display="default"
          onChange={onFechaChange}
        />
      )}

      <SeccionHeader titulo="MOTIVO DE BAJA" icono="⚠️" />
      <Text style={styles.radioHint}>Selecciona solo un motivo</Text>
      <View style={styles.motivoGrid}>
        {[
          ['motivoFuncionalidad', 'Funcionalidad'],
          ['motivoDeterioro',     'Deterioro'],
          ['motivoVenta',         'Venta'],
          ['motivoRobo',          'Robo'],
          ['motivoCatastrofe',    'Catástrofe natural'],
          ['motivoMalUso',        'Mal uso'],
        ].map(([campo, etiqueta]) => (
          <TouchableOpacity
            key={campo}
            style={[styles.motivoBtn, data[campo] && styles.motivoBtnActivo]}
            onPress={setMotivo(campo)}
          >
            <View style={[styles.motivoCircle, data[campo] && styles.motivoCircleActivo]} />
            <Text style={[styles.motivoLabel, data[campo] && styles.motivoLabelActivo]}>
              {etiqueta}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <SeccionHeader titulo="PROCEDE COBRO" icono="💰" />
      <View style={styles.radioRow}>
        <TouchableOpacity style={styles.radioBtn} onPress={() => onChange({ ...data, procedeSI: true, procedeNO: false })}>
          <View style={[styles.radioCircle, data.procedeSI && styles.radioActivo]} />
          <Text style={styles.radioLabel}>Sí</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.radioBtn} onPress={() => onChange({ ...data, procedeSI: false, procedeNO: true })}>
          <View style={[styles.radioCircle, data.procedeNO && styles.radioActivo]} />
          <Text style={styles.radioLabel}>No</Text>
        </TouchableOpacity>
      </View>
      {data.procedeSI && (
        <>
          <CampoForm label="Colaborador a cobrar" value={data.colaboradorCobrar} onChangeText={set('colaboradorCobrar')} />
          <CampoForm label="Código del colaborador" value={data.codigoColaborador} onChangeText={set('codigoColaborador')} numeric />
        </>
      )}

      <SeccionHeader titulo="ESTADO DEL EXPEDIENTE" icono="🏷️" />
      <View style={styles.estadoGrid}>
        {['Pendiente de firmar', 'Firmadas', 'Entregadas a AF', 'De baja'].map((op) => (
          <TouchableOpacity
            key={op}
            style={[styles.estadoBtn, data.estado === op && styles.estadoBtnActivo]}
            onPress={() => onChange({ ...data, estado: data.estado === op ? '' : op })}
          >
            <Text style={[styles.estadoBtnTxt, data.estado === op && styles.estadoBtnTxtActivo]}>
              {op}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <SeccionHeader titulo="DOCUMENTOS QUE ACOMPAÑAN" icono="📁" />
      <CasillaCheck label="Denuncia en MP" value={data.denunciaMP} onToggle={toggle('denunciaMP')} />
      <CasillaCheck label="Reclamo de seguro" value={data.reclamoSeguro} onToggle={toggle('reclamoSeguro')} />
      <CasillaCheck label="Acta notarial" value={data.actaNotarial} onToggle={toggle('actaNotarial')} />
      <CasillaCheck label="Factura por venta" value={data.facturaVenta} onToggle={toggle('facturaVenta')} />
      <CasillaCheck label="Diagnóstico técnico" value={data.diagnosticoTecnico} onToggle={toggle('diagnosticoTecnico')} />
      <CasillaCheck label="Fotografía" value={data.fotografia} onToggle={toggle('fotografia')} />

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#F1F5F9' },
  content: { padding: 16 },
  label: { ...UI.etiqueta, marginBottom: 4 },
  dateBtn: { ...UI.campoFila },
  dateBtnText: { fontSize: 14, color: '#0F172A' },
  dateIcon: { fontSize: 18 },
  radioHint: { fontSize: 11, color: '#64748B', marginBottom: 8, fontStyle: 'italic' },
  motivoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  motivoBtn: { ...UI.opcion, flexDirection: 'row', alignItems: 'center' },
  motivoBtnActivo: { ...UI.opcionActiva },
  motivoCircle: {
    width: 16, height: 16, borderRadius: 8,
    borderWidth: 2, borderColor: '#94A3B8', marginRight: 6,
  },
  motivoCircleActivo: { borderColor: '#4F46E5', backgroundColor: '#4F46E5' },
  motivoLabel: { ...UI.opcionTxt },
  motivoLabelActivo: { ...UI.opcionTxtActiva },
  estadoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  estadoBtn: { ...UI.opcion },
  estadoBtnActivo: { ...UI.opcionActiva },
  estadoBtnTxt: { ...UI.opcionTxt },
  estadoBtnTxtActivo: { ...UI.opcionTxtActiva },
  radioRow: { flexDirection: 'row', marginBottom: 12 },
  radioBtn: { ...UI.opcion, flexDirection: 'row', alignItems: 'center', marginRight: 24 },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#4F46E5',
    marginRight: 6,
  },
  radioActivo: { backgroundColor: '#4F46E5' },
  radioLabel: { ...UI.opcionTxt },
});
