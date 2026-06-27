import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Modal, ScrollView, ActivityIndicator, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';

const ACCENT = '#B45309';

/* ── Helpers ─────────────────────────────────────────────────────────────────── */
function fechaHoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' });
}

let _uid = 0;
const mkId = () => String(++_uid);

function Seccion({ label }) {
  return (
    <View style={s.seccion}>
      <View style={s.seccionLinea} />
      <Text style={s.seccionLabel}>{label}</Text>
      <View style={s.seccionLinea} />
    </View>
  );
}
function CampoLabel({ label, opcional }) {
  return (
    <Text style={s.label}>
      {label}{opcional ? <Text style={s.labelOpc}> (opcional)</Text> : null}
    </Text>
  );
}
function CampoFecha({ label, value, onChange }) {
  const [show, setShow] = useState(false);
  const parseDate = (str) => {
    if (!str) return new Date();
    const [y, m, d] = str.split('-').map(Number);
    return (y && m && d) ? new Date(y, m - 1, d) : new Date();
  };
  const fmt = (date) =>
    `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  return (
    <>
      <CampoLabel label={label} />
      <TouchableOpacity
        style={[s.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
        onPress={() => setShow(true)} activeOpacity={0.7}>
        <Text style={{ fontSize: 14, color: value ? '#1E293B' : '#94A3B8' }}>
          {value || 'Seleccionar fecha'}
        </Text>
        <Text style={{ fontSize: 16 }}>📅</Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={parseDate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, date) => {
            setShow(Platform.OS === 'ios');
            if (date) onChange(fmt(date));
          }}
        />
      )}
    </>
  );
}
function InfoFila({ label, valor }) {
  if (!valor) return null;
  return (
    <View style={s.infoFila}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoVal}>{valor}</Text>
    </View>
  );
}

/* ── Selector de artículo del catálogo ───────────────────────────────────────── */
function ArticuloPicker({ articulos, value, onChange }) {
  const [texto,   setTexto]   = useState('');
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    setTexto(value ? `${value.codigo} — ${value.nombre}` : '');
  }, [value]);

  const filtrados = texto.length > 0 && !value
    ? articulos.filter(a =>
        a.nombre.toLowerCase().includes(texto.toLowerCase()) ||
        a.codigo.toLowerCase().includes(texto.toLowerCase())
      ).slice(0, 6)
    : [];

  function seleccionar(art) {
    onChange(art);
    setTexto(`${art.codigo} — ${art.nombre}`);
    setAbierto(false);
  }

  function onChangeTexto(t) {
    setTexto(t);
    if (value) onChange(null);
    setAbierto(true);
  }

  return (
    <View style={{ zIndex: 10 }}>
      <TextInput
        style={[s.input, value && { borderColor: ACCENT }]}
        value={texto}
        onChangeText={onChangeTexto}
        onFocus={() => setAbierto(true)}
        placeholder="Buscar artículo por nombre o código..."
        placeholderTextColor="#94A3B8"
      />
      {abierto && filtrados.length > 0 && (
        <View style={s.dropdown}>
          {filtrados.map(a => (
            <TouchableOpacity key={a.id} onPress={() => seleccionar(a)}
              style={s.dropdownItem} activeOpacity={0.7}>
              <Text style={s.dropdownCodigo}>#{a.codigo}</Text>
              <Text style={s.dropdownNombre}>{a.nombre}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

/* ── Fila de ítem dentro del formulario ──────────────────────────────────────── */
function ItemRow({ item, index, articulos, onChange, onRemove }) {
  return (
    <View style={s.itemBox}>
      {/* Cabecera ítem */}
      <View style={s.itemBoxHeader}>
        <View style={s.itemBoxNum}>
          <Text style={s.itemBoxNumTxt}>{index + 1}</Text>
        </View>
        <Text style={s.itemBoxTitulo}>Artículo {index + 1}</Text>
        <TouchableOpacity onPress={onRemove} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
          <Text style={s.itemBoxDel}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* Artículo */}
      <CampoLabel label="📦 Artículo" />
      <ArticuloPicker
        articulos={articulos}
        value={item.articulo}
        onChange={art => onChange({ ...item, articulo: art })}
      />

      {/* Responsable */}
      <CampoLabel label="👤 Nombre del responsable" />
      <TextInput
        style={s.input}
        value={item.nombre_responsable}
        onChangeText={v => onChange({ ...item, nombre_responsable: v.toUpperCase() })}
        placeholder="Nombre completo"
        placeholderTextColor="#94A3B8"
        autoCapitalize="characters"
      />

      <CampoLabel label="🔢 Código del responsable" opcional />
      <TextInput
        style={s.input}
        value={item.codigo_responsable}
        onChangeText={v => onChange({ ...item, codigo_responsable: v })}
        placeholder="Código del empleado"
        placeholderTextColor="#94A3B8"
        keyboardType="numeric"
      />

      <CampoLabel label="🏢 Unidad de negocio" opcional />
      <TextInput
        style={s.input}
        value={item.unidad_negocio}
        onChangeText={v => onChange({ ...item, unidad_negocio: v.toUpperCase() })}
        placeholder="Ej: TECNOLOGÍA, CONTABILIDAD..."
        placeholderTextColor="#94A3B8"
        autoCapitalize="characters"
      />
    </View>
  );
}

/* ── Modal: nuevo requerimiento ──────────────────────────────────────────────── */
const ITEM_VACIO = () => ({
  id: mkId(),
  articulo: null,
  nombre_responsable: '',
  codigo_responsable: '',
  unidad_negocio: '',
});

function ModalNuevo({ visible, onClose, onGuardado }) {
  const [fecha,          setFecha]          = useState('');
  const [nombreAutoriza, setNombreAutoriza] = useState('');
  const [items,          setItems]          = useState([ITEM_VACIO()]);
  const [articulos,      setArticulos]      = useState([]);
  const [guardando,      setGuardando]      = useState(false);
  const [error,          setError]          = useState('');

  useEffect(() => {
    if (!visible) return;
    setFecha(fechaHoy());
    setNombreAutoriza('');
    setItems([ITEM_VACIO()]);
    setError('');
    // Cargar artículos activos del catálogo
    supabase.from('articulos').select('*').eq('estado', 'Activo')
      .order('nombre').then(({ data }) => setArticulos(data || []));
  }, [visible]);

  function agregarItem() {
    setItems(prev => [...prev, ITEM_VACIO()]);
  }

  function quitarItem(id) {
    if (items.length === 1) return;
    setItems(prev => prev.filter(i => i.id !== id));
  }

  function actualizarItem(id, nuevo) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, ...nuevo } : i));
  }

  async function guardar() {
    if (!fecha) { setError('Selecciona la fecha.'); return; }
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.articulo) { setError(`Selecciona el artículo ${i + 1}.`); return; }
      if (!it.nombre_responsable.trim()) { setError(`Ingresa el responsable del artículo ${i + 1}.`); return; }
    }
    setGuardando(true); setError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id ?? null;
      const itemsGuardar = items.map(it => ({
        articulo_id:        it.articulo.id,
        codigo_articulo:    it.articulo.codigo,
        tipo:               it.articulo.nombre,
        nombre_responsable: it.nombre_responsable.trim(),
        codigo_responsable: it.codigo_responsable.trim() || null,
        unidad_negocio:     it.unidad_negocio.trim().toUpperCase() || null,
        codigo_principal:   null,
        codigo_secundario:  null,
      }));
      const { error: err } = await supabase.from('requerimientos').insert({
        tecnico_id:         uid,
        fecha,
        tipo:               itemsGuardar.map(i => i.tipo).join(', '),
        items:              itemsGuardar,
        nombre_responsable: itemsGuardar[0].nombre_responsable,
        codigo_responsable: itemsGuardar[0].codigo_responsable || null,
        unidad_negocio:     itemsGuardar[0].unidad_negocio || null,
        nombre_autoriza:    nombreAutoriza.trim() || null,
        estado:             'pendiente',
      });
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={[sh.header, { backgroundColor: ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>📋 Nuevo Requerimiento</Text>
                <Text style={sh.sub}>Solicitud de artículos</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            <Seccion label="SOLICITUD" />
            <CampoFecha label="📅 Fecha de solicitud" value={fecha} onChange={setFecha} />

            <CampoLabel label="✅ Nombre de quien autoriza" opcional />
            <TextInput
              style={s.input}
              value={nombreAutoriza}
              onChangeText={v => setNombreAutoriza(v.toUpperCase())}
              placeholder="Nombre del autorizante"
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
            />

            <Seccion label={`ARTÍCULOS (${items.length})`} />

            {items.map((item, index) => (
              <ItemRow
                key={item.id}
                item={item}
                index={index}
                articulos={articulos}
                onChange={nuevo => actualizarItem(item.id, nuevo)}
                onRemove={() => quitarItem(item.id)}
              />
            ))}

            <TouchableOpacity style={s.addItemBtn} onPress={agregarItem} activeOpacity={0.8}>
              <Text style={s.addItemBtnTxt}>＋ Agregar otro artículo</Text>
            </TouchableOpacity>

          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: ACCENT }, guardando && sh.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnGuardarTxt}>📋  Guardar requerimiento</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: ingresar activos fijos por ítem ──────────────────────────────────── */
function ModalActivos({ visible, onClose, registro, onGuardado }) {
  const [itemsActivos, setItemsActivos] = useState([]);
  const [numReq,       setNumReq]       = useState('');
  const [guardando,    setGuardando]    = useState(false);
  const [error,        setError]        = useState('');

  useEffect(() => {
    if (!visible || !registro) return;
    const fuente = registro.items?.length
      ? registro.items
      : [{ tipo: registro.tipo || 'Equipo' }];
    setItemsActivos(fuente.map(i => ({
      tipo:               i.tipo || i.nombre || '',
      nombre_responsable: i.nombre_responsable || '',
      principal:          '',
      secundario:         '',
    })));
    setNumReq('');
    setError('');
  }, [visible, registro]);

  function setItemField(idx, campo, val) {
    setItemsActivos(arr => arr.map((item, i) => i === idx ? { ...item, [campo]: val } : item));
  }

  async function guardar() {
    setGuardando(true); setError('');
    try {
      const orig = registro.items?.length
        ? registro.items
        : [{ tipo: registro.tipo || 'Equipo' }];
      const itemsSaved = orig.map((orig_item, idx) => ({
        ...orig_item,
        codigo_principal:  itemsActivos[idx]?.principal.trim()  || null,
        codigo_secundario: itemsActivos[idx]?.secundario.trim() || null,
      }));
      const primero = itemsSaved[0] || {};
      const { error: err } = await supabase.from('requerimientos').update({
        items:                    itemsSaved,
        codigo_activo_principal:  primero.codigo_principal  || null,
        codigo_activo_secundario: primero.codigo_secundario || null,
        numero_requerimiento:     numReq.trim() || null,
        estado:                   'completado',
      }).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  if (!registro) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={[sh.header, { backgroundColor: '#166534' }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>🏷 Activos Fijos</Text>
                <Text style={sh.sub}>{itemsActivos.length} artículo{itemsActivos.length !== 1 ? 's' : ''}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            {itemsActivos.map((item, idx) => (
              <View key={idx}>
                <Seccion label={`ARTÍCULO ${idx + 1}: ${item.tipo.toUpperCase()}`} />
                {item.nombre_responsable ? (
                  <View style={s.responsableBadge}>
                    <Text style={s.responsableBadgeTxt}>👤 {item.nombre_responsable}</Text>
                    {item.unidad_negocio ? (
                      <Text style={[s.responsableBadgeTxt, { marginTop: 2, fontSize: 11 }]}>
                        🏢 {item.unidad_negocio}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                <CampoLabel label="🏷 Código de activo fijo" opcional />
                <TextInput
                  value={item.principal}
                  onChangeText={v => setItemField(idx, 'principal', v)}
                  placeholder="Ej: ACT-0012345"
                  placeholderTextColor="#94A3B8"
                  style={s.input}
                />
                <CampoLabel label="🏷 Código secundario" opcional />
                <TextInput
                  value={item.secundario}
                  onChangeText={v => setItemField(idx, 'secundario', v)}
                  placeholder="Ej: ACT-0067890"
                  placeholderTextColor="#94A3B8"
                  style={s.input}
                />
              </View>
            ))}

            <Seccion label="NÚMERO DE REQUERIMIENTO" />
            <CampoLabel label="📝 Número de requerimiento" opcional />
            <TextInput
              value={numReq}
              onChangeText={setNumReq}
              placeholder="Ej: REQ-2026-0042"
              placeholderTextColor="#94A3B8"
              style={s.input}
            />

          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: '#166534' }, guardando && sh.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnGuardarTxt}>✅  Completar requerimiento</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: ver detalle ──────────────────────────────────────────────────────── */
function ModalVer({ visible, onClose, registro }) {
  if (!registro) return null;
  const completado = registro.estado === 'completado';
  const items = registro.items?.length
    ? registro.items
    : registro.tipo ? [{ tipo: registro.tipo }] : [];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={[sh.header, { backgroundColor: completado ? '#166534' : ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>📋 Requerimiento</Text>
                <Text style={sh.sub}>{completado ? '✅ Completado' : '🕐 Pendiente'} · {items.length} artículo{items.length !== 1 ? 's' : ''}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}>

            <Seccion label="SOLICITUD" />
            <InfoFila label="📅 Fecha"       valor={fmtFecha(registro.fecha)} />
            <InfoFila label="🏢 Unidad"      valor={registro.unidad_negocio} />
            <InfoFila label="✅ Autoriza"    valor={registro.nombre_autoriza} />
            {registro.numero_requerimiento && (
              <InfoFila label="📝 N.º req."  valor={registro.numero_requerimiento} />
            )}

            <Seccion label={`ARTÍCULOS (${items.length})`} />
            {items.map((item, idx) => (
              <View key={idx} style={s.itemDetalle}>
                <View style={s.itemDetalleHeader}>
                  <View style={s.itemDetalleNum}>
                    <Text style={s.itemDetalleNumTxt}>{idx + 1}</Text>
                  </View>
                  <Text style={s.itemDetalleTipo}>{item.tipo || item.nombre || '—'}</Text>
                </View>
                {item.nombre_responsable && (
                  <InfoFila label="👤 Responsable"  valor={item.nombre_responsable} />
                )}
                {item.codigo_responsable && (
                  <InfoFila label="🔢 Código"        valor={item.codigo_responsable} />
                )}
                {item.unidad_negocio && (
                  <InfoFila label="🏢 Unidad"        valor={item.unidad_negocio} />
                )}
                {completado && item.codigo_principal && (
                  <InfoFila label="🏷 Activo princ." valor={item.codigo_principal} />
                )}
                {completado && item.codigo_secundario && (
                  <InfoFila label="🏷 Activo secund." valor={item.codigo_secundario} />
                )}
              </View>
            ))}

          </ScrollView>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta ─────────────────────────────────────────────────────────────────── */
function TarjetaReq({ item, onPress }) {
  const completado = item.estado === 'completado';
  const items = item.items?.length ? item.items : null;
  const count = items ? items.length : 1;
  const primerTipo = items ? (items[0]?.tipo || items[0]?.nombre || '—') : (item.tipo || '—');

  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[s.barra, { backgroundColor: completado ? '#22C55E' : '#F59E0B' }]} />
      <View style={s.cuerpo}>
        <View style={s.top}>
          <Text style={[s.tipoTag, { color: ACCENT }]}>
            📋 {count} artículo{count !== 1 ? 's' : ''}
          </Text>
          <View style={[s.badge, { backgroundColor: completado ? '#DCFCE7' : '#FEF3C7' }]}>
            <Text style={[s.badgeTxt, { color: completado ? '#166534' : '#92400E' }]}>
              {completado ? '✅ Completado' : '🕐 Pendiente'}
            </Text>
          </View>
        </View>

        <Text style={s.nombreTxt}>
          {count > 1 ? `${primerTipo} y ${count - 1} más` : primerTipo}
        </Text>

        {/* Responsables únicos */}
        {items && (
          <Text style={s.responsablesTxt} numberOfLines={2}>
            👤 {[...new Set(items.map(i => i.nombre_responsable).filter(Boolean))].join(' · ') || '—'}
          </Text>
        )}

        <Text style={s.fecha}>{fmtFecha(item.fecha)}</Text>
        {item.numero_requerimiento ? (
          <Text style={s.numReq}>Req: {item.numero_requerimiento}</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

/* ── PANTALLA PRINCIPAL ──────────────────────────────────────────────────────── */
export default function RequerimientoScreen({ onMenuPress }) {
  const [lista,        setLista]        = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [modalNuevo,   setModalNuevo]   = useState(false);
  const [modalActivos, setModalActivos] = useState(false);
  const [modalVer,     setModalVer]     = useState(false);
  const [seleccion,    setSeleccion]    = useState(null);
  const [reqPendiente, setReqPendiente] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('requerimientos')
      .select('*').order('fecha', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = lista.filter(r => {
    const q = busqueda.toLowerCase();
    if (!q) return true;
    const textoItems = (r.items || []).map(i =>
      [i.tipo, i.nombre, i.nombre_responsable].filter(Boolean).join(' ')
    ).join(' ');
    return [r.tipo, r.nombre_responsable, r.numero_requerimiento, r.fecha, textoItems]
      .some(v => (v || '').toLowerCase().includes(q));
  });

  const pendientes  = lista.filter(r => r.estado === 'pendiente').length;
  const completados = lista.filter(r => r.estado === 'completado').length;

  function abrirTarjeta(item) {
    if (item.estado === 'pendiente') {
      setReqPendiente(item);
      setModalActivos(true);
    } else {
      setSeleccion(item);
      setModalVer(true);
    }
  }

  return (
    <SafeAreaView style={s.screen} edges={['top','bottom']}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn} activeOpacity={0.7}>
          <Text style={{ color: '#fff', fontSize: 18 }}>☰</Text>
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Requerimientos</Text>
        <TouchableOpacity onPress={() => setModalNuevo(true)} style={s.fabBtn} activeOpacity={0.85}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* KPIs */}
      <View style={s.kpiRow}>
        <View style={[s.kpi, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
          <Text style={[s.kpiNum, { color: ACCENT }]}>{lista.length}</Text>
          <Text style={s.kpiLabel}>Total</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
          <Text style={[s.kpiNum, { color: '#D97706' }]}>{pendientes}</Text>
          <Text style={s.kpiLabel}>Pendientes</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}>
          <Text style={[s.kpiNum, { color: '#166534' }]}>{completados}</Text>
          <Text style={s.kpiLabel}>Completados</Text>
        </View>
      </View>

      {/* Buscador */}
      <View style={s.searchWrap}>
        <Text style={s.searchIco}>🔍</Text>
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Buscar por artículo, responsable, fecha..."
          placeholderTextColor="#94A3B8"
          style={s.searchInput}
        />
        {busqueda ? (
          <TouchableOpacity onPress={() => setBusqueda('')}>
            <Text style={{ color: '#94A3B8', fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Lista */}
      {cargando ? (
        <View style={s.centrado}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      ) : filtrados.length === 0 ? (
        <View style={s.centrado}>
          <Text style={{ fontSize: 40, marginBottom: 12 }}>📋</Text>
          <Text style={s.emptyTxt}>Sin requerimientos</Text>
          <Text style={s.emptySub}>
            {busqueda ? 'Prueba con otros términos' : 'Toca ＋ para registrar uno'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <TarjetaReq item={item} onPress={abrirTarjeta} />}
          contentContainerStyle={{ padding: 14, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Modales */}
      <ModalNuevo
        visible={modalNuevo}
        onClose={() => setModalNuevo(false)}
        onGuardado={() => { setModalNuevo(false); cargar(); }}
      />
      <ModalActivos
        visible={modalActivos}
        onClose={() => { setModalActivos(false); setReqPendiente(null); cargar(); }}
        registro={reqPendiente}
        onGuardado={() => { setModalActivos(false); setReqPendiente(null); cargar(); }}
      />
      <ModalVer
        visible={modalVer}
        onClose={() => { setModalVer(false); setSeleccion(null); }}
        registro={seleccion}
      />
    </SafeAreaView>
  );
}

/* ── Estilos ─────────────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: '#F8FAFC' },
  header:        { backgroundColor: '#0d2818', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn:       { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitulo:  { flex: 1, color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center', marginHorizontal: 8 },
  fabBtn:        { width: 36, height: 36, borderRadius: 10, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },

  kpiRow:        { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:           { flex: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 10, alignItems: 'center' },
  kpiNum:        { fontSize: 22, fontWeight: '900' },
  kpiLabel:      { fontSize: 10, color: '#64748B', marginTop: 2, fontWeight: '600' },

  searchWrap:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginBottom: 4 },
  searchIco:     { fontSize: 16 },
  searchInput:   { flex: 1, fontSize: 14, color: '#1E293B' },

  centrado:      { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt:      { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub:      { fontSize: 13, color: '#94A3B8', marginTop: 4 },

  tarjeta:       { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10, overflow: 'hidden', elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
  barra:         { height: 4 },
  cuerpo:        { padding: 14 },
  top:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  tipoTag:       { fontSize: 11, fontWeight: '700' },
  badge:         { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  badgeTxt:      { fontSize: 10, fontWeight: '700' },
  nombreTxt:     { fontSize: 15, fontWeight: '800', color: '#1E293B', marginBottom: 2 },
  responsablesTxt:{ fontSize: 12, color: '#64748B', marginBottom: 2 },
  fecha:         { fontSize: 11, color: '#94A3B8' },
  numReq:        { fontSize: 11, color: ACCENT, fontWeight: '600', marginTop: 4 },

  // Form
  label:         { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  labelOpc:      { fontWeight: '400', color: '#94A3B8' },
  input:         { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },

  dropdown:      { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, marginTop: 4, overflow: 'hidden', zIndex: 100, elevation: 8, shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
  dropdownItem:  { paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', flexDirection: 'row', alignItems: 'center', gap: 8 },
  dropdownCodigo:{ fontSize: 11, fontWeight: '700', color: ACCENT, minWidth: 36 },
  dropdownNombre:{ fontSize: 13, color: '#334155', fontWeight: '500', flex: 1 },

  // Bloque de ítem en el formulario
  itemBox:       { backgroundColor: '#FAFBFF', borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', padding: 14, marginBottom: 12 },
  itemBoxHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  itemBoxNum:    { width: 24, height: 24, borderRadius: 12, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  itemBoxNumTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },
  itemBoxTitulo: { flex: 1, fontSize: 13, fontWeight: '700', color: '#334155' },
  itemBoxDel:    { fontSize: 16, color: '#EF4444', fontWeight: '700' },

  addItemBtn:    { borderRadius: 12, borderWidth: 1.5, borderColor: ACCENT, borderStyle: 'dashed', paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  addItemBtnTxt: { color: ACCENT, fontSize: 14, fontWeight: '700' },

  // Badge responsable en ModalActivos
  responsableBadge:    { backgroundColor: '#FEF3C7', borderRadius: 10, borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 12, paddingVertical: 8, marginBottom: 4 },
  responsableBadgeTxt: { fontSize: 13, color: '#92400E', fontWeight: '600' },

  seccion:       { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea:  { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel:  { fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },

  infoFila:      { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  infoLabel:     { width: 130, fontSize: 12, fontWeight: '700', color: '#64748B' },
  infoVal:       { flex: 1, fontSize: 13, color: '#1E293B', fontWeight: '500' },

  // Detalle ítem en ModalVer
  itemDetalle:       { backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, marginBottom: 8 },
  itemDetalleHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  itemDetalleNum:    { width: 22, height: 22, borderRadius: 11, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  itemDetalleNumTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },
  itemDetalleTipo:   { flex: 1, fontSize: 13, fontWeight: '700', color: '#1E293B' },
});

const sh = StyleSheet.create({
  sheet:         { height: '85%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  header:        { paddingTop: 4, paddingBottom: 16, paddingHorizontal: 16 },
  dragArea:      { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:      { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  titleRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo:        { color: '#fff', fontSize: 17, fontWeight: '800' },
  sub:           { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  closeBtn:      { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  closeTxt:      { color: '#fff', fontSize: 16, fontWeight: '700' },
  body:          { flex: 1, paddingHorizontal: 16 },
  footer:        { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  btnGuardar:    { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnDisabled:   { opacity: 0.5 },
  btnGuardarTxt: { color: '#fff', fontSize: 15, fontWeight: '800' },
  errorTxt:      { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
