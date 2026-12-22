/**
 * ActivacionFormScreen.js — alta y edición de Activación de Office. Mismos pasos y reglas que la web.
 */
import React, { useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Modal, ScrollView, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../components/Pantalla';
import { Text } from '../components/AppText';
import { CampoForm, SeccionHeader } from '../components/FormField';
import { CampoReloj, CampoSugerido } from '../components/CamposAsistidos';
import FotosTab from './FotosTab';
import { obtenerSedes, sedesGuardadas } from '../services/EscalamientoService';
import { buscarEquipoPorActivo } from '../services/InventarioService';
import { actualizarActivacion, guardarActivacion } from '../services/ActivacionService';
import { fechaCorta, fechaISO } from '../utils/eliminacion';
import { FOTOS, PRODUCTOS, SIN_FOTOS, VACIO, cambiarCampo, conInventario, primeraFalta } from '../utils/activaciones';
import { describirActivo } from '../utils/traslados';
import { C, R, SH, SHARED, UI } from '../theme';

const PASOS = ['Equipo', 'Usuario', 'Fotos'];

export default function ActivacionFormScreen({ onVolver, onMenuPress, registroEditar, perfil }) {
  const [paso, setPaso] = useState(0);
  const [form, setForm] = useState(() => (registroEditar
    ? Object.fromEntries(Object.keys(VACIO).map(k => [k, registroEditar[k] ?? '']))
    : { ...VACIO, fecha_activacion: fechaISO(), tecnico_envia: perfil?.nombre || '' }));
  const [fotos,     setFotos]     = useState({ ...SIN_FOTOS, ...registroEditar?.fotos });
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
        await actualizarActivacion(registroEditar, form, fotos);
        setResultado({ offline: false });
      } else {
        setResultado(await guardarActivacion(form, fotos, perfil));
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
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>{registroEditar ? 'Editar activación' : 'Nueva activación'}</Text>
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
            <SeccionHeader titulo="EQUIPO Y PRODUCTO" />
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
            <CampoReloj label="Fecha de Activación" modo="date" icono="calendar-outline" texto={fechaCorta(form.fecha_activacion) || 'Seleccionar'}
              valor={new Date(`${form.fecha_activacion || fechaISO()}T12:00:00`)} onChange={d => set('fecha_activacion')(fechaISO(d))} />
            <CampoSugerido label="Producto" value={form.producto} onChangeText={set('producto')} opciones={PRODUCTOS} />
            {campo('ticket', 'Ticket (opcional)')}
            {campo('service_tag', 'ServiceTag')}
            {campo('nombre_equipo', 'Nombre de Equipo')}
          </ScrollView>
        )}

        {paso === 1 && (
          <ScrollView key="usuario" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="USUARIO" />
            {campo('nombre', 'Nombre')}
            {campo('apellido', 'Apellido')}
            {campo('depto', 'Departamento')}
            {campo('localidad', 'Localidad')}
            <CampoSugerido label="Empresa" value={form.empresa} onChangeText={set('empresa')} opciones={empresas} />
            {campo('unidad_negocio', 'Unidad de Negocio (opcional)')}
            {campo('cuenta_contable', 'Cuenta Contable (opcional)')}
            <SeccionHeader titulo="AUTORIZACIÓN" />
            {campo('autoriza', 'Nombre de quien autoriza')}
            {campo('tecnico_envia', 'Técnico que envía el formato')}
          </ScrollView>
        )}

        {paso === 2 && (
          <View style={{ flex: 1 }}>
            <FotosTab fotos={fotos} onChange={setFotos} espacios={FOTOS} titulo="FOTOS"
              info="Una para cada espacio del formato. Puedes guardar sin ellas y agregarlas después con Editar." />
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
              : <Text style={UI.botonTxt}>{!ultimo ? 'Siguiente' : registroEditar ? 'Guardar cambios' : 'Guardar activación'}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!resultado} transparent animationType="fade" onRequestClose={onVolver}>
        <View style={s.fondo}>
          <View style={s.aviso}>
            <Ionicons name={resultado?.offline ? 'cloud-offline-outline' : 'checkmark-circle'} size={46}
              color={resultado?.offline ? C.warning : C.success} />
            <Text style={s.avisoTitulo}>
              {resultado?.offline ? 'Guardado sin conexión' : registroEditar ? 'Cambios guardados' : 'Activación guardada'}
            </Text>
            <Text style={s.avisoTxt}>
              {resultado?.offline
                ? 'Quedó en este teléfono y se enviará cuando abras el módulo con internet.'
                : 'Ábrela desde el listado para compartir el PDF.'}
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
  hallado:         { backgroundColor: C.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14 },
  halladoEtiqueta: { fontSize: 11.5, color: C.t3 },
  halladoTxt:      { fontSize: 14, fontWeight: '700', color: C.t1, marginVertical: 2 },
  chico:           { flex: 1, paddingVertical: 10 },
  fondo:     { flex: 1, backgroundColor: C.overlay, alignItems: 'center', justifyContent: 'center', padding: 22 },
  aviso:     { backgroundColor: C.surface, borderRadius: R.lg, padding: 24, alignItems: 'center', alignSelf: 'stretch', ...SH.modal },
  avisoTitulo: { fontSize: 18, fontWeight: '800', color: C.t1, marginTop: 10, textAlign: 'center' },
  avisoTxt:    { fontSize: 13.5, color: C.t3, textAlign: 'center', lineHeight: 20, marginTop: 6, marginBottom: 18 },
});
