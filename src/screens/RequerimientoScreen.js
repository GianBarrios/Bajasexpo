/**
 * RequerimientoScreen.js
 * Registro de requerimientos de equipos.
 * Flujo: formulario (múltiples equipos) → guardar → ingresar código(s) de activo fijo + número de requerimiento
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Modal, ScrollView, ActivityIndicator, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';

const ACCENT = '#B45309';

/* ── Tipos de requerimiento ──────────────────────────────────────────────────── */
const TIPOS_REQ = [
  'Laptop',
  'Computadora de escritorio',
  'Amplificador de señal',
  'Tablet',
  'Impresora',
  'Meraki',
  'Cámara',
];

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

/* ── Buscador de tipo con autocompletar ──────────────────────────────────────── */
function BuscadorTipo({ valor, onChange }) {
  const [texto,   setTexto]   = useState(valor || '');
  const [abierto, setAbierto] = useState(false);
  const filtrados = TIPOS_REQ.filter(t => t.toLowerCase().includes(texto.toLowerCase()));

  function seleccionar(tipo) {
    setTexto(tipo);
    onChange(tipo);
    setAbierto(false);
  }

  function onChangeTexto(t) {
    setTexto(t);
    onChange(t);
    setAbierto(t.length > 0);
  }

  return (
    <View>
      <TextInput
        value={texto}
        onChangeText={onChangeTexto}
        onFocus={() => setAbierto(true)}
        placeholder="Escribe para buscar tipo..."
        placeholderTextColor="#94A3B8"
        style={s.input}
      />
      {abierto && filtrados.length > 0 && (
        <View style={s.dropdown}>
          {filtrados.map(t => (
            <TouchableOpacity key={t} onPress={() => seleccionar(t)} style={s.dropdownItem} activeOpacity={0.7}>
              <Text style={s.dropdownTxt}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

/* ── Modal: formulario nuevo requerimiento ───────────────────────────────────── */
const VACIO = {
  fecha: '',
  items: [],                   // [{ id, tipo }]  – lista de equipos a solicitar
  nombre_responsable: '', codigo_responsable: '', unidad_negocio: '',
  nombre_autoriza: '',
};

function ModalNuevo({ visible, onClose, onGuardado }) {
  const [form,         setForm]         = useState({ ...VACIO });
  const [tipoNuevo,    setTipoNuevo]    = useState('');
  const [buscadorKey,  setBuscadorKey]  = useState(0);   // cambia para resetear BuscadorTipo
  const [guardando,    setGuardando]    = useState(false);
  const [error,        setError]        = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm({ ...VACIO, fecha: fechaHoy(), items: [] });
    setTipoNuevo('');
    setBuscadorKey(k => k + 1);
    setError('');
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function agregarItem() {
    const t = tipoNuevo.trim();
    if (!t) return;
    setForm(f => ({ ...f, items: [...f.items, { id: mkId(), tipo: t }] }));
    setTipoNuevo('');
    setBuscadorKey(k => k + 1);  // remonta el buscador limpio
  }

  function quitarItem(id) {
    setForm(f => ({ ...f, items: f.items.filter(i => i.id !== id) }));
  }

  async function guardar() {
    if (!form.fecha)                   { setError('Ingresa la fecha.'); return; }
    if (form.items.length === 0)       { setError('Agrega al menos un equipo al requerimiento.'); return; }
    if (!form.nombre_responsable.trim()) { setError('Ingresa el nombre del responsable.'); return; }
    setGuardando(true); setError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id ?? null;
      const tiposStr = form.items.map(i => i.tipo).join(', ');
      const { error: err } = await supabase.from('requerimientos').insert({
        tecnico_id:         uid,
        fecha:              form.fecha,
        tipo:               tiposStr,
        items:              form.items.map(i => ({ tipo: i.tipo })),
        nombre_responsable: form.nombre_responsable.trim(),
        codigo_responsable: form.codigo_responsable.trim() || null,
        unidad_negocio:     form.unidad_negocio.trim()     || null,
        nombre_autoriza:    form.nombre_autoriza.trim()    || null,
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
                <Text style={sh.sub}>Registro de solicitud de equipo</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            {/* ── SECCIÓN 1: Fecha + Equipos ── */}
            <Seccion label="SOLICITUD" />

            <CampoFecha label="📅 Fecha de solicitud" value={form.fecha} onChange={set('fecha')} />

            <CampoLabel label="📦 Equipos solicitados" />

            {/* Lista de equipos ya agregados */}
            {form.items.map(item => (
              <View key={item.id} style={s.itemChip}>
                <Text style={s.itemChipTxt}>📦 {item.tipo}</Text>
                <TouchableOpacity
                  onPress={() => quitarItem(item.id)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={s.itemChipDel}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}

            {/* Fila para agregar nuevo equipo */}
            <View style={s.addItemRow}>
              <View style={{ flex: 1 }}>
                <BuscadorTipo key={buscadorKey} valor={tipoNuevo} onChange={setTipoNuevo} />
              </View>
              <TouchableOpacity
                style={[s.addBtn, !tipoNuevo.trim() && s.addBtnDisabled]}
                onPress={agregarItem}
                activeOpacity={0.8}
                disabled={!tipoNuevo.trim()}>
                <Text style={s.addBtnTxt}>＋</Text>
              </TouchableOpacity>
            </View>
            {form.items.length === 0 && (
              <Text style={s.itemsHint}>Selecciona un tipo y toca ＋ para agregar</Text>
            )}

            {/* ── SECCIÓN 2: Responsable ── */}
            <Seccion label="RESPONSABLE" />

            <CampoLabel label="👤 Nombre del responsable" />
            <TextInput
              value={form.nombre_responsable}
              onChangeText={set('nombre_responsable')}
              placeholder="Nombre completo"
              placeholderTextColor="#94A3B8"
              style={s.input}
            />

            <CampoLabel label="🔢 Código" />
            <TextInput
              value={form.codigo_responsable}
              onChangeText={set('codigo_responsable')}
              placeholder="Código del empleado"
              placeholderTextColor="#94A3B8"
              style={s.input}
              keyboardType="numeric"
            />

            <CampoLabel label="🏢 Unidad de negocio" />
            <TextInput
              value={form.unidad_negocio}
              onChangeText={set('unidad_negocio')}
              placeholder="Ej: Administración, Logística..."
              placeholderTextColor="#94A3B8"
              style={s.input}
            />

            {/* ── SECCIÓN 3: Autorización ── */}
            <Seccion label="AUTORIZACIÓN" />

            <CampoLabel label="✅ Nombre de quien autoriza" />
            <TextInput
              value={form.nombre_autoriza}
              onChangeText={set('nombre_autoriza')}
              placeholder="Nombre del autorizante"
              placeholderTextColor="#94A3B8"
              style={s.input}
            />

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

/* ── Modal: ingresar activos fijos (uno por equipo) ─────────────────────────── */
function ModalActivos({ visible, onClose, registro, onGuardado }) {
  const [itemsActivos, setItemsActivos] = useState([]);
  const [numReq,       setNumReq]       = useState('');
  const [guardando,    setGuardando]    = useState(false);
  const [error,        setError]        = useState('');

  useEffect(() => {
    if (!visible || !registro) return;
    // Nuevo formato (items JSONB) o fallback al tipo legacy
    const fuente = registro.items?.length
      ? registro.items
      : [{ tipo: registro.tipo || 'Equipo' }];
    setItemsActivos(fuente.map(i => ({ tipo: i.tipo || '', principal: '', secundario: '' })));
    setNumReq('');
    setError('');
  }, [visible, registro]);

  function setItemField(idx, campo, val) {
    setItemsActivos(arr => arr.map((item, i) => i === idx ? { ...item, [campo]: val } : item));
  }

  async function guardar() {
    setGuardando(true); setError('');
    try {
      const itemsSaved = itemsActivos.map(i => ({
        tipo:              i.tipo,
        codigo_principal:  i.principal.trim()  || null,
        codigo_secundario: i.secundario.trim() || null,
      }));
      // Mantener campos legacy con datos del primer equipo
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
                <Text style={sh.sub}>
                  {registro.nombre_responsable} · {itemsActivos.length} equipo{itemsActivos.length !== 1 ? 's' : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            {/* Resumen del requerimiento */}
            <Seccion label="INFORMACIÓN DEL REQUERIMIENTO" />
            <InfoFila label="📅 Fecha"          valor={fmtFecha(registro.fecha)} />
            <InfoFila label="👤 Responsable"    valor={registro.nombre_responsable} />
            {registro.codigo_responsable ? <InfoFila label="🔢 Código"        valor={registro.codigo_responsable} /> : null}
            {registro.unidad_negocio     ? <InfoFila label="🏢 Unidad"        valor={registro.unidad_negocio} /> : null}
            {registro.nombre_autoriza    ? <InfoFila label="✅ Autoriza"       valor={registro.nombre_autoriza} /> : null}

            {/* Un bloque por cada equipo */}
            <Seccion label="ACTIVOS FIJOS" />
            {itemsActivos.map((item, idx) => {
              const tipo        = item.tipo.toLowerCase();
              const esLaptop    = tipo.includes('laptop');
              const esEscrit    = tipo.includes('escritorio');
              const labelPrinc  = esLaptop  ? '💻 Código activo — Laptop'
                                : esEscrit  ? '🖥 Código activo — Computadora'
                                : '🏷 Código de activo fijo';
              const labelSecund = esLaptop  ? '🎒 Código activo — Mochila'
                                : esEscrit  ? '🖥 Código activo — Monitor'
                                : null;
              return (
                <View key={idx}>
                  <Seccion label={
                    itemsActivos.length > 1
                      ? `EQUIPO ${idx + 1}: ${item.tipo.toUpperCase()}`
                      : item.tipo.toUpperCase()
                  } />
                  <CampoLabel label={labelPrinc} />
                  <TextInput
                    value={item.principal}
                    onChangeText={v => setItemField(idx, 'principal', v)}
                    placeholder="Ej: ACT-0012345"
                    placeholderTextColor="#94A3B8"
                    style={s.input}
                  />
                  {labelSecund && (
                    <>
                      <CampoLabel label={labelSecund} />
                      <TextInput
                        value={item.secundario}
                        onChangeText={v => setItemField(idx, 'secundario', v)}
                        placeholder="Ej: ACT-0067890"
                        placeholderTextColor="#94A3B8"
                        style={s.input}
                      />
                    </>
                  )}
                </View>
              );
            })}

            <Seccion label="NÚMERO DE REQUERIMIENTO" />
            <CampoLabel label="📝 Número de requerimiento" />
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

/* ── Modal: ver detalle de un requerimiento ─────────────────────────────────── */
function ModalVer({ visible, onClose, registro }) {
  if (!registro) return null;
  const completado = registro.estado === 'completado';
  // Soporte para items (nuevo) y tipo legacy (registros anteriores)
  const items = registro.items?.length
    ? registro.items
    : registro.tipo ? [{ tipo: registro.tipo }] : [];
  const tituloResumen = items.map(i => i.tipo).join(', ') || '—';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={[sh.header, { backgroundColor: completado ? '#166534' : ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo} numberOfLines={2}>📋 {tituloResumen}</Text>
                <Text style={sh.sub}>{completado ? '✅ Completado' : '🕐 Pendiente'}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}>

            <Seccion label="SOLICITUD" />
            <InfoFila label="📅 Fecha"    valor={fmtFecha(registro.fecha)} />
            <InfoFila label="📦 Equipos"  valor={
              items.length > 1 ? `${items.length} equipos` : items[0]?.tipo
            } />

            <Seccion label="RESPONSABLE" />
            <InfoFila label="👤 Nombre"         valor={registro.nombre_responsable} />
            <InfoFila label="🔢 Código"         valor={registro.codigo_responsable} />
            <InfoFila label="🏢 Unidad negocio" valor={registro.unidad_negocio} />

            <Seccion label="AUTORIZACIÓN" />
            <InfoFila label="✅ Autoriza" valor={registro.nombre_autoriza} />

            {completado && (
              <>
                {items.map((item, idx) => (
                  <View key={idx}>
                    <Seccion label={
                      items.length > 1
                        ? `EQUIPO ${idx + 1}: ${item.tipo?.toUpperCase()}`
                        : 'ACTIVOS FIJOS'
                    } />
                    {/* Activos del ítem (nuevo formato) */}
                    {item.codigo_principal  && <InfoFila label="🏷 Activo principal"  valor={item.codigo_principal} />}
                    {item.codigo_secundario && <InfoFila label="🏷 Activo secundario" valor={item.codigo_secundario} />}
                    {/* Fallback campos legacy para registros anteriores */}
                    {idx === 0 && !item.codigo_principal  && registro.codigo_activo_principal  &&
                      <InfoFila label="🏷 Activo principal"  valor={registro.codigo_activo_principal} />}
                    {idx === 0 && !item.codigo_secundario && registro.codigo_activo_secundario &&
                      <InfoFila label="🏷 Activo secundario" valor={registro.codigo_activo_secundario} />}
                  </View>
                ))}
                <InfoFila label="📝 N.º requerimiento" valor={registro.numero_requerimiento} />
              </>
            )}

          </ScrollView>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta de requerimiento ────────────────────────────────────────────────── */
function TarjetaReq({ item, onPress }) {
  const completado = item.estado === 'completado';
  const items = item.items?.length ? item.items : null;

  // Texto principal: si hay múltiples, el primero + "y X más"; si hay uno o tipo legacy, ese
  const tipoDisplay = items
    ? items.length === 1
      ? items[0].tipo
      : `${items[0].tipo} y ${items.length - 1} más`
    : (item.tipo || '—');

  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[s.barra, { backgroundColor: completado ? '#22C55E' : '#F59E0B' }]} />
      <View style={s.cuerpo}>
        <View style={s.top}>
          <Text style={[s.tipoTag, { color: ACCENT }]}>
            📋 {items && items.length > 1 ? `${items.length} equipos` : 'Requerimiento'}
          </Text>
          <View style={[s.badge, { backgroundColor: completado ? '#DCFCE7' : '#FEF3C7' }]}>
            <Text style={[s.badgeTxt, { color: completado ? '#166534' : '#92400E' }]}>
              {completado ? '✅ Completado' : '🕐 Pendiente'}
            </Text>
          </View>
        </View>
        <Text style={s.nombreTxt}>{tipoDisplay}</Text>
        {items && items.length > 1 && (
          <Text style={s.itemsList}>{items.map(i => i.tipo).join(' · ')}</Text>
        )}
        <Text style={s.meta}>
          {item.nombre_responsable}{item.unidad_negocio ? ` · ${item.unidad_negocio}` : ''}
        </Text>
        <Text style={s.fecha}>{fmtFecha(item.fecha)}</Text>
        {item.numero_requerimiento ? (
          <Text style={s.numReq}>Req: {item.numero_requerimiento}</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

/* ── Componentes de apoyo ────────────────────────────────────────────────────── */
function Seccion({ label }) {
  return (
    <View style={s.seccion}>
      <View style={s.seccionLinea} />
      <Text style={s.seccionLabel}>{label}</Text>
      <View style={s.seccionLinea} />
    </View>
  );
}
function CampoLabel({ label }) {
  return <Text style={s.label}>{label}</Text>;
}
function CampoFecha({ label, value, onChange }) {
  const [show, setShow] = useState(false);
  const parseDate = (str) => {
    if (!str) return new Date();
    const [y, m, d] = str.split('-').map(Number);
    if (y && m && d) return new Date(y, m - 1, d);
    return new Date();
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
    return [r.tipo, r.nombre_responsable, r.unidad_negocio, r.numero_requerimiento, r.fecha]
      .some(v => (v || '').toLowerCase().includes(q));
  });

  const pendientes  = lista.filter(r => r.estado === 'pendiente').length;
  const completados = lista.filter(r => r.estado === 'completado').length;

  function onGuardadoNuevo() {
    setModalNuevo(false);
    cargar();
  }

  function onGuardadoActivos() {
    setModalActivos(false);
    setReqPendiente(null);
    cargar();
  }

  function abrirTarjeta(item) {
    if (item.estado === 'pendiente') {
      // Pendiente → abrir modal para completar activos y número de requerimiento
      setReqPendiente(item);
      setModalActivos(true);
    } else {
      // Completado → solo ver detalle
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
          placeholder="Buscar por tipo, responsable, fecha..."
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
        onGuardado={onGuardadoNuevo}
      />
      <ModalActivos
        visible={modalActivos}
        onClose={() => { setModalActivos(false); setReqPendiente(null); cargar(); }}
        registro={reqPendiente}
        onGuardado={onGuardadoActivos}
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
  itemsList:     { fontSize: 11, color: '#64748B', marginBottom: 2, fontStyle: 'italic' },
  meta:          { fontSize: 12, color: '#64748B', marginBottom: 2 },
  fecha:         { fontSize: 11, color: '#94A3B8' },
  numReq:        { fontSize: 11, color: ACCENT, fontWeight: '600', marginTop: 4 },

  // Form
  label:         { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  input:         { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },
  dropdown:      { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, marginTop: 4, overflow: 'hidden', zIndex: 100 },
  dropdownItem:  { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  dropdownTxt:   { fontSize: 14, color: '#334155', fontWeight: '500' },

  // Multi-item
  itemChip:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FEF3C7', borderRadius: 10, borderWidth: 1.5, borderColor: '#FDE68A', paddingHorizontal: 12, paddingVertical: 10, marginBottom: 6 },
  itemChipTxt:   { fontSize: 14, color: '#92400E', fontWeight: '600', flex: 1 },
  itemChipDel:   { fontSize: 15, color: '#EF4444', fontWeight: '700', paddingLeft: 8 },
  addItemRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 6 },
  addBtn:        { width: 48, height: 48, borderRadius: 12, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  addBtnDisabled:{ backgroundColor: '#CBD5E1' },
  addBtnTxt:     { color: '#fff', fontSize: 22, fontWeight: '800', lineHeight: 26 },
  itemsHint:     { fontSize: 11, color: '#94A3B8', marginTop: 6, textAlign: 'center' },

  seccion:       { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea:  { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel:  { fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },

  infoFila:      { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  infoLabel:     { width: 130, fontSize: 12, fontWeight: '700', color: '#64748B' },
  infoVal:       { flex: 1, fontSize: 13, color: '#1E293B', fontWeight: '500' },
});

const sh = StyleSheet.create({
  sheet:      { height: '85%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  header:     { paddingTop: 4, paddingBottom: 16, paddingHorizontal: 16 },
  dragArea:   { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:   { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  titleRow:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo:     { color: '#fff', fontSize: 17, fontWeight: '800' },
  sub:        { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  closeBtn:   { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  closeTxt:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  body:       { flex: 1, paddingHorizontal: 16 },
  footer:     { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  btnGuardar: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnDisabled:{ opacity: 0.5 },
  btnGuardarTxt: { color: '#fff', fontSize: 15, fontWeight: '800' },
  errorTxt:   { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
