/**
 * ActivacionesScreen.js — listado y detalle de activaciones de Office.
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
  eliminarActivacion, obtenerActivaciones, obtenerActivacionesPendientes, sincronizarActivaciones,
} from '../services/ActivacionService';
import { generarPdfActivacion } from '../services/ActivacionPdfService';
import { compartirPDF } from '../services/PdfService';
import { supabase } from '../services/SupabaseService';
import { WEB_API_URL } from '../config';
import { confirmar } from '../utils/confirmar';
import { fechaCorta } from '../utils/eliminacion';
import { ESTADOS, FOTOS, estadoDe, fotosHechas, nombreCompleto } from '../utils/activaciones';
import { C, UI } from '../theme';

const tonoDe = r => (estadoDe(r) === 'Completa' ? 'ok' : 'alerta');

/** Agrega a cada foto la dirección con que se muestra en pantalla */
function conVista(fotos, token) {
  return Object.fromEntries(FOTOS.map(({ key }) => {
    const f = fotos?.[key];
    if (!f) return [key, null];
    const uri = f.driveId
      ? `${WEB_API_URL}/api/drive-foto?id=${encodeURIComponent(f.driveId)}&token=${encodeURIComponent(token)}`
      : f.dataUrl || f.uri;
    return [key, { ...f, uri }];
  }));
}

// ─── Detalle ──────────────────────────────────────────────────────────────────

