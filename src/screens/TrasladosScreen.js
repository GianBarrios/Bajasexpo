/**
 * TrasladosScreen.js — listado y detalle de traslados de activos (GCTS-F-1083).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, FlatList, Modal, Alert, ActivityIndicator, Image, ScrollView, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../components/Pantalla';
import { Text, TextInput } from '../components/AppText';
import { Ficha, Fila, Marca, PanelDatos } from '../components/ui';
import {
  cambiarEstadoTraslado, eliminarTraslado, obtenerTraslados, obtenerTrasladosPendientes, sincronizarTraslados,
} from '../services/TrasladoService';
import { generarPdfTraslado } from '../services/TrasladoPdfService';
import { compartirPDF } from '../services/PdfService';
import { confirmar } from '../utils/confirmar';
import { fechaCorta } from '../utils/eliminacion';
import { ESTADOS, FIRMANTES, firmasHechas, textoMotivo, textoUbicacion } from '../utils/traslados';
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

  const compartir = () => accion('pdf', 'No se pudo generar el PDF', async () => compartirPDF(await generarPdfTraslado(r)));

  const cambiarEstado = estado => estado !== r.estado && accion('estado', 'No se pudo cambiar el estado', async () => {
    onEstado(r.id, await cambiarEstadoTraslado(r.id, estado));
  });

  const eliminar = async () => {
    if (!await confirmar('Eliminar traslado', local
      ? 'Este registro aún no se ha enviado al servidor. Si lo eliminas, se pierde.'
      : `¿Eliminar el traslado del activo ${r.codigo_activo}? Esta acción no se puede deshacer.`,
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
          <Text style={[UI.cabeceraTitulo, { flex: 0 }]} numberOfLines={1}>Activo {r.codigo_activo}</Text>
          <Text style={UI.cabeceraSub} numberOfLines={1}>{fechaCorta(r.fecha)}, {r.descripcion}</Text>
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

        <PanelDatos titulo="Activo y motivo">
          <Fila label="Descripción" valor={r.descripcion} />
          <Fila label="Compañía" valor={r.compania} />
          <Fila label="No. de compañía" valor={r.no_compania} />
          <Fila label="Cambio de responsable" valor={r.motivo_responsable} />
          <Fila label="Cambio de ubicación" valor={textoUbicacion(r)} />
        </PanelDatos>
        {[['Entrega', 'entrega'], ['Recibe', 'recibe']].map(([titulo, k]) => (
          <PanelDatos key={k} titulo={titulo}>
            <Fila label="Responsable" valor={r[`${k}_nombre`]} />
            <Fila label="Código de colaborador" valor={r[`${k}_codigo`]} />
            <Fila label="Unidad de negocio" valor={r[`${k}_unidad`]} />
            <Fila label="Código de unidad" valor={r[`${k}_codigo_unidad`]} />
          </PanelDatos>
        ))}
        <PanelDatos titulo="Autorizaciones">
          {FIRMANTES.map(({ key, label, titulo, puesto }) => (
            <View key={key}>
              <Fila label={label} valor={[r[key] || '—', r[puesto], !r.firmas?.[key] && 'Sin firma'].filter(Boolean).join('\n')} />
              {!!r.firmas?.[key] && <Image source={{ uri: r.firmas[key] }} style={s.firma} resizeMode="contain" accessibilityLabel={`Firma: ${titulo}`} />}
            </View>
          ))}
        </PanelDatos>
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

export default function TrasladosScreen({ onMenuPress, onNuevo, onEditar, perfil }) {
  const [registros,     setRegistros]     = useState([]);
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
      const locales = await obtenerTrasladosPendientes();
      setRegistros(prev => (prev.length ? prev : locales));
      const { registros: lista, sinConexion } = await obtenerTraslados();
      setRegistros(lista);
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
      const { enviados, fallidos, motivo } = await sincronizarTraslados();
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

  const pendientes = registros.filter(r => r._localId).length;
  const filtrados  = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return registros.filter(r => (filtro === 'Todos' || r.estado === filtro) &&
      (!q || [r.codigo_activo, r.descripcion, r.compania, r.entrega_nombre, r.entrega_codigo, r.recibe_nombre, r.recibe_codigo, r.entrega_unidad, r.recibe_unidad]
        .some(v => (v || '').toLowerCase().includes(q))));
  }, [registros, busqueda, filtro]);

  const eliminar = async (r) => {
    await eliminarTraslado(r);
    setRegistros(prev => prev.filter(x => x.id !== r.id));
    setSeleccion(null);
  };

  const onEstado = (id, cambios) => {
    setRegistros(prev => prev.map(r => (r.id === id ? { ...r, ...cambios } : r)));
    setSeleccion(prev => (prev?.id === id ? { ...prev, ...cambios } : prev));
  };

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onMenuPress} style={UI.cabeceraBoton} accessibilityLabel="Menú">
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>Traslado de Activos</Text>
        <TouchableOpacity onPress={onNuevo} style={UI.cabeceraAccion} accessibilityLabel="Nuevo traslado">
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
        <TextInput style={UI.buscadorTxt} value={busqueda} onChangeText={setBusqueda} placeholder="Activo, responsable, compañía..."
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
          <Ficha modulo="traslado_activos" onPress={() => setSeleccion(r)}
            id={r.codigo_activo} estado={r.estado}
            titulo={r.descripcion} subtitulo={textoMotivo(r)}
            datos={[['Entrega', r.entrega_nombre], ['Recibe', r.recibe_nombre]]}
            fecha={fechaCorta(r.fecha)}
            pie={r._localId
              ? <Marca icono="cloud-offline-outline" texto="Sin enviar" tono="alerta" />
              : <Marca icono="create-outline" texto={`${firmasHechas(r.firmas)}/${FIRMANTES.length} firmas`} tono={firmasHechas(r.firmas) === FIRMANTES.length ? 'ok' : 'neutro'} />} />
        )}
        ListEmptyComponent={cargando ? null : (
          <View style={s.vacio}>
            <Text style={UI.vacioTitulo}>{registros.length ? 'Sin resultados' : 'Sin traslados'}</Text>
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
  firma:     { height: 80, marginVertical: 8, backgroundColor: C.surface },
  autor:     { fontSize: 12.5, color: C.t3, textAlign: 'center' },
});
