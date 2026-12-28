/**
 * EliminacionScreen.js — listado y detalle de Eliminación de Información.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, FlatList, Modal, Alert, ActivityIndicator, Image, ScrollView, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../components/Pantalla';
import { Text, TextInput } from '../components/AppText';
import { Estado, Ficha, Fila, Marca, PanelDatos } from '../components/ui';
import {
  cambiarEstadoEliminacion, eliminarEliminacion, eliminarPendiente, obtenerEliminaciones, obtenerPendientes, sincronizarEliminaciones,
} from '../services/EliminacionService';
import { generarPdfEliminacion } from '../services/EliminacionPdfService';
import { compartirPDF } from '../services/PdfService';
import { supabase } from '../services/SupabaseService';
import { WEB_API_URL } from '../config';
import { confirmar } from '../utils/confirmar';
import { ESTADOS, POR_REALIZAR, fechaCorta, porRealizar, textoMotivo, textoTipos } from '../utils/eliminacion';
import { C, UI } from '../theme';

/** Agrega a cada foto la dirección con que se muestra en pantalla */
function conVista(fotos, token) {
  const vista = f => {
    if (!f) return null;
    const uri = f.driveId
      ? `${WEB_API_URL}/api/drive-foto?id=${encodeURIComponent(f.driveId)}&token=${encodeURIComponent(token || '')}`
      : f.dataUrl || f.uri;
    return { ...f, uri };
  };
  return { foto1: vista(fotos?.foto1), foto2: vista(fotos?.foto2) };
}

// ─── Detalle ──────────────────────────────────────────────────────────────────