function Detalle({ r, token, puedeEliminar, onCerrar, onEditar, onEliminar, onSincronizar }) {
  const [ocupado, setOcupado] = useState('');
  const local = !!r._localId;
  const fotos = conVista(r.fotos, token);

  // Ejecuta una acción mostrando que está en curso, y avisa si falla
  const accion = async (clave, error, fn) => {
    setOcupado(clave);
    try { await fn(); } catch (e) { Alert.alert(error, e.message); }
    setOcupado('');
  };

  const compartir = () => accion('pdf', 'No se pudo generar el PDF', async () => {
    const { path, fotosFaltantes: n } = await generarPdfActivacion(r);
    if (n && !await confirmar('Faltan fotos',
      `No se ${n === 1 ? 'pudo cargar 1 foto' : `pudieron cargar ${n} fotos`}. Revisa tu conexión, o comparte el PDF sin ${n === 1 ? 'ella' : 'ellas'}.`,
      'Compartir así')) return;
    await compartirPDF(path);
  });

  const eliminar = async () => {
    if (!await confirmar('Eliminar activación', local
      ? 'Este registro aún no se ha enviado al servidor. Si lo eliminas, se pierde.'
      : `¿Eliminar la activación del activo ${r.codigo_activo}? Esta acción no se puede deshacer.`,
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
          <Text style={UI.cabeceraSub} numberOfLines={1}>{fechaCorta(r.fecha_activacion)}, {r.producto}</Text>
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
          <View style={s.estado}><Estado texto={estadoDe(r)} tono={tonoDe(r)} grande /></View>
        )}

        <PanelDatos titulo="Equipo">
          <Fila label="Producto" valor={r.producto} />
          <Fila label="Ticket" valor={r.ticket} />
          <Fila label="ServiceTag" valor={r.service_tag} />
          <Fila label="Nombre de equipo" valor={r.nombre_equipo} />
        </PanelDatos>
        <PanelDatos titulo="Usuario">
          <Fila label="Nombre" valor={nombreCompleto(r)} />
          <Fila label="Departamento" valor={r.depto} />
          <Fila label="Localidad" valor={r.localidad} />
          <Fila label="Empresa" valor={r.empresa} />
          <Fila label="Unidad de negocio" valor={r.unidad_negocio} />
          <Fila label="Cuenta contable" valor={r.cuenta_contable} />
        </PanelDatos>
        <PanelDatos titulo="Autorización">
          <Fila label="Autoriza" valor={r.autoriza} />
          <Fila label="Técnico que envía" valor={r.tecnico_envia} />
        </PanelDatos>
        <PanelDatos titulo="Fotos">
          {FOTOS.map(({ key, label }) => (
            <View key={key}>
              <Fila label={label} valor={fotos[key] ? 'Agregada' : 'Sin foto'} />
              {!!fotos[key] && <Image source={{ uri: fotos[key].uri }} style={s.foto} resizeMode="contain" accessibilityLabel={`Foto: ${label}`} />}
            </View>
          ))}
        </PanelDatos>
        {!!r.tecnico_nombre && <Text style={s.autor}>Registrado por {r.tecnico_nombre}</Text>}
      </ScrollView>

      <View style={[UI.hojaPie, { flexDirection: 'row', gap: 10 }]}>
        {!local && (
          <TouchableOpacity style={[UI.botonSecundario, { flex: 1 }]} disabled={!!ocupado} onPress={() => onEditar({ ...r, fotos })}>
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

export default function ActivacionesScreen({ onMenuPress, onNueva, onEditar, perfil }) {
  const [registros,     setRegistros]     = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [aviso,         setAviso]         = useState('');
  const [busqueda,      setBusqueda]      = useState('');
  const [filtro,        setFiltro]        = useState('Todas');
  const [seleccion,     setSeleccion]     = useState(null);
  const [sincronizando, setSincronizando] = useState(false);
  const [token,         setToken]         = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      // Sin red la consulta tarda en rendirse: lo guardado en el teléfono se ve de una vez
      const locales = await obtenerActivacionesPendientes();
      setRegistros(prev => (prev.length ? prev : locales));
      const { registros: lista, sinConexion } = await obtenerActivaciones();
      const { data: { session } } = await supabase.auth.getSession();
      setToken(session?.access_token || '');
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
      const { enviados, fallidos, motivo } = await sincronizarActivaciones();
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
    return registros.filter(r => (filtro === 'Todas' || estadoDe(r) === filtro) &&
      (!q || [r.codigo_activo, nombreCompleto(r), r.producto, r.ticket, r.service_tag, r.nombre_equipo, r.empresa, r.localidad, r.depto, r.autoriza]
        .some(v => (v || '').toLowerCase().includes(q))));
  }, [registros, busqueda, filtro]);

  const eliminar = async (r) => {
    await eliminarActivacion(r);
    setRegistros(prev => prev.filter(x => x.id !== r.id));
    setSeleccion(null);
  };

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={UI.cabecera}>
        <TouchableOpacity onPress={onMenuPress} style={UI.cabeceraBoton} accessibilityLabel="Menú">
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>Activación de Office</Text>
        <TouchableOpacity onPress={onNueva} style={UI.cabeceraAccion} accessibilityLabel="Nueva activación">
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
        <TextInput style={UI.buscadorTxt} value={busqueda} onChangeText={setBusqueda} placeholder="Activo, usuario, ticket, equipo..."
          placeholderTextColor={C.t4} returnKeyType="search" autoCorrect={false} />
        {!!busqueda && (
          <TouchableOpacity onPress={() => setBusqueda('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="Borrar búsqueda">
            <Ionicons name="close" size={17} color={C.t3} />
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.filtros}>
        {['Todas', ...ESTADOS].map(e => (
          <TouchableOpacity key={e} onPress={() => setFiltro(e)} style={[UI.opcion, s.filtro, filtro === e && UI.opcionActiva]}>
            <Text style={[UI.opcionTxt, filtro === e && UI.opcionTxtActiva]}>
              {`${e} ${e === 'Todas' ? registros.length : registros.filter(r => estadoDe(r) === e).length}`}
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
          <Ficha modulo="activacion_office" onPress={() => setSeleccion(r)}
            id={r.codigo_activo} estado={estadoDe(r)} tono={tonoDe(r)}
            titulo={nombreCompleto(r)} subtitulo={r.producto}
            datos={[['Equipo', r.nombre_equipo], ['Ticket', r.ticket], ['Empresa', r.empresa, true]]}
            fecha={fechaCorta(r.fecha_activacion)}
            pie={r._localId
              ? <Marca icono="cloud-offline-outline" texto="Sin enviar" tono="alerta" />
              : <Marca icono="image-outline" texto={`${fotosHechas(r.fotos)}/${FOTOS.length} fotos`} tono={estadoDe(r) === 'Completa' ? 'ok' : 'neutro'} />} />
        )}
        ListEmptyComponent={cargando ? null : (
          <View style={s.vacio}>
            <Text style={UI.vacioTitulo}>{registros.length ? 'Sin resultados' : 'Sin activaciones'}</Text>
            <Text style={UI.vacioTxt}>{registros.length ? 'Prueba con otra búsqueda o estado.' : 'Toca "Nueva" para registrar la primera.'}</Text>
          </View>
        )}
      />

      <Modal visible={!!seleccion} animationType="slide" onRequestClose={() => setSeleccion(null)}>
        {seleccion && (
          <Detalle r={seleccion} token={token}
            puedeEliminar={!!seleccion._localId || perfil?.rol === 'supervisor' || seleccion.tecnico_id === perfil?.id}
            onCerrar={() => setSeleccion(null)} onEliminar={eliminar}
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
  estado:    { flexDirection: 'row', marginBottom: 12 },
  foto:      { height: 240, marginVertical: 8, borderRadius: 8, backgroundColor: C.bg },
  autor:     { fontSize: 12.5, color: C.t3, textAlign: 'center' },
});
