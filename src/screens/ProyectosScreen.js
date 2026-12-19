/**
 * ProyectosScreen — seguimiento de proyectos (misma tabla y reglas que la web,
 * pahosa-web/app/dashboard/proyectos).
 *
 * Campos: nombre, fecha_inicio, fecha_fin, porcentaje_avance, estado, area, notas[{fecha, texto}].
 * Un supervisor con áreas asignadas solo ve los proyectos de sus áreas (o sin área).
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, FlatList, Modal, ScrollView,
  Alert, ActivityIndicator, Platform, KeyboardAvoidingView, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/SupabaseService';
import { Text, TextInput } from '../components/AppText';
import PantallaHeader from '../components/PantallaHeader';
import SelectorLista from '../components/SelectorLista';
import { C, G, R, SH } from '../theme';

const ESTADOS = ['Iniciado', 'En proceso', 'Pausado', 'Finalizado'];
const AREAS_RESPALDO = ['Pahosa', 'Alamo'];

const ESTADO_CFG = {
  'Iniciado':   { color: '#0284C7', bg: '#E0F2FE', icono: 'flag-outline' },
  'En proceso': { color: '#4F46E5', bg: '#EEF0FF', icono: 'sync-outline' },
  'Pausado':    { color: '#B45309', bg: '#FEF3C7', icono: 'pause-circle-outline' },
  'Finalizado': { color: '#047857', bg: '#D1FAE5', icono: 'checkmark-circle-outline' },
};

// ── Utilidades de fecha ───────────────────────────────────────────────────────
function fechaHoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-GT', { day: 'numeric', month: 'short', year: 'numeric' });
}
function estaAtrasado(p) {
  return !!p.fecha_fin && p.estado !== 'Finalizado' && p.fecha_fin < fechaHoyISO();
}

/** Igual que filtrarPorArea de la web (lib/acceso.js) */
function filtrarPorArea(lista, perfil) {
  const areas = perfil?.rol === 'supervisor' && Array.isArray(perfil.areas_permitidas) ? perfil.areas_permitidas : [];
  if (!areas.length) return lista;
  const permitidas = areas.map(a => (a || '').toUpperCase());
  return lista.filter(r => !r.area || permitidas.includes((r.area || '').toUpperCase()));
}

// ── Insignia de estado ────────────────────────────────────────────────────────
function Insignia({ estado }) {
  const cfg = ESTADO_CFG[estado] || ESTADO_CFG['Iniciado'];
  return (
    <View style={[s.insignia, { backgroundColor: cfg.bg }]}>
      <Ionicons name={cfg.icono} size={12} color={cfg.color} />
      <Text style={[s.insigniaTxt, { color: cfg.color }]}>{estado}</Text>
    </View>
  );
}

// ── Barra de avance ───────────────────────────────────────────────────────────
function Barra({ valor }) {
  const v = Math.max(0, Math.min(100, Number(valor) || 0));
  return (
    <View style={s.barra}>
      <LinearGradient colors={G.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={[s.barraRelleno, { width: `${v}%` }]} />
    </View>
  );
}

// ── Campo de fecha ────────────────────────────────────────────────────────────
function CampoFecha({ label, value, onChange }) {
  const [show, setShow] = useState(false);
  const parse = (str) => {
    const [y, m, d] = (str || '').split('-').map(Number);
    return y && m && d ? new Date(y, m - 1, d) : new Date();
  };
  const fmt = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <TouchableOpacity style={s.input} onPress={() => setShow(true)} activeOpacity={0.7}>
        <Ionicons name="calendar-outline" size={16} color={C.t3} />
        <Text style={[s.inputTxt, !value && { color: C.t4 }]}>{value ? fmtFecha(value) : 'Seleccionar'}</Text>
        {!!value && (
          <TouchableOpacity onPress={() => onChange('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={16} color={C.t4} />
          </TouchableOpacity>
        )}
      </TouchableOpacity>
      {show && (
        <DateTimePicker value={parse(value)} mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, dt) => { setShow(Platform.OS === 'ios'); if (dt) onChange(fmt(dt)); }} />
      )}
    </View>
  );
}

// ── Formulario (nuevo / editar) ───────────────────────────────────────────────
const VACIO = { nombre: '', fecha_inicio: '', fecha_fin: '', porcentaje_avance: 0, estado: 'Iniciado', area: '', notas: [] };

