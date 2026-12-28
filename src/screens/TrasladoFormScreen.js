/**
 * TrasladoFormScreen.js — alta y edición del formato GCTS-F-1083, Traslados o cambios
 * de responsables de activos fijos. Mismos pasos y reglas que la web.
 */
import React, { useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Modal, ScrollView, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../components/Pantalla';
import { Text } from '../components/AppText';
import { CampoForm, SeccionHeader } from '../components/FormField';
import { CampoReloj } from '../components/CamposAsistidos';
import SelectorLista from '../components/SelectorLista';
import FirmaTab from './FirmaTab';
import CampoListado from '../components/CampoListado';
import { enListado, numeroDeEmpresa, numerosDeEmpresa, useCatalogos } from '../services/CatalogosService';
import { buscarEquipoPorActivo } from '../services/InventarioService';
import { actualizarTraslado, guardarTraslado } from '../services/TrasladoService';
import { fechaCorta, fechaISO } from '../utils/eliminacion';
import { FIRMANTES, MOTIVOS_RESPONSABLE, UBICACIONES, VACIO, describirActivo, primeraFalta } from '../utils/traslados';
import { C, R, SH, SHARED, UI } from '../theme';

const PASOS = ['Activo', 'Responsables', 'Firmas'];
const LADOS = [
  { k: 'entrega', titulo: 'ENTREGA', nombre: 'Responsable Anterior', opcional: ' (opcional)' },
  { k: 'recibe',  titulo: 'RECIBE',  nombre: 'Nuevo Responsable',    opcional: '' },
];

export default function TrasladoFormScreen({ onVolver, onMenuPress, registroEditar, perfil }) {
  const [paso, setPaso] = useState(0);
  const [form, setForm] = useState(() => (registroEditar
    ? Object.fromEntries(Object.keys(VACIO).map(k => [k, registroEditar[k] ?? '']))
    : { ...VACIO, fecha: fechaISO() }));
  const [firmas,    setFirmas]    = useState(registroEditar?.firmas || {});
  const [firmante,  setFirmante]  = useState(FIRMANTES[0].key);
  const { empresas, nombresEmpresas } = useCatalogos();
  const [equipo,    setEquipo]    = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState(null); // { offline } al terminar

  const set = campo => valor => setForm(f => ({ ...f, [campo]: valor || '' }));
  const actual = FIRMANTES.find(f => f.key === firmante);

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

  // El No. de compañía es el que está registrado con ella
  const elegirCompania = compania =>
    setForm(f => ({ ...f, compania, ...(empresas.length && { no_compania: numeroDeEmpresa(empresas, compania) }) }));

  const autocompletar = () => {
    const compania = empresas.length ? enListado(nombresEmpresas, equipo.empresa) : equipo.empresa;
    if (compania) elegirCompania(compania);
    setForm(f => ({
      ...f,
      descripcion:    describirActivo(equipo) || f.descripcion,
      entrega_nombre: equipo.responsableActivo || f.entrega_nombre,
    }));
    setEquipo(null);
  };

  const guardar = async () => {
    const falta = primeraFalta(form);
    if (falta) { setPaso(falta[1]); Alert.alert('Falta un dato', falta[0]); return; }
    setGuardando(true);
    try {
      if (registroEditar) {
        await actualizarTraslado(registroEditar, form, firmas);
        setResultado({ offline: false });
      } else {
        setResultado(await guardarTraslado(form, firmas, perfil));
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
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>{registroEditar ? 'Editar traslado' : 'Nuevo traslado'}</Text>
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
          <ScrollView key="activo" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            <SeccionHeader titulo="DATOS DEL ACTIVO" />
            <CampoForm label="Código de Activo" value={form.codigo_activo} onChangeText={set('codigo_activo')} placeholder="Solo números, se busca en inventario" numeric />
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
            <CampoForm label="Descripción" multiline lines={2} value={form.descripcion} onChangeText={v => set('descripcion')(v.replace(/\n/g, ' '))} placeholder="Tipo, marca, modelo y serie" />
            <CampoReloj label="Fecha de transacción" modo="date" icono="calendar-outline" texto={fechaCorta(form.fecha) || 'Seleccionar'}
              valor={new Date(`${form.fecha || fechaISO()}T12:00:00`)} onChange={d => set('fecha')(fechaISO(d))} />
            <CampoListado label="Nombre de la Compañía" value={form.compania} onChange={elegirCompania} opciones={nombresEmpresas} />
            <CampoListado label="No. de Compañía" value={form.no_compania} onChange={set('no_compania')} opciones={numerosDeEmpresa(empresas, form.compania)}
              libre={!empresas.length} placeholder={form.compania ? 'Seleccionar número' : 'Se llena al elegir la compañía'} vacioTexto="Elige primero la compañía." />

            <SeccionHeader titulo="MOTIVO DEL CAMBIO" />
            <Text style={s.nota}>Llena uno de los dos, o ambos si cambian el responsable y la ubicación.</Text>
            <SelectorLista label="Cambio de responsable" value={form.motivo_responsable} onChange={set('motivo_responsable')}
              opciones={MOTIVOS_RESPONSABLE} placeholder="Sin cambio" permitirQuitar />
            <SelectorLista label="Cambio de ubicación" value={form.ubicacion} onChange={set('ubicacion')}
              opciones={UBICACIONES} placeholder="Sin cambio" permitirQuitar />
            {form.ubicacion === 'Temporal' && (
              <CampoForm label="Tiempo de Préstamo" value={form.tiempo_prestamo} onChangeText={set('tiempo_prestamo')} placeholder="Ejemplo: 3 meses" />
            )}
          </ScrollView>
        )}

        {paso === 1 && (
          <ScrollView key="responsables" style={{ flex: 1 }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
            {LADOS.map(({ k, titulo, nombre, opcional }) => (
              <View key={k}>
                <SeccionHeader titulo={titulo} />
                <CampoForm label={nombre} value={form[`${k}_nombre`]} onChangeText={set(`${k}_nombre`)} />
                <CampoForm label={`Código de Colaborador${opcional}`} value={form[`${k}_codigo`]} onChangeText={set(`${k}_codigo`)} />
                <CampoForm label="Unidad de Negocio (opcional)" value={form[`${k}_unidad`]} onChangeText={set(`${k}_unidad`)} />
                <CampoForm label="Código de Unidad (opcional)" value={form[`${k}_codigo_unidad`]} onChangeText={set(`${k}_codigo_unidad`)} />
              </View>
            ))}
          </ScrollView>
        )}

        {paso === 2 && (
          <View style={{ flex: 1 }}>
            <View style={s.firmantes}>
              <View style={s.rejilla}>
                {FIRMANTES.map(({ key, label }) => (
                  <TouchableOpacity key={key} style={[UI.opcion, s.firmante, firmante === key && UI.opcionActiva]} onPress={() => setFirmante(key)}
                    accessibilityRole="radio" accessibilityState={{ checked: firmante === key }}>
                    <Text style={[UI.opcionTxt, s.firmanteTxt, firmante === key && UI.opcionTxtActiva]} numberOfLines={1}>{label}</Text>
                    {!!firmas[key] && <Ionicons name="checkmark-circle" size={15} color={firmante === key ? '#fff' : C.success} />}
                  </TouchableOpacity>
                ))}
              </View>
              <View style={s.fila}>
                <View style={{ flex: 1.3 }}>
                  <CampoForm label="Nombre" value={form[firmante]} onChangeText={set(firmante)} />
                </View>
                {!!actual.puesto && (
                  <View style={{ flex: 1 }}>
                    <CampoForm label="Puesto" value={form[actual.puesto]} onChangeText={set(actual.puesto)} />
                  </View>
                )}
              </View>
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
              : <Text style={UI.botonTxt}>{!ultimo ? 'Siguiente' : registroEditar ? 'Guardar cambios' : 'Guardar traslado'}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!resultado} transparent animationType="fade" onRequestClose={onVolver}>
        <View style={s.fondo}>
          <View style={s.aviso}>
            <Ionicons name={resultado?.offline ? 'cloud-offline-outline' : 'checkmark-circle'} size={46}
              color={resultado?.offline ? C.warning : C.success} />
            <Text style={s.avisoTitulo}>
              {resultado?.offline ? 'Guardado sin conexión' : registroEditar ? 'Cambios guardados' : 'Traslado guardado'}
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
  rejilla:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  firmante:    { flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4, paddingVertical: 8 },
  firmanteTxt: { fontSize: 12.5, flexShrink: 1 },
  fondo:     { flex: 1, backgroundColor: C.overlay, alignItems: 'center', justifyContent: 'center', padding: 22 },
  aviso:     { backgroundColor: C.surface, borderRadius: R.lg, padding: 24, alignItems: 'center', alignSelf: 'stretch', ...SH.modal },
  avisoTitulo: { fontSize: 18, fontWeight: '800', color: C.t1, marginTop: 10, textAlign: 'center' },
  avisoTxt:    { fontSize: 13.5, color: C.t3, textAlign: 'center', lineHeight: 20, marginTop: 6, marginBottom: 18 },
});
