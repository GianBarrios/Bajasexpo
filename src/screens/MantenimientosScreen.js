/**
 * MantenimientosScreen.js
 * Registro de mantenimientos por categoría.
 * Tipos: Computadoras, Aires, Ricoh, Canella
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Platform,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { CampoLabel, Ficha, Seccion } from '../components/ui';
import MatrizMantenimientos from '../components/MatrizMantenimientos';
import { UI, C } from '../theme';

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
                style={st.tipoCard}
                onPress={() => presionar(t)}
                activeOpacity={0.8}>
                <View style={[st.tipoIcoWrap, { backgroundColor: t.bg }]}>
                  <Text style={[st.tipoEmoji, { color: t.color }]}>{t.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.tipoLabel}>{t.key}</Text>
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

async function insertar(fila) {
  const { error } = await supabase.from('mantenimientos').insert(fila);
  if (error) throw error;
}

async function actualizar(id, fila) {
  const { data, error } = await supabase.from('mantenimientos').update(fila).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('No se guardó: el registro ya no existe o no tienes permiso para editarlo.');
}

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
        // Los registros hechos en la web traen un solo equipo, sin lista
        equipos: registro.equipos?.length ? registro.equipos : (registro.equipo ? [registro.equipo] : []),
        descripcion: registro.descripcion || '', observaciones: registro.observaciones || '',
        tecnico_asignado: registro.tecnico_asignado || '', estado: registro.estado || '',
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
    if (!esUps && !form.descripcion.trim() && (esNuevo || registro.descripcion)) { setError('La descripción es obligatoria.'); return; }
    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (esUps) {
        /* Un registro por UPS seleccionado */
        /* Al editar, el registro se actualiza; solo los UPS añadidos crean registros nuevos */
        const propio = esNuevo ? null : (registro.ups_id in form.ups_sel ? registro.ups_id : upsEntries[0][0]);
        for (const [upsId, obs] of [...upsEntries].sort(([a], [b]) => (b === propio) - (a === propio))) {
          const ups = listaUps.find(u => u.id === upsId);
          const fila = {
            tecnico_id:       session?.user?.id ?? null,
            fecha:            form.fecha            || null,
            tipo:             'UPS',
            ups_id:           upsId,
            equipo:           ups?.nombre || (upsId === registro?.ups_id ? registro.equipo : null) || null,
            tecnico_asignado: form.tecnico_asignado.trim() || null,
            estado:           form.estado || null,
            observaciones:    obs.trim()            || null,
          };
          if (upsId === propio) await actualizar(registro.id, fila);
          else await insertar({ ...fila, descripcion: null });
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
          estado:           form.estado || null,
          observaciones:    form.observaciones.trim()            || null,
        };
        if (esNuevo) await insertar(fila);
        else {
          // Si se cambió el equipo, deja de estar enlazado al anterior del inventario
          const antes = registro.equipos?.length ? registro.equipos.join(' · ') : (registro.equipo || null);
          if (fila.equipo !== antes) ['ac_id', 'impresora_id'].forEach(k => { if (registro[k]) fila[k] = null; });
          await actualizar(registro.id, fila);
        }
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
          <View style={sh.header}>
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
                  onToggle={toggleUps} onObs={setUpsObs} color={C.primary}
                />
              </>
            ) : (
              <>
                <CampoLabel label="🔧 Equipos" />
                <MultiEquipos
                  equipos={form.equipos}
                  onAdd={e => setForm(f => ({ ...f, equipos: [...f.equipos, e] }))}
                  onRemove={i => setForm(f => ({ ...f, equipos: f.equipos.filter((_, j) => j !== i) }))}
                  color={C.primary}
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
                    style={[fs.chip, activo && { backgroundColor: C.primary, borderColor: C.primary }]}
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
              style={[sh.btnGuardar, guardando && sh.btnDisabled]}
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
  return (
    <Ficha modulo="mantenimientos" icono={ICONO_TIPO[item.tipo]} onPress={() => onPress(item)}
      id={tipoInfo(item.tipo).key.toUpperCase()} estado={item.estado}
      titulo={item.descripcion}
      datos={[['Equipo', item.equipo], ['Técnico', item.tecnico_asignado]]}
      fecha={fmtFecha(item.fecha)} />
  );
}

const ICONO_TIPO = {
  Computadoras: 'laptop-outline', Aires: 'snow-outline', UPS: 'battery-charging-outline',
  Ricoh: 'print-outline', Canella: 'print-outline', Xerox: 'print-outline',
};

