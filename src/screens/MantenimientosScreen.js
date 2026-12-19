/**
 * MantenimientosScreen.js
 * Registro de mantenimientos por categoría.
 * Tipos: Computadoras, Aires, Ricoh, Canella
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

/* ── Tipos de mantenimiento ──────────────────────────────────────────────────── */
const TIPOS_MANT = [
  { key: 'Computadoras', emoji: '💻', color: '#1D4ED8', bg: '#EFF6FF', borde: '#BFDBFE', desc: 'Laptops, desktops, monitores y periféricos' },
  { key: 'Aires',        emoji: '❄️',  color: '#0891B2', bg: '#ECFEFF', borde: '#A5F3FC', desc: 'Aire acondicionado y sistemas de climatización' },
  { key: 'UPS',          emoji: '🔋', color: '#059669', bg: '#ECFDF5', borde: '#A7F3D0', desc: 'Sistemas de alimentación ininterrumpida' },
  { key: 'Impresoras',   emoji: '🖨️', color: '#7C3AED', bg: '#F5F3FF', borde: '#DDD6FE', desc: 'Ricoh · Canella · Xerox', tieneSubtipos: true },
];

const SUB_IMPRESORAS = [
  { key: 'Ricoh',  emoji: '🖨️', color: '#7C3AED', bg: '#F5F3FF', borde: '#DDD6FE', desc: 'Impresoras y equipos multifunción Ricoh' },
  { key: 'Canella', emoji: '🖨️', color: '#EA580C', bg: '#FFF7ED', borde: '#FED7AA', desc: 'Impresoras y equipos Canella' },
  { key: 'Xerox',   emoji: '🖨️', color: '#0369A1', bg: '#E0F2FE', borde: '#BAE6FD', desc: 'Impresoras y equipos Xerox' },
];

const ESTADOS_MANT = ['Pendiente', 'En proceso', 'Completado'];

const COLOR_ESTADO = {
  'Pendiente':  { bg: '#FEF3C7', txt: '#92400E', borde: '#FDE68A' },
  'En proceso': { bg: '#DBEAFE', txt: '#1D4ED8', borde: '#BFDBFE' },
  'Completado': { bg: '#D1FAE5', txt: '#065F46', borde: '#A7F3D0' },
};

function tipoInfo(key) {
  return TIPOS_MANT.find(t => t.key === key)
    || SUB_IMPRESORAS.find(t => t.key === key)
    || TIPOS_MANT[0];
}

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

