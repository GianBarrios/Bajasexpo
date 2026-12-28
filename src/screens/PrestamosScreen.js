/**
 * PrestamosScreen.js — listado y detalle de préstamos de equipo (INFO-DG-FOR-16).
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
  cambiarEstadoPrestamo, eliminarPrestamo, obtenerPrestamos, obtenerPrestamosPendientes, sincronizarPrestamos,
} from '../services/PrestamoService';
import { generarPdfPrestamo } from '../services/PrestamoPdfService';
import { compartirPDF } from '../services/PdfService';
import { confirmar } from '../utils/confirmar';
import { fechaCorta, fechaISO } from '../utils/eliminacion';
import { ESTADOS, FILTROS, FIRMANTES, estadoVisible, firmasHechas } from '../utils/prestamos';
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

  const compartir = () => accion('pdf', 'No se pudo generar el PDF', async () => compartirPDF(await generarPdfPrestamo(r)));

  const cambiarEstado = estado => estado !== r.estado && accion('estado', 'No se pudo cambiar el estado', async () => {
    onEstado(r.id, await cambiarEstadoPrestamo(r.id, estado));
  });

  const eliminar = async () => {
    if (!await confirmar('Eliminar préstamo', local
      ? 'Este registro aún no se ha enviado al servidor. Si lo eliminas, se pierde.'
      : `¿Eliminar el préstamo de ${r.nombre_colaborador}? Esta acción no se puede deshacer.`,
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
          <Text style={[UI.cabeceraTitulo, { flex: 0 }]} numberOfLines={1}>{r.nombre_colaborador}</Text>
          <Text style={UI.cabeceraSub} numberOfLines={1}>{r.solicitud}, {fechaCorta(r.fecha_entrega)} al {fechaCorta(r.fecha_devolucion)}</Text>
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

        <PanelDatos titulo="Solicitante">
          <Fila label="Código de colaborador" valor={r.codigo_colaborador} />
          <Fila label="Puesto" valor={r.puesto} />
          <Fila label="Área o departamento" valor={r.area} />
          <Fila label="Empresa" valor={r.empresa} />
          <Fila label="Lugar de trabajo" valor={r.lugar_trabajo} />
          <Fila label="Correo electrónico" valor={r.correo} />
          <Fila label="Jefe inmediato" valor={r.jefe_inmediato} />
        </PanelDatos>
        <PanelDatos titulo="Préstamo">
          <View style={s.vigencia}><Estado texto={estadoVisible(r, fechaISO())} /></View>
          <Fila label="Equipo" valor={r.solicitud} />
          <Fila label="Código de activo" valor={r.codigo_activo} />
          <Fila label="Motivo" valor={r.motivo} />
          <Fila label="Ticket" valor={r.ticket} />
          <Fila label="Observaciones" valor={r.observaciones} />
          <Fila label="Técnico que entrega" valor={r.tecnico_entrega} />
          <Fila label="Fecha de entrega" valor={fechaCorta(r.fecha_entrega)} />
          <Fila label="Fecha de devolución" valor={fechaCorta(r.fecha_devolucion)} />
          {!!r.devuelto_el && <Fila label="Devuelto el" valor={fechaCorta(r.devuelto_el)} />}
        </PanelDatos>
        <PanelDatos titulo="Autorizaciones">
          {FIRMANTES.map(({ key, label }) => {
            const a = r.autorizaciones?.[key] || {};
            return (
              <View key={key}>
                <Fila label={label} valor={[a.nombre || '—', a.firma ? fechaCorta(a.fecha) : 'Sin firma'].filter(Boolean).join('\n')} />
                {!!a.firma && <Image source={{ uri: a.firma }} style={s.firma} resizeMode="contain" accessibilityLabel={`Firma de ${label}`} />}
              </View>
            );
          })}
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

export default function PrestamosScreen({ onMenuPress, onNuevo, onEditar, perfil }) {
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
      const locales = await obtenerPrestamosPendientes();
      setRegistros(prev => (prev.length ? prev : locales));
      const { registros: lista, sinConexion } = await obtenerPrestamos();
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
      const { enviados, fallidos, motivo } = await sincronizarPrestamos();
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

  const hoy = fechaISO();
  const pendientes = registros.filter(r => r._localId).length;
  const filtrados  = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return registros.filter(r => (filtro === 'Todos' || estadoVisible(r, hoy) === filtro) &&
      (!q || [r.nombre_colaborador, r.codigo_colaborador, r.codigo_activo, r.area, r.empresa, r.ticket, r.solicitud, r.tecnico_entrega, r.observaciones]
        .some(v => (v || '').toLowerCase().includes(q))));
  }, [registros, busqueda, filtro, hoy]);

  const eliminar = async (r) => {
    await eliminarPrestamo(r);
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
        <Text style={UI.cabeceraTitulo} numberOfLines={1}>Préstamo de Equipo</Text>
        <TouchableOpacity onPress={onNuevo} style={UI.cabeceraAccion} accessibilityLabel="Nuevo préstamo">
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
        <TextInput style={UI.buscadorTxt} value={busqueda} onChangeText={setBusqueda} placeholder="Colaborador, código, área, ticket..."
          placeholderTextColor={C.t4} returnKeyType="search" autoCorrect={false} />
        {!!busqueda && (
          <TouchableOpacity onPress={() => setBusqueda('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="Borrar búsqueda">
            <Ionicons name="close" size={17} color={C.t3} />
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.filtros}>
        {['Todos', ...FILTROS].map(e => (
          <TouchableOpacity key={e} onPress={() => setFiltro(e)} style={[UI.opcion, s.filtro, filtro === e && UI.opcionActiva]}>
            <Text style={[UI.opcionTxt, filtro === e && UI.opcionTxtActiva]}>
              {`${e} ${e === 'Todos' ? registros.length : registros.filter(r => estadoVisible(r, hoy) === e).length}`}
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
          <Ficha modulo="prestamo_equipo" onPress={() => setSeleccion(r)}
            id={r.codigo_colaborador} estado={estadoVisible(r, hoy)}
            titulo={r.nombre_colaborador} subtitulo={r.solicitud}
            datos={[['Activo', r.codigo_activo], ['Entrega', fechaCorta(r.fecha_entrega)], ['Devolución', fechaCorta(r.fecha_devolucion)]]}
            fecha={r.area}
            pie={r._localId
              ? <Marca icono="cloud-offline-outline" texto="Sin enviar" tono="alerta" />
              : <Marca icono="create-outline" texto={`${firmasHechas(r)}/${FIRMANTES.length} firmas`} tono={firmasHechas(r) === FIRMANTES.length ? 'ok' : 'neutro'} />} />
        )}
        ListEmptyComponent={cargando ? null : (
          <View style={s.vacio}>
            <Text style={UI.vacioTitulo}>{registros.length ? 'Sin resultados' : 'Sin préstamos'}</Text>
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
  vigencia:  { flexDirection: 'row', paddingVertical: 4 },
  firma:     { height: 80, marginVertical: 8, backgroundColor: C.surface },
  autor:     { fontSize: 12.5, color: C.t3, textAlign: 'center' },
});
