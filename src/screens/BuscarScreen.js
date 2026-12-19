import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, TouchableOpacity, StyleSheet, FlatList, Modal, Alert, ActivityIndicator, Image, ScrollView, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  obtenerRegistros, buscarRegistros,
  eliminarRegistro,
  actualizarEstadoBaja, resubirFotos,
  sincronizarPendientes,
} from '../services/StorageService';
import { contarBajasPendientes as contarPendientes, eliminarDeColaOffline } from '../services/OfflineService';
import { compartirPDF } from '../services/PdfService';
import { regenerarPdfBaja } from '../services/BajaPdfService';
import { C, T, R, SH, SHARED } from '../theme';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

// ─── Utilidades ───────────────────────────────────────────────────────────────

function formatFecha(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
}

function val(v) {
  return v && v.toString().trim() ? v.toString().trim() : '—';
}

// ─── Configuración de estados ─────────────────────────────────────────────────

const ESTADOS = ['Pendiente de firmar', 'Firmadas', 'Entregadas a AF', 'De baja'];

const ESTADO_CFG = {
  'Pendiente de firmar': { bg:'#FFF8E1', txt:'#F57F17', dot:'#F9A825', border:'#FFE082' },
  'Firmadas':            { bg:'#E3F2FD', txt:'#1565C0', dot:'#1E88E5', border:'#90CAF9' },
  'Entregadas a AF':     { bg:'#E8F5E9', txt:'#2E7D32', dot:'#43A047', border:'#A5D6A7' },
  'De baja':             { bg:'#FCE4EC', txt:'#880E4F', dot:'#E91E63', border:'#F48FB1' },
};

function BadgeEstado({ estado, size = 'sm' }) {
  const cfg = ESTADO_CFG[estado] || { bg:'#F5F5F5', txt:'#616161', dot:'#9E9E9E', border:'#E0E0E0' };
  const pad = size === 'lg' ? { paddingHorizontal: 12, paddingVertical: 6 } : { paddingHorizontal: 8, paddingVertical: 4 };
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg, borderColor: cfg.border }, pad]}>
      <View style={[styles.badgeDot, { backgroundColor: cfg.dot }]} />
      <Text style={[styles.badgeTxt, { color: cfg.txt }, size === 'lg' && { fontSize: 12 }]}>
        {estado}
      </Text>
    </View>
  );
}

// ─── Tarjeta de registro ──────────────────────────────────────────────────────

