/**
 * EscalamientoFormScreen.js — alta y edición de un escalamiento a Infraestructura.
 * Mismos pasos y reglas que la web.
 */
import React, { useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Modal, ScrollView, KeyboardAvoidingView,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../components/Pantalla';
import { Text } from '../components/AppText';
import { CampoForm, SeccionHeader } from '../components/FormField';
import SelectorLista from '../components/SelectorLista';
import { cargarUbicacionesFinca } from '../components/SelectorUbicacion';
import { buscarEquipoPorActivo } from '../services/InventarioService';
import { actualizarEscalamiento, guardarEscalamiento, obtenerSedes, sedesGuardadas } from '../services/EscalamientoService';
import { textosQueNoCaben } from '../services/EscalamientoPdfService';
import { fechaCorta, fechaISO } from '../utils/eliminacion';
import { PRIORIDADES, SERVICIOS, TIPOS_REQUERIMIENTO, esIP, hora12, horaISO } from '../utils/escalamientos';
import { C, R, SH, SHARED, UI } from '../theme';

const PASOS = ['Solicitud', 'Equipo', 'Diagnóstico'];

const VACIO = {
  sede: '', ticket: '', fecha: '', hora_escalamiento: '', tipo_requerimiento: '', prioridad: '',
  tecnico_asignado: '', telefono: '', area_afectada: '', equipo_afectado: '', ip_equipo: '', servicio_afectado: '',
  descripcion: '', pruebas: '',
};
const NOMBRE_TEXTO = { descripcion: 'La descripción de la falla', pruebas: 'El texto de pruebas técnicas' };

/** Primera falta del formulario: [mensaje, paso] */
function primeraFalta(f) {
  const ip = f.ip_equipo.trim();
  const reglas = [
    [!f.sede,                      'Selecciona la sede', 0],
    [!f.fecha,                     'Indica la fecha', 0],
    [!f.hora_escalamiento,         'Indica la hora de escalamiento', 0],
    [!f.tipo_requerimiento.trim(), 'Indica el tipo de requerimiento', 0],
    [!f.prioridad,                 'Selecciona la prioridad', 0],
    [!f.tecnico_asignado.trim(),   'Indica el técnico asignado', 0],
    [f.telefono.replace(/\D/g, '').length < 4, 'Indica un teléfono o extensión de contacto', 0],
    [!f.equipo_afectado.trim(),    'Indica el equipo afectado', 1],
    [!f.area_afectada.trim(),      'Indica el área afectada', 1],
    [ip && !esIP(ip),              'La IP no es válida, debe ser como 192.168.1.25', 1],
    [!f.servicio_afectado.trim(),  'Indica el servicio afectado', 1],
    [!f.descripcion.trim(),        'Describe la falla', 2],
    [!f.pruebas.trim(),            'Indica las pruebas técnicas realizadas', 2],
  ];
  return reglas.find(([falta]) => falta)?.slice(1);
}

/** Campo libre con opciones para tocar. Al escribir, muestra las que coinciden. */
function CampoSugerido({ opciones, value, onChangeText, ...props }) {
  const q = value.trim().toUpperCase();
  const elegida  = opciones.some(o => o.toUpperCase() === q);
  const visibles = elegida ? [] : opciones.filter(o => o.toUpperCase().includes(q)).slice(0, 12);
  return (
    <View>
      <CampoForm {...props} value={value} onChangeText={onChangeText} />
      {visibles.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          style={s.sugerencias} contentContainerStyle={{ gap: 6 }}>
          {visibles.map(o => (
            <TouchableOpacity key={o} style={s.sugerencia} onPress={() => onChangeText(o)} accessibilityRole="button">
              <Text style={s.sugerenciaTxt}>{o}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function CampoReloj({ label, texto, icono, modo, valor, onChange }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={{ flex: 1, marginBottom: 14 }}>
      <Text style={UI.etiqueta}>{label}</Text>
      <TouchableOpacity style={UI.campoFila} onPress={() => setAbierto(true)} accessibilityLabel={label}>
        <Text style={{ fontSize: 14, color: C.t1 }}>{texto}</Text>
        <Ionicons name={icono} size={17} color={C.t3} />
      </TouchableOpacity>
      {abierto && (
        <DateTimePicker mode={modo} display="default" is24Hour={false} value={valor}
          onChange={(e, d) => { setAbierto(false); if (e?.type !== 'dismissed' && d) onChange(d); }} />
      )}
    </View>
  );
}

export default function EscalamientoFormScreen({ onVolver, onMenuPress, registroEditar, perfil }) {
  const [paso, setPaso] = useState(0);
  const [form, setForm] = useState(() => (registroEditar
    ? Object.fromEntries(Object.keys(VACIO).map(k => [k, registroEditar[k] ?? '']))
    : { ...VACIO, fecha: fechaISO(), hora_escalamiento: horaISO(), tecnico_asignado: perfil?.nombre || '' }));
  const [sedes,       setSedes]       = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);
  const [equipo,      setEquipo]      = useState(null);
  const [guardando,   setGuardando]   = useState(false);
  const [resultado,   setResultado]   = useState(null); // { offline } al terminar

  const set = campo => valor => setForm(f => ({ ...f, [campo]: valor }));

  useEffect(() => {
    let vivo = true;
    const recibir = lista => {
      if (!vivo || !lista.length) return;
      setSedes(lista);
      // Registro nuevo: propone la sede del técnico
      const propia = lista.find(x => x.toUpperCase() === (perfil?.empresa || '').toUpperCase());
      if (!registroEditar && propia) setForm(f => (f.sede ? f : { ...f, sede: propia }));
    };
    // Primero la lista guardada: sin red, la consulta tarda en rendirse
    sedesGuardadas().then(recibir).then(obtenerSedes).then(recibir).catch(() => {});
    cargarUbicacionesFinca().then(l => { if (vivo) setUbicaciones([...new Set(l)]); });
    return () => { vivo = false; };
  }, [perfil, registroEditar]);

  // Si en "Equipo afectado" se escribe un código de activo, lo busca en inventario
  useEffect(() => {
    setEquipo(null);
    const codigo = form.equipo_afectado.trim();
    if (!/^\d{3,}$/.test(codigo)) return undefined;
    let vigente = true;
    const t = setTimeout(async () => {
      const eq = await buscarEquipoPorActivo(codigo).catch(() => null);
      if (vigente) setEquipo(eq);
    }, 600);
    return () => { vigente = false; clearTimeout(t); };
  }, [form.equipo_afectado]);

  const autocompletar = () => {
    const ip = equipo.ip.trim();
    setForm(f => ({
      ...f,
      equipo_afectado: `${[equipo.tipo, equipo.marca, equipo.modelo].filter(Boolean).join(' ')} (AF ${equipo.activo})`.trim(),
      ip_equipo:       esIP(ip) ? ip : f.ip_equipo,
      area_afectada:   f.area_afectada || equipo.ubicacion,
    }));
    setEquipo(null);
  };

  const guardar = async () => {
    const falta = primeraFalta(form);
    if (falta) { setPaso(falta[1]); Alert.alert('Falta un dato', falta[0]); return; }
    setGuardando(true);
    try {
      const largos = await textosQueNoCaben(form);
      if (largos.length) throw new Error(`${NOMBRE_TEXTO[largos[0]]} no cabe en el formato, acórtalo un poco.`);
      if (registroEditar) {
        await actualizarEscalamiento(registroEditar.id, form);
        setResultado({ offline: false });
      } else {
        setResultado(await guardarEscalamiento(form, perfil));
      }
    } catch (e) {
      Alert.alert('No se pudo guardar', e.message);
    } finally {
      setGuardando(false);
    }
  };

  const ultimo = paso === PASOS.length - 1;

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onMenuPress} style={UI.cabeceraBoton} accessibilityLabel="Menú">
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>{registroEditar ? 'Editar escalamiento' : 'Nuevo escalamiento'}</Text>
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
          <ScrollView key="solicitud" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="SOLICITUD" />
            <SelectorLista label="Sede" value={form.sede} onChange={set('sede')} opciones={sedes} placeholder="Seleccionar sede"
              vacioTexto="Conéctate a internet una vez para descargar las sedes" />
            <CampoForm label="Número de Ticket (opcional)" value={form.ticket} onChangeText={set('ticket')} />
            <View style={s.fila}>
              <CampoReloj label="Fecha" modo="date" icono="calendar-outline" texto={fechaCorta(form.fecha)}
                valor={new Date(`${form.fecha || fechaISO()}T12:00:00`)} onChange={d => set('fecha')(fechaISO(d))} />
              <CampoReloj label="Hora de escalamiento" modo="time" icono="time-outline" texto={hora12(form.hora_escalamiento)}
                valor={new Date(`${form.fecha || fechaISO()}T${form.hora_escalamiento || '12:00'}:00`)} onChange={d => set('hora_escalamiento')(horaISO(d))} />
            </View>
            <CampoSugerido label="Tipo de Requerimiento" value={form.tipo_requerimiento} onChangeText={set('tipo_requerimiento')} opciones={TIPOS_REQUERIMIENTO} />
            <Text style={UI.etiqueta}>Prioridad</Text>
            <View style={s.prioridades}>
              {PRIORIDADES.map(p => (
                <TouchableOpacity key={p} style={[UI.opcion, s.prioridad, form.prioridad === p && UI.opcionActiva]} onPress={() => set('prioridad')(p)}
                  accessibilityRole="radio" accessibilityState={{ checked: form.prioridad === p }}>
                  <Text style={[UI.opcionTxt, form.prioridad === p && UI.opcionTxtActiva]} numberOfLines={1}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <SeccionHeader titulo="CONTACTO" />
            <CampoForm label="Técnico Asignado" value={form.tecnico_asignado} onChangeText={set('tecnico_asignado')} />
            <CampoForm label="Teléfono de Contacto" value={form.telefono} keyboardType="phone-pad" placeholder="Teléfono o extensión"
              onChangeText={v => set('telefono')(v.replace(/[^\d+\- ]/g, ''))} />
          </ScrollView>
        )}

        {paso === 1 && (
          <ScrollView key="equipo" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="EQUIPO Y SERVICIO" />
            <CampoForm label="Equipo Afectado" value={form.equipo_afectado} onChangeText={set('equipo_afectado')} placeholder="Código de activo o descripción" />
            {equipo && (
              <View style={s.hallado}>
                <Text style={s.halladoEtiqueta}>En inventario</Text>
                <Text style={s.halladoTxt}>{[equipo.tipo, equipo.marca, equipo.modelo].filter(Boolean).join(' ') || equipo.activo}</Text>
                <View style={s.fila}>
                  <TouchableOpacity style={[UI.boton, s.chico]} onPress={autocompletar}><Text style={UI.botonTxt}>Autocompletar</Text></TouchableOpacity>
                  <TouchableOpacity style={[UI.botonSecundario, s.chico]} onPress={() => setEquipo(null)}><Text style={UI.botonSecundarioTxt}>Ignorar</Text></TouchableOpacity>
                </View>
              </View>
            )}
            <CampoSugerido label="Área Afectada" value={form.area_afectada} onChangeText={set('area_afectada')} opciones={ubicaciones} />
            <CampoForm label="IP del Equipo (opcional)" value={form.ip_equipo} placeholder="192.168.1.25"
              onChangeText={v => set('ip_equipo')(v.replace(/,/g, '.').replace(/[^\d.]/g, ''))} />
            <CampoSugerido label="Servicio Afectado" value={form.servicio_afectado} onChangeText={set('servicio_afectado')} opciones={SERVICIOS} />
          </ScrollView>
        )}

        {paso === 2 && (
          <ScrollView key="diagnostico" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="DIAGNÓSTICO" />
            <CampoForm label="Descripción de la Falla" multiline lines={5} autoCapitalize="sentences" value={form.descripcion} onChangeText={set('descripcion')} placeholder="Qué falla, desde cuándo y a quién afecta" />
            <CampoForm label="Pruebas Técnicas Realizadas" multiline lines={7} autoCapitalize="sentences" value={form.pruebas} onChangeText={set('pruebas')} placeholder="Una prueba por línea, con su resultado" />
          </ScrollView>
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
              : <Text style={UI.botonTxt}>{!ultimo ? 'Siguiente' : registroEditar ? 'Guardar cambios' : 'Guardar escalamiento'}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!resultado} transparent animationType="fade" onRequestClose={onVolver}>
        <View style={s.fondo}>
          <View style={s.aviso}>
            <Ionicons name={resultado?.offline ? 'cloud-offline-outline' : 'checkmark-circle'} size={46}
              color={resultado?.offline ? C.warning : C.success} />
            <Text style={s.avisoTitulo}>
              {resultado?.offline ? 'Guardado sin conexión' : registroEditar ? 'Cambios guardados' : 'Escalamiento guardado'}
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
  chico:     { flex: 1, paddingVertical: 10 },
  prioridades: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  prioridad:   { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  sugerencias:   { flexGrow: 0, marginTop: -6, marginBottom: 14 },
  sugerencia:    { backgroundColor: C.primarySoft, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 8 },
  sugerenciaTxt: { fontSize: 12.5, fontWeight: '600', color: C.primaryDark },
  hallado:         { backgroundColor: C.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14 },
  halladoEtiqueta: { fontSize: 11.5, color: C.t3 },
  halladoTxt:      { fontSize: 14, fontWeight: '700', color: C.t1, marginTop: 2, marginBottom: 10 },
  fondo:     { flex: 1, backgroundColor: C.overlay, alignItems: 'center', justifyContent: 'center', padding: 22 },
  aviso:     { backgroundColor: C.surface, borderRadius: R.lg, padding: 24, alignItems: 'center', alignSelf: 'stretch', ...SH.modal },
  avisoTitulo: { fontSize: 18, fontWeight: '800', color: C.t1, marginTop: 10, textAlign: 'center' },
  avisoTxt:    { fontSize: 13.5, color: C.t3, textAlign: 'center', lineHeight: 20, marginTop: 6, marginBottom: 18 },
});