function Detalle({ r, token, esSupervisor, puedeEliminar, onCerrar, onEditar, onEstado, onEliminar, onSincronizar }) {
  const [ocupado, setOcupado] = useState('');
  const fotos = conVista(r.fotos, token);
  const local = !!r._localId;
  const falta = porRealizar(r); // creado por la baja del equipo, sin completar

  const compartir = async () => {
    setOcupado('pdf');
    try {
      const { path, fotosFaltantes: n } = await generarPdfEliminacion(r);
      if (n && !await confirmar('Faltan imágenes',
        `No se ${n === 1 ? 'pudo cargar 1 imagen' : `pudieron cargar ${n} imágenes`}. Revisa tu conexión, o comparte el PDF sin ${n === 1 ? 'ella' : 'ellas'}.`,
        'Compartir así')) return;
      await compartirPDF(path);
    } catch (e) {
      Alert.alert('No se pudo generar el PDF', e.message);
    } finally {
      setOcupado('');
    }
  };

  const cambiarEstado = async (estado) => {
    if (estado === r.estado) return;
    setOcupado('estado');
    try {
      await cambiarEstadoEliminacion(r.id, estado);
      onEstado(r.id, estado);
    } catch (e) {
      Alert.alert('No se pudo cambiar el estado', e.message);
    } finally {
      setOcupado('');
    }
  };

  const eliminar = async () => {
    if (!await confirmar('Eliminar registro', local
      ? 'Este registro aún no se ha enviado al servidor. Si lo eliminas, se pierde.'
      : `¿Eliminar el registro del activo ${r.codigo_activo}? Esta acción no se puede deshacer.`,
    'Eliminar', 'destructive')) return;
    setOcupado('eliminar');
    try {
      await onEliminar(r);
    } catch (e) {
      setOcupado('');
      Alert.alert('No se pudo eliminar', e.message);
    }
  };

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onCerrar} style={UI.cabeceraBoton} accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={19} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[UI.cabeceraTitulo, s.titulo]} numberOfLines={1}>{r.codigo_activo}</Text>
          <Text style={UI.cabeceraSub} numberOfLines={1}>Eliminación de información, {fechaCorta(r.fecha)}</Text>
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
        ) : esSupervisor && !falta ? (
          <View style={s.estados}>
            {ESTADOS.map(e => (
              <TouchableOpacity key={e} style={[UI.opcion, s.estado, r.estado === e && UI.opcionActiva]}
                onPress={() => cambiarEstado(e)} disabled={!!ocupado}
                accessibilityRole="radio" accessibilityState={{ checked: r.estado === e }}>
                <Text style={[UI.opcionTxt, r.estado === e && UI.opcionTxtActiva]}>{e}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={s.estados}><Estado texto={r.estado} grande /></View>
        )}

        <PanelDatos titulo="Datos del activo">
          <Fila label="Código de activo" valor={r.codigo_activo} />
          <Fila label="Tipo de activo" valor={r.tipo_activo} />
          <Fila label="Marca" valor={r.marca} />
          <Fila label="Modelo" valor={r.modelo} />
          <Fila label="Número de serie" valor={r.numero_serie} />
        </PanelDatos>
        {falta ? (
          <Text style={s.nota}>
            {`Se creó al registrar la baja de este equipo${r.tecnico_nombre ? `, por ${r.tecnico_nombre}` : ''}. Toca "Realizar" para indicar el motivo, el tipo de eliminación, las imágenes y la firma.`}
          </Text>
        ) : (<>
        <PanelDatos titulo="Eliminación">
          <Fila label="Motivo" valor={textoMotivo(r)} />
          <Fila label="Tipo de eliminación" valor={textoTipos(r)} />
          <Fila label="Observaciones" valor={r.observaciones} />
        </PanelDatos>
        {(fotos.foto1 || fotos.foto2) && (
          <PanelDatos titulo="Imágenes">
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[fotos.foto1, fotos.foto2].filter(Boolean).map((f, i) => (
                <Image key={i} source={{ uri: f.uri }} style={s.foto} resizeMode="contain" accessibilityLabel={`Imagen ${i + 1}`} />
              ))}
            </View>
          </PanelDatos>
        )}
        <PanelDatos titulo="Elaborado por">
          <Fila label="Nombre" valor={r.elaborado_por} />
          <Fila label="Registrado por" valor={r.tecnico_nombre} />
          {!!r.firma && <Image source={{ uri: r.firma }} style={s.firma} resizeMode="contain" accessibilityLabel="Firma" />}
        </PanelDatos>
        </>)}
      </ScrollView>

      <View style={[UI.hojaPie, { flexDirection: 'row', gap: 10 }]}>
        {falta ? (
          <TouchableOpacity style={[UI.boton, { flex: 1 }, !!ocupado && UI.botonInactivo]} disabled={!!ocupado} onPress={() => onEditar({ ...r, fotos })}>
            <Text style={UI.botonTxt}>Realizar</Text>
          </TouchableOpacity>
        ) : (<>
        {!local && (
          <TouchableOpacity style={[UI.botonSecundario, { flex: 1 }]} disabled={!!ocupado} onPress={() => onEditar({ ...r, fotos })}>
            <Text style={UI.botonSecundarioTxt}>Editar</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[UI.boton, { flex: 2 }, !!ocupado && UI.botonInactivo]} disabled={!!ocupado} onPress={compartir}>
          {ocupado === 'pdf' ? <ActivityIndicator color="#fff" size="small" /> : <Text style={UI.botonTxt}>Compartir PDF</Text>}
        </TouchableOpacity>
        </>)}
      </View>
    </SafeAreaView>
  );
}

// ─── Listado ──────────────────────────────────────────────────────────────────

