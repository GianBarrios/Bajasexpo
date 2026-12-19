import React, { useState } from 'react';
import {
  ScrollView, View, TouchableOpacity, Platform, StyleSheet,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { CampoForm, SeccionHeader, CasillaCheck } from '../components/FormField';
import { Text } from '../components/AppText';

export default function BajasTab({ data, onChange }) {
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
      <CampoForm label="N° de Compañía" value={data.numCompania} onChangeText={set('numCompania')} numeric />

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
  scroll: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { padding: 16 },
  label: { fontSize: 13, color: '#444', marginBottom: 4, fontWeight: '500' },
  dateBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#fff',
    marginBottom: 12,
  },
  dateBtnText: { fontSize: 14, color: '#333' },
  dateIcon: { fontSize: 18 },
  radioHint: { fontSize: 11, color: '#888', marginBottom: 8, fontStyle: 'italic' },
  motivoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  motivoBtn: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#ccc', borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff',
  },
  motivoBtnActivo: { borderColor: '#2E7D32', backgroundColor: '#E8F5E9' },
  motivoCircle: {
    width: 16, height: 16, borderRadius: 8,
    borderWidth: 2, borderColor: '#aaa', marginRight: 6,
  },
  motivoCircleActivo: { borderColor: '#2E7D32', backgroundColor: '#2E7D32' },
  motivoLabel: { fontSize: 13, color: '#555' },
  motivoLabelActivo: { color: '#1B5E20', fontWeight: 'bold' },
  estadoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  estadoBtn: {
    borderWidth: 1.5, borderColor: '#ccc', borderRadius: 8,
    paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff',
  },
  estadoBtnActivo: { borderColor: '#1B5E20', backgroundColor: '#E8F5E9' },
  estadoBtnTxt: { fontSize: 13, color: '#555' },
  estadoBtnTxtActivo: { color: '#1B5E20', fontWeight: 'bold' },
  radioRow: { flexDirection: 'row', marginBottom: 12 },
  radioBtn: { flexDirection: 'row', alignItems: 'center', marginRight: 24 },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#2E7D32',
    marginRight: 6,
  },
  radioActivo: { backgroundColor: '#2E7D32' },
  radioLabel: { fontSize: 15, color: '#333' },
});