/* ── Componentes de apoyo ────────────────────────────────────────────────────── */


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
  const [vista,         setVista]         = useState('matriz'); // 'matriz' | 'lista'
  const [version,       setVersion]       = useState(0);        // la matriz vuelve a leer al cambiar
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

      {/* Vista */}
      <View style={UI.pestanas}>
        {[['matriz', 'Matriz anual'], ['lista', 'Lista']].map(([k, label]) => (
          <TouchableOpacity key={k} style={[UI.pestana, vista === k && UI.pestanaActiva]} onPress={() => setVista(k)}
            accessibilityRole="tab" accessibilityState={{ selected: vista === k }}>
            <Text style={[UI.pestanaTxt, vista === k && UI.pestanaTxtActiva]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {vista === 'matriz' ? <MatrizMantenimientos version={version} /> : (
      <>
      {/* KPIs */}
      <View style={s.kpiRow}>
        <View style={s.kpi}>
          <Text style={[s.kpiNum, { color: '#334155' }]}>{total}</Text>
          <Text style={s.kpiLabel}>Total</Text>
        </View>
        <View style={s.kpi}>
          <Text style={[s.kpiNum, { color: '#92400E' }]}>{pendientes}</Text>
          <Text style={s.kpiLabel}>Pendientes</Text>
        </View>
        <View style={s.kpi}>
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
          showsVerticalScrollIndicator={false}
        />
      )}
      </>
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
        onGuardado={() => { setModalForm(false); setRegistroEdit(null); cargar(); setVersion(v => v + 1); }}
      />

    </SafeAreaView>
  );
}

/* ── Estilos pantalla ────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:       { flex: 1, backgroundColor: '#F8FAFC' },
  header:       { ...UI.cabecera, flexDirection: 'row' },
  menuBtn:      { ...UI.cabeceraBoton },
  headerTitulo: { ...UI.cabeceraTitulo, flex: 1, marginHorizontal: 8 },
  fabBtn:       { ...UI.cabeceraAccion },

  kpiRow:    { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  kpi:       { ...UI.kpi, flex: 1 },
  kpiNum:    { ...UI.kpiValor },
  kpiLabel:  { ...UI.kpiEtiqueta },

  searchWrap:  { ...UI.buscador, marginHorizontal: 14, gap: 8, marginBottom: 4 },
  searchInput: { ...UI.buscadorTxt, flex: 1 },

  centrado:  { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt:  { ...UI.vacioTitulo },
  emptySub:  { ...UI.vacioTxt, marginTop: 4, textAlign: 'center' },

  // Tarjeta
});

/* ── Estilos selector de tipo (mismo patrón que Incidencias) ─────────────────── */
const st = StyleSheet.create({
  sheet: { ...UI.hoja },
  sheetHeader: { ...UI.hojaCabecera },
  dragArea:    { alignItems: 'center', paddingTop: 10, marginBottom: 8 },
  dragPill:    { ...UI.hojaPastilla },
  titleRow:    { flexDirection: 'row', alignItems: 'center' },
  sheetTitulo: { ...UI.hojaTitulo },
  sheetSub:    { ...UI.hojaSub, marginTop: 2 },
  closeBtn: { ...UI.hojaCerrar },
  closeTxt:   { ...UI.hojaCerrarTxt },
  tipoCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12,
  },
  tipoIcoWrap: {
    width: 42, height: 42, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  tipoEmoji: { fontSize: 20 },
  tipoLabel: { fontSize: 14.5, fontWeight: '700', color: C.t1 },
  tipoDesc:  { fontSize: 12.5, color: C.t3, marginTop: 1 },
  tipoArrow: { color: '#94A3B8', fontSize: 22, fontWeight: '300' },
});

/* ── Estilos hoja formulario ─────────────────────────────────────────────────── */
const sh = StyleSheet.create({
  sheet:      { ...UI.hoja, height: '85%' },
  header:     { ...UI.hojaCabecera },
  dragArea:   { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:   { ...UI.hojaPastilla },
  titleRow:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo:     { ...UI.hojaTitulo },
  sub:        { ...UI.hojaSub, marginTop: 2 },
  closeBtn:   { ...UI.hojaCerrar },
  closeTxt:   { ...UI.hojaCerrarTxt },
  body:       { flex: 1, paddingHorizontal: 16 },
  footer:     { ...UI.hojaPie },
  btnGuardar: { ...UI.boton },
  btnDisabled:{ ...UI.botonInactivo },
  btnGuardarTxt: { ...UI.botonTxt },
  errorTxt:   { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});

/* ── Estilos campos formulario ───────────────────────────────────────────────── */
const fs = StyleSheet.create({
  input:       { ...UI.campo },
  textarea:    { minHeight: 80, textAlignVertical: 'top' },
  chipRow:     { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  chip:        { ...UI.opcion },
  chipTxt:     { ...UI.opcionTxt },
  dropTxt:     { fontSize: 14, color: '#1E293B', fontWeight: '600' },
  dropSub:     { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  dropEmpty:   { padding: 14, fontSize: 13, color: '#94A3B8', textAlign: 'center' },
  multiSelectWrap:       { borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, overflow: 'hidden' },
  multiSelectItemActive: { backgroundColor: '#ECFDF5' },
  multiUpsItem:          { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  multiUpsRow:           { flexDirection: 'row', alignItems: 'center', gap: 12 },
  upsObsInput:           { ...UI.campo, marginTop: 8, minHeight: 56 },
  multiCheckbox:         { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  multiCheckmark:        { color: '#fff', fontSize: 13, fontWeight: '800' },
  multiChipRow:          { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  multiChip:             { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, borderWidth: 1.5, backgroundColor: '#F8FAFC', gap: 4 },
  multiChipTxt:          { fontSize: 13, fontWeight: '600' },
  multiChipX:            { fontSize: 17, fontWeight: '700', lineHeight: 20 },
  multiInputRow:         { flexDirection: 'row', gap: 8, alignItems: 'center' },
  multiAddBtn:           { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  multiAddTxt:           { color: '#fff', fontSize: 24, fontWeight: '700', lineHeight: 30 },
});