export default function EliminacionScreen({ onMenuPress, onNueva, onEditar, perfil }) {
  const [registros,     setRegistros]     = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [aviso,         setAviso]         = useState('');
  const [busqueda,      setBusqueda]      = useState('');
  const [filtro,        setFiltro]        = useState('Todos');
  const [seleccion,     setSeleccion]     = useState(null);
  const [token,         setToken]         = useState(null);
  const [sincronizando, setSincronizando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      // Sin red la consulta tarda en rendirse: lo guardado en el teléfono se ve de una vez
      const locales = await obtenerPendientes();
      setRegistros(prev => (prev.length ? prev : locales));
      const { data: { session } } = await supabase.auth.getSession();
      setToken(session?.access_token || null);
      const { registros: lista, sinConexion } = await obtenerEliminaciones();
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
      const { enviados, fallidos, motivo } = await sincronizarEliminaciones();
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
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return registros.filter(r => (filtro === 'Todos' || r.estado === filtro) &&
      (!q || [r.codigo_activo, r.tipo_activo, r.marca, r.modelo, r.numero_serie, r.elaborado_por, r.tecnico_nombre]
        .some(v => (v || '').toLowerCase().includes(q))));
  }, [registros, busqueda, filtro]);

  const eliminar = async (r) => {
    if (r._localId) await eliminarPendiente(r._localId);
    else await eliminarEliminacion(r.id);
    setRegistros(prev => prev.filter(x => x.id !== r.id));
    setSeleccion(null);
  };

  const onEstado = (id, estado) => {
    setRegistros(prev => prev.map(r => (r.id === id ? { ...r, estado } : r)));
    setSeleccion(prev => (prev?.id === id ? { ...prev, estado } : prev));
  };

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onMenuPress} style={UI.cabeceraBoton} accessibilityLabel="Menú">
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={[UI.cabeceraTitulo, s.tituloLargo]} numberOfLines={2}>Eliminación de Información</Text>
        <TouchableOpacity onPress={onNueva} style={UI.cabeceraAccion} accessibilityLabel="Nueva eliminación">
          <Text style={UI.cabeceraAccionTxt}>＋ Nueva</Text>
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
        <TextInput style={UI.buscadorTxt} value={busqueda} onChangeText={setBusqueda} placeholder="Código, activo, serie, responsable..."
          placeholderTextColor={C.t4} returnKeyType="search" autoCorrect={false} />
        {!!busqueda && (
          <TouchableOpacity onPress={() => setBusqueda('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="Borrar búsqueda">
            <Ionicons name="close" size={17} color={C.t3} />
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.filtros}>
        {['Todos', POR_REALIZAR, ...ESTADOS].map(e => (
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
          <Ficha modulo="eliminacion_info" onPress={() => setSeleccion(r)}
            id={r.codigo_activo} estado={r.estado}
            titulo={[r.tipo_activo, r.marca, r.modelo].filter(Boolean).join(' ')} subtitulo={r.elaborado_por}
            datos={[['Serie', r.numero_serie], ['Motivo', r.motivo]]}
            fecha={fechaCorta(r.fecha)}
            pie={r._localId ? <Marca icono="cloud-offline-outline" texto="Sin enviar" tono="alerta" /> : null} />
        )}
        ListEmptyComponent={cargando ? null : (
          <View style={s.vacio}>
            <Text style={UI.vacioTitulo}>{registros.length ? 'Sin resultados' : 'Sin registros'}</Text>
            <Text style={UI.vacioTxt}>{registros.length ? 'Prueba con otra búsqueda o estado.' : 'Toca "Nueva" para llenar el primer formato.'}</Text>
          </View>
        )}
      />

      <Modal visible={!!seleccion} animationType="slide" onRequestClose={() => setSeleccion(null)}>
        {seleccion && (
          <Detalle r={seleccion} token={token} esSupervisor={perfil?.rol === 'supervisor'}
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
  titulo:    { flex: 0 },
  tituloLargo: { fontSize: 15.5, lineHeight: 19 },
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
  nota:      { fontSize: 13.5, lineHeight: 20, color: C.t2, backgroundColor: C.infoBg, borderRadius: 10, padding: 12 },
  estados:   { flexDirection: 'row', gap: 8, marginBottom: 12 },
  estado:    { flex: 1, alignItems: 'center' },
  foto:      { flex: 1, height: 150, borderRadius: 8, backgroundColor: C.bg },
  firma:     { height: 110, marginTop: 10, backgroundColor: C.surface },
});
