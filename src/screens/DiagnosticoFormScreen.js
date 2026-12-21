/**
 * DiagnosticoFormScreen.js — alta y edición del formato GCTS-F-726, Diagnóstico técnico
 * para equipos de cómputo. Mismos pasos y reglas que la web.
 */
import React, { useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Modal, ScrollView, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../components/Pantalla';
import { Text } from '../components/AppText';
import { CampoForm, CampoLineas, SeccionHeader } from '../components/FormField';
import { CampoReloj, CampoSugerido } from '../components/CamposAsistidos';
import FirmaTab from './FirmaTab';
import { obtenerSedes, sedesGuardadas } from '../services/EscalamientoService';
import { buscarEquipoPorActivo } from '../services/InventarioService';
import { actualizarDiagnostico, guardarDiagnostico } from '../services/DiagnosticoService';
import { fechaCorta, fechaISO } from '../utils/eliminacion';
import { FIRMANTES, RENGLONES, TEXTOS, VACIO, cambiarCampo, conInventario, primeraFalta } from '../utils/diagnosticos';
import { describirActivo } from '../utils/traslados';
import { C, R, SH, SHARED, UI } from '../theme';

const PASOS = ['Equipo', 'Usuario', 'Diagnóstico', 'Firmas'];

export default function DiagnosticoFormScreen({ onVolver, onMenuPress, registroEditar, perfil }) {
  const [paso, setPaso] = useState(0);
  const [form, setForm] = useState(() => (registroEditar
    ? Object.fromEntries(Object.keys(VACIO).map(k => [k, registroEditar[k] ?? '']))
    : { ...VACIO, fecha: fechaISO(), evaluador: perfil?.nombre || '' }));
  const [firmas,    setFirmas]    = useState(registroEditar?.firmas || {});
  const [firmante,  setFirmante]  = useState(FIRMANTES[0].key);
  const [empresas,  setEmpresas]  = useState([]);
  const [equipo,    setEquipo]    = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState(null); // { offline } al terminar

  const set = campo => valor => setForm(f => cambiarCampo(f, campo, valor));

  useEffect(() => {
    let vivo = true;
    const recibir = lista => { if (vivo && lista.length) setEmpresas(lista); };
    // Primero la lista guardada: sin red, la consulta tarda en rendirse
    sedesGuardadas().then(recibir).then(obtenerSedes).then(recibir).catch(() => {});
    return () => { vivo = false; };
  }, []);

  // Busca el activo en inventario mientras se escribe el código
  useEffect(() => {
    setEquipo(null);
    const codigo = form.codigo_activo.trim();
    if (!codigo) return undefined;
    let vigente = true;
    const t = setTimeout(async () => {
      const eq = await buscarEquipoPorActivo(codigo).catch(() => null);
      if (vigente) setEquipo(eq);
    }, 600);
    return () => { vigente = false; clearTimeout(t); };
  }, [form.codigo_activo]);

  const autocompletar = () => {
    setForm(f => conInventario(f, equipo));
    setEquipo(null);
  };

  const guardar = async () => {
    const falta = primeraFalta(form);
    if (falta) { setPaso(falta[1]); Alert.alert('Falta un dato', falta[0]); return; }
    setGuardando(true);
    try {
      if (registroEditar) {
        await actualizarDiagnostico(registroEditar, form, firmas);
        setResultado({ offline: false });
      } else {
        setResultado(await guardarDiagnostico(form, firmas, perfil));
      }
    } catch (e) {
      Alert.alert('No se pudo guardar', e.message);
    } finally {
      setGuardando(false);
    }
  };

  const ultimo = paso === PASOS.length - 1;
  const campo  = (clave, label, extra) => <CampoForm label={label} value={form[clave]} onChangeText={set(clave)} {...extra} />;

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onMenuPress} style={UI.cabeceraBoton} accessibilityLabel="Menú">
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>{registroEditar ? 'Editar diagnóstico' : 'Nuevo diagnóstico'}</Text>
        <TouchableOpacity onPress={onVolver} style={SHARED.headerBackBtn}>
          <Text style={SHARED.headerBackTxt}>← Volver</Text>
        </TouchableOpacity>
      </View>

      <View style={UI.pestanas}>
        {PASOS.map((p, i) => (
          <TouchableOpacity key={p} style={[UI.pestana, paso === i && UI.pestanaActiva]} onPress={() => setPaso(i)}
            accessibilityRole="tab" accessibilityState={{ selected: paso === i }}>
            <Text style={[UI.pestanaTxt, paso === i && UI.pestanaTxtActiva]} numberOfLines={1}>{p}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {paso === 0 && (
          <ScrollView key="equipo" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="DESCRIPCIÓN DEL EQUIPO" />
            {campo('codigo_activo', 'Código de Activo', { numeric: true, placeholder: 'Solo números, se busca en inventario' })}
            {equipo && (
              <View style={s.hallado}>
                <Text style={s.halladoEtiqueta}>En inventario</Text>
                <Text style={s.halladoTxt}>{describirActivo(equipo) || equipo.activo}</Text>
                {!!equipo.responsableActivo && <Text style={s.halladoEtiqueta}>A cargo de {equipo.responsableActivo}</Text>}
                <View style={[s.fila, { marginTop: 10 }]}>
                  <TouchableOpacity style={[UI.boton, s.chico]} onPress={autocompletar}><Text style={UI.botonTxt}>Autocompletar</Text></TouchableOpacity>
                  <TouchableOpacity style={[UI.botonSecundario, s.chico]} onPress={() => setEquipo(null)}><Text style={UI.botonSecundarioTxt}>Ignorar</Text></TouchableOpacity>
                </View>
              </View>
            )}
            <CampoReloj label="Fecha" modo="date" icono="calendar-outline" texto={fechaCorta(form.fecha) || 'Seleccionar'}
              valor={new Date(`${form.fecha || fechaISO()}T12:00:00`)} onChange={d => set('fecha')(fechaISO(d))} />
            {campo('equipo', 'Equipo (tipo)', { placeholder: 'Ejemplo: Laptop' })}
            {campo('marca_modelo', 'Marca y Modelo')}

            <SeccionHeader titulo="DETALLE TÉCNICO" />
            <Text style={s.nota}>Opcional, por si el equipo no enciende o no aplica.</Text>
            {campo('procesador', 'Procesador')}
            {campo('memoria_ram', 'Memoria RAM', { placeholder: 'Ejemplo: 8 GB DDR4' })}
            {campo('tarjeta_madre', 'Tarjeta Madre')}
            {campo('sistema_operativo', 'Sistema Operativo', { placeholder: 'Ejemplo: Windows 11 Pro' })}
            <View style={s.fila}>
              <View style={{ flex: 1 }}>{campo('disco_usado', 'Disco Duro Usado', { placeholder: '200 GB' })}</View>
              <View style={{ flex: 1 }}>{campo('disco_libre', 'Disco Duro Libre', { placeholder: '300 GB' })}</View>
            </View>
          </ScrollView>
        )}

        {paso === 1 && (
          <ScrollView key="usuario" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="USUARIO RESPONSABLE DEL ACTIVO FIJO" />
            {campo('nombre', 'Nombre')}
            {campo('codigo_empleado', 'Código del Empleado', { numeric: true })}
            <CampoSugerido label="Empresa" value={form.empresa} onChangeText={set('empresa')} opciones={empresas} />
            {campo('puesto', 'Puesto (opcional)')}
            {campo('area', 'Área en donde labora')}
          </ScrollView>
        )}

        {paso === 2 && (
          <ScrollView key="diagnostico" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="DIAGNÓSTICO" />
            {TEXTOS.map(({ key, label }) => (
              <CampoLineas key={key} label={label} value={form[key]} onChangeText={set(key)} limites={RENGLONES} />
            ))}
          </ScrollView>
        )}

        {paso === 3 && (
          <View style={{ flex: 1 }}>
            <View style={s.firmantes}>
              <View style={[s.fila, { marginBottom: 12 }]}>
                {FIRMANTES.map(({ key, label }) => (
                  <TouchableOpacity key={key} style={[UI.opcion, s.firmante, firmante === key && UI.opcionActiva]} onPress={() => setFirmante(key)}
                    accessibilityRole="radio" accessibilityState={{ checked: firmante === key }}>
                    <Text style={[UI.opcionTxt, s.firmanteTxt, firmante === key && UI.opcionTxtActiva]} numberOfLines={1}>{label}</Text>
                    {!!firmas[key] && <Ionicons name="checkmark-circle" size={15} color={firmante === key ? '#fff' : C.success} />}
                  </TouchableOpacity>
                ))}
              </View>
              {campo(firmante, `Nombre: ${FIRMANTES.find(f => f.key === firmante).titulo.toLowerCase()}`)}
            </View>
            {/* key: cada persona firma en un recuadro limpio */}
            <FirmaTab key={firmante} firma={firmas[firmante] || null} onChange={v => setFirmas(f => ({ ...f, [firmante]: v }))} />
          </View>
        )}

        <View style={[UI.hojaPie, s.fila]}>
          {paso > 0 && (
            <TouchableOpacity style={[UI.botonSecundario, { flex: 1 }]} onPress={() => setPaso(paso - 1)} disabled={guardando}>
              <Text style={UI.botonSecundarioTxt}>Anterior</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[UI.boton, { flex: 2 }, guardando && UI.botonInactivo]} disabled={guardando}
            onPress={() => (ultimo ? guardar() : setPaso(paso + 1))}>
            {guardando
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={UI.botonTxt}>{!ultimo ? 'Siguiente' : registroEditar ? 'Guardar cambios' : 'Guardar diagnóstico'}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!resultado} transparent animationType="fade" onRequestClose={onVolver}>
        <View style={s.fondo}>
          <View style={s.aviso}>
            <Ionicons name={resultado?.offline ? 'cloud-offline-outline' : 'checkmark-circle'} size={46}
              color={resultado?.offline ? C.warning : C.success} />
            <Text style={s.avisoTitulo}>
              {resultado?.offline ? 'Guardado sin conexión' : registroEditar ? 'Cambios guardados' : 'Diagnóstico guardado'}
            </Text>
            <Text style={s.avisoTxt}>
              {resultado?.offline
                ? 'Quedó en este teléfono y se enviará cuando abras el módulo con internet.'
                : 'Ábrelo desde el listado para compartir el PDF.'}
            </Text>
            <TouchableOpacity style={[UI.boton, { alignSelf: 'stretch' }]} onPress={onVolver}>
              <Text style={UI.botonTxt}>Ir al listado</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla:  { backgroundColor: C.bg },
  contenido: { padding: 16, paddingBottom: 40 },
  fila:      { flexDirection: 'row', gap: 10 },
  nota:      { fontSize: 12.5, color: C.t3, marginBottom: 12 },
  hallado:         { backgroundColor: C.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14 },
  halladoEtiqueta: { fontSize: 11.5, color: C.t3 },
  halladoTxt:      { fontSize: 14, fontWeight: '700', color: C.t1, marginVertical: 2 },
  chico:           { flex: 1, paddingVertical: 10 },
  firmantes:   { paddingHorizontal: 12, paddingTop: 12, backgroundColor: '#F1F5F9' },
  firmante:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  firmanteTxt: { fontSize: 12.5, flexShrink: 1 },
  fondo:     { flex: 1, backgroundColor: C.overlay, alignItems: 'center', justifyContent: 'center', padding: 22 },
  aviso:     { backgroundColor: C.surface, borderRadius: R.lg, padding: 24, alignItems: 'center', alignSelf: 'stretch', ...SH.modal },
  avisoTitulo: { fontSize: 18, fontWeight: '800', color: C.t1, marginTop: 10, textAlign: 'center' },
  avisoTxt:    { fontSize: 13.5, color: C.t3, textAlign: 'center', lineHeight: 20, marginTop: 6, marginBottom: 18 },
});