/* ── Modal: selector de tipo ─────────────────────────────────────────────────── */
function ModalSelectorTipo({ visible, onClose, onSeleccionar }) {
  const [enImpresoras, setEnImpresoras] = useState(false);

  useEffect(() => { if (!visible) setEnImpresoras(false); }, [visible]);

  const lista = enImpresoras ? SUB_IMPRESORAS : TIPOS_MANT;

  function presionar(t) {
    if (t.tieneSubtipos) { setEnImpresoras(true); return; }
    onSeleccionar(t.key);
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={st.sheet}>
          {/* Header */}
          <View style={st.sheetHeader}>
            <View style={st.dragArea}><View style={st.dragPill} /></View>
            <View style={st.titleRow}>
              {enImpresoras && (
                <TouchableOpacity onPress={() => setEnImpresoras(false)} style={[st.closeBtn, { marginRight: 10 }]}>
                  <Text style={st.closeTxt}>‹</Text>
                </TouchableOpacity>
              )}
              <View style={{ flex: 1 }}>
                <Text style={st.sheetTitulo}>
                  {enImpresoras ? 'Impresoras' : 'Nuevo Mantenimiento'}
                </Text>
                <Text style={st.sheetSub}>
                  {enImpresoras ? 'Selecciona la marca' : 'Selecciona el tipo de mantenimiento'}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={st.closeBtn}>
                <Text style={st.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Opciones */}
          <View style={{ padding: 16, gap: 10, paddingBottom: 24 }}>
            {lista.map(t => (
              <TouchableOpacity
                key={t.key}
                style={[st.tipoCard, { backgroundColor: t.bg, borderColor: t.borde }]}
                onPress={() => presionar(t)}
                activeOpacity={0.8}>
                <View style={[st.tipoIcoWrap, { backgroundColor: t.borde }]}>
                  <Text style={st.tipoEmoji}>{t.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.tipoLabel, { color: t.color }]}>{t.key}</Text>
                  <Text style={st.tipoDesc}>{t.desc}</Text>
                </View>
                <Text style={st.tipoArrow}>{t.tieneSubtipos ? '›' : '›'}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: formulario de mantenimiento ──────────────────────────────────────── */
const VACIO_FORM = {
  fecha: '', equipos: [], ups_sel: {}, tecnico_asignado: '',
  descripcion: '', estado: 'Pendiente', observaciones: '',
};

/* ups_sel = { [ups_id]: "observacion del UPS" | "" } */
function MultiSelectorUps({ upsSel, listaUps, onToggle, onObs, color }) {
  return (
    <View style={fs.multiSelectWrap}>
      {listaUps.length === 0 ? (
        <Text style={fs.dropEmpty}>No hay UPS registrados en inventario</Text>
      ) : listaUps.map(u => {
        const sel = u.id in upsSel;
        return (
          <View key={u.id} style={[fs.multiUpsItem, sel && fs.multiSelectItemActive]}>
            <TouchableOpacity style={fs.multiUpsRow} onPress={() => onToggle(u.id)} activeOpacity={0.7}>
              <View style={[fs.multiCheckbox, sel && { backgroundColor: color, borderColor: color }]}>
                {sel && <Text style={fs.multiCheckmark}>✓</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[fs.dropTxt, sel && { color }]}>🔋 {u.nombre}</Text>
                {u.serie ? <Text style={fs.dropSub}>Serie: {u.serie}</Text> : null}
              </View>
            </TouchableOpacity>
            {sel && (
              <TextInput
                value={upsSel[u.id]}
                onChangeText={v => onObs(u.id, v)}
                placeholder="Observación de este UPS (opcional)..."
                placeholderTextColor="#94A3B8"
                style={fs.upsObsInput}
                multiline
                textAlignVertical="top"
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

function MultiEquipos({ equipos, onAdd, onRemove, color }) {
  const [texto, setTexto] = useState('');
  function agregar() {
    const val = texto.trim().toUpperCase();
    if (!val) return;
    onAdd(val);
    setTexto('');
  }
  return (
    <View>
      {equipos.length > 0 && (
        <View style={fs.multiChipRow}>
          {equipos.map((e, i) => (
            <View key={i} style={[fs.multiChip, { borderColor: color }]}>
              <Text style={[fs.multiChipTxt, { color }]}>{e}</Text>
              <TouchableOpacity onPress={() => onRemove(i)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                <Text style={[fs.multiChipX, { color }]}>×</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
      <View style={fs.multiInputRow}>
        <TextInput value={texto} onChangeText={setTexto}
          placeholder="Agregar equipo..." placeholderTextColor="#94A3B8"
          style={[fs.input, { flex: 1, marginBottom: 0 }]}
          autoCapitalize="characters" returnKeyType="done"
          onSubmitEditing={agregar} />
        <TouchableOpacity style={[fs.multiAddBtn, { backgroundColor: color }]} onPress={agregar} activeOpacity={0.8}>
          <Text style={fs.multiAddTxt}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ModalForm({ visible, onClose, tipoKey, registro, onGuardado }) {
  const [form,     setForm]    = useState({ ...VACIO_FORM });
  const [guardando, setG]      = useState(false);
  const [error,    setError]   = useState('');
  const [listaUps, setListaUps] = useState([]);

  const esNuevo = !registro?.id;
  const tipo    = tipoInfo(tipoKey || registro?.tipo || 'Computadoras');
  const esUps   = tipo.key === 'UPS';

  useEffect(() => {
    if (!visible) return;
    if (registro) {
      setForm({
        ...VACIO_FORM, ...registro,
        ups_sel: registro.ups_id ? { [registro.ups_id]: registro.observaciones || '' } : {},
        equipos: registro.equipos || [],
      });
    } else {
      setForm({ ...VACIO_FORM, fecha: fechaHoy() });
    }
    setError('');
  }, [visible, registro]);

  useEffect(() => {
    if (!visible || !esUps) return;
    supabase.from('ups').select('id, nombre, serie').order('nombre').then(({ data }) => {
      setListaUps(data || []);
    });
  }, [visible, esUps]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function toggleUps(id) {
    setForm(f => {
      const sel = { ...f.ups_sel };
      if (id in sel) delete sel[id];
      else sel[id] = '';
      return { ...f, ups_sel: sel };
    });
  }

  function setUpsObs(id, obs) {
    setForm(f => ({ ...f, ups_sel: { ...f.ups_sel, [id]: obs } }));
  }

  async function guardar() {
    const upsEntries = Object.entries(form.ups_sel);
    if (esUps && upsEntries.length === 0) { setError('Selecciona al menos un UPS.'); return; }
    if (!esUps && !form.descripcion.trim()) { setError('La descripción es obligatoria.'); return; }
    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (esUps) {
        /* Un registro por UPS seleccionado */
        for (const [upsId, obs] of upsEntries) {
          const ups = listaUps.find(u => u.id === upsId);
          const fila = {
            tecnico_id:       session?.user?.id ?? null,
            fecha:            form.fecha            || null,
            tipo:             'UPS',
            ups_id:           upsId,
            equipo:           ups?.nombre           || null,
            descripcion:      null,
            tecnico_asignado: form.tecnico_asignado.trim() || null,
            estado:           form.estado,
            observaciones:    obs.trim()            || null,
          };
          const { error: err } = await supabase.from('mantenimientos').insert(fila);
          if (err) throw err;
        }
      } else {
        const fila = {
          tecnico_id:       session?.user?.id ?? null,
          fecha:            form.fecha                            || null,
          tipo:             tipo.key,
          equipos:          form.equipos,
          equipo:           form.equipos.join(' · ')             || null,
          descripcion:      form.descripcion.trim()              || null,
          tecnico_asignado: form.tecnico_asignado.trim()         || null,
          estado:           form.estado,
          observaciones:    form.observaciones.trim()            || null,
        };
        const { error: err } = esNuevo
          ? await supabase.from('mantenimientos').insert(fila)
          : await supabase.from('mantenimientos').update(fila).eq('id', registro.id);
        if (err) throw err;
      }
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setG(false); }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          {/* Header */}
          <View style={[sh.header, { backgroundColor: tipo.color }]}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>
                  {tipo.emoji}  {esNuevo ? `Nuevo — ${tipo.key}` : `Editar — ${tipo.key}`}
                </Text>
                <Text style={sh.sub}>Registro de mantenimiento técnico</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            {/* INFORMACIÓN GENERAL */}
            <Seccion label="INFORMACIÓN GENERAL" />

            <CampoFecha label="📅 Fecha" value={form.fecha} onChange={set('fecha')} />

            {esUps ? (
              <>
                <CampoLabel label={`🔋 UPS${Object.keys(form.ups_sel).length > 0 ? ` (${Object.keys(form.ups_sel).length} seleccionados)` : ' *'}`} />
                <MultiSelectorUps
                  upsSel={form.ups_sel} listaUps={listaUps}
                  onToggle={toggleUps} onObs={setUpsObs} color={tipo.color}
                />
              </>
            ) : (
              <>
                <CampoLabel label="🔧 Equipos" />
                <MultiEquipos
                  equipos={form.equipos}
                  onAdd={e => setForm(f => ({ ...f, equipos: [...f.equipos, e] }))}
                  onRemove={i => setForm(f => ({ ...f, equipos: f.equipos.filter((_, j) => j !== i) }))}
                  color={tipo.color}
                />

                <CampoLabel label="👤 Técnico responsable" />
                <TextInput value={form.tecnico_asignado} onChangeText={set('tecnico_asignado')}
                  placeholder="Nombre del técnico" placeholderTextColor="#94A3B8"
                  style={fs.input} autoCapitalize="characters" />
              </>
            )}

            {/* DETALLE */}
            <Seccion label="DETALLE" />

            {!esUps && (
              <>
                <CampoLabel label="📝 Descripción del trabajo *" />
                <TextInput value={form.descripcion} onChangeText={set('descripcion')}
                  placeholder="Describe el trabajo realizado o a realizar..."
                  placeholderTextColor="#94A3B8"
                  style={[fs.input, fs.textarea]}
                  multiline numberOfLines={3} textAlignVertical="top" />
              </>
            )}

            <CampoLabel label="📊 Estado" />
            <View style={fs.chipRow}>
              {ESTADOS_MANT.map(e => {
                const activo = form.estado === e;
                return (
                  <TouchableOpacity key={e}
                    style={[fs.chip, activo && { backgroundColor: tipo.color, borderColor: tipo.color }]}
                    onPress={() => set('estado')(e)} activeOpacity={0.7}>
                    <Text style={[fs.chipTxt, activo && { color: '#fff' }]}>{e}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {!esUps && (
              <>
                <CampoLabel label="📎 Observaciones" />
                <TextInput value={form.observaciones} onChangeText={set('observaciones')}
                  placeholder="Repuestos, notas adicionales..."
                  placeholderTextColor="#94A3B8"
                  style={[fs.input, fs.textarea]}
                  multiline numberOfLines={3} textAlignVertical="top" />
              </>
            )}

          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: tipo.color }, guardando && sh.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnGuardarTxt}>
                    {esNuevo ? `${tipo.emoji}  Registrar mantenimiento` : '💾  Guardar cambios'}
                  </Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta de mantenimiento ────────────────────────────────────────────────── */
function TarjetaMant({ item, onPress }) {
  const tipo = tipoInfo(item.tipo);
  const est  = COLOR_ESTADO[item.estado] || { bg: '#F1F5F9', txt: '#64748B', borde: '#CBD5E1' };

  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View style={[s.barra, { backgroundColor: tipo.color }]} />
      <View style={s.cuerpo}>
        {/* Top row: tipo + estado */}
        <View style={s.top}>
          <View style={[s.tipoChip, { backgroundColor: tipo.bg, borderColor: tipo.borde }]}>
            <Text style={s.tipoEmoji}>{tipo.emoji}</Text>
            <Text style={[s.tipoLabel, { color: tipo.color }]}>{tipo.key}</Text>
          </View>
          <View style={[s.estadoBadge, { backgroundColor: est.bg, borderColor: est.borde }]}>
            <Text style={[s.estadoTxt, { color: est.txt }]}>{item.estado}</Text>
          </View>
        </View>

        {/* Descripción */}
        <Text style={s.desc} numberOfLines={2}>{item.descripcion || '—'}</Text>

        {/* Meta */}
        {item.equipo           ? <Text style={s.meta}>🔧 {item.equipo}</Text>           : null}
        {item.tecnico_asignado ? <Text style={s.meta}>👤 {item.tecnico_asignado}</Text> : null}

        {/* Fecha */}
        <Text style={s.fecha}>{fmtFecha(item.fecha)}</Text>
      </View>
    </TouchableOpacity>
  );
}

/* ── Componentes de apoyo ────────────────────────────────────────────────────── */
function Seccion({ label }) {
  return (
    <View style={fs.seccion}>
      <View style={fs.seccionLinea} />
      <Text style={fs.seccionLabel}>{label}</Text>
      <View style={fs.seccionLinea} />
    </View>
  );
}
function CampoLabel({ label }) {
  return <Text style={fs.campoLabel}>{label}</Text>;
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
        style={[fs.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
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

/* ── PANTALLA PRINCIPAL ──────────────────────────────────────────────────────── */
export default function MantenimientosScreen({ onMenuPress }) {
  const [lista,         setLista]         = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [busqueda,      setBusqueda]      = useState('');
  const [modalSelector, setModalSelector] = useState(false);
  const [modalForm,     setModalForm]     = useState(false);
  const [tipoSelec,     setTipoSelec]     = useState('');
  const [registroEdit,  setRegistroEdit]  = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('mantenimientos')
      .select('*').order('created_at', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = lista.filter(r => {
    const q = busqueda.toLowerCase();
    return !q || [r.descripcion, r.equipo, r.tecnico_asignado, r.tipo]
      .some(v => (v || '').toLowerCase().includes(q));
  });

  function abrirNuevo(tipo) {
    setTipoSelec(tipo);
    setRegistroEdit(null);
    setModalSelector(false);
    setModalForm(true);
  }

  function abrirEditar(item) {
    setTipoSelec(item.tipo);
    setRegistroEdit(item);
    setModalForm(true);
  }

  // KPIs
  const total       = lista.length;
  const pendientes  = lista.filter(r => r.estado === 'Pendiente').length;
  const completados = lista.filter(r => r.estado === 'Completado').length;

  return (
    <SafeAreaView style={s.screen} edges={['top','bottom']}>

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Mantenimientos</Text>
        <TouchableOpacity onPress={() => setModalSelector(true)} style={s.fabBtn} activeOpacity={0.85}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* KPIs */}
      <View style={s.kpiRow}>
        <View style={[s.kpi, { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' }]}>
          <Text style={[s.kpiNum, { color: '#334155' }]}>{total}</Text>
          <Text style={s.kpiLabel}>Total</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
          <Text style={[s.kpiNum, { color: '#92400E' }]}>{pendientes}</Text>
          <Text style={s.kpiLabel}>Pendientes</Text>
        </View>
        <View style={[s.kpi, { backgroundColor: '#D1FAE5', borderColor: '#A7F3D0' }]}>
          <Text style={[s.kpiNum, { color: '#065F46' }]}>{completados}</Text>
          <Text style={s.kpiLabel}>Completados</Text>
        </View>
      </View>

      {/* Buscador */}
      <View style={s.searchWrap}>
        <Text style={{ fontSize: 15 }}>🔍</Text>
        <TextInput
          value={busqueda} onChangeText={setBusqueda}
          placeholder="Buscar por equipo, descripción, técnico..."
          placeholderTextColor="#94A3B8" style={s.searchInput}
        />
        {busqueda ? (
          <TouchableOpacity onPress={() => setBusqueda('')}>
            <Text style={{ color: '#94A3B8', fontSize: 15 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Lista */}
      {cargando ? (
        <View style={s.centrado}>
          <ActivityIndicator size="large" color="#0B1020" />
        </View>
      ) : filtrados.length === 0 ? (
        <View style={s.centrado}>
          <Text style={{ fontSize: 44, marginBottom: 12 }}>🔧</Text>
          <Text style={s.emptyTxt}>Sin mantenimientos</Text>
          <Text style={s.emptySub}>
            {busqueda ? 'Prueba con otra búsqueda' : 'Toca ＋ para registrar uno'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <TarjetaMant item={item} onPress={abrirEditar} />}
          contentContainerStyle={{ padding: 14, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Modales */}
      <ModalSelectorTipo
        visible={modalSelector}
        onClose={() => setModalSelector(false)}
        onSeleccionar={abrirNuevo}
      />
      <ModalForm
        visible={modalForm}
        onClose={() => { setModalForm(false); setRegistroEdit(null); }}
        tipoKey={tipoSelec}
        registro={registroEdit}
        onGuardado={() => { setModalForm(false); setRegistroEdit(null); cargar(); }}
      />

    </SafeAreaView>
  );
}

/* ── Estilos pantalla ────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:       { flex: 1, backgroundColor: '#F8FAFC' },
  header:       { backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  menuBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center', marginHorizontal: 8 },
  fabBtn:       { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },

  kpiRow:    { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:       { flex: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 10, alignItems: 'center' },
  kpiNum:    { fontSize: 22, fontWeight: '900' },
  kpiLabel:  { fontSize: 10, color: '#64748B', marginTop: 2, fontWeight: '600' },

  searchWrap:  { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginBottom: 4 },
  searchInput: { flex: 1, fontSize: 14, color: '#1E293B' },

  centrado:  { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt:  { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub:  { fontSize: 13, color: '#94A3B8', marginTop: 4, textAlign: 'center' },

  // Tarjeta
  tarjeta:     { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6 },
  barra:       { width: 4 },
  cuerpo:      { flex: 1, padding: 13 },
  top:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 },
  tipoChip:    { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 4 },
  tipoEmoji:   { fontSize: 13 },
  tipoLabel:   { fontSize: 11, fontWeight: '800' },
  estadoBadge: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 4 },
  estadoTxt:   { fontSize: 10, fontWeight: '700' },
  desc:        { fontSize: 14, fontWeight: '700', color: '#1E293B', marginBottom: 5, lineHeight: 20 },
  meta:        { fontSize: 12, color: '#64748B', marginBottom: 2 },
  fecha:       { fontSize: 11, color: '#94A3B8', marginTop: 5 },
});

/* ── Estilos selector de tipo (mismo patrón que Incidencias) ─────────────────── */
const st = StyleSheet.create({
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  sheetHeader: {
    backgroundColor: '#0B1020',
    paddingHorizontal: 20, paddingTop: 0, paddingBottom: 16,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  dragArea:    { alignItems: 'center', paddingTop: 10, marginBottom: 8 },
  dragPill:    { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  titleRow:    { flexDirection: 'row', alignItems: 'center' },
  sheetTitulo: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  sheetSub:    { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 2 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  closeTxt:   { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  tipoCard: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 16, padding: 16, gap: 14, borderWidth: 1.5,
  },
  tipoIcoWrap: {
    width: 52, height: 52, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  tipoEmoji: { fontSize: 26 },
  tipoLabel: { fontSize: 15, fontWeight: '800' },
  tipoDesc:  { fontSize: 12, color: '#64748B', marginTop: 2 },
  tipoArrow: { color: '#94A3B8', fontSize: 22, fontWeight: '300' },
});

/* ── Estilos hoja formulario ─────────────────────────────────────────────────── */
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

/* ── Estilos campos formulario ───────────────────────────────────────────────── */
const fs = StyleSheet.create({
  input:       { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1E293B' },
  textarea:    { minHeight: 80, textAlignVertical: 'top' },
  campoLabel:  { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 14, marginBottom: 6 },
  chipRow:     { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  chip:        { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  chipTxt:     { fontSize: 13, fontWeight: '700', color: '#475569' },
  seccion:     { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 },
  seccionLinea:{ flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel:{ fontSize: 10, fontWeight: '800', color: '#94A3B8', marginHorizontal: 10, letterSpacing: 1 },
  dropdown:    { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, marginTop: 4, overflow: 'hidden' },
  dropItem:    { paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  dropTxt:     { fontSize: 14, color: '#1E293B', fontWeight: '600' },
  dropSub:     { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  dropEmpty:   { padding: 14, fontSize: 13, color: '#94A3B8', textAlign: 'center' },
  multiSelectWrap:       { borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, overflow: 'hidden' },
  multiSelectItem:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 12 },
  multiSelectItemActive: { backgroundColor: '#ECFDF5' },
  multiUpsItem:          { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  multiUpsRow:           { flexDirection: 'row', alignItems: 'center', gap: 12 },
  upsObsInput:           { marginTop: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, color: '#1E293B', minHeight: 56 },
  multiCheckbox:         { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  multiCheckboxActive:   { backgroundColor: '#059669', borderColor: '#059669' },
  multiCheckmark:        { color: '#fff', fontSize: 13, fontWeight: '800' },
  multiChipRow:          { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  multiChip:             { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, borderWidth: 1.5, backgroundColor: '#F8FAFC', gap: 4 },
  multiChipTxt:          { fontSize: 13, fontWeight: '600' },
  multiChipX:            { fontSize: 17, fontWeight: '700', lineHeight: 20 },
  multiInputRow:         { flexDirection: 'row', gap: 8, alignItems: 'center' },
  multiAddBtn:           { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  multiAddTxt:           { color: '#fff', fontSize: 24, fontWeight: '700', lineHeight: 30 },
});
