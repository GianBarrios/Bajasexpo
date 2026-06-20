/**
 * RequerimientoScreen.js
 * Registro de requerimientos de equipos.
 * Flujo: formulario → guardar (abierto) → ingresar código(s) de activo fijo + número de requerimiento
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Modal, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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

/* ── Buscador de tipo con autocompletar ──────────────────────────────────────── */
function BuscadorTipo({ valor, onChange }) {
  const [texto,    setTexto]    = useState(valor || '');
  const [abierto,  setAbierto]  = useState(false);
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
  fecha: '', tipo: '',
  nombre_responsable: '', codigo_responsable: '', unidad_negocio: '',
  nombre_autoriza: '',
};

function ModalNuevo({ visible, onClose, onGuardado }) {
  const [form,      setForm]      = useState({ ...VACIO });
  const [guardando, setGuardando] = useState(false);
  const [error,     setError]     = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm({ ...VACIO, fecha: fechaHoy() });
    setError('');
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.fecha)               { setError('Ingresa la fecha.'); return; }
    if (!form.tipo.trim())         { setError('Selecciona el tipo de requerimiento.'); return; }
    if (!form.nombre_responsable.trim()) { setError('Ingresa el nombre del responsable.'); return; }
    setGuardando(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { data, error: err } = await supabase.from('requerimientos').insert({
        tecnico_id:           session?.user?.id ?? null,
        fecha:                form.fecha,
        tipo:                 form.tipo.trim(),
        nombre_responsable:   form.nombre_responsable.trim(),
        codigo_responsable:   form.codigo_responsable.trim() || null,
        unidad_negocio:       form.unidad_negocio.trim()     || null,
        nombre_autoriza:      form.nombre_autoriza.trim()    || null,
        estado:               'pendiente',
      }).select().single();
      if (err) throw err;
      onGuardado(data); // pasa el registro recién creado para pedir activos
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

            {/* ── SECCIÓN 1: Fecha + Tipo ── */}
            <Seccion label="SOLICITUD" />

            <CampoLabel label="📅 Fecha de solicitud" />
            <TextInput
              value={form.fecha}
              onChangeText={set('fecha')}
              placeholder="AAAA-MM-DD"
              placeholderTextColor="#94A3B8"
              style={s.input}
              keyboardType="numeric"
            />

            <CampoLabel label="🖥 Tipo de requerimiento" />
            <BuscadorTipo valor={form.tipo} onChange={set('tipo')} />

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

/* ── Modal: ingresar activos fijos ───────────────────────────────────────────── */
function ModalActivos({ visible, onClose, registro, onGuardado }) {
  const tipo = registro?.tipo?.toLowerCase() || '';
  const esLaptop     = tipo.includes('laptop');
  const esEscritorio = tipo.includes('escritorio');

  const [activos,    setActivos]    = useState({ principal: '', secundario: '', num_req: '' });
  const [guardando,  setGuardando]  = useState(false);
  const [error,      setError]      = useState('');

  useEffect(() => {
    if (!visible) return;
    setActivos({ principal: '', secundario: '', num_req: '' });
    setError('');
  }, [visible]);

  const set = campo => val => setActivos(a => ({ ...a, [campo]: val }));

  const labelPrincipal   = esLaptop     ? '💻 Código activo — Laptop'
                         : esEscritorio ? '🖥 Código activo — Computadora'
                         : '🏷 Código de activo fijo';
  const labelSecundario  = esLaptop     ? '🎒 Código activo — Mochila'
                         : esEscritorio ? '🖥 Código activo — Monitor'
                         : null;

  async function guardar() {
    setGuardando(true); setError('');
    try {
      const updates = {
        codigo_activo_principal: activos.principal.trim()  || null,
        codigo_activo_secundario: activos.secundario.trim() || null,
        numero_requerimiento:    activos.num_req.trim()    || null,
        estado:                  'completado',
      };
      const { error: err } = await supabase.from('requerimientos')
        .update(updates).eq('id', registro.id);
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
                <Text style={sh.sub}>{registro.tipo} · {registro.nombre_responsable}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            <Seccion label="CÓDIGOS DE ACTIVO FIJO" />

            <CampoLabel label={labelPrincipal} />
            <TextInput
              value={activos.principal}
              onChangeText={set('principal')}
              placeholder="Ej: ACT-0012345"
              placeholderTextColor="#94A3B8"
              style={s.input}
            />

            {labelSecundario && (
              <>
                <CampoLabel label={labelSecundario} />
                <TextInput
                  value={activos.secundario}
                  onChangeText={set('secundario')}
                  placeholder="Ej: ACT-0067890"
                  placeholderTextColor="#94A3B8"
                  style={s.input}
                />
              </>
            )}

            <Seccion label="NÚMERO DE REQUERIMIENTO" />

            <CampoLabel label="📝 Número de requerimiento" />
            <TextInput
              value={activos.num_req}
              onChangeText={set('num_req')}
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

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={[sh.header, { backgroundColor: completado ? '#166534' : ACCENT }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>📋 {registro.tipo}</Text>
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
            <InfoFila label="📅 Fecha" valor={fmtFecha(registro.fecha)} />
            <InfoFila label="🖥 Tipo"  valor={registro.tipo} />

            <Seccion label="RESPONSABLE" />
            <InfoFila label="👤 Nombre"          valor={registro.nombre_responsable} />
            <InfoFila label="🔢 Código"          valor={registro.codigo_responsable} />
            <InfoFila label="🏢 Unidad negocio"  valor={registro.unidad_negocio} />

            <Seccion label="AUTORIZACIÓN" />
            <InfoFila label="✅ Autoriza" valor={registro.nombre_autoriza} />

            {completado && (
              <>
                <Seccion label="ACTIVOS FIJOS" />
                <InfoFila label="🏷 Activo principal"  valor={registro.codigo_activo_principal} />
                <InfoFila label="🏷 Activo secundario" valor={registro.codigo_activo_secundario} />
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
  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[s.barra, { backgroundColor: completado ? '#22C55E' : '#F59E0B' }]} />
      <View style={s.cuerpo}>
        <View style={s.top}>
          <Text style={[s.tipo, { color: ACCENT }]}>📋 Requerimiento</Text>
          <View style={[s.badge, { backgroundColor: completado ? '#DCFCE7' : '#FEF3C7' }]}>
            <Text style={[s.badgeTxt, { color: completado ? '#166534' : '#92400E' }]}>
              {completado ? '✅ Completado' : '🕐 Pendiente'}
            </Text>
          </View>
        </View>
        <Text style={s.nombreTxt}>{item.tipo}</Text>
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
  const [lista,          setLista]          = useState([]);
  const [cargando,       setCargando]       = useState(true);
  const [busqueda,       setBusqueda]       = useState('');
  const [modalNuevo,     setModalNuevo]     = useState(false);
  const [modalActivos,   setModalActivos]   = useState(false);
  const [modalVer,       setModalVer]       = useState(false);
  const [seleccion,      setSeleccion]      = useState(null);
  const [reqPendiente,   setReqPendiente]   = useState(null); // recién creado, esperando activos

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

  const pendientes   = lista.filter(r => r.estado === 'pendiente').length;
  const completados  = lista.filter(r => r.estado === 'completado').length;

  function onGuardadoNuevo(registro) {
    setModalNuevo(false);
    setReqPendiente(registro);
    setModalActivos(true);
    cargar();
  }

  function onGuardadoActivos() {
    setModalActivos(false);
    setReqPendiente(null);
    cargar();
  }

  function abrirVer(item) {
    setSeleccion(item);
    setModalVer(true);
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
          renderItem={({ item }) => <TarjetaReq item={item} onPress={abrirVer} />}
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
  screen:      { flex: 1, backgroundColor: '#F8FAFC' },
  header:      { backgroundColor: '#0d2818', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn:     { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitulo:{ flex: 1, color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center', marginHorizontal: 8 },
  fabBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },

  kpiRow:      { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:         { flex: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 10, alignItems: 'center' },
  kpiNum:      { fontSize: 22, fontWeight: '900' },
  kpiLabel:    { fontSize: 10, color: '#64748B', marginTop: 2, fontWeight: '600' },

  searchWrap:  { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginBottom: 4 },
  searchIco:   { fontSize: 16 },
  searchInput: { flex: 1, fontSize: 14, color: '#1E293B' },

  centrado:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt:    { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub:    { fontSize: 13, color: '#94A3B8', marginTop: 4 },

  tarjeta:     { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10, overflow: 'hidden', elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
  barra:       { height: 4 },
  cuerpo:      { padding: 14 },
  top:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  tipo:        { fontSize: 11, fontWeight: '700' },
  badge:       { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  badgeTxt:    { fontSize: 10, fontWeight: '700' },
  nombreTxt:   { fontSize: 15, fontWeight: '800', color: '#1E293B', marginBottom: 2 },
  meta:        { fontSize: 12, color: '#64748B', marginBottom: 2 },
  fecha:       { fontSize: 11, color: '#94A3B8' },
  numReq:      { fontSize: 11, color: ACCENT, fontWeight: '600', marginTop: 4 },

  // Form
  label:       { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  input:       { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },
  dropdown:    { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, marginTop: 4, overflow: 'hidden', zIndex: 100 },
  dropdownItem:{ paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  dropdownTxt: { fontSize: 14, color: '#334155', fontWeight: '500' },

  seccion:      { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },

  infoFila:  { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  infoLabel: { width: 130, fontSize: 12, fontWeight: '700', color: '#64748B' },
  infoVal:   { flex: 1, fontSize: 13, color: '#1E293B', fontWeight: '500' },
});

const sh = StyleSheet.create({
  sheet:      { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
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
