/**
 * EliminacionFormScreen.js — alta y edición del formato GINFS-F-1621,
 * Eliminación de Información. Mismos pasos y reglas que la web.
 */
import React, { useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Modal, ScrollView, KeyboardAvoidingView,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../components/Pantalla';
import { Text } from '../components/AppText';
import { CampoForm, CampoLineas, CasillaCheck, SeccionHeader } from '../components/FormField';
import FotosTab from './FotosTab';
import FirmaTab from './FirmaTab';
import { buscarEquipoPorActivo } from '../services/InventarioService';
import { actualizarEliminacion, guardarEliminacion } from '../services/EliminacionService';
import { MOTIVOS, RENGLONES_OBSERVACIONES, RENGLONES_OTRO, TIPOS, fechaCorta, fechaISO, porRealizar } from '../utils/eliminacion';
import { C, R, SH, SHARED, UI } from '../theme';

const PASOS = ['Activo', 'Eliminación', 'Imágenes', 'Firma'];

const VACIO = {
  fecha: '', codigo_activo: '', tipo_activo: '', marca: '', modelo: '', numero_serie: '',
  motivo: '', motivo_otro: '', tipos: [], tipo_otro: '', observaciones: '', elaborado_por: '',
};

/** Primera falta del formulario: [mensaje, paso] */
function primeraFalta(f, fotos, original) {
  // El código que viene de la baja se acepta como esté registrado
  const codigoDeBaja = !!original?.baja_id && f.codigo_activo === original.codigo_activo;
  const reglas = [
    [!f.fecha,                'Indica la fecha', 0],
    [!f.codigo_activo.trim(), 'Indica el código de activo', 0],
    [!codigoDeBaja && !/^\d+$/.test(f.codigo_activo.trim()), 'El código de activo solo debe llevar números', 0],
    [!f.tipo_activo.trim(),   'Indica el tipo de activo', 0],
    [!f.marca.trim(),         'Indica la marca', 0],
    [!f.modelo.trim(),        'Indica el modelo', 0],
    [!f.numero_serie.trim(),  'Indica el número de serie', 0],
    [!f.motivo,               'Selecciona el motivo de eliminación', 1],
    [f.motivo === 'Otro' && !f.motivo_otro.trim(), 'Especifica el otro motivo', 1],
    [!f.tipos.length,         'Selecciona al menos un tipo de eliminación', 1],
    [f.tipos.includes('Otro') && !f.tipo_otro.trim(), 'Especifica el otro tipo de eliminación', 1],
    [!fotos.foto1 && !fotos.foto2, 'Agrega al menos una imagen', 2],
    [!f.elaborado_por.trim(), 'Indica quién elaboró el formato', 3],
  ];
  return reglas.find(([falta]) => falta)?.slice(1);
}

export default function EliminacionFormScreen({ onVolver, onMenuPress, registroEditar, perfil }) {
  const [paso, setPaso] = useState(0);
  const realizar = porRealizar(registroEditar); // lo creó la baja del equipo: falta llenarlo
  const editar   = !!registroEditar && !realizar;
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(Object.keys(VACIO).map(k => [k, registroEditar?.[k] ?? VACIO[k]])),
    ...(!editar && { fecha: fechaISO(), elaborado_por: perfil?.nombre || '' }),
  }));
  const [fotos, setFotos] = useState({
    foto1: registroEditar?.fotos?.foto1 || null, foto2: registroEditar?.fotos?.foto2 || null,
  });
  const [firma,     setFirma]     = useState(registroEditar?.firma || null);
  const [verFecha,  setVerFecha]  = useState(false);
  const [equipo,    setEquipo]    = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState(null); // { offline } al terminar

  const set = campo => valor => setForm(f => ({ ...f, [campo]: valor }));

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
    setForm(f => ({
      ...f,
      tipo_activo:  equipo.tipo   || f.tipo_activo,
      marca:        equipo.marca  || f.marca,
      modelo:       equipo.modelo || f.modelo,
      numero_serie: equipo.serie  || f.numero_serie,
    }));
    setEquipo(null);
  };

  const guardar = async () => {
    const falta = primeraFalta(form, fotos, registroEditar);
    if (falta) { setPaso(falta[1]); Alert.alert('Falta un dato', falta[0]); return; }
    setGuardando(true);
    try {
      if (registroEditar) {
        await actualizarEliminacion(registroEditar, form, fotos, firma);
        setResultado({ offline: false });
      } else {
        setResultado(await guardarEliminacion(form, fotos, firma, perfil));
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
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>{realizar ? 'Realizar eliminación' : editar ? 'Editar eliminación' : 'Nueva eliminación'}</Text>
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
        <View style={{ flex: 1 }}>
          {paso === 0 && (
            <ScrollView key="activo" contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
              <SeccionHeader titulo="DATOS DEL ACTIVO" />
              <Text style={UI.etiqueta}>Fecha</Text>
              <TouchableOpacity style={[UI.campoFila, { marginBottom: 14 }]} onPress={() => setVerFecha(true)}>
                <Text style={{ fontSize: 14, color: C.t1 }}>{fechaCorta(form.fecha) || 'Seleccionar fecha'}</Text>
                <Ionicons name="calendar-outline" size={17} color={C.t3} />
              </TouchableOpacity>
              {verFecha && (
                <DateTimePicker mode="date" display="default" value={new Date(`${form.fecha || fechaISO()}T12:00:00`)}
                  onChange={(_, d) => { setVerFecha(false); if (d) set('fecha')(fechaISO(d)); }} />
              )}
              <CampoForm label="Código de Activo" value={form.codigo_activo} onChangeText={set('codigo_activo')} placeholder="Solo números, se busca en inventario" numeric />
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
              <CampoForm label="Tipo de Activo" value={form.tipo_activo} onChangeText={set('tipo_activo')} placeholder="ej: Laptop, Desktop, Disco duro" />
              <CampoForm label="Marca" value={form.marca} onChangeText={set('marca')} />
              <CampoForm label="Modelo" value={form.modelo} onChangeText={set('modelo')} />
              <CampoForm label="Número de Serie" value={form.numero_serie} onChangeText={set('numero_serie')} />
            </ScrollView>
          )}

          {paso === 1 && (
            <ScrollView key="eliminacion" contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
              <SeccionHeader titulo="MOTIVO DE ELIMINACIÓN" />
              {MOTIVOS.map(m => {
                const activo = form.motivo === m;
                return (
                  <TouchableOpacity key={m} style={s.radio} onPress={() => set('motivo')(m)} activeOpacity={0.7}
                    accessibilityRole="radio" accessibilityState={{ checked: activo }}>
                    <Ionicons name={activo ? 'radio-button-on' : 'radio-button-off'} size={20} color={activo ? C.primary : C.t4} />
                    <Text style={s.radioTxt}>{m}</Text>
                  </TouchableOpacity>
                );
              })}
              {form.motivo === 'Otro' && (
                <CampoLineas label="Especifique el motivo" value={form.motivo_otro} onChangeText={set('motivo_otro')} limites={RENGLONES_OTRO} />
              )}

              <SeccionHeader titulo="TIPO DE ELIMINACIÓN" />
              <Text style={s.ayuda}>Puedes marcar más de uno</Text>
              {TIPOS.map(t => (
                <CasillaCheck key={t} label={t} value={form.tipos.includes(t)}
                  onToggle={() => setForm(f => ({ ...f, tipos: TIPOS.filter(x => (x === t) !== f.tipos.includes(x)) }))} />
              ))}
              {form.tipos.includes('Otro') && (
                <CampoLineas label="Especifique el tipo de eliminación" value={form.tipo_otro} onChangeText={set('tipo_otro')} limites={RENGLONES_OTRO} />
              )}

              <SeccionHeader titulo="OBSERVACIONES" />
              <CampoLineas label="Observaciones (opcional)" value={form.observaciones} onChangeText={set('observaciones')} limites={RENGLONES_OBSERVACIONES} />
            </ScrollView>
          )}

          {paso === 2 && (
            <FotosTab fotos={fotos} onChange={setFotos} titulo="IMÁGENES"
              info='Evidencia de la eliminación. Aparecen en el cuadro "Imágenes" del PDF, una o dos.' />
          )}

          {paso === 3 && (
            <View style={{ flex: 1 }}>
              <View style={s.nombre}>
                <CampoForm label="Elaborado por" value={form.elaborado_por} onChangeText={set('elaborado_por')} />
              </View>
              <FirmaTab firma={firma} onChange={setFirma} />
            </View>
          )}
        </View>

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
              : <Text style={UI.botonTxt}>{!ultimo ? 'Siguiente' : editar ? 'Guardar cambios' : 'Guardar eliminación'}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!resultado} transparent animationType="fade" onRequestClose={onVolver}>
        <View style={s.fondo}>
          <View style={s.aviso}>
            <Ionicons name={resultado?.offline ? 'cloud-offline-outline' : 'checkmark-circle'} size={46}
              color={resultado?.offline ? C.warning : C.success} />
            <Text style={s.avisoTitulo}>
              {resultado?.offline ? 'Guardado sin conexión' : editar ? 'Cambios guardados' : 'Eliminación guardada'}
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
  chico:     { flex: 1, paddingVertical: 10 },
  hallado:         { backgroundColor: C.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14 },
  halladoEtiqueta: { fontSize: 11.5, color: C.t3 },
  halladoTxt:      { fontSize: 14, fontWeight: '700', color: C.t1, marginTop: 2, marginBottom: 10 },
  radio:     { ...UI.opcion, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  radioTxt:  { flex: 1, fontSize: 13.5, fontWeight: '500', color: C.t1 },
  ayuda:     { fontSize: 12.5, color: C.t3, marginBottom: 8 },
  nombre:    { paddingHorizontal: 12, paddingTop: 14, backgroundColor: '#F1F5F9' },
  fondo:     { flex: 1, backgroundColor: C.overlay, alignItems: 'center', justifyContent: 'center', padding: 22 },
  aviso:     { backgroundColor: C.surface, borderRadius: R.lg, padding: 24, alignItems: 'center', alignSelf: 'stretch', ...SH.modal },
  avisoTitulo: { fontSize: 18, fontWeight: '800', color: C.t1, marginTop: 10, textAlign: 'center' },
  avisoTxt:    { fontSize: 13.5, color: C.t3, textAlign: 'center', lineHeight: 20, marginTop: 6, marginBottom: 18 },
});