function ModalProyecto({ visible, registro, onClose, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form, setForm]           = useState(VACIO);
  const [nota, setNota]           = useState('');
  const [areas, setAreas]         = useState(AREAS_RESPALDO);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setForm(registro
      ? { ...VACIO, ...registro, area: registro.area || '', notas: Array.isArray(registro.notas) ? registro.notas : [] }
      : { ...VACIO, fecha_inicio: fechaHoyISO() });
    setNota('');
    supabase.from('areas_atencion').select('nombre').order('nombre')
      .then(({ data }) => { if (data?.length) setAreas(data.map(a => a.nombre)); }, () => {});
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));
  const cambiarAvance = (delta) =>
    setForm(f => ({ ...f, porcentaje_avance: Math.max(0, Math.min(100, (Number(f.porcentaje_avance) || 0) + delta)) }));

  function agregarNota() {
    const texto = nota.trim();
    if (!texto) return;
    setForm(f => ({ ...f, notas: [...f.notas, { fecha: fechaHoyISO(), texto: texto.toUpperCase() }] }));
    setNota('');
  }

  async function guardar() {
    if (!form.nombre.trim()) { Alert.alert('Campo requerido', 'El nombre del proyecto es obligatorio.'); return; }
    setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id:        session?.user?.id ?? null,
        nombre:            form.nombre.trim().toUpperCase(),
        fecha_inicio:      form.fecha_inicio || null,
        fecha_fin:         form.fecha_fin || null,
        porcentaje_avance: Math.max(0, Math.min(100, Number(form.porcentaje_avance) || 0)),
        estado:            form.estado,
        area:              (form.area || '').trim().toUpperCase() || null,
        notas:             form.notas,
      };
      const { error } = esNuevo
        ? await supabase.from('proyectos').insert(fila)
        : await supabase.from('proyectos').update(fila).eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setGuardando(false);
    }
  }

  // Opciones de área: catálogo + el valor actual si no está en el catálogo
  const areaActual = areas.find(a => a.toUpperCase() === (form.area || '').toUpperCase()) || form.area;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['bottom']}>
        <PantallaHeader
          titulo={esNuevo ? 'Nuevo proyecto' : 'Editar proyecto'}
          subtitulo="Seguimiento de proyectos"
          onMenuPress={onClose}
        />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
            <View style={s.panel}>
              <Text style={s.label}>Nombre del proyecto *</Text>
              <View style={s.input}>
                <Ionicons name="folder-open-outline" size={16} color={C.t3} />
                <TextInput style={s.inputTxt} value={form.nombre}
                  onChangeText={v => set('nombre')(v.toUpperCase())}
                  placeholder="Nombre del proyecto" placeholderTextColor={C.t4} autoCapitalize="characters" />
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <CampoFecha label="Inicio" value={form.fecha_inicio} onChange={set('fecha_inicio')} />
                <CampoFecha label="Finalización" value={form.fecha_fin} onChange={set('fecha_fin')} />
              </View>

              <View style={{ marginTop: 14 }}>
                <SelectorLista
                  label="Área asignada"
                  value={areaActual}
                  onChange={set('area')}
                  opciones={areas}
                  placeholder="Sin área"
                  permitirQuitar
                />
              </View>
            </View>

            <View style={s.panel}>
              <Text style={s.label}>Estado</Text>
              <View style={s.chips}>
                {ESTADOS.map(e => {
                  const cfg = ESTADO_CFG[e];
                  const activo = form.estado === e;
                  return (
                    <TouchableOpacity key={e} onPress={() => set('estado')(e)} activeOpacity={0.8}
                      style={[s.chip, activo && { backgroundColor: cfg.color, borderColor: cfg.color }]}>
                      <Ionicons name={cfg.icono} size={14} color={activo ? '#fff' : cfg.color} />
                      <Text style={[s.chipTxt, activo && { color: '#fff' }]}>{e}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={s.avanceHead}>
                <Text style={s.label}>Avance</Text>
                <Text style={s.avanceValor}>{form.porcentaje_avance}%</Text>
              </View>
              <Barra valor={form.porcentaje_avance} />
              <View style={s.avanceBtns}>
                {[-10, -5, 5, 10].map(d => (
                  <TouchableOpacity key={d} style={s.avanceBtn} onPress={() => cambiarAvance(d)} activeOpacity={0.7}>
                    <Text style={s.avanceBtnTxt}>{d > 0 ? `+${d}` : d}%</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={s.panel}>
              <Text style={s.label}>Notas</Text>
              {form.notas.length === 0 && <Text style={s.vacioTxt}>Sin notas todavía.</Text>}
              {form.notas.map((n, i) => (
                <View key={i} style={s.nota}>
                  <View style={s.notaPunto} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.notaFecha}>{fmtFecha(n.fecha)}</Text>
                    <Text style={s.notaTxt}>{n.texto}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setForm(f => ({ ...f, notas: f.notas.filter((_, j) => j !== i) }))}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close" size={16} color={C.t4} />
                  </TouchableOpacity>
                </View>
              ))}
              <View style={[s.input, { marginTop: 8, alignItems: 'flex-end' }]}>
                <TextInput style={[s.inputTxt, { minHeight: 40 }]} value={nota} onChangeText={setNota}
                  placeholder="Agregar nota con la fecha de hoy..." placeholderTextColor={C.t4} multiline />
                <TouchableOpacity onPress={agregarNota} disabled={!nota.trim()} activeOpacity={0.8}>
                  <LinearGradient colors={nota.trim() ? G.brand : [C.disabled, C.disabled]} style={s.notaBtn}>
                    <Ionicons name="add" size={18} color="#fff" />
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              <LinearGradient colors={guardando ? [C.disabled, C.disabled] : G.brand}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.guardar}>
                {guardando ? <ActivityIndicator color="#fff" /> : (
                  <>
                    <Ionicons name={esNuevo ? 'add-circle-outline' : 'save-outline'} size={18} color="#fff" />
                    <Text style={s.guardarTxt}>{esNuevo ? 'Registrar proyecto' : 'Guardar cambios'}</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// ── Tarjeta de proyecto ───────────────────────────────────────────────────────
function Tarjeta({ p, onEditar, onEliminar }) {
  const atrasado = estaAtrasado(p);
  const notas = Array.isArray(p.notas) ? p.notas : [];
  const ultima = notas[notas.length - 1];
  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onEditar(p)} activeOpacity={0.8}>
      <View style={s.tarjetaTop}>
        <Text style={s.tarjetaNombre} numberOfLines={2}>{p.nombre}</Text>
        <Insignia estado={p.estado} />
      </View>

      <View style={s.metaFila}>
        {!!p.area && (
          <View style={s.meta}><Ionicons name="pricetag-outline" size={12} color={C.t3} /><Text style={s.metaTxt}>{p.area}</Text></View>
        )}
        {atrasado && (
          <View style={[s.meta, s.atrasado]}><Ionicons name="alert-circle" size={12} color={C.error} /><Text style={[s.metaTxt, { color: C.error, fontWeight: '700' }]}>Atrasado</Text></View>
        )}
      </View>

      <View style={s.avanceHead}>
        <Text style={s.metaTxt}>Avance</Text>
        <Text style={s.avanceMini}>{p.porcentaje_avance ?? 0}%</Text>
      </View>
      <Barra valor={p.porcentaje_avance} />

      <View style={s.fechas}>
        <View style={s.meta}><Ionicons name="play-outline" size={12} color={C.t3} /><Text style={s.metaTxt}>{fmtFecha(p.fecha_inicio)}</Text></View>
        <Ionicons name="arrow-forward" size={12} color={C.t4} />
        <View style={s.meta}><Ionicons name="flag-outline" size={12} color={C.t3} /><Text style={s.metaTxt}>{fmtFecha(p.fecha_fin)}</Text></View>
      </View>

      {ultima && (
        <View style={s.ultimaNota}>
          <Text style={s.notaFecha}>{fmtFecha(ultima.fecha)}</Text>
          <Text style={s.notaTxt} numberOfLines={2}>{ultima.texto}</Text>
        </View>
      )}

      <View style={s.tarjetaPie}>
        <Text style={s.metaTxt}>{notas.length ? `${notas.length} nota${notas.length !== 1 ? 's' : ''}` : 'Sin notas'}</Text>
        <TouchableOpacity onPress={() => onEliminar(p)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={s.eliminar}>
          <Ionicons name="trash-outline" size={15} color={C.error} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

// ── Pantalla principal ────────────────────────────────────────────────────────
export default function ProyectosScreen({ onMenuPress, perfil }) {
  const [registros, setRegistros]   = useState([]);
  const [cargando, setCargando]     = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [busqueda, setBusqueda]     = useState('');
  const [filtro, setFiltro]         = useState('');       // estado, 'atrasados' o ''
  const [modal, setModal]           = useState(false);
  const [seleccion, setSeleccion]   = useState(null);

  const cargar = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('proyectos').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setRegistros(filtrarPorArea(data || [], perfil));
    } catch (e) {
      Alert.alert('Error', `No se pudieron cargar los proyectos:\n${e.message}`);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, [perfil]);

  useEffect(() => { cargar(); }, [cargar]);

  function eliminar(p) {
    Alert.alert('Eliminar proyecto', `¿Eliminar "${p.nombre}"? Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from('proyectos').delete().eq('id', p.id);
        if (error) Alert.alert('Error', error.message);
        cargar();
      } },
    ]);
  }

  const stats = {
    total:      registros.length,
    enProceso:  registros.filter(r => r.estado === 'En proceso').length,
    finalizados:registros.filter(r => r.estado === 'Finalizado').length,
    atrasados:  registros.filter(estaAtrasado).length,
  };

  const q = busqueda.trim().toLowerCase();
  const filtrados = registros.filter(r => {
    const okQ = !q || [r.nombre, r.area].some(v => (v || '').toLowerCase().includes(q));
    const okF = !filtro || (filtro === 'atrasados' ? estaAtrasado(r) : r.estado === filtro);
    return okQ && okF;
  });

  const KPIS = [
    { label: 'Total',       valor: stats.total,       icono: 'layers-outline',          f: '' },
    { label: 'En proceso',  valor: stats.enProceso,   icono: 'sync-outline',            f: 'En proceso' },
    { label: 'Finalizados', valor: stats.finalizados, icono: 'checkmark-done-outline',  f: 'Finalizado' },
    { label: 'Atrasados',   valor: stats.atrasados,   icono: 'alert-circle-outline',    f: 'atrasados' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['bottom']}>
      <PantallaHeader
        titulo="Proyectos"
        subtitulo="Seguimiento y avance"
        onMenuPress={onMenuPress}
        accion={{ label: 'Nuevo', icono: 'add', onPress: () => { setSeleccion(null); setModal(true); } }}
      >
        <View style={s.kpis}>
          {KPIS.map(k => {
            const activo = filtro === k.f && (k.f !== '' || !filtro);
            return (
              <TouchableOpacity key={k.label} style={[s.kpi, activo && s.kpiActivo]} activeOpacity={0.8}
                onPress={() => setFiltro(filtro === k.f ? '' : k.f)}>
                <Ionicons name={k.icono} size={15} color={activo ? '#fff' : C.accent} />
                <Text style={s.kpiValor}>{k.valor}</Text>
                <Text style={s.kpiLabel} numberOfLines={1}>{k.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </PantallaHeader>

      <View style={s.buscador}>
        <Ionicons name="search" size={17} color={C.t4} />
        <TextInput style={s.buscadorInput} value={busqueda} onChangeText={setBusqueda}
          placeholder="Buscar por nombre o área..." placeholderTextColor={C.t4} />
        {!!busqueda && (
          <TouchableOpacity onPress={() => setBusqueda('')}><Ionicons name="close-circle" size={17} color={C.t4} /></TouchableOpacity>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 6 }}>
        {['', ...ESTADOS].map(e => {
          const activo = filtro === e;
          return (
            <TouchableOpacity key={e || 'todos'} onPress={() => setFiltro(e)} activeOpacity={0.8}
              style={[s.filtro, activo && s.filtroActivo]}>
              <Text style={[s.filtroTxt, activo && { color: '#fff' }]}>{e || 'Todos'}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {cargando ? (
        <View style={s.centro}><ActivityIndicator size="large" color={C.primary} /></View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={p => String(p.id)}
          renderItem={({ item }) => (
            <Tarjeta p={item} onEditar={p => { setSeleccion(p); setModal(true); }} onEliminar={eliminar} />
          )}
          contentContainerStyle={{ padding: 16, paddingTop: 8, gap: 12, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => { setRefrescando(true); cargar(); }} colors={[C.primary]} />}
          ListEmptyComponent={
            <View style={s.centro}>
              <View style={s.vacioIco}><Ionicons name="git-branch-outline" size={36} color={C.primary} /></View>
              <Text style={s.vacioTitulo}>Sin proyectos</Text>
              <Text style={s.vacioTxt}>{q || filtro ? 'Prueba con otros filtros.' : 'Toca "Nuevo" para registrar el primero.'}</Text>
            </View>
          }
        />
      )}

      <ModalProyecto visible={modal} registro={seleccion}
        onClose={() => setModal(false)}
        onGuardado={() => { setModal(false); cargar(); }} />
    </SafeAreaView>
  );
}

// ── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  kpis: { flexDirection: 'row', gap: 8, marginTop: 16 },
  kpi: {
    flex: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)',
  },
  kpiActivo: { backgroundColor: C.primary, borderColor: C.primary },
  kpiValor:  { color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 4 },
  kpiLabel:  { color: 'rgba(255,255,255,0.6)', fontSize: 10.5, fontWeight: '600' },

  buscador: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    margin: 16, marginBottom: 10, paddingHorizontal: 14,
    backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.border,
  },
  buscadorInput: { flex: 1, paddingVertical: 11, fontSize: 14, color: C.t1 },

  filtro: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
  },
  filtroActivo: { backgroundColor: C.t1, borderColor: C.t1 },
  filtroTxt:    { fontSize: 12.5, fontWeight: '600', color: C.t2 },

  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  vacioIco: {
    width: 76, height: 76, borderRadius: 24, backgroundColor: C.primarySoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  vacioTitulo: { fontSize: 16, fontWeight: '800', color: C.t1 },
  vacioTxt:    { fontSize: 13, color: C.t3, textAlign: 'center', marginTop: 4 },

  tarjeta: {
    backgroundColor: C.surface, borderRadius: R.xl, padding: 16,
    borderWidth: 1, borderColor: C.borderL, ...SH.card,
  },
  tarjetaTop:    { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tarjetaNombre: { flex: 1, fontSize: 15, fontWeight: '800', color: C.t1, lineHeight: 20 },
  insignia:      { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4 },
  insigniaTxt:   { fontSize: 11, fontWeight: '700' },

  metaFila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  meta:     { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaTxt:  { fontSize: 12, color: C.t3 },
  atrasado: { backgroundColor: C.errorBg, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },

  avanceHead:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 6 },
  avanceMini:  { fontSize: 12.5, fontWeight: '800', color: C.primary },
  avanceValor: { fontSize: 18, fontWeight: '800', color: C.primary },
  barra:        { height: 8, borderRadius: 4, backgroundColor: C.borderL, overflow: 'hidden' },
  barraRelleno: { height: '100%', borderRadius: 4 },
  avanceBtns:   { flexDirection: 'row', gap: 8, marginTop: 12 },
  avanceBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 12,
    backgroundColor: C.primarySoft,
  },
  avanceBtnTxt: { fontSize: 13, fontWeight: '700', color: C.primary },

  fechas: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  ultimaNota: { backgroundColor: C.surface2, borderRadius: 12, padding: 10, marginTop: 12, borderWidth: 1, borderColor: C.borderL },
  tarjetaPie: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.borderL,
  },
  eliminar: { width: 30, height: 30, borderRadius: 10, backgroundColor: C.errorBg, alignItems: 'center', justifyContent: 'center' },

  // Formulario
  panel: {
    backgroundColor: C.surface, borderRadius: R.xl, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: C.borderL, ...SH.card,
  },
  label: { fontSize: 12, fontWeight: '700', color: C.t2, marginBottom: 7 },
  input: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1.5, borderColor: C.border, borderRadius: R.md,
    paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 12 : 4,
    backgroundColor: C.surface2, minHeight: 46,
  },
  inputTxt: { flex: 1, fontSize: 14, color: C.t1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12,
    borderWidth: 1.5, borderColor: C.border, backgroundColor: C.surface,
  },
  chipTxt: { fontSize: 12.5, fontWeight: '700', color: C.t2 },

  nota:      { flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.borderL },
  notaPunto: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent, marginTop: 5 },
  notaFecha: { fontSize: 10.5, fontWeight: '700', color: C.t3 },
  notaTxt:   { fontSize: 13, color: C.t2, marginTop: 2 },
  notaBtn:   { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },

  guardar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: R.lg, paddingVertical: 16, marginTop: 4,
  },
  guardarTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