function TarjetaRegistro({ item, onPress }) {
  const d      = item.diagnostico || {};
  const b      = item.bajas       || {};
  const estado = b.estado || 'Pendiente de firmar';
  const esOffline = item._offline === true;

  const tieneArchivos = item.archivos?.xlsx || item.archivos?.pdf;
  const tieneFortos   = item.fotos?.foto1 || item.fotos?.foto2;

  return (
    <TouchableOpacity
      style={[styles.tarjeta, esOffline && styles.tarjetaOffline]}
      onPress={() => onPress(item)}
      activeOpacity={0.75}
    >
      {/* Franja superior de color */}
      <View style={[styles.tarjetaStripe, { backgroundColor: esOffline ? '#D97706' : (ESTADO_CFG[estado]?.dot || '#9E9E9E') }]} />

      <View style={styles.tarjetaBody}>
        {/* Fila: código + estado */}
        <View style={styles.tarjetaTop}>
          <View style={styles.codigoBadge}>
            <Text style={styles.codigoTxt}>{val(d.codigoActivo)}</Text>
          </View>
          <BadgeEstado estado={estado} />
        </View>

        {/* Nombre */}
        <Text style={styles.tarjetaNombre} numberOfLines={1}>{val(d.nombre)}</Text>

        {/* Empresa · equipo */}
        <Text style={styles.tarjetaSub} numberOfLines={1}>
          {[d.empresa, d.equipo].filter(v => v?.trim()).join('  ·  ') || '—'}
        </Text>

        {/* Marca / modelo */}
        {d.marcaModelo?.trim() ? (
          <Text style={styles.tarjetaMeta} numberOfLines={1}>{d.marcaModelo}</Text>
        ) : null}

        {/* Footer */}
        <View style={styles.tarjetaFoot}>
          <Text style={styles.tarjetaFecha}>{formatFecha(item.fechaCreacion)}</Text>
          <View style={styles.tarjetaPills}>
            {esOffline && (
              <View style={[styles.pill, styles.pillOffline]}>
                <Text style={styles.pillTxtOffline}>📴 Sin sync</Text>
              </View>
            )}
            {tieneFortos   && <View style={styles.pill}><Text style={styles.pillTxt}>📷 Fotos</Text></View>}
            {tieneArchivos && <View style={[styles.pill, styles.pillArchivo]}><Text style={styles.pillTxt}>📎 Archivos</Text></View>}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Modal de detalle ─────────────────────────────────────────────────────────

function ModalDetalle({ registro, visible, onClose, onEliminado, onActualizado, onFotosResübidas, onSincronizar, onEditar }) {
  const [compartiendo,    setCompartiendo]    = useState(false);
  const [estadoActual,    setEstadoActual]    = useState('');
  const [guardandoEstado, setGuardandoEstado] = useState(false);
  const [subiendoFotos,   setSubiendoFotos]   = useState(false);

  useEffect(() => {
    if (registro) setEstadoActual(registro.bajas?.estado || 'Pendiente de firmar');
  }, [registro]);

  if (!registro) return null;
  const d = registro.diagnostico || {};
  const b = registro.bajas       || {};
  const esOffline = registro._offline === true;

  const handleCambiarEstado = async (nuevoEstado) => {
    if (nuevoEstado === estadoActual) return;
    setGuardandoEstado(true);
    try {
      await actualizarEstadoBaja(registro.id, nuevoEstado);
      setEstadoActual(nuevoEstado);
      onActualizado(registro.id, nuevoEstado);
    } catch (e) {
      Alert.alert('Error', `No se pudo actualizar: ${e.message}`);
    } finally {
      setGuardandoEstado(false);
    }
  };

  const handleCompartir = async () => {
    setCompartiendo(true);
    try {
      // Se genera de nuevo para que salga siempre con el formato y los datos actuales
      const { path, fotosFaltantes } = await regenerarPdfBaja(registro);
      if (fotosFaltantes > 0) {
        const seguir = await new Promise(resolve => Alert.alert(
          'Faltan fotos',
          `No se ${fotosFaltantes === 1 ? 'pudo cargar 1 foto' : 'pudieron cargar 2 fotos'}. Revisa tu conexión a internet e intenta de nuevo, o comparte el PDF sin ${fotosFaltantes === 1 ? 'ella' : 'ellas'}.`,
          [
            { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Compartir así', onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        ));
        if (!seguir) return;
      }
      await compartirPDF(path);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setCompartiendo(false);
    }
  };

  const handleEliminar = () => {
    if (esOffline) {
      // Registro offline: eliminar de la cola local
      const localId = registro.id.replace('offline_', '');
      Alert.alert(
        'Eliminar registro',
        `¿Eliminar "${val(d.codigoActivo)}"? Este registro aún no se ha sincronizado.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar', style: 'destructive',
            onPress: async () => {
              await eliminarDeColaOffline(localId);
              onEliminado(registro.id);
              onClose();
            },
          },
        ],
      );
    } else {
      Alert.alert(
        'Eliminar registro',
        `¿Eliminar "${val(d.codigoActivo)}"? Esta acción no se puede deshacer.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar', style: 'destructive',
            onPress: async () => {
              await eliminarRegistro(registro.id);
              onEliminado(registro.id);
              onClose();
            },
          },
        ],
      );
    }
  };

  // ¿Hay fotos con URI local pero sin driveId? (pendientes de subir)
  const fotosPendientes = (
    (registro?.fotos?.foto1?.uri && !registro?.fotos?.foto1?.driveId) ||
    (registro?.fotos?.foto2?.uri && !registro?.fotos?.foto2?.driveId)
  );

  const handleResubirFotos = async () => {
    setSubiendoFotos(true);
    try {
      const fotosActualizadas = await resubirFotos(registro);
      if (fotosActualizadas) {
        Alert.alert('✓ Fotos subidas', 'Las fotos se subieron a Drive y ya serán visibles en el dashboard web.');
        onFotosResübidas?.(registro.id, fotosActualizadas);
      } else {
        Alert.alert('Sin cambios', 'No se encontraron fotos pendientes de subir.');
      }
    } catch (e) {
      Alert.alert('Error', `No se pudo subir: ${e.message}`);
    } finally {
      setSubiendoFotos(false);
    }
  };

  function Fila({ label, valor }) {
    return (
      <View style={styles.detalleRow}>
        <Text style={styles.detalleLabel}>{label}</Text>
        <Text style={styles.detalleValor}>{val(valor)}</Text>
      </View>
    );
  }

  function Seccion({ titulo, children }) {
    return (
      <View style={styles.detalleSeccion}>
        <View style={styles.detalleSeccionHeader}>
          <View style={styles.detalleSeccionDot} />
          <Text style={styles.detalleSeccionTitulo}>{titulo}</Text>
        </View>
        {children}
      </View>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.detalleContainer} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor="#0B1020" />

        {/* Header */}
        <View style={styles.detalleHeader}>
          <TouchableOpacity onPress={onClose} style={styles.detalleBtnBack} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
            <View style={styles.detalleBtnBackInner}>
              <Text style={styles.detalleBtnBackTxt}>←</Text>
            </View>
          </TouchableOpacity>
          <View style={styles.detalleTituloWrap}>
            <Text style={styles.detalleTitulo} numberOfLines={1}>{val(d.codigoActivo)}</Text>
            <Text style={styles.detalleSubtitulo} numberOfLines={1}>{val(d.nombre)}</Text>
          </View>
          <TouchableOpacity onPress={handleEliminar} style={styles.detalleBtnDelete} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
            <View style={styles.detalleBtnDeleteInner}>
              <Text style={styles.detalleBtnDeleteTxt}>🗑</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Banner registro offline */}
        {esOffline && (
          <TouchableOpacity
            style={styles.offlineDetallePanel}
            onPress={() => { onSincronizar?.(); onClose(); }}
            activeOpacity={0.8}
          >
            <Text style={styles.offlineDetallePanelIco}>📴</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.offlineDetallePanelTxt}>
                Pendiente de sincronizar con el servidor
              </Text>
              <Text style={styles.offlineDetallePanelSub}>
                Toca aquí para sincronizar ahora
              </Text>
            </View>
            <Text style={styles.offlineDetallePanelArrow}>↑</Text>
          </TouchableOpacity>
        )}

        {/* Selector de estado (solo para registros ya sincronizados) */}
        {!esOffline && (
        <View style={styles.estadoPanel}>
          <Text style={styles.estadoPanelLabel}>Estado del expediente</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.estadoPanelScroll}>
            {ESTADOS.map((op) => {
              const activo = estadoActual === op;
              const cfg    = ESTADO_CFG[op] || {};
              return (
                <TouchableOpacity
                  key={op}
                  style={[
                    styles.estadoOpBtn,
                    { borderColor: activo ? cfg.dot : '#E0E0E0' },
                    activo && { backgroundColor: cfg.bg },
                  ]}
                  onPress={() => handleCambiarEstado(op)}
                  disabled={guardandoEstado}
                >
                  <View style={[styles.estadoOpDot, { backgroundColor: activo ? cfg.dot : '#D0D0D0' }]} />
                  <Text style={[styles.estadoOpTxt, activo && { color: cfg.txt, fontWeight: '700' }]}>{op}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {guardandoEstado && <ActivityIndicator size="small" color="#2E7D32" style={{ position:'absolute', right:16, top:32 }} />}
        </View>
        )}

        <ScrollView contentContainerStyle={styles.detalleScroll} showsVerticalScrollIndicator={false}>

          {/* Badge estado + fecha */}
          <View style={styles.detalleTopInfo}>
            <BadgeEstado estado={estadoActual} size="lg" />
            <Text style={styles.detalleFecha}>Guardado el {formatFecha(registro.fechaCreacion)}</Text>
          </View>

          {/* Datos del usuario */}
          <Seccion titulo="Datos del usuario">
            <Fila label="Nombre"  valor={d.nombre} />
            <Fila label="Código"  valor={d.codigo} />
            <Fila label="Empresa" valor={d.empresa} />
            <Fila label="Puesto"  valor={d.puesto} />
            <Fila label="Área"    valor={d.area} />
          </Seccion>

          {/* Equipo */}
          <Seccion titulo="Descripción del equipo">
            <Fila label="Código Activo"  valor={d.codigoActivo} />
            <Fila label="Equipo"         valor={d.equipo} />
            <Fila label="Marca / Modelo" valor={d.marcaModelo} />
            <Fila label="S.O."           valor={d.sistemaOperativo} />
            <Fila label="Procesador"     valor={d.procesador} />
            <Fila label="Memoria RAM"    valor={d.memoriaRam} />
            <Fila label="Disco Usado"    valor={d.discoUsado} />
            <Fila label="Disco Libre"    valor={d.discoLibre} />
          </Seccion>

          {/* Diagnóstico */}
          {(d.descripcionFalla || d.causaFalla || d.solucion) ? (
            <Seccion titulo="Diagnóstico técnico">
              {d.descripcionFalla ? (
                <View style={styles.bloqueTexto}>
                  <Text style={styles.bloqueTxtLabel}>Descripción de la falla</Text>
                  <Text style={styles.bloqueTxt}>{d.descripcionFalla}</Text>
                </View>
              ) : null}
              {d.causaFalla ? (
                <View style={styles.bloqueTexto}>
                  <Text style={styles.bloqueTxtLabel}>Causa de la falla</Text>
                  <Text style={styles.bloqueTxt}>{d.causaFalla}</Text>
                </View>
              ) : null}
              {d.solucion ? (
                <View style={styles.bloqueTexto}>
                  <Text style={styles.bloqueTxtLabel}>Solución</Text>
                  <Text style={styles.bloqueTxt}>{d.solucion}</Text>
                </View>
              ) : null}
            </Seccion>
          ) : null}

          {/* Baja */}
          <Seccion titulo="Baja de activo">
            <Fila label="N° Compañía"   valor={b.numCompania} />
            <Fila label="Fecha de baja" valor={b.fechaBaja} />
            <Fila label="Procede cobro" valor={b.procedeSI ? 'SÍ' : b.procedeNO ? 'NO' : '—'} />
            {b.procedeSI ? <Fila label="Colaborador" valor={b.colaboradorCobrar} /> : null}
          </Seccion>

          {/* Fotos */}
          {(registro.fotos?.foto1?.uri || registro.fotos?.foto2?.uri) ? (
            <Seccion titulo="Fotografías">
              <View style={styles.fotosRow}>
                {registro.fotos?.foto1?.uri && (
                  <Image source={{ uri: registro.fotos.foto1.uri }} style={styles.fotoMini} resizeMode="cover" />
                )}
                {registro.fotos?.foto2?.uri && (
                  <Image source={{ uri: registro.fotos.foto2.uri }} style={styles.fotoMini} resizeMode="cover" />
                )}
              </View>

              {/* Botón re-subir si falta driveId */}
              {fotosPendientes && (
                <TouchableOpacity
                  style={[styles.resubirBtn, subiendoFotos && { opacity: 0.6 }]}
                  onPress={handleResubirFotos}
                  disabled={subiendoFotos}
                  activeOpacity={0.8}
                >
                  {subiendoFotos
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Text style={styles.resubirBtnTxt}>☁ Subir fotos al dashboard web</Text>
                  }
                </TouchableOpacity>
              )}
            </Seccion>
          ) : null}

          {/* Editar */}
          {!esOffline && (
            <TouchableOpacity
              style={styles.editarBtn}
              onPress={() => { onClose(); onEditar?.(registro); }}
              activeOpacity={0.8}
            >
              <Text style={styles.editarBtnIco}>✏️</Text>
              <View style={styles.editarTxts}>
                <Text style={styles.editarTitulo}>Editar registro</Text>
                <Text style={styles.editarSub}>Modificar datos de diagnóstico y baja</Text>
              </View>
              <Text style={styles.editarArrow}>›</Text>
            </TouchableOpacity>
          )}

          {/* Compartir */}
          <View style={styles.compartirSection}>
            <Text style={styles.compartirTitulo}>Compartir archivos</Text>

            {compartiendo && (
              <View style={styles.compartirLoading}>
                <ActivityIndicator color="#2E7D32" size="small" />
                <Text style={styles.compartirLoadingTxt}>Preparando archivo...</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.shareBtn, styles.shareBtnPdf, compartiendo && styles.shareBtnDis]}
              onPress={handleCompartir}
              disabled={compartiendo}
              activeOpacity={0.8}
            >
              <View style={[styles.shareIcoWrap, { backgroundColor: '#FEE2E2' }]}>
                <Text style={styles.shareIco}>📄</Text>
              </View>
              <View style={styles.shareTxts}>
                <Text style={styles.shareTitulo}>Compartir PDF</Text>
                <Text style={styles.shareSub}>{compartiendo ? 'Generando PDF...' : 'Listo para imprimir o enviar'}</Text>
              </View>
              <Text style={styles.shareArrow}>›</Text>
            </TouchableOpacity>
          </View>

        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function BuscarScreen({ onMenuPress, onNuevo, onEditar }) {
  const [query,          setQuery]          = useState('');
  const [registros,      setRegistros]      = useState([]);
  const [cargando,       setCargando]       = useState(true);
  const [seleccion,      setSeleccion]      = useState(null);
  const [modalAbierto,   setModalAbierto]   = useState(false);
  const [filtroEstado,   setFiltroEstado]   = useState('');
  const [dropdownVisible,setDropdownVisible]= useState(false);
  const [pendientes,     setPendientes]     = useState(0);
  const [sincronizando,  setSincronizando]  = useState(false);
  const [progresoSync,   setProgresoSync]   = useState(null); // { total, procesado }

  const cargarRegistros = useCallback(async (texto = '') => {
    setCargando(true);
    try {
      const resultado = texto.trim()
        ? await buscarRegistros(texto)
        : await obtenerRegistros();
      setRegistros(resultado);
      // Actualizar contador de pendientes
      const p = await contarPendientes();
      setPendientes(p);
    } catch {
      setRegistros([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargarRegistros(''); }, [cargarRegistros]);

  // Auto-intentar sincronización al montar si hay pendientes
  useEffect(() => {
    const autoSync = async () => {
      const p = await contarPendientes();
      if (p > 0) {
        handleSincronizar(true); // silencioso: no muestra alert si falla
      }
    };
    // Pequeño delay para que la pantalla cargue primero
    const t = setTimeout(autoSync, 2000);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line

  useEffect(() => {
    const t = setTimeout(() => cargarRegistros(query), 300);
    return () => clearTimeout(t);
  }, [query, cargarRegistros]);

  // Sincronizar registros pendientes manualmente
  const handleSincronizar = async (silencioso = false) => {
    if (sincronizando) return;
    setSincronizando(true);
    setProgresoSync({ total: pendientes, procesado: 0 });
    try {
      const resultado = await sincronizarPendientes(({ total, procesado }) => {
        setProgresoSync({ total, procesado });
      });
      setProgresoSync(null);
      if (resultado.sincronizados > 0) {
        await cargarRegistros(query);
        if (!silencioso) {
          Alert.alert(
            '✅ Sincronización completada',
            `Se sincronizaron ${resultado.sincronizados} registro${resultado.sincronizados !== 1 ? 's' : ''} con el servidor.`
          );
        }
      } else if (!silencioso && resultado.total > 0) {
        Alert.alert('Sin conexión', 'No se pudo conectar al servidor. Los registros se sincronizarán cuando recuperes internet.');
      }
    } catch (e) {
      setProgresoSync(null);
      if (!silencioso) Alert.alert('Error', `No se pudo sincronizar: ${e.message}`);
    } finally {
      setSincronizando(false);
    }
  };

  // Eliminar un registro offline de la cola
  const handleEliminarOffline = async (localId, onClose) => {
    const id = localId.replace('offline_', '');
    Alert.alert(
      'Eliminar registro',
      'Este registro aún no se ha sincronizado. ¿Deseas eliminarlo?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive',
          onPress: async () => {
            await eliminarDeColaOffline(id);
            await cargarRegistros(query);
            onClose?.();
          },
        },
      ]
    );
  };

  const registrosFiltrados = useMemo(() => {
    if (!filtroEstado) return registros;
    return registros.filter(r => (r.bajas?.estado || 'Pendiente de firmar') === filtroEstado);
  }, [registros, filtroEstado]);

  const abrirDetalle  = item => { setSeleccion(item); setModalAbierto(true); };
  const onEliminado   = id   => setRegistros(prev => prev.filter(r => r.id !== id));
  const onActualizado = (id, nuevoEstado) =>
    setRegistros(prev => prev.map(r => r.id === id ? { ...r, bajas: { ...r.bajas, estado: nuevoEstado } } : r));
  const onFotosResübidas = (id, fotosActualizadas) => {
    setRegistros(prev => prev.map(r => r.id === id ? { ...r, fotos: fotosActualizadas } : r));
    setSeleccion(prev => prev?.id === id ? { ...prev, fotos: fotosActualizadas } : prev);
  };
  const toggleFiltro  = e => setFiltroEstado(prev => prev === e ? '' : e);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0B1020" />

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onMenuPress} style={styles.headerBtn} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
          <View style={styles.headerBtnInner}>
            <Ionicons name="grid-outline" size={18} color="#fff" />
          </View>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Bajas</Text>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[styles.headerBtn2, filtroEstado && styles.headerBtn2Active]}
            onPress={() => setDropdownVisible(v => !v)}
          >
            <Text style={styles.headerBtn2Txt}>{filtroEstado ? '●' : '⊟'} Filtrar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.nuevoBtn} onPress={onNuevo}>
            <Text style={styles.nuevoBtnTxt}>＋ Nuevo</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Dropdown de filtro ── */}
      {dropdownVisible && (
        <View style={styles.dropdown}>
          <TouchableOpacity
            style={[styles.dropdownItem, !filtroEstado && styles.dropdownItemActivo]}
            onPress={() => { setFiltroEstado(''); setDropdownVisible(false); }}
          >
            <View style={[styles.dropdownDot, { backgroundColor: '#9E9E9E' }]} />
            <Text style={[styles.dropdownTxt, !filtroEstado && { color:'#1B5E20', fontWeight:'bold' }]}>Todos los estados</Text>
            {!filtroEstado && <Text style={styles.dropdownCheck}>✓</Text>}
          </TouchableOpacity>
          {ESTADOS.map(estado => {
            const activo = filtroEstado === estado;
            const cfg    = ESTADO_CFG[estado];
            return (
              <TouchableOpacity
                key={estado}
                style={[styles.dropdownItem, activo && { backgroundColor: cfg.bg }]}
                onPress={() => { toggleFiltro(estado); setDropdownVisible(false); }}
              >
                <View style={[styles.dropdownDot, { backgroundColor: cfg.dot }]} />
                <Text style={[styles.dropdownTxt, activo && { color: cfg.txt, fontWeight: 'bold' }]}>{estado}</Text>
                {activo && <Text style={[styles.dropdownCheck, { color: cfg.txt }]}>✓</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* ── Banner de sincronización pendiente ── */}
      {(pendientes > 0 || sincronizando) && (
        <TouchableOpacity
          style={[styles.syncBanner, sincronizando && styles.syncBannerActive]}
          onPress={() => handleSincronizar(false)}
          disabled={sincronizando}
          activeOpacity={0.8}
        >
          <View style={styles.syncBannerLeft}>
            {sincronizando
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.syncBannerIco}>📴</Text>
            }
            <View style={styles.syncBannerTexts}>
              {sincronizando && progresoSync ? (
                <Text style={styles.syncBannerTxt}>
                  Sincronizando… {progresoSync.procesado}/{progresoSync.total}
                </Text>
              ) : (
                <>
                  <Text style={styles.syncBannerTxt}>
                    {pendientes} registro{pendientes !== 1 ? 's' : ''} sin sincronizar
                  </Text>
                  <Text style={styles.syncBannerSub}>Toca para sincronizar ahora</Text>
                </>
              )}
            </View>
          </View>
          {!sincronizando && <Text style={styles.syncBannerArrow}>↑ Sync</Text>}
        </TouchableOpacity>
      )}

      {/* ── Buscador ── */}
      <View style={styles.buscadorWrap}>
        <Text style={styles.buscadorIco}>🔍</Text>
        <TextInput
          style={styles.buscador}
          placeholder="Código activo, nombre, empresa, modelo..."
          placeholderTextColor="#B0BAC0"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          autoCapitalize="characters"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} style={styles.clearBtn} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
            <Text style={styles.clearTxt}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ── Contador ── */}
      <View style={styles.contadorWrap}>
        <Text style={styles.contadorTxt}>
          {cargando
            ? 'Cargando...'
            : `${registrosFiltrados.length} registro${registrosFiltrados.length !== 1 ? 's' : ''}${filtroEstado ? ` · ${filtroEstado}` : ''}`}
        </Text>
        {filtroEstado ? (
          <TouchableOpacity onPress={() => setFiltroEstado('')} style={styles.clearFiltroBtn}>
            <Text style={styles.clearFiltroTxt}>Limpiar filtro ✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* ── Lista ── */}
      {cargando ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color="#1B5E20" size="large" />
          <Text style={styles.loadingTxt}>Cargando registros...</Text>
        </View>
      ) : (
        <FlatList
          data={registrosFiltrados}
          keyExtractor={item => String(item.id)}
          renderItem={({ item }) => <TarjetaRegistro item={item} onPress={abrirDetalle} />}
          ListEmptyComponent={() => (
            <View style={styles.vacio}>
              <View style={styles.vacioIcoWrap}>
                <Text style={styles.vacioIco}>{query || filtroEstado ? '🔍' : '📂'}</Text>
              </View>
              <Text style={styles.vacioTitulo}>
                {query || filtroEstado ? 'Sin resultados' : 'Sin registros guardados'}
              </Text>
              <Text style={styles.vacioSub}>
                {query
                  ? `No se encontraron registros para "${query}"`
                  : filtroEstado
                    ? `No hay bajas en estado "${filtroEstado}"`
                    : 'Crea un reporte de baja y guárdalo para verlo aquí.'}
              </Text>
              {!query && !filtroEstado && (
                <TouchableOpacity style={styles.vacioBtnNuevo} onPress={onNuevo} activeOpacity={0.85}>
                  <Text style={styles.vacioBtnTxt}>＋ Crear primer reporte</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          contentContainerStyle={styles.lista}
          showsVerticalScrollIndicator={false}
        />
      )}

      <ModalDetalle
        registro={seleccion}
        visible={modalAbierto}
        onClose={() => setModalAbierto(false)}
        onEliminado={onEliminado}
        onActualizado={onActualizado}
        onFotosResübidas={onFotosResübidas}
        onSincronizar={() => handleSincronizar(false)}
        onEditar={(reg) => { setModalAbierto(false); onEditar?.(reg); }}
      />
    </SafeAreaView>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  // ── Header ──
  header: {
    backgroundColor: C.headerBg,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 13,
    gap: 8, elevation: 4,
    shadowColor: '#000', shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 2 }, shadowRadius: 4,
  },
  headerBtn: {},
  headerBtnInner: {
    width: 36, height: 36, borderRadius: R.md,
    backgroundColor: 'rgba(255,255,255,0.13)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerBtnIco: { color: C.white, fontSize: 18 },
  headerTitle: {
    flex: 1, color: C.white, fontSize: T.lg, fontWeight: '700',
    textAlign: 'center', letterSpacing: 0.3,
  },
  headerRight: { flexDirection: 'row', gap: 8 },
  headerBtn2: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: R.md, paddingHorizontal: 10, paddingVertical: 6,
  },
  headerBtn2Active: { backgroundColor: C.accent, borderColor: C.accent },
  headerBtn2Txt:    { color: C.white, fontSize: T.sm, fontWeight: '600' },
  nuevoBtn: {
    backgroundColor: C.accent, borderRadius: R.md,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  nuevoBtnTxt: { color: C.white, fontSize: T.sm, fontWeight: '700' },

  // ── Dropdown ──
  dropdown: {
    position: 'absolute', top: 66, right: 14, zIndex: 200,
    backgroundColor: C.surface, borderRadius: R.lg,
    elevation: 12, shadowColor: '#000',
    shadowOpacity: 0.18, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10,
    minWidth: 220, overflow: 'hidden',
    borderWidth: 1, borderColor: C.borderL,
  },
  dropdownItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: C.borderL,
  },
  dropdownItemActivo: { backgroundColor: C.surface2 },
  dropdownDot:   { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  dropdownTxt:   { flex: 1, fontSize: T.base, color: C.t1 },
  dropdownCheck: { fontSize: T.sm, color: C.primary, marginLeft: 6, fontWeight: '700' },

  // ── Buscador ──
  buscadorWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.surface, margin: 12,
    borderRadius: R.lg, borderWidth: 1, borderColor: C.borderL,
    paddingHorizontal: 12, ...SH.card,
  },
  buscadorIco: { fontSize: 16, marginRight: 8, color: C.t3 },
  buscador:    { flex: 1, paddingVertical: 11, fontSize: T.base, color: C.t1 },
  clearBtn:    { padding: 4 },
  clearTxt:    { color: C.disabled, fontSize: 15 },

  // ── Contador ──
  contadorWrap: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16, marginBottom: 4,
  },
  contadorTxt:    { fontSize: T.sm, color: C.t3, fontWeight: '500' },
  clearFiltroBtn: {},
  clearFiltroTxt: { fontSize: T.xs, color: C.primary, fontWeight: '600' },

  // ── Lista ──
  lista: { paddingHorizontal: 12, paddingBottom: 30 },

  // ── Loading ──
  loadingWrap: { alignItems: 'center', paddingTop: 60, gap: 12 },
  loadingTxt:  { fontSize: T.sm, color: C.disabled },

  // ── Tarjeta ──
  tarjeta: {
    backgroundColor: C.surface, borderRadius: R.lg,
    marginBottom: 10, overflow: 'hidden', ...SH.card,
  },
  tarjetaStripe: { height: 3 },
  tarjetaBody:   { padding: 14 },
  tarjetaTop:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },

  // Badge código
  codigoBadge: {
    backgroundColor: C.successBg, borderRadius: R.sm,
    paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: C.accent,
  },
  codigoTxt: { color: C.success, fontSize: T.sm, fontWeight: '700' },

  // Badge estado
  badge: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 20, borderWidth: 1, gap: 5,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeTxt: { fontSize: 10.5, fontWeight: '600' },

  tarjetaNombre: { fontSize: T.md, fontWeight: '700', color: C.t1, marginBottom: 3 },
  tarjetaSub:    { fontSize: T.sm, color: C.t2, marginBottom: 2 },
  tarjetaMeta:   { fontSize: T.sm, color: C.t3, marginBottom: 6 },

  tarjetaFoot: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginTop: 8,
    paddingTop: 8, borderTopWidth: 1, borderTopColor: C.borderL,
  },
  tarjetaFecha: { fontSize: T.xs, color: C.t3 },
  tarjetaPills: { flexDirection: 'row', gap: 6 },
  pill: {
    backgroundColor: C.surface2, borderRadius: 20,
    paddingHorizontal: 8, paddingVertical: 3,
    borderWidth: 1, borderColor: C.borderL,
  },
  pillArchivo: { backgroundColor: C.successBg, borderColor: C.accent },
  pillTxt:     { fontSize: T.xs, color: C.t2, fontWeight: '500' },

  // ── Vacío ──
  vacio:       { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  vacioIcoWrap:{
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: C.successBg,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
  },
  vacioIco:    { fontSize: 40 },
  vacioTitulo: { fontSize: T.lg, fontWeight: '700', color: C.t1, marginBottom: 8, textAlign: 'center' },
  vacioSub:    { fontSize: T.base, color: C.t3, textAlign: 'center', lineHeight: 20, marginBottom: 28 },
  vacioBtnNuevo: {
    backgroundColor: C.primary, borderRadius: R.lg,
    paddingHorizontal: 28, paddingVertical: 13, ...SH.fab,
  },
  vacioBtnTxt: { color: C.white, fontSize: T.base, fontWeight: '700' },

  // ── Modal detalle (pantalla completa) ──
  detalleContainer: { flex: 1, backgroundColor: C.bg },
  detalleHeader: {
    backgroundColor: C.headerBg,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 13, gap: 10,
    elevation: 4, shadowColor: '#000', shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 2 }, shadowRadius: 4,
  },
  detalleBtnBack: {},
  detalleBtnBackInner: {
    width: 36, height: 36, borderRadius: R.md,
    backgroundColor: 'rgba(255,255,255,0.13)',
    alignItems: 'center', justifyContent: 'center',
  },
  detalleBtnBackTxt: { color: C.white, fontSize: 18, fontWeight: '700' },
  detalleTituloWrap: { flex: 1 },
  detalleTitulo:     { color: C.white, fontSize: T.lg, fontWeight: '700' },
  detalleSubtitulo:  { color: 'rgba(255,255,255,0.55)', fontSize: T.xs, marginTop: 1 },
  detalleBtnDelete:  {},
  detalleBtnDeleteInner: {
    width: 36, height: 36, borderRadius: R.md,
    backgroundColor: 'rgba(239,68,68,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  detalleBtnDeleteTxt: { fontSize: 16 },

  // Selector de estado
  estadoPanel: {
    backgroundColor: C.surface, borderBottomWidth: 1,
    borderBottomColor: C.borderL, paddingTop: 12, paddingBottom: 12,
  },
  estadoPanelLabel: {
    fontSize: T.xs, fontWeight: '700', color: C.t3,
    textTransform: 'uppercase', letterSpacing: 1,
    paddingHorizontal: 16, marginBottom: 10,
  },
  estadoPanelScroll: { paddingHorizontal: 12, gap: 8, flexDirection: 'row' },
  estadoOpBtn: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 7,
    backgroundColor: C.surface, gap: 6,
  },
  estadoOpDot: { width: 7, height: 7, borderRadius: 4 },
  estadoOpTxt: { fontSize: T.sm, color: C.t3 },

  // Detalle scroll
  detalleScroll: { padding: 14, paddingBottom: 40 },
  detalleTopInfo: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 14,
  },
  detalleFecha: { fontSize: T.xs, color: C.t3 },

  // Secciones detalle
  detalleSeccion: {
    backgroundColor: C.surface, borderRadius: R.lg,
    padding: 14, marginBottom: 10, ...SH.card,
  },
  detalleSeccionHeader: {
    flexDirection: 'row', alignItems: 'center',
    marginBottom: 12, gap: 8,
    paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.borderL,
  },
  detalleSeccionDot: { width: 4, height: 16, borderRadius: 2, backgroundColor: C.primary },
  detalleSeccionTitulo: { fontSize: T.base, fontWeight: '700', color: C.t1 },
  detalleRow: {
    flexDirection: 'row', paddingVertical: 6,
    borderBottomWidth: 1, borderBottomColor: C.borderL,
  },
  detalleLabel: { width: '42%', fontSize: T.sm, color: C.t3, fontWeight: '500' },
  detalleValor: { flex: 1, fontSize: T.sm, color: C.t1, lineHeight: 17 },

  // Bloque texto
  bloqueTexto: {
    backgroundColor: C.surface2, borderRadius: R.md, padding: 10, marginBottom: 8,
    borderLeftWidth: 3, borderLeftColor: C.accent,
  },
  bloqueTxtLabel: { fontSize: T.xs, color: C.t3, fontWeight: '700', marginBottom: 4, textTransform: 'uppercase' },
  bloqueTxt:      { fontSize: T.sm, color: C.t1, lineHeight: 19 },

  // Fotos
  fotosRow: { flexDirection: 'row', gap: 10 },
  fotoMini: { flex: 1, height: 130, borderRadius: R.md, backgroundColor: C.bg },
  resubirBtn: {
    marginTop: 12, backgroundColor: C.info, borderRadius: R.md,
    paddingVertical: 11, paddingHorizontal: 16,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
  },
  resubirBtnTxt: { color: C.white, fontSize: T.sm, fontWeight: '700' },

  // Editar
  editarBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#EEF7EE', borderRadius: R.lg,
    padding: 14, borderWidth: 1, borderColor: '#A5D6A7',
    marginHorizontal: 16, marginBottom: 12, gap: 12, ...SH.card,
  },
  editarBtnIco:  { fontSize: 22 },
  editarTxts:    { flex: 1 },
  editarTitulo:  { fontSize: T.base, fontWeight: '700', color: '#1B5E20' },
  editarSub:     { fontSize: T.xs, color: '#4CAF50', marginTop: 2 },
  editarArrow:   { fontSize: 22, color: '#4CAF50', fontWeight: '300' },

  // Compartir
  compartirSection: { marginTop: 4 },
  compartirTitulo: {
    fontSize: T.sm, fontWeight: '700', color: C.t2,
    marginBottom: 12, textAlign: 'center',
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  compartirLoading: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginBottom: 12,
  },
  compartirLoadingTxt: { fontSize: T.sm, color: C.t3 },
  shareBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.surface, borderRadius: R.lg,
    padding: 12, marginBottom: 10,
    borderWidth: 1, gap: 12, ...SH.card,
  },
  shareBtnExcel: { borderColor: C.accent },
  shareBtnPdf:   { borderColor: '#FCA5A5' },
  shareBtnDis:   { opacity: 0.4 },
  shareIcoWrap: {
    width: 42, height: 42, borderRadius: R.md,
    alignItems: 'center', justifyContent: 'center',
  },
  shareIco:    { fontSize: 22 },
  shareTxts:   { flex: 1 },
  shareTitulo: { fontSize: T.base, fontWeight: '700', color: C.t1 },
  shareSub:    { fontSize: T.xs, color: C.t3, marginTop: 1 },
  shareArrow:  { fontSize: 22, color: C.border, fontWeight: '300' },

  shareBtnAmbos: {
    backgroundColor: C.primary, borderRadius: R.lg,
    paddingVertical: 14, paddingHorizontal: 20,
    alignItems: 'center', marginBottom: 10, ...SH.fab,
  },
  shareBtnAmbosTxt: { color: C.white, fontSize: T.base, fontWeight: '700' },

  // ── Banner de sincronización ──
  syncBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: C.warning,
    paddingHorizontal: 14, paddingVertical: 11,
    borderBottomWidth: 1, borderBottomColor: '#B45309',
  },
  syncBannerActive: { backgroundColor: '#78350F' },
  syncBannerLeft:   { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  syncBannerIco:    { fontSize: 20 },
  syncBannerTexts:  { flex: 1 },
  syncBannerTxt:    { color: '#FEF3C7', fontSize: T.base, fontWeight: '700' },
  syncBannerSub:    { color: '#FCD34D', fontSize: T.xs, marginTop: 1 },
  syncBannerArrow:  { color: '#FEF3C7', fontSize: T.sm, fontWeight: '700', marginLeft: 8 },

  // ── Tarjeta offline ──
  tarjetaOffline:    { borderWidth: 1.5, borderColor: '#FCD34D' },
  pillOffline:       { backgroundColor: C.warningBg, borderWidth: 1, borderColor: '#FCD34D' },
  pillTxtOffline:    { fontSize: T.xs, color: C.warning, fontWeight: '700' },

  // ── Banner offline en modal detalle ──
  offlineDetallePanel: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.warningBg,
    borderBottomWidth: 1, borderBottomColor: '#FCD34D',
    paddingHorizontal: 16, paddingVertical: 12, gap: 10,
  },
  offlineDetallePanelIco:   { fontSize: 22 },
  offlineDetallePanelTxt:   { fontSize: T.base, fontWeight: '700', color: C.warning },
  offlineDetallePanelSub:   { fontSize: T.xs, color: '#B45309', marginTop: 2 },
  offlineDetallePanelArrow: { fontSize: 18, color: C.warning, fontWeight: '700' },
});
