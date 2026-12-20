/**
 * EscalamientosScreen.js — listado y detalle de escalamientos a Infraestructura.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, FlatList, Modal, Alert, ActivityIndicator, ScrollView, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../components/Pantalla';
import { Text, TextInput } from '../components/AppText';
import { Estado, Ficha, Fila, Marca, PanelDatos } from '../components/ui';
import {
  cambiarEstadoEscalamiento, eliminarEscalamiento, obtenerEscalamientos, obtenerEscalamientosPendientes, sincronizarEscalamientos,
} from '../services/EscalamientoService';
import { generarPdfEscalamiento } from '../services/EscalamientoPdfService';
import { compartirPDF } from '../services/PdfService';
import { confirmar } from '../utils/confirmar';
import { fechaCorta } from '../utils/eliminacion';
import { ESTADOS, TONO_PRIORIDAD, filtrarPorSede, hora12 } from '../utils/escalamientos';
import { C, UI } from '../theme';

// ─── Detalle ──────────────────────────────────────────────────────────────────

function Detalle({ r, puedeEliminar, onCerrar, onEditar, onEstado, onEliminar, onSincronizar }) {
  const [ocupado, setOcupado] = useState('');
  const local = !!r._localId;

  // Ejecuta una acción mostrando que está en curso, y avisa si falla
  const accion = async (clave, error, fn) => {
    setOcupado(clave);
    try { await fn(); } catch (e) { Alert.alert(error, e.message); }
    setOcupado('');
  };

  const compartir = () => accion('pdf', 'No se pudo generar el PDF', async () => compartirPDF(await generarPdfEscalamiento(r)));

  const cambiarEstado = estado => estado !== r.estado && accion('estado', 'No se pudo cambiar el estado', async () => {
    await cambiarEstadoEscalamiento(r.id, estado);
    onEstado(r.id, estado);
  });

  const eliminar = async () => {
    if (!await confirmar('Eliminar escalamiento', local
      ? 'Este registro aún no se ha enviado al servidor. Si lo eliminas, se pierde.'
      : '¿Eliminar este escalamiento? Esta acción no se puede deshacer.',
    'Eliminar', 'destructive')) return;
    accion('eliminar', 'No se pudo eliminar', () => onEliminar(r));
  };

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onCerrar} style={UI.cabeceraBoton} accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={19} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[UI.cabeceraTitulo, { flex: 0 }]} numberOfLines={1}>{r.ticket ? `Ticket ${r.ticket}` : 'Sin ticket'}</Text>
          <Text style={UI.cabeceraSub} numberOfLines={1}>{r.sede}, {fechaCorta(r.fecha)} {hora12(r.hora_escalamiento)}</Text>
        </View>
        {puedeEliminar && (
          <TouchableOpacity onPress={eliminar} disabled={!!ocupado} style={UI.cabeceraBoton} accessibilityLabel="Eliminar registro">
            {ocupado === 'eliminar'
              ? <ActivityIndicator color="#fff" size="small" />
              : <Ionicons name="trash-outline" size={18} color="#fff" />}
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.contenido}>
        {local ? (
          <TouchableOpacity style={s.pendiente} onPress={onSincronizar}>
            <Ionicons name="cloud-offline-outline" size={20} color={C.warning} />
            <Text style={s.pendienteTxt}>Aún no se ha enviado al servidor. Toca para enviarlo ahora.</Text>
          </TouchableOpacity>
        ) : (
          <View style={s.estados}>
            {ESTADOS.map(e => (
              <TouchableOpacity key={e} style={[UI.opcion, s.estado, r.estado === e && UI.opcionActiva]}
                onPress={() => cambiarEstado(e)} disabled={!!ocupado}
                accessibilityRole="radio" accessibilityState={{ checked: r.estado === e }}>
                <Text style={[UI.opcionTxt, r.estado === e && UI.opcionTxtActiva]}>{e}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <PanelDatos titulo="Solicitud">
          <View style={s.prioridad}><Estado texto={`Prioridad ${r.prioridad.toLowerCase()}`} tono={TONO_PRIORIDAD[r.prioridad]} /></View>
          <Fila label="Sede" valor={r.sede} />
          <Fila label="Tipo de requerimiento" valor={r.tipo_requerimiento} />
          <Fila label="Técnico asignado" valor={r.tecnico_asignado} />
          <Fila label="Teléfono de contacto" valor={r.telefono} />
        </PanelDatos>
        <PanelDatos titulo="Equipo">
          <Fila label="Equipo afectado" valor={r.equipo_afectado} />
          <Fila label="Área afectada" valor={r.area_afectada} />
          <Fila label="IP del equipo" valor={r.ip_equipo} />
          <Fila label="Servicio afectado" valor={r.servicio_afectado} />
        </PanelDatos>
        <PanelDatos titulo="Descripción de la falla"><Text style={s.parrafo} selectable>{r.descripcion}</Text></PanelDatos>
        <PanelDatos titulo="Pruebas técnicas realizadas"><Text style={s.parrafo} selectable>{r.pruebas}</Text></PanelDatos>
        {!!r.tecnico_nombre && <Text style={s.autor}>Registrado por {r.tecnico_nombre}</Text>}
      </ScrollView>

      <View style={[UI.hojaPie, { flexDirection: 'row', gap: 10 }]}>
        {!local && (
          <TouchableOpacity style={[UI.botonSecundario, { flex: 1 }]} disabled={!!ocupado} onPress={() => onEditar(r)}>
            <Text style={UI.botonSecundarioTxt}>Editar</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[UI.boton, { flex: 2 }, !!ocupado && UI.botonInactivo]} disabled={!!ocupado} onPress={compartir}>
          {ocupado === 'pdf' ? <ActivityIndicator color="#fff" size="small" /> : <Text style={UI.botonTxt}>Compartir PDF</Text>}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ─── Listado ──────────────────────────────────────────────────────────────────

export default function EscalamientosScreen({ onMenuPress, onNuevo, onEditar, perfil }) {
  const [todos,         setTodos]         = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [aviso,         setAviso]         = useState('');
  const [busqueda,      setBusqueda]      = useState('');
  const [filtro,        setFiltro]        = useState('Todos');
  const [seleccion,     setSeleccion]     = useState(null);
  const [sincronizando, setSincronizando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      // Sin red la consulta tarda en rendirse: lo guardado en el teléfono se ve de una vez
      const locales = await obtenerEscalamientosPendientes();
      setTodos(prev => (prev.length ? prev : locales));
      const { registros: lista, sinConexion } = await obtenerEscalamientos();
      setTodos(lista);
      setAviso(sinConexion ? 'Sin conexión: solo se muestran los registros guardados en este teléfono.' : '');
      return lista;
    } catch (e) {
      setAviso(`No se pudieron cargar los registros: ${e.message}`);
      return [];
    } finally {
      setCargando(false);
    }
  }, []);

  const sincronizar = useCallback(async (silencioso) => {
    setSincronizando(true);
    try {
      const { enviados, fallidos, motivo } = await sincronizarEscalamientos();
      if (enviados) await cargar();
      if (silencioso) return;
      if (fallidos) Alert.alert('Quedaron pendientes', `${fallidos} registro${fallidos !== 1 ? 's' : ''} sin enviar. ${motivo}.`);
      else if (enviados) Alert.alert('Envío completado', `${enviados} registro${enviados !== 1 ? 's' : ''} en el servidor.`);
    } catch (e) {
      if (!silencioso) Alert.alert('No se pudo enviar', e.message);
    } finally {
      setSincronizando(false);
    }
  }, [cargar]);

  // Al abrir: muestra la lista y envía lo que haya quedado pendiente
  useEffect(() => {
    cargar().then(lista => { if (lista.some(r => r._localId)) sincronizar(true); });
  }, [cargar, sincronizar]);

  const registros  = useMemo(() => filtrarPorSede(todos, perfil), [todos, perfil]);
  const pendientes = todos.filter(r => r._localId).length;
  const filtrados  = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return registros.filter(r => (filtro === 'Todos' || r.estado === filtro) &&
      (!q || [r.ticket, r.sede, r.servicio_afectado, r.equipo_afectado, r.area_afectada, r.ip_equipo, r.tecnico_asignado, r.descripcion]
        .some(v => (v || '').toLowerCase().includes(q))));
  }, [registros, busqueda, filtro]);

  const eliminar = async (r) => {
    await eliminarEscalamiento(r);
    setTodos(prev => prev.filter(x => x.id !== r.id));
    setSeleccion(null);
  };

  const onEstado = (id, estado) => {
    setTodos(prev => prev.map(r => (r.id === id ? { ...r, estado } : r)));
    setSeleccion(prev => (prev?.id === id ? { ...prev, estado } : prev));
  };

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onMenuPress} style={UI.cabeceraBoton} accessibilityLabel="Menú">
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>Escalamientos</Text>
        <TouchableOpacity onPress={onNuevo} style={UI.cabeceraAccion} accessibilityLabel="Nuevo escalamiento">
          <Text style={UI.cabeceraAccionTxt}>＋ Nuevo</Text>
        </TouchableOpacity>
      </View>

      {pendientes > 0 && (
        <TouchableOpacity style={[s.pendiente, s.banda]} onPress={() => sincronizar(false)} disabled={sincronizando}>
          {sincronizando
            ? <ActivityIndicator size="small" color={C.warning} />
            : <Ionicons name="cloud-offline-outline" size={20} color={C.warning} />}
          <Text style={s.pendienteTxt}>
            {sincronizando ? 'Enviando registros...' : `${pendientes} sin enviar. Toca para enviar ahora.`}
          </Text>
        </TouchableOpacity>
      )}

      <View style={[UI.buscador, s.buscador]}>
        <Ionicons name="search" size={16} color={C.t3} />
        <TextInput style={UI.buscadorTxt} value={busqueda} onChangeText={setBusqueda} placeholder="Ticket, sede, servicio, equipo, IP..."
          placeholderTextColor={C.t4} returnKeyType="search" autoCorrect={false} />
        {!!busqueda && (
          <TouchableOpacity onPress={() => setBusqueda('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="Borrar búsqueda">
            <Ionicons name="close" size={17} color={C.t3} />
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.filtros}>
        {['Todos', ...ESTADOS].map(e => (
          <TouchableOpacity key={e} onPress={() => setFiltro(e)} style={[UI.opcion, s.filtro, filtro === e && UI.opcionActiva]}>
            <Text style={[UI.opcionTxt, filtro === e && UI.opcionTxtActiva]}>
              {`${e} ${e === 'Todos' ? registros.length : registros.filter(r => r.estado === e).length}`}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {!!aviso && <Text style={s.aviso}>{aviso}</Text>}

      <FlatList
        style={{ flex: 1 }}
        data={filtrados}
        keyExtractor={r => r.id}
        contentContainerStyle={s.lista}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} colors={[C.primary]} />}
        renderItem={({ item: r }) => (
          <Ficha modulo="escalamientos" onPress={() => setSeleccion(r)}
            id={r.ticket || 'Sin ticket'} estado={r.estado}
            titulo={r.servicio_afectado} subtitulo={r.equipo_afectado}
            datos={[['Sede', r.sede], ['Técnico', r.tecnico_asignado]]}
            fecha={`${fechaCorta(r.fecha)} ${hora12(r.hora_escalamiento)}`}
            pie={r._localId
              ? <Marca icono="cloud-offline-outline" texto="Sin enviar" tono="alerta" />
              : <Marca icono="flag-outline" texto={r.prioridad} tono={TONO_PRIORIDAD[r.prioridad]} />} />
        )}
        ListEmptyComponent={cargando ? null : (
          <View style={s.vacio}>
            <Text style={UI.vacioTitulo}>{registros.length ? 'Sin resultados' : 'Sin escalamientos'}</Text>
            <Text style={UI.vacioTxt}>{registros.length ? 'Prueba con otra búsqueda o estado.' : 'Toca "Nuevo" para registrar el primero.'}</Text>
          </View>
        )}
      />

      <Modal visible={!!seleccion} animationType="slide" onRequestClose={() => setSeleccion(null)}>
        {seleccion && (
          <Detalle r={seleccion}
            puedeEliminar={!!seleccion._localId || perfil?.rol === 'supervisor' || seleccion.tecnico_id === perfil?.id}
            onCerrar={() => setSeleccion(null)} onEstado={onEstado} onEliminar={eliminar}
            onEditar={r => { setSeleccion(null); onEditar(r); }}
            onSincronizar={() => { setSeleccion(null); sincronizar(false); }} />
        )}
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla:  { backgroundColor: C.bg },
  contenido: { padding: 14, paddingBottom: 30 },
  buscador:  { marginHorizontal: 12, marginTop: 12 },
  filtros:   { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  filtro:    { paddingVertical: 7 },
  lista:     { paddingHorizontal: 12, paddingBottom: 30, flexGrow: 1 },
  vacio:     { paddingTop: 60, paddingHorizontal: 30 },
  aviso:     { fontSize: 12.5, color: C.warning, paddingHorizontal: 14, paddingBottom: 8 },
  pendiente:    { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.warningBg, borderRadius: 10, padding: 12, marginBottom: 12 },
  banda:        { borderRadius: 0, marginBottom: 0 },
  pendienteTxt: { flex: 1, fontSize: 13, fontWeight: '600', color: C.warning },
  estados:   { flexDirection: 'row', gap: 8, marginBottom: 12 },
  estado:    { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  prioridad: { flexDirection: 'row', paddingVertical: 4 },
  parrafo:   { fontSize: 13.5, lineHeight: 20, color: C.t1, marginTop: 6 },
  autor:     { fontSize: 12.5, color: C.t3, textAlign: 'center' },
});
