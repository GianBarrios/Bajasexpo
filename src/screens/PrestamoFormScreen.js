/**
 * PrestamoFormScreen.js — alta y edición del formato INFO-DG-FOR-16, Solicitud de
 * préstamo de equipo de informática. Mismos pasos y reglas que la web.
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
import SelectorLista from '../components/SelectorLista';
import { cargarUbicacionesFinca } from '../components/SelectorUbicacion';
import FirmaTab from './FirmaTab';
import { obtenerSedes, sedesGuardadas } from '../services/EscalamientoService';
import { actualizarPrestamo, guardarPrestamo } from '../services/PrestamoService';
import { buscarEquipoPorActivo, claveActivo, prestamosVigentes } from '../services/InventarioService';
import { observacionesCaben } from '../services/PrestamoPdfService';
import { fechaCorta, fechaISO } from '../utils/eliminacion';
import { EQUIPOS, FIRMANTES, MOTIVOS, primeraFalta, proponerNombres, textoObservaciones } from '../utils/prestamos';
import { describirActivo } from '../utils/traslados';
import { C, R, SH, SHARED, UI } from '../theme';

const PASOS = ['Solicitante', 'Préstamo', 'Firmas'];

const VACIO = {
  solicitud: '', codigo_colaborador: '', nombre_colaborador: '', puesto: '', area: '', empresa: '',
  lugar_trabajo: '', correo: '', jefe_inmediato: '',
  codigo_activo: '', ticket: '', motivo: '', observaciones: '', tecnico_entrega: '', fecha_entrega: '', fecha_devolucion: '',
};

const aFecha = iso => new Date(`${iso || fechaISO()}T12:00:00`);

export default function PrestamoFormScreen({ onVolver, onMenuPress, registroEditar, perfil }) {
  const [paso, setPaso] = useState(0);
  const [form, setForm] = useState(() => (registroEditar
    ? Object.fromEntries(Object.keys(VACIO).map(k => [k, registroEditar[k] ?? '']))
    : { ...VACIO, fecha_entrega: fechaISO(), tecnico_entrega: perfil?.nombre || '', empresa: perfil?.empresa || '' }));
  const [firmas,      setFirmas]      = useState(registroEditar?.autorizaciones || {});
  const [propuesto,   setPropuesto]   = useState(form); // formulario del que salieron los nombres de quienes firman
  const [firmante,    setFirmante]    = useState(FIRMANTES[0].key);
  const [empresas,    setEmpresas]    = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);
  const [equipo,      setEquipo]      = useState(null); // equipo del inventario con ese código
  const [prestados,   setPrestados]   = useState({});   // por código de activo
  const [guardando,   setGuardando]   = useState(false);
  const [resultado,   setResultado]   = useState(null); // { offline } al terminar

  const set = campo => valor => setForm(f => ({ ...f, [campo]: valor }));
  const firma = firmas[firmante] || {};
  const cambiarFirma = cambios => setFirmas(f => ({ ...f, [firmante]: { ...f[firmante], ...cambios } }));

  useEffect(() => {
    let vivo = true;
    const recibir = lista => { if (vivo && lista.length) setEmpresas(lista); };
    // Primero la lista guardada: sin red, la consulta tarda en rendirse
    sedesGuardadas().then(recibir).then(obtenerSedes).then(recibir).catch(() => {});
    cargarUbicacionesFinca().then(l => { if (vivo) setUbicaciones([...new Set(l)]); });
    prestamosVigentes().then(p => { if (vivo) setPrestados(p); });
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
  const otroPrestamo = form.codigo_activo ? prestados[claveActivo(form.codigo_activo)] : null;
  const yaPrestado   = otroPrestamo && otroPrestamo.id !== registroEditar?.id ? otroPrestamo : null;

  const ultimo = paso === PASOS.length - 1;
  const irA = i => {
    if (i === PASOS.length - 1) { setFirmas(f => proponerNombres(f, form, propuesto)); setPropuesto(form); }
    setPaso(i);
  };

  const guardar = async () => {
    const falta = primeraFalta(form);
    if (falta) { setPaso(falta[1]); Alert.alert('Falta un dato', falta[0]); return; }
    setGuardando(true);
    try {
      if (!await observacionesCaben(textoObservaciones(form))) {
        setPaso(1);
        throw new Error('Las observaciones no caben en el formato, acórtalas un poco.');
      }
      if (registroEditar) {
        await actualizarPrestamo(registroEditar.id, form, firmas);
        setResultado({ offline: false });
      } else {
        setResultado(await guardarPrestamo(form, firmas, perfil));
      }
    } catch (e) {
      Alert.alert('No se pudo guardar', e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onMenuPress} style={UI.cabeceraBoton} accessibilityLabel="Menú">
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>{registroEditar ? 'Editar préstamo' : 'Nuevo préstamo'}</Text>
        <TouchableOpacity onPress={onVolver} style={SHARED.headerBackBtn}>
          <Text style={SHARED.headerBackTxt}>← Volver</Text>
        </TouchableOpacity>
      </View>

      <View style={UI.pestanas}>
        {PASOS.map((p, i) => (
          <TouchableOpacity key={p} style={[UI.pestana, paso === i && UI.pestanaActiva]} onPress={() => irA(i)}
            accessibilityRole="tab" accessibilityState={{ selected: paso === i }}>
            <Text style={[UI.pestanaTxt, paso === i && UI.pestanaTxtActiva]} numberOfLines={1}>{p}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {paso === 0 && (
          <ScrollView key="solicitante" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="SOLICITUD" />
            <SelectorLista label="Equipo solicitado" value={form.solicitud} onChange={set('solicitud')} opciones={EQUIPOS} placeholder="Seleccionar equipo" />

            <SeccionHeader titulo="IDENTIFICACIÓN DEL SOLICITANTE" />
            <CampoForm label="Código de Colaborador" value={form.codigo_colaborador} onChangeText={set('codigo_colaborador')} />
            <CampoForm label="Nombre del Colaborador" value={form.nombre_colaborador} onChangeText={set('nombre_colaborador')} />
            <CampoForm label="Puesto" value={form.puesto} onChangeText={set('puesto')} />
            <CampoForm label="Área o Departamento" value={form.area} onChangeText={set('area')} />
            <CampoSugerido label="Empresa" value={form.empresa} onChangeText={set('empresa')} opciones={empresas} />
            <CampoSugerido label="Lugar de Trabajo" value={form.lugar_trabajo} onChangeText={set('lugar_trabajo')} opciones={ubicaciones} />
            <CampoForm label="Correo Electrónico (opcional)" value={form.correo} onChangeText={set('correo')} keyboardType="email-address" autoCapitalize="none" />
            <CampoForm label="Jefe Inmediato" value={form.jefe_inmediato} onChangeText={set('jefe_inmediato')} />
          </ScrollView>
        )}

        {paso === 1 && (
          <ScrollView key="prestamo" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="MOTIVO DE LA SOLICITUD" />
            <SelectorLista label="Motivo de préstamo" value={form.motivo} onChange={set('motivo')} opciones={MOTIVOS} placeholder="Seleccionar motivo" />
            <CampoForm label="Ticket (opcional)" value={form.ticket} onChangeText={set('ticket')} />
            <CampoForm label="Observaciones (opcional)" multiline lines={3} autoCapitalize="sentences" value={form.observaciones} onChangeText={set('observaciones')}
              placeholder="Accesorios entregados, estado del equipo" />

            <SeccionHeader titulo="PRÉSTAMO DE EQUIPO" />
            <CampoForm label="Código de Activo (opcional)" value={form.codigo_activo} onChangeText={set('codigo_activo')} placeholder="Solo números, se busca en inventario" numeric />
            {equipo && (
              <View style={s.hallado}>
                <Text style={s.halladoEtiqueta}>En inventario</Text>
                <Text style={s.halladoTxt}>{describirActivo(equipo) || equipo.activo}</Text>
                {!!equipo.estado && <Text style={s.halladoEtiqueta}>Estado {equipo.estado}</Text>}
              </View>
            )}
            {yaPrestado && <Text style={s.alerta}>Ese equipo figura prestado a {yaPrestado.nombre_colaborador} y sin devolver.</Text>}
            <CampoForm label="Técnico que Entrega" value={form.tecnico_entrega} onChangeText={set('tecnico_entrega')} />
            <View style={s.fila}>
              <CampoReloj label="Fecha de entrega" modo="date" icono="calendar-outline" texto={fechaCorta(form.fecha_entrega) || 'Seleccionar'}
                valor={aFecha(form.fecha_entrega)} onChange={d => set('fecha_entrega')(fechaISO(d))} />
              <CampoReloj label="Fecha de devolución" modo="date" icono="calendar-outline" texto={fechaCorta(form.fecha_devolucion) || 'Seleccionar'}
                valor={aFecha(form.fecha_devolucion || form.fecha_entrega)} onChange={d => set('fecha_devolucion')(fechaISO(d))} />
            </View>
          </ScrollView>
        )}

        {paso === 2 && (
          <View style={{ flex: 1 }}>
            <View style={s.firmantes}>
              <View style={[s.fila, { marginBottom: 12 }]}>
                {FIRMANTES.map(({ key, label }) => (
                  <TouchableOpacity key={key} style={[UI.opcion, s.firmante, firmante === key && UI.opcionActiva]} onPress={() => setFirmante(key)}
                    accessibilityRole="radio" accessibilityState={{ checked: firmante === key }}>
                    <Text style={[UI.opcionTxt, s.firmanteTxt, firmante === key && UI.opcionTxtActiva]} numberOfLines={1}>{label}</Text>
                    {!!firmas[key]?.firma && <Ionicons name="checkmark-circle" size={15} color={firmante === key ? '#fff' : C.success} />}
                  </TouchableOpacity>
                ))}
              </View>
              <View style={s.fila}>
                <View style={{ flex: 1.4 }}>
                  <CampoForm label="Nombre" value={firma.nombre || ''} onChangeText={v => cambiarFirma({ nombre: v })} />
                </View>
                <CampoReloj label="Fecha" modo="date" icono="calendar-outline" texto={fechaCorta(firma.fecha) || 'Al firmar'}
                  valor={aFecha(firma.fecha)} onChange={d => cambiarFirma({ fecha: fechaISO(d) })} />
              </View>
            </View>
            {/* key: cada persona firma en un recuadro limpio */}
            <FirmaTab key={firmante} firma={firma.firma || null}
              onChange={v => cambiarFirma({ firma: v, fecha: v ? firma.fecha || fechaISO() : '' })} />
          </View>
        )}

        <View style={[UI.hojaPie, s.fila]}>
          {paso > 0 && (
            <TouchableOpacity style={[UI.botonSecundario, { flex: 1 }]} onPress={() => irA(paso - 1)} disabled={guardando}>
              <Text style={UI.botonSecundarioTxt}>Anterior</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[UI.boton, { flex: 2 }, guardando && UI.botonInactivo]} disabled={guardando}
            onPress={() => (ultimo ? guardar() : irA(paso + 1))}>
            {guardando
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={UI.botonTxt}>{!ultimo ? 'Siguiente' : registroEditar ? 'Guardar cambios' : 'Guardar préstamo'}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!resultado} transparent animationType="fade" onRequestClose={onVolver}>
        <View style={s.fondo}>
          <View style={s.aviso}>
            <Ionicons name={resultado?.offline ? 'cloud-offline-outline' : 'checkmark-circle'} size={46}
              color={resultado?.offline ? C.warning : C.success} />
            <Text style={s.avisoTitulo}>
              {resultado?.offline ? 'Guardado sin conexión' : registroEditar ? 'Cambios guardados' : 'Préstamo guardado'}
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
  hallado:         { backgroundColor: C.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14 },
  halladoEtiqueta: { fontSize: 11.5, color: C.t3 },
  halladoTxt:      { fontSize: 14, fontWeight: '700', color: C.t1, marginVertical: 2 },
  alerta:          { fontSize: 13, color: C.warning, marginBottom: 14 },
  firmantes:   { paddingHorizontal: 12, paddingTop: 14, backgroundColor: '#F1F5F9' },
  firmante:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  firmanteTxt: { fontSize: 12.5, flexShrink: 1 },
  fondo:     { flex: 1, backgroundColor: C.overlay, alignItems: 'center', justifyContent: 'center', padding: 22 },
  aviso:     { backgroundColor: C.surface, borderRadius: R.lg, padding: 24, alignItems: 'center', alignSelf: 'stretch', ...SH.modal },
  avisoTitulo: { fontSize: 18, fontWeight: '800', color: C.t1, marginTop: 10, textAlign: 'center' },
  avisoTxt:    { fontSize: 13.5, color: C.t3, textAlign: 'center', lineHeight: 20, marginTop: 6, marginBottom: 18 },
});
