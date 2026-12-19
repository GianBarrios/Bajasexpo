/**
 * IncidenciasScreen.js
 * Registro de incidencias por tipo.
 * - FAB → selector de tipo (energía, red, equipo, A/C, UPS, impresoras)
 * - Formulario especializado por tipo
 * - Lista de incidencias con KPI arriba
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import SelectorLista from '../components/SelectorLista';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

const ACCENT = '#0B1020';

/* ── Fecha local (evita desfase UTC) ────────────────────────────────────────── */
function fechaHoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

/* ── Helpers de tiempo ──────────────────────────────────────────────────────── */
function calcMinutos(inicio, fin) {
  if (!inicio || !fin) return null;
  const partes = s => {
    const [h, m] = (s || '').split(':').map(Number);
    return (isNaN(h) || isNaN(m)) ? null : h * 60 + m;
  };
  const i = partes(inicio), f = partes(fin);
  if (i === null || f === null) return null;
  const diff = f - i;
  return diff >= 0 ? diff : diff + 1440; // cruce de medianoche
}

function fmtMinutos(min) {
  if (min === null || min === undefined || min < 0) return '—';
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

/* "HH:MM" (24h) → "HH:MM AM/PM" para mostrar en pantalla */
function fmt12h(str) {
  if (!str) return '—';
  const [h, m] = str.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return str;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${period}`;
}

/* "YYYY-MM-DD" → "lun., 16 de junio de 2026" */
function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y) || isNaN(mo) || isNaN(d)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
  });
}

/* ── Modal: selector de tipo de incidencia ─────────────────────────────────── */
const TIPOS_INCIDENCIA = [
  {
    key:   'energia',
    label: 'Energía Eléctrica',
    emoji: '⚡',
    desc:  'Corte de luz y apagado de servidores',
    color: '#92400E',
    bg:    '#FFFBEB',
    borde: '#FDE68A',
  },
  {
    key:   'red',
    label: 'Caída de Red',
    emoji: '🌐',
    desc:  'Corte de conectividad Claro o Starlink',
    color: '#1E40AF',
    bg:    '#EFF6FF',
    borde: '#BFDBFE',
  },
  {
    key:   'equipo',
    label: 'Equipo Dañado',
    emoji: '🔧',
    desc:  'Laptop, amplificador, UPS, aire acondicionado',
    color: '#6D28D9',
    bg:    '#F5F3FF',
    borde: '#DDD6FE',
  },
  {
    key:   'ac',
    label: 'Aire Acondicionado',
    emoji: '❄️',
    desc:  'Incidencias en equipos de A/C',
    color: '#0891B2',
    bg:    '#ECFEFF',
    borde: '#A5F3FC',
  },
  {
    key:   'ups',
    label: 'UPS',
    emoji: '🔋',
    desc:  'Incidencias en sistemas de alimentación ininterrumpida',
    color: '#0F766E',
    bg:    '#F0FDFA',
    borde: '#99F6E4',
  },
  {
    key:   'impresora',
    label: 'Impresoras',
    emoji: '🖨️',
    desc:  'Incidencias en impresoras y multifuncionales',
    color: '#C2410C',
    bg:    '#FFF7ED',
    borde: '#FED7AA',
  },
];

function ModalTipoSelector({ visible, onClose, onSelect }) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={st.sheet}>
          {/* Header con drag handle */}
          <View style={st.sheetHeader}>
            <View style={st.dragArea}><View style={st.dragPill} /></View>
            <View style={st.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={st.sheetTitulo}>Nueva Incidencia</Text>
                <Text style={st.sheetSub}>Selecciona el tipo de incidencia</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={st.closeBtn}>
                <Text style={st.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Tipos */}
          <View style={{ padding: 16, gap: 10, paddingBottom: 24 }}>
            {TIPOS_INCIDENCIA.map(t => (
              <TouchableOpacity
                key={t.key}
                style={[st.tipoCard, { backgroundColor: t.bg, borderColor: t.borde }]}
                onPress={() => onSelect(t.key)}
                activeOpacity={0.8}
              >
                <View style={[st.tipoIcoWrap, { backgroundColor: t.borde }]}>
                  <Text style={st.tipoEmoji}>{t.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.tipoLabel, { color: t.color }]}>{t.label}</Text>
                  <Text style={st.tipoDesc}>{t.desc}</Text>
                </View>
                <Text style={st.tipoArrow}>›</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: formulario Energía Eléctrica ────────────────────────────────────── */
const VACIO_ENERGIA = {
  fecha: '', localidad: '',
  inicio_corte: '', fin_corte: '',
  servidores_apagados: false,
  inicio_apagado: '', fin_apagado: '',
};

/* Convierte "HH:MM" a Date para el picker */
function strToDate(str) {
  const d = new Date();
  if (str) {
    const [h, m] = str.split(':').map(Number);
    if (!isNaN(h) && !isNaN(m)) d.setHours(h, m, 0, 0);
  }
  return d;
}
/* Date → "HH:MM" 24h para guardar */
function dateToTimeStr(date) {
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
}
/* "YYYY-MM-DD" → Date local */
function strToDateFecha(str) {
  if (!str) return new Date();
  const [y, m, d] = str.split('-').map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return new Date();
  return new Date(y, m - 1, d);
}
/* Date → "YYYY-MM-DD" para guardar */
function dateToFechaStr(date) {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function CampoHora({ label, value, onChange }) {
  const [show, setShow] = useState(false);
  return (
    <View style={[sf.campo, { flex: 1 }]}>
      <Text style={sf.campoLabel}>{label}</Text>
      <TouchableOpacity style={sf.pickerBtn} onPress={() => setShow(true)} activeOpacity={0.75}>
        <Text style={value ? sf.pickerBtnTxt : sf.pickerBtnPlaceholder}>
          {value ? fmt12h(value) : '--:-- --'}
        </Text>
        <Text style={sf.pickerBtnIco}>🕐</Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={strToDate(value)}
          mode="time"
          is24Hour={false}
          display="default"
          onChange={(event, selected) => {
            setShow(false);
            if (event.type !== 'dismissed' && selected) onChange(dateToTimeStr(selected));
          }}
        />
      )}
    </View>
  );
}

function CampoFecha({ value, onChange }) {
  const [show, setShow] = useState(false);
  return (
    <View style={sf.campo}>
      <Text style={sf.campoLabel}>📅 Fecha</Text>
      <TouchableOpacity style={sf.pickerBtn} onPress={() => setShow(true)} activeOpacity={0.75}>
        <Text style={value ? sf.pickerBtnTxt : sf.pickerBtnPlaceholder}>
          {value ? fmtFecha(value) : 'Seleccionar fecha'}
        </Text>
        <Text style={sf.pickerBtnIco}>📅</Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={strToDateFecha(value)}
          mode="date"
          display="default"
          onChange={(event, selected) => {
            setShow(false);
            if (event.type !== 'dismissed' && selected) onChange(dateToFechaStr(selected));
          }}
        />
      )}
    </View>
  );
}

function ModalEnergia({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form,     setForm]     = useState(VACIO_ENERGIA);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (registro) {
      setForm({ ...VACIO_ENERGIA, ...registro, servidores_apagados: !!registro.servidores_apagados });
    } else {
      const hoy = fechaHoy();
      setForm({ ...VACIO_ENERGIA, fecha: hoy });
    }
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));
  const toggleServidores = () => setForm(f => ({ ...f, servidores_apagados: !f.servidores_apagados }));

  const minutosEnergia = calcMinutos(form.inicio_corte, form.fin_corte);
  const minutosRed     = form.servidores_apagados
    ? calcMinutos(form.inicio_apagado, form.fin_apagado)
    : null;

  async function guardar() {
    if (!form.localidad.trim()) { Alert.alert('Campo requerido', 'Ingresa la localidad.'); return; }
    if (!form.fecha.trim())     { Alert.alert('Campo requerido', 'Ingresa la fecha.');     return; }
    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const fila = {
        tecnico_id:            user?.id ?? null,
        fecha:                 form.fecha,
        localidad:             form.localidad.toUpperCase(),
        inicio_corte:          form.inicio_corte  || null,
        fin_corte:             form.fin_corte     || null,
        servidores_apagados:   form.servidores_apagados,
        inicio_apagado:        form.servidores_apagados ? (form.inicio_apagado || null) : null,
        fin_apagado:           form.servidores_apagados ? (form.fin_apagado    || null) : null,
        minutos_corte_energia: minutosEnergia,
        minutos_corte_red:     minutosRed,
      };
      const { error } = esNuevo
        ? await supabase.from('incidencias_energia').insert(fila)
        : await supabase.from('incidencias_energia').update(fila).eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sf.sheet}>
          {/* Header con drag handle */}
          <View style={sf.sheetHeader}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>⚡ {esNuevo ? 'Nueva incidencia' : 'Editar incidencia'}</Text>
                <Text style={sf.sheetSub}>Energía Eléctrica</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Cuerpo */}
          <ScrollView
            style={sf.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 12 }}>

            {/* ── Fecha ── */}
            <CampoFecha value={form.fecha} onChange={set('fecha')} />

            {/* ── Localidad ── */}
            <View style={sf.campo}>
              <Text style={sf.campoLabel}>📍 Localidad / Finca</Text>
              <TextInput style={sf.input} value={form.localidad} onChangeText={set('localidad')}
                placeholder="Ej: Finca Central" placeholderTextColor="#94A3B8"
                autoCapitalize="characters" />
            </View>

            {/* ── Corte de energía ── */}
            <View style={sf.seccionHeader}>
              <View style={sf.seccionLinea} />
              <Text style={sf.seccionLabel}>⚡ CORTE DE ENERGÍA</Text>
              <View style={sf.seccionLinea} />
            </View>

            <View style={sf.filaHoras}>
              <CampoHora label="Inicio del corte" value={form.inicio_corte} onChange={set('inicio_corte')} />
              <View style={{ width: 10 }} />
              <CampoHora label="Fin del corte"    value={form.fin_corte}    onChange={set('fin_corte')} />
            </View>

            {minutosEnergia !== null && (
              <View style={sf.resumenBox}>
                <Text style={sf.resumenIco}>⚡</Text>
                <Text style={sf.resumenTxt}>
                  Total corte energía:{' '}
                  <Text style={sf.resumenVal}>{fmtMinutos(minutosEnergia)}</Text>
                </Text>
              </View>
            )}

            {/* ── Toggle servidores ── */}
            <View style={sf.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.campoLabel}>🖥 ¿Se apagaron los servidores?</Text>
              </View>
              <View style={sf.toggleBtns}>
                <TouchableOpacity
                  style={[sf.toggleBtn, form.servidores_apagados  && sf.toggleBtnActivo, form.servidores_apagados  && { backgroundColor: '#4F46E5', borderColor: '#4F46E5' }]}
                  onPress={() => set('servidores_apagados')(true)}
                  activeOpacity={0.8}
                >
                  <Text style={[sf.toggleBtnTxt, form.servidores_apagados  && { color: '#fff' }]}>Sí</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[sf.toggleBtn, !form.servidores_apagados && sf.toggleBtnActivo, !form.servidores_apagados && { backgroundColor: '#64748B', borderColor: '#64748B' }]}
                  onPress={() => set('servidores_apagados')(false)}
                  activeOpacity={0.8}
                >
                  <Text style={[sf.toggleBtnTxt, !form.servidores_apagados && { color: '#fff' }]}>No</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* ── Apagado de servidores ── */}
            {form.servidores_apagados && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>🖥 APAGADO DE SERVIDORES</Text>
                  <View style={sf.seccionLinea} />
                </View>

                <View style={sf.filaHoras}>
                  <CampoHora label="Inicio apagado" value={form.inicio_apagado} onChange={set('inicio_apagado')} />
                  <View style={{ width: 10 }} />
                  <CampoHora label="Fin apagado"    value={form.fin_apagado}    onChange={set('fin_apagado')} />
                </View>

                {/* Resumen doble */}
                {(minutosEnergia !== null || minutosRed !== null) && (
                  <View style={[sf.resumenBox, sf.resumenBoxDoble]}>
                    <View style={sf.resumenFila}>
                      <Text style={sf.resumenIco}>⚡</Text>
                      <Text style={sf.resumenTxt}>Corte de energía:</Text>
                      <Text style={sf.resumenVal}>{fmtMinutos(minutosEnergia)}</Text>
                    </View>
                    <View style={[sf.resumenFila, { marginTop: 6 }]}>
                      <Text style={sf.resumenIco}>🌐</Text>
                      <Text style={sf.resumenTxt}>Corte de red:</Text>
                      <Text style={[sf.resumenVal, { color: '#2563EB' }]}>{fmtMinutos(minutosRed)}</Text>
                    </View>
                    <Text style={sf.resumenNota}>* El corte de red equivale al tiempo de apagado de servidores</Text>
                  </View>
                )}
              </>
            )}

          </ScrollView>

          {/* Footer fijo — fuera del scroll */}
          <View style={sf.footer}>
            <TouchableOpacity
              style={[sf.btnGuardar, guardando && sf.btnDisabled]}
              onPress={guardar}
              disabled={guardando}
              activeOpacity={0.85}
            >
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sf.btnGuardarTxt}>
                    {esNuevo ? '➕  Registrar incidencia' : '💾  Guardar cambios'}
                  </Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta de incidencia de energía ──────────────────────────────────────── */
function TarjetaEnergia({ item, onEditar }) {
  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onEditar(item)} activeOpacity={0.75}>
      <View style={s.tarjetaBarra} />
      <View style={s.tarjetaCuerpo}>

        {/* Fila top: tipo + badge servidor */}
        <View style={s.tarjetaTop}>
          <Text style={s.tarjetaTipo}>⚡ Energía Eléctrica</Text>
          {item.servidores_apagados && (
            <View style={s.badgeServidor}>
              <Text style={s.badgeServidorTxt}>🖥 Servidores</Text>
            </View>
          )}
          <Text style={s.tarjetaFecha}>{fmtFecha(item.fecha)}</Text>
        </View>

        {/* Localidad */}
        <Text style={s.tarjetaLocalidad} numberOfLines={1}>{item.localidad || '—'}</Text>

        {/* Tiempos */}
        <View style={s.tarjetaTiempos}>
          {item.inicio_corte && item.fin_corte ? (
            <Text style={s.tarjetaHorario}>
              {fmt12h(item.inicio_corte)} → {fmt12h(item.fin_corte)}
            </Text>
          ) : null}
          {item.minutos_corte_energia !== null && item.minutos_corte_energia !== undefined ? (
            <View style={s.tiempoChip}>
              <Text style={s.tiempoChipTxt}>⚡ {fmtMinutos(item.minutos_corte_energia)}</Text>
            </View>
          ) : null}
          {item.minutos_corte_red !== null && item.minutos_corte_red !== undefined ? (
            <View style={[s.tiempoChip, s.tiempoChipRed]}>
              <Text style={[s.tiempoChipTxt, s.tiempoChipTxtRed]}>🌐 {fmtMinutos(item.minutos_corte_red)}</Text>
            </View>
          ) : null}
        </View>

      </View>
    </TouchableOpacity>
  );
}

/* ── Modal: nueva Caída de Red ──────────────────────────────────────────────── */
const VACIO_RED = { fecha_inicio: '', numero_ticket: '', tipo: 'claro', hora_inicio: '' };

function ModalRed({ visible, onClose, onGuardado }) {
  const [form,      setForm]      = useState(VACIO_RED);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const hoy = fechaHoy();
    setForm({ ...VACIO_RED, fecha_inicio: hoy });
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.fecha_inicio) { Alert.alert('Campo requerido', 'Selecciona la fecha de inicio.'); return; }
    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const fila = {
        tecnico_id:     user?.id ?? null,
        fecha_inicio:   form.fecha_inicio,
        hora_inicio:    form.hora_inicio   || null,
        numero_ticket:  form.numero_ticket || null,
        tipo:           form.tipo,
        estado:         'abierto',
      };
      const { error } = await supabase.from('incidencias_red').insert(fila);
      if (error) throw error;
      onGuardado();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sf.sheet}>
          <View style={[sf.sheetHeader, { backgroundColor: '#1E40AF' }]}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>🌐 Caída de Red</Text>
                <Text style={sf.sheetSub}>Nueva incidencia de conectividad</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>

            {/* Fecha */}
            <CampoFecha value={form.fecha_inicio} onChange={set('fecha_inicio')} />

            {/* Ticket */}
            <View style={sf.campo}>
              <Text style={sf.campoLabel}>🎫 Número de ticket</Text>
              <TextInput style={sf.input} value={form.numero_ticket}
                onChangeText={set('numero_ticket')}
                placeholder="Ej: TKT-12345" placeholderTextColor="#94A3B8" />
            </View>

            {/* Tipo de caída */}
            <View style={sf.campo}>
              <Text style={sf.campoLabel}>📡 Tipo de caída</Text>
              <View style={sr.tipoRow}>
                <TouchableOpacity
                  style={[sr.tipoChip, form.tipo === 'claro' && sr.tipoChipActivo]}
                  onPress={() => set('tipo')('claro')} activeOpacity={0.8}>
                  <Text style={[sr.tipoChipTxt, form.tipo === 'claro' && sr.tipoChipTxtActivo]}>📶 Claro</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[sr.tipoChip, form.tipo === 'starlink' && sr.tipoChipActivo]}
                  onPress={() => set('tipo')('starlink')} activeOpacity={0.8}>
                  <Text style={[sr.tipoChipTxt, form.tipo === 'starlink' && sr.tipoChipTxtActivo]}>🛰 Starlink</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Hora inicio */}
            <View style={sf.filaHoras}>
              <CampoHora label="🕐 Hora de inicio" value={form.hora_inicio} onChange={set('hora_inicio')} />
            </View>

          </ScrollView>

          <View style={sf.footer}>
            <TouchableOpacity style={[sf.btnGuardar, { backgroundColor: '#1E40AF' }, guardando && sf.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sf.btnGuardarTxt}>📋 Registrar incidencia</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: finalizar / ver Caída de Red ────────────────────────────────────── */
function ModalFinalizarRed({ visible, onClose, registro, onGuardado }) {
  const [comentarios,     setComentarios]     = useState([]);
  const [nuevoComentario, setNuevoComentario] = useState('');
  const [guardandoCom,    setGuardandoCom]    = useState(false);
  const [modoFinalizar,   setModoFinalizar]   = useState(false);
  const [formFin,         setFormFin]         = useState({ fecha_fin: '', hora_fin: '' });
  const [guardandoFin,    setGuardandoFin]    = useState(false);

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase.from('comentarios_red').select('*')
      .eq('incidencia_id', registro.id).order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario('');
    setModoFinalizar(false);
    setFormFin({ fecha_fin: fechaHoy(), hora_fin: '' });
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.from('comentarios_red').insert({
        incidencia_id: registro.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevoComentario.trim(),
      });
      if (error) throw error;
      setNuevoComentario('');
      cargarComentarios();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true);
    try {
      const { error } = await supabase
        .from('incidencias_red')
        .update({ estado: 'cerrado', fecha_fin: formFin.fecha_fin || null, hora_fin: formFin.hora_fin || null })
        .eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setGuardandoFin(false);
    }
  }

  if (!registro) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sf.sheet}>
          <View style={[sf.sheetHeader, { backgroundColor: abierto ? '#1E40AF' : '#166534' }]}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>🌐 Caída de Red</Text>
                <Text style={sf.sheetSub}>
                  {abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'} · {registro.tipo === 'starlink' ? '🛰 Starlink' : '📶 Claro'}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            {/* Info del caso */}
            <View style={sr.infoBox}>
              {registro.numero_ticket ? (
                <View style={sr.infoFila}>
                  <Text style={sr.infoLabel}>🎫 Ticket</Text>
                  <Text style={sr.infoVal}>{registro.numero_ticket}</Text>
                </View>
              ) : null}
              <View style={sr.infoFila}>
                <Text style={sr.infoLabel}>📅 Inicio</Text>
                <Text style={sr.infoVal}>{fmtFecha(registro.fecha_inicio)}</Text>
              </View>
              {registro.hora_inicio ? (
                <View style={sr.infoFila}>
                  <Text style={sr.infoLabel}>🕐 Hora inicio</Text>
                  <Text style={sr.infoVal}>{fmt12h(registro.hora_inicio)}</Text>
                </View>
              ) : null}
            </View>

            {/* Avances */}
            <View style={sf.seccionHeader}>
              <View style={sf.seccionLinea} />
              <Text style={sf.seccionLabel}>💬 AVANCES</Text>
              <View style={sf.seccionLinea} />
            </View>

            {comentarios.length === 0 ? (
              <View style={se.emptyComents}>
                <Text style={{ fontSize: 12, color: '#94A3B8', fontStyle: 'italic', textAlign: 'center' }}>
                  Sin avances registrados aún
                </Text>
              </View>
            ) : (
              comentarios.map((c, i) => (
                <View key={c.id || i} style={se.comentarioCard}>
                  <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>{c.comentario}</Text>
                  <Text style={{ fontSize: 10, color: '#94A3B8', marginTop: 6, textAlign: 'right' }}>
                    {fmtDateTime(c.created_at)}
                  </Text>
                </View>
              ))
            )}

            {/* Agregar avance (solo si abierto) */}
            {abierto && (
              <>
                <TextInput
                  value={nuevoComentario}
                  onChangeText={setNuevoComentario}
                  placeholder="Agregar avance o comentario..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  numberOfLines={3}
                  style={[se.textarea, { marginTop: 8 }]}
                />
                <TouchableOpacity
                  style={[se.addCommentBtn, { backgroundColor: '#1E40AF' }, guardandoCom && sf.btnDisabled]}
                  onPress={agregarComentario} disabled={guardandoCom || !nuevoComentario.trim()} activeOpacity={0.85}>
                  {guardandoCom
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={sf.btnGuardarTxt}>➕  Agregar avance</Text>
                  }
                </TouchableOpacity>
              </>
            )}

            {/* Cerrar caso */}
            {abierto && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>✅ CERRAR INCIDENCIA</Text>
                  <View style={sf.seccionLinea} />
                </View>

                {!modoFinalizar ? (
                  <TouchableOpacity style={se.btnFinalizarOutline} onPress={() => setModoFinalizar(true)} activeOpacity={0.8}>
                    <Text style={{ color: '#166534', fontWeight: '700', fontSize: 14 }}>✅  Finalizar incidencia</Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    <CampoFecha value={formFin.fecha_fin} onChange={v => setFormFin(f => ({ ...f, fecha_fin: v }))} />
                    <View style={sf.filaHoras}>
                      <CampoHora label="🕐 Hora de cierre" value={formFin.hora_fin} onChange={v => setFormFin(f => ({ ...f, hora_fin: v }))} />
                    </View>
                    <TouchableOpacity
                      style={[sf.btnGuardar, { backgroundColor: '#166534' }, guardandoFin && sf.btnDisabled]}
                      onPress={finalizar} disabled={guardandoFin} activeOpacity={0.85}>
                      {guardandoFin
                        ? <ActivityIndicator color="#fff" size="small" />
                        : <Text style={sf.btnGuardarTxt}>✅  Cerrar incidencia</Text>
                      }
                    </TouchableOpacity>
                  </>
                )}
              </>
            )}

            {/* Info cierre (si ya cerrado) */}
            {!abierto && (registro.fecha_fin || registro.hora_fin) && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>✅ CIERRE DEL CASO</Text>
                  <View style={sf.seccionLinea} />
                </View>
                <View style={[sr.infoBox, { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}>
                  {registro.fecha_fin ? (
                    <View style={sr.infoFila}>
                      <Text style={[sr.infoLabel, { color: '#166534' }]}>📅 Fecha cierre</Text>
                      <Text style={sr.infoVal}>{fmtFecha(registro.fecha_fin)}</Text>
                    </View>
                  ) : null}
                  {registro.hora_fin ? (
                    <View style={sr.infoFila}>
                      <Text style={[sr.infoLabel, { color: '#166534' }]}>🕐 Hora cierre</Text>
                      <Text style={sr.infoVal}>{fmt12h(registro.hora_fin)}</Text>
                    </View>
                  ) : null}
                </View>
              </>
            )}

          </ScrollView>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta: Caída de Red ───────────────────────────────────────────────────── */
function TarjetaRed({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onEditar(item)} activeOpacity={0.75}>
      <View style={[s.tarjetaBarra, { backgroundColor: abierto ? '#EF4444' : '#22C55E' }]} />
      <View style={s.tarjetaCuerpo}>

        {/* Top row */}
        <View style={s.tarjetaTop}>
          <Text style={[s.tarjetaTipo, { color: '#1E40AF' }]}>🌐 Caída de Red</Text>
          <View style={[s.badgeServidor, { backgroundColor: abierto ? '#FEE2E2' : '#DCFCE7' }]}>
            <Text style={[s.badgeServidorTxt, { color: abierto ? '#DC2626' : '#16A34A' }]}>
              {abierto ? '🔴 Abierta' : '✅ Cerrada'}
            </Text>
          </View>
          <Text style={s.tarjetaFecha}>{fmtFecha(item.fecha_inicio)}</Text>
        </View>

        {/* Ticket + tipo */}
        <Text style={s.tarjetaLocalidad} numberOfLines={1}>
          {item.numero_ticket ? `Ticket: ${item.numero_ticket}` : 'Sin número de ticket'}
        </Text>
        <Text style={[s.tarjetaHorario, { marginBottom: 4 }]}>
          {item.tipo === 'starlink' ? '🛰 Starlink' : '📶 Claro'}
        </Text>

        {/* Horario */}
        <View style={s.tarjetaTiempos}>
          {item.hora_inicio ? (
            <Text style={s.tarjetaHorario}>
              Inicio: {fmt12h(item.hora_inicio)}
              {item.hora_fin ? `  →  Cierre: ${fmt12h(item.hora_fin)}` : ''}
            </Text>
          ) : null}
        </View>

      </View>
    </TouchableOpacity>
  );
}

/* ── Helpers equipo ────────────────────────────────────────────────────────── */
const EQUIPO_LABELS = { laptop: 'Laptop', amplificador: 'Amplificador', ups: 'UPS', aire: 'Aire' };
const DANO_LABELS   = { garantia: 'Garantía', equipo_quemado: 'Equipo quemado' };

function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' }) +
    '  ' + d.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' });
}

/* ── Modal: nuevo Equipo Dañado ────────────────────────────────────────────── */
const VACIO_EQUIPO = { fecha: '', equipo: '', tipo_dano: '', numero_activo: '', detalle_falla: '' };

function ModalEquipo({ visible, onClose, onGuardado }) {
  const [form,      setForm]      = useState(VACIO_EQUIPO);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const hoy = fechaHoy();
    setForm({ ...VACIO_EQUIPO, fecha: hoy });
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.fecha)   { Alert.alert('Campo requerido', 'Selecciona la fecha.'); return; }
    if (!form.equipo)  { Alert.alert('Campo requerido', 'Selecciona el equipo.'); return; }
    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('incidencias_equipos').insert({
        tecnico_id:    user?.id ?? null,
        fecha:         form.fecha,
        equipo:        form.equipo,
        tipo_dano:     form.tipo_dano     || null,
        numero_activo: form.numero_activo || null,
        detalle_falla: form.detalle_falla || null,
        estado:        'abierto',
      });
      if (error) throw error;
      onGuardado();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardando(false); }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sf.sheet}>
          <View style={[sf.sheetHeader, { backgroundColor: '#6D28D9' }]}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>🔧 Equipo Dañado</Text>
                <Text style={sf.sheetSub}>Abrir nuevo caso</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>

            <CampoFecha value={form.fecha} onChange={set('fecha')} />

            {/* Equipo */}
            <View style={sf.campo}>
              <Text style={sf.campoLabel}>🖥 Equipo</Text>
              <View style={se.chipRow}>
                {['laptop','amplificador','ups','aire'].map(op => (
                  <TouchableOpacity key={op}
                    style={[se.chip, form.equipo === op && se.chipActivo]}
                    onPress={() => set('equipo')(op)} activeOpacity={0.8}>
                    <Text style={[se.chipTxt, form.equipo === op && se.chipTxtActivo]}>
                      {EQUIPO_LABELS[op]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Tipo de daño */}
            <View style={sf.campo}>
              <Text style={sf.campoLabel}>⚠️ Tipo de daño</Text>
              <View style={se.chipRow}>
                {['garantia','equipo_quemado'].map(op => (
                  <TouchableOpacity key={op}
                    style={[se.chip, form.tipo_dano === op && se.chipActivo]}
                    onPress={() => set('tipo_dano')(op)} activeOpacity={0.8}>
                    <Text style={[se.chipTxt, form.tipo_dano === op && se.chipTxtActivo]}>
                      {DANO_LABELS[op]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Número de activo */}
            <View style={sf.campo}>
              <Text style={sf.campoLabel}>🏷 Número de activo</Text>
              <TextInput style={sf.input} value={form.numero_activo}
                onChangeText={set('numero_activo')}
                placeholder="Ej: ACT-0012345" placeholderTextColor="#94A3B8" />
            </View>

            {/* Detalle de falla */}
            <View style={sf.campo}>
              <Text style={sf.campoLabel}>📝 Detalle de la falla</Text>
              <TextInput style={[sf.input, se.textarea]}
                value={form.detalle_falla} onChangeText={set('detalle_falla')}
                placeholder="Describe el problema con detalle..."
                placeholderTextColor="#94A3B8"
                multiline numberOfLines={4} textAlignVertical="top" />
            </View>

          </ScrollView>

          <View style={sf.footer}>
            <TouchableOpacity
              style={[sf.btnGuardar, { backgroundColor: '#6D28D9' }, guardando && sf.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sf.btnGuardarTxt}>🔧 Abrir caso</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: ver / comentar / cerrar Equipo Dañado ───────────────────────────── */
function ModalVerEquipo({ visible, onClose, registro, onGuardado }) {
  const [comentarios,      setComentarios]      = useState([]);
  const [nuevoComentario,  setNuevoComentario]  = useState('');
  const [guardandoCom,     setGuardandoCom]     = useState(false);
  const [modoFinalizar,    setModoFinalizar]    = useState(false);
  const [formFin,          setFormFin]          = useState({ fecha_fin: '', comentario_fin: '' });
  const [guardandoFin,     setGuardandoFin]     = useState(false);

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase
      .from('comentarios_equipo')
      .select('*')
      .eq('incidencia_id', registro.id)
      .order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario('');
    setModoFinalizar(false);
    setFormFin({ fecha_fin: fechaHoy(), comentario_fin: '' });
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('comentarios_equipo').insert({
        incidencia_id: registro.id,
        tecnico_id:    user?.id ?? null,
        comentario:    nuevoComentario.trim(),
      });
      if (error) throw error;
      setNuevoComentario('');
      cargarComentarios();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true);
    try {
      const { error } = await supabase
        .from('incidencias_equipos')
        .update({
          estado:         'cerrado',
          fecha_fin:      formFin.fecha_fin      || null,
          comentario_fin: formFin.comentario_fin || null,
        })
        .eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardandoFin(false); }
  }

  if (!registro) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={[sf.sheet, { maxHeight: '95%' }]}>
          <View style={[sf.sheetHeader, { backgroundColor: abierto ? '#6D28D9' : '#166534' }]}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>🔧 {EQUIPO_LABELS[registro.equipo] || registro.equipo}</Text>
                <Text style={sf.sheetSub}>
                  {abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'}{registro.tipo_dano ? `  ·  ${DANO_LABELS[registro.tipo_dano] || registro.tipo_dano}` : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>

            {/* Info del caso */}
            <View style={sr.infoBox}>
              <View style={sr.infoFila}>
                <Text style={sr.infoLabel}>📅 Fecha</Text>
                <Text style={sr.infoVal}>{fmtFecha(registro.fecha)}</Text>
              </View>
              {registro.numero_activo ? (
                <View style={sr.infoFila}>
                  <Text style={sr.infoLabel}>🏷 Activo</Text>
                  <Text style={sr.infoVal}>{registro.numero_activo}</Text>
                </View>
              ) : null}
              {registro.detalle_falla ? (
                <View style={[sr.infoFila, { alignItems: 'flex-start' }]}>
                  <Text style={[sr.infoLabel, { marginTop: 2 }]}>📝 Falla</Text>
                  <Text style={[sr.infoVal, { flex: 1 }]}>{registro.detalle_falla}</Text>
                </View>
              ) : null}
            </View>

            {/* Avances / Comentarios */}
            <View style={sf.seccionHeader}>
              <View style={sf.seccionLinea} />
              <Text style={sf.seccionLabel}>💬 AVANCES</Text>
              <View style={sf.seccionLinea} />
            </View>

            {comentarios.length === 0 ? (
              <View style={se.emptyComents}>
                <Text style={se.emptyCommentsTxt}>Sin avances registrados aún</Text>
              </View>
            ) : (
              comentarios.map((c, i) => (
                <View key={c.id || i} style={se.comentarioCard}>
                  <Text style={se.comentarioTxt}>{c.comentario}</Text>
                  <Text style={se.comentarioFecha}>{fmtDateTime(c.created_at)}</Text>
                </View>
              ))
            )}

            {/* Agregar comentario */}
            {abierto && (
              <View style={se.addCommentBox}>
                <TextInput style={[sf.input, se.textarea]}
                  value={nuevoComentario} onChangeText={setNuevoComentario}
                  placeholder="Agregar avance o comentario..."
                  placeholderTextColor="#94A3B8"
                  multiline numberOfLines={3} textAlignVertical="top" />
                <TouchableOpacity
                  style={[se.addCommentBtn, (!nuevoComentario.trim() || guardandoCom) && sf.btnDisabled]}
                  onPress={agregarComentario}
                  disabled={!nuevoComentario.trim() || guardandoCom} activeOpacity={0.8}>
                  {guardandoCom
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={se.addCommentBtnTxt}>➕ Agregar avance</Text>
                  }
                </TouchableOpacity>
              </View>
            )}

            {/* Sección finalizar */}
            {abierto && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>✅ CERRAR CASO</Text>
                  <View style={sf.seccionLinea} />
                </View>

                {!modoFinalizar ? (
                  <TouchableOpacity style={se.btnFinalizarOutline}
                    onPress={() => setModoFinalizar(true)} activeOpacity={0.8}>
                    <Text style={se.btnFinalizarOutlineTxt}>✅ Finalizar caso</Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    <CampoFecha value={formFin.fecha_fin}
                      onChange={v => setFormFin(f => ({ ...f, fecha_fin: v }))} />
                    <View style={sf.campo}>
                      <Text style={sf.campoLabel}>💬 Comentario de cierre (opcional)</Text>
                      <TextInput style={[sf.input, se.textarea]}
                        value={formFin.comentario_fin}
                        onChangeText={v => setFormFin(f => ({ ...f, comentario_fin: v }))}
                        placeholder="Notas sobre la resolución..."
                        placeholderTextColor="#94A3B8"
                        multiline numberOfLines={4} textAlignVertical="top" />
                    </View>
                  </>
                )}
              </>
            )}

            {/* Info cierre (si ya cerrado) */}
            {!abierto && (registro.fecha_fin || registro.comentario_fin) && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>✅ CIERRE DEL CASO</Text>
                  <View style={sf.seccionLinea} />
                </View>
                <View style={[sr.infoBox, { borderColor: '#DCFCE7', backgroundColor: '#F0FDF4' }]}>
                  {registro.fecha_fin && (
                    <View style={sr.infoFila}>
                      <Text style={sr.infoLabel}>📅 Fecha cierre</Text>
                      <Text style={sr.infoVal}>{fmtFecha(registro.fecha_fin)}</Text>
                    </View>
                  )}
                  {registro.comentario_fin && (
                    <View style={[sr.infoFila, { alignItems: 'flex-start' }]}>
                      <Text style={[sr.infoLabel, { marginTop: 2 }]}>💬 Resolución</Text>
                      <Text style={[sr.infoVal, { flex: 1 }]}>{registro.comentario_fin}</Text>
                    </View>
                  )}
                </View>
              </>
            )}

          </ScrollView>

          {abierto && modoFinalizar && (
            <View style={sf.footer}>
              <TouchableOpacity
                style={[sf.btnGuardar, { backgroundColor: '#166534' }, guardandoFin && sf.btnDisabled]}
                onPress={finalizar} disabled={guardandoFin} activeOpacity={0.85}>
                {guardandoFin
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={sf.btnGuardarTxt}>✅ Cerrar caso</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta: Equipo Dañado ─────────────────────────────────────────────────── */
function TarjetaEquipo({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onEditar(item)} activeOpacity={0.75}>
      <View style={[s.tarjetaBarra, { backgroundColor: abierto ? '#F59E0B' : '#22C55E' }]} />
      <View style={s.tarjetaCuerpo}>
        <View style={s.tarjetaTop}>
          <Text style={[s.tarjetaTipo, { color: '#6D28D9' }]}>🔧 Equipo Dañado</Text>
          <View style={[s.badgeServidor, { backgroundColor: abierto ? '#FEE2E2' : '#DCFCE7' }]}>
            <Text style={[s.badgeServidorTxt, { color: abierto ? '#DC2626' : '#16A34A' }]}>
              {abierto ? '🔴 Abierto' : '✅ Cerrado'}
            </Text>
          </View>
          <Text style={s.tarjetaFecha}>{fmtFecha(item.fecha)}</Text>
        </View>
        <Text style={s.tarjetaLocalidad} numberOfLines={1}>
          {EQUIPO_LABELS[item.equipo] || item.equipo || '—'}
          {item.numero_activo ? `  ·  ${item.numero_activo}` : ''}
        </Text>
        {item.tipo_dano ? (
          <Text style={[s.tarjetaHorario, { marginBottom: 4 }]}>
            ⚠️ {DANO_LABELS[item.tipo_dano] || item.tipo_dano}
          </Text>
        ) : null}
        {item.detalle_falla ? (
          <Text style={[s.tarjetaHorario, { fontStyle: 'italic' }]} numberOfLines={2}>
            {item.detalle_falla}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

/* ── Modal: nueva incidencia Aire Acondicionado ─────────────────────────────── */
const VACIO_AC = { fecha: '', numero_ticket: '', codigo_activo: '', ubicacion: '', area: '', capacidad: '', comentarios: '' };

function ModalAC({ visible, onClose, onGuardado }) {
  const [form,            setForm]            = useState(VACIO_AC);
  const [guardando,       setGuardando]       = useState(false);
  const [equipos,         setEquipos]         = useState([]);
  const [cargandoEquipos, setCargandoEquipos] = useState(false);

  // Igual que la web: primero se elige la ubicación y luego el equipo de esa ubicación
  useEffect(() => {
    if (!visible) return;
    setForm({ ...VACIO_AC, fecha: fechaHoy() });
    setCargandoEquipos(true);
    supabase.from('inventario_ac').select('activo, ubicacion, area, capacidad')
      .order('ubicacion', { ascending: true })
      .then(({ data }) => { setEquipos(data || []); setCargandoEquipos(false); },
            () => setCargandoEquipos(false));
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  const ubicaciones = [...new Set(equipos.map(e => (e.ubicacion || '').trim()).filter(Boolean))].sort();
  const equiposDeUbicacion = equipos.filter(e => (e.ubicacion || '').trim() === form.ubicacion);

  function elegirUbicacion(ubicacion) {
    setForm(f => ({ ...f, ubicacion, codigo_activo: '', area: '', capacidad: '' }));
  }

  function elegirEquipo(codigo) {
    const eq = equipos.find(e => String(e.activo) === String(codigo));
    setForm(f => ({ ...f, codigo_activo: String(codigo), area: eq?.area || '', capacidad: eq?.capacidad || '' }));
  }

  async function guardar() {
    if (!form.fecha)              { Alert.alert('Campo requerido', 'Selecciona la fecha.'); return; }
    if (!form.ubicacion)          { Alert.alert('Campo requerido', 'Selecciona la ubicación.'); return; }
    if (!form.codigo_activo.trim()) { Alert.alert('Campo requerido', 'Selecciona el equipo.'); return; }
    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('incidencias_ac').insert({
        tecnico_id:     user?.id ?? null,
        fecha:          form.fecha,
        numero_ticket:  form.numero_ticket.trim() || null,
        codigo_activo:  form.codigo_activo.trim(),
        ubicacion:      form.ubicacion  || null,
        area:           form.area       || null,
        capacidad:      form.capacidad  || null,
        comentarios:    form.comentarios.trim() || null,
        estado:         'abierto',
      });
      if (error) throw error;
      onGuardado();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardando(false); }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sf.sheet}>
          <View style={[sf.sheetHeader, { backgroundColor: '#0891B2' }]}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>❄️ Aire Acondicionado</Text>
                <Text style={sf.sheetSub}>Nueva incidencia</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>

            <CampoFecha value={form.fecha} onChange={set('fecha')} />

            <View style={sf.campo}>
              <Text style={sf.campoLabel}>🎫 N° de Ticket <Text style={sf.campoOpcional}>(opcional)</Text></Text>
              <TextInput
                style={sf.input}
                value={form.numero_ticket}
                onChangeText={set('numero_ticket')}
                placeholder="Ej: TKT-001"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
              />
            </View>

            <SelectorLista
              label="📍 Ubicación"
              value={form.ubicacion}
              onChange={elegirUbicacion}
              opciones={ubicaciones}
              placeholder={cargandoEquipos ? 'Cargando ubicaciones...' : 'Selecciona la ubicación'}
              cargando={cargandoEquipos}
              vacioTexto="No hay aires acondicionados con ubicación en el inventario."
            />

            <SelectorLista
              label="🏷 Equipo (código de activo)"
              value={form.codigo_activo}
              onChange={elegirEquipo}
              opciones={equiposDeUbicacion.map(e => ({
                value: String(e.activo),
                label: `${e.activo}${e.capacidad ? ` — ${e.capacidad} BTU` : ''}`,
              }))}
              placeholder="Selecciona el equipo"
              disabled={!form.ubicacion}
              disabledTexto="Primero elige la ubicación"
            />

            {form.codigo_activo && (form.area || form.capacidad) ? (
              <View style={sac.infoBox}>
                <Text style={sac.infoTitle}>❄️ Información del equipo</Text>
                {form.area ? (
                  <View style={sac.infoFila}>
                    <Text style={sac.infoLabel}>📂 Área</Text>
                    <Text style={sac.infoVal}>{form.area}</Text>
                  </View>
                ) : null}
                {form.capacidad ? (
                  <View style={sac.infoFila}>
                    <Text style={sac.infoLabel}>🌡 Capacidad</Text>
                    <Text style={sac.infoVal}>{form.capacidad} BTU</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <View style={sf.campo}>
              <Text style={sf.campoLabel}>💬 Comentarios</Text>
              <TextInput
                style={[sf.input, se.textarea]}
                value={form.comentarios}
                onChangeText={v => set('comentarios')(v.toUpperCase())}
                placeholder="Describe el problema o incidencia..."
                placeholderTextColor="#94A3B8"
                multiline numberOfLines={4} textAlignVertical="top"
                autoCapitalize="characters"
              />
            </View>

          </ScrollView>

          <View style={sf.footer}>
            <TouchableOpacity
              style={[sf.btnGuardar, { backgroundColor: '#0891B2' }, guardando && sf.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sf.btnGuardarTxt}>❄️ Registrar incidencia</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: ver / comentar / cerrar AC ──────────────────────────────────────── */
function ModalVerAC({ visible, onClose, registro, onGuardado }) {
  const [comentarios,     setComentarios]     = useState([]);
  const [nuevoComentario, setNuevoComentario] = useState('');
  const [guardandoCom,    setGuardandoCom]    = useState(false);
  const [modoFinalizar,   setModoFinalizar]   = useState(false);
  const [formFin,         setFormFin]         = useState({ fecha_fin: '' });
  const [guardandoFin,    setGuardandoFin]    = useState(false);

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase.from('comentarios_ac').select('*')
      .eq('incidencia_id', registro.id).order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario('');
    setModoFinalizar(false);
    setFormFin({ fecha_fin: fechaHoy() });
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('comentarios_ac').insert({
        incidencia_id: registro.id,
        tecnico_id:    user?.id ?? null,
        comentario:    nuevoComentario.trim().toUpperCase(),
      });
      if (error) throw error;
      setNuevoComentario('');
      cargarComentarios();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true);
    try {
      const { error } = await supabase
        .from('incidencias_ac')
        .update({ estado: 'cerrado', fecha_fin: formFin.fecha_fin || null })
        .eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardandoFin(false); }
  }

  if (!registro) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={[sf.sheet, { maxHeight: '95%' }]}>
          <View style={[sf.sheetHeader, { backgroundColor: abierto ? '#0891B2' : '#166534' }]}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>❄️ Aire Acondicionado</Text>
                <Text style={sf.sheetSub}>
                  {abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'} · Activo {registro.codigo_activo}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            <View style={sr.infoBox}>
              {registro.numero_ticket ? (
                <View style={sr.infoFila}>
                  <Text style={sr.infoLabel}>🎫 Ticket</Text>
                  <Text style={sr.infoVal}>{registro.numero_ticket}</Text>
                </View>
              ) : null}
              <View style={sr.infoFila}>
                <Text style={sr.infoLabel}>🏷 Activo</Text>
                <Text style={sr.infoVal}>{registro.codigo_activo}</Text>
              </View>
              <View style={sr.infoFila}>
                <Text style={sr.infoLabel}>📅 Fecha</Text>
                <Text style={sr.infoVal}>{fmtFecha(registro.fecha)}</Text>
              </View>
              {registro.ubicacion ? (
                <View style={sr.infoFila}>
                  <Text style={sr.infoLabel}>📍 Ubicación</Text>
                  <Text style={sr.infoVal}>{registro.ubicacion}</Text>
                </View>
              ) : null}
              {registro.area ? (
                <View style={sr.infoFila}>
                  <Text style={sr.infoLabel}>📂 Área</Text>
                  <Text style={sr.infoVal}>{registro.area}</Text>
                </View>
              ) : null}
              {registro.capacidad ? (
                <View style={sr.infoFila}>
                  <Text style={sr.infoLabel}>🌡 Capacidad</Text>
                  <Text style={sr.infoVal}>{registro.capacidad} BTU</Text>
                </View>
              ) : null}
              {registro.comentarios ? (
                <View style={[sr.infoFila, { alignItems: 'flex-start' }]}>
                  <Text style={[sr.infoLabel, { marginTop: 2 }]}>💬 Detalle</Text>
                  <Text style={[sr.infoVal, { flex: 1 }]}>{registro.comentarios}</Text>
                </View>
              ) : null}
            </View>

            <View style={sf.seccionHeader}>
              <View style={sf.seccionLinea} />
              <Text style={sf.seccionLabel}>💬 AVANCES</Text>
              <View style={sf.seccionLinea} />
            </View>

            {comentarios.length === 0 ? (
              <View style={se.emptyComents}>
                <Text style={se.emptyCommentsTxt}>Sin avances registrados aún</Text>
              </View>
            ) : (
              comentarios.map((c, i) => (
                <View key={c.id || i} style={se.comentarioCard}>
                  <Text style={se.comentarioTxt}>{c.comentario}</Text>
                  <Text style={se.comentarioFecha}>{fmtDateTime(c.created_at)}</Text>
                </View>
              ))
            )}

            {abierto && (
              <View style={se.addCommentBox}>
                <TextInput style={[sf.input, se.textarea]}
                  value={nuevoComentario}
                  onChangeText={v => setNuevoComentario(v.toUpperCase())}
                  placeholder="Agregar avance o comentario..."
                  placeholderTextColor="#94A3B8"
                  multiline numberOfLines={3} textAlignVertical="top"
                  autoCapitalize="characters"
                />
                <TouchableOpacity
                  style={[se.addCommentBtn, { backgroundColor: '#0891B2' }, (!nuevoComentario.trim() || guardandoCom) && sf.btnDisabled]}
                  onPress={agregarComentario}
                  disabled={!nuevoComentario.trim() || guardandoCom} activeOpacity={0.8}>
                  {guardandoCom
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={se.addCommentBtnTxt}>➕ Agregar avance</Text>
                  }
                </TouchableOpacity>
              </View>
            )}

            {abierto && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>✅ CERRAR CASO</Text>
                  <View style={sf.seccionLinea} />
                </View>
                {!modoFinalizar ? (
                  <TouchableOpacity style={se.btnFinalizarOutline}
                    onPress={() => setModoFinalizar(true)} activeOpacity={0.8}>
                    <Text style={se.btnFinalizarOutlineTxt}>✅ Finalizar caso</Text>
                  </TouchableOpacity>
                ) : (
                  <CampoFecha value={formFin.fecha_fin}
                    onChange={v => setFormFin(f => ({ ...f, fecha_fin: v }))} />
                )}
              </>
            )}

            {!abierto && registro.fecha_fin && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>✅ CIERRE DEL CASO</Text>
                  <View style={sf.seccionLinea} />
                </View>
                <View style={[sr.infoBox, { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}>
                  <View style={sr.infoFila}>
                    <Text style={[sr.infoLabel, { color: '#166534' }]}>📅 Fecha cierre</Text>
                    <Text style={sr.infoVal}>{fmtFecha(registro.fecha_fin)}</Text>
                  </View>
                </View>
              </>
            )}

          </ScrollView>

          {abierto && modoFinalizar && (
            <View style={sf.footer}>
              <TouchableOpacity
                style={[sf.btnGuardar, { backgroundColor: '#166534' }, guardandoFin && sf.btnDisabled]}
                onPress={finalizar} disabled={guardandoFin} activeOpacity={0.85}>
                {guardandoFin
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={sf.btnGuardarTxt}>✅ Cerrar caso</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta: Aire Acondicionado ────────────────────────────────────────────── */
function TarjetaAC({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onEditar(item)} activeOpacity={0.75}>
      <View style={[s.tarjetaBarra, { backgroundColor: abierto ? '#0891B2' : '#22C55E' }]} />
      <View style={s.tarjetaCuerpo}>
        <View style={s.tarjetaTop}>
          <Text style={[s.tarjetaTipo, { color: '#0891B2' }]}>❄️ Aire Acondicionado</Text>
          <View style={[s.badgeServidor, { backgroundColor: abierto ? '#ECFEFF' : '#DCFCE7' }]}>
            <Text style={[s.badgeServidorTxt, { color: abierto ? '#0891B2' : '#16A34A' }]}>
              {abierto ? '🔴 Abierto' : '✅ Cerrado'}
            </Text>
          </View>
          <Text style={s.tarjetaFecha}>{fmtFecha(item.fecha)}</Text>
        </View>
        <Text style={s.tarjetaLocalidad} numberOfLines={1}>
          Activo: {item.codigo_activo || '—'}
        </Text>
        {(item.ubicacion || item.area) ? (
          <Text style={[s.tarjetaHorario, { marginBottom: 4 }]}>
            {[item.ubicacion, item.area].filter(Boolean).join('  ·  ')}
          </Text>
        ) : null}
        {item.comentarios ? (
          <Text style={[s.tarjetaHorario, { fontStyle: 'italic' }]} numberOfLines={2}>
            {item.comentarios}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   INCIDENCIAS DE EQUIPOS DEL INVENTARIO: UPS e IMPRESORAS
   Mismo flujo que la web: se elige el equipo del inventario, se registra la
   incidencia, se agregan avances y se cierra el caso. Las dos usan la misma
   estructura, así que se describen con una configuración y comparten los modales.
   ══════════════════════════════════════════════════════════════════════════════ */
const INCIDENCIAS_INVENTARIO = {
  ups: {
    tabla:            'incidencias_ups',
    tablaComentarios: 'comentarios_ups',
    titulo:           '🔋 UPS',
    color:            '#0F766E',
    infoBg:           '#F0FDFA',
    infoBorde:        '#99F6E4',
    inventario:       { tabla: 'ups', select: 'id, nombre, serie', orden: 'nombre' },
    etiquetaBuscar:   '🔋 UPS del inventario',
    placeholder:      'Selecciona el UPS',
    vacio:            'No hay UPS registrados en el inventario.',
    requerido:        'Selecciona un UPS del inventario.',
    opcion:  u => ({ value: u.id, label: `${u.nombre || 'Sin nombre'}${u.serie ? ` — S/N ${u.serie}` : ''}` }),
    aFila:   u => ({ ups_id: u.id, ups_nombre: u.nombre, ups_serie: u.serie || null }),
    nombre:  r => r.ups_nombre || '',
    detalle: r => [
      ['🔋 UPS',   r.ups_nombre],
      ['🔢 Serie', r.ups_serie],
    ],
    textoBusqueda: r => [r.ups_nombre, r.ups_serie],
  },
  impresora: {
    tabla:            'incidencias_impresoras',
    tablaComentarios: 'comentarios_impresora',
    titulo:           '🖨️ Impresoras',
    color:            '#C2410C',
    infoBg:           '#FFF7ED',
    infoBorde:        '#FED7AA',
    inventario:       { tabla: 'impresoras', select: 'id, activo, modelo, ubicacion', orden: 'modelo' },
    etiquetaBuscar:   '🖨️ Impresora del inventario',
    placeholder:      'Selecciona la impresora',
    vacio:            'No hay impresoras registradas en el inventario.',
    requerido:        'Selecciona una impresora del inventario.',
    opcion:  i => ({
      value: i.id,
      label: [i.modelo || 'Sin modelo', i.activo && `Activo ${i.activo}`, i.ubicacion].filter(Boolean).join(' — '),
    }),
    aFila:   i => ({ impresora_id: i.id, impresora_modelo: i.modelo, impresora_activo: i.activo || null }),
    nombre:  r => r.impresora_modelo || '',
    detalle: r => [
      ['🖨️ Modelo', r.impresora_modelo],
      ['🏷 Activo', r.impresora_activo],
    ],
    textoBusqueda: r => [r.impresora_modelo, r.impresora_activo],
  },
};

/* ── Modal: nueva incidencia de UPS / Impresora ────────────────────────────── */
function ModalIncidenciaInventario({ tipo, visible, onClose, onGuardado }) {
  const cfg = INCIDENCIAS_INVENTARIO[tipo];
  const [fecha,       setFecha]       = useState('');
  const [equipoId,    setEquipoId]    = useState('');
  const [comentarios, setComentarios] = useState('');
  const [equipos,     setEquipos]     = useState([]);
  const [cargando,    setCargando]    = useState(false);
  const [guardando,   setGuardando]   = useState(false);

  useEffect(() => {
    if (!visible) return;
    setFecha(fechaHoy());
    setEquipoId('');
    setComentarios('');
    setCargando(true);
    const inv = cfg.inventario;
    supabase.from(inv.tabla).select(inv.select).order(inv.orden)
      .then(({ data }) => { setEquipos(data || []); setCargando(false); },
            () => setCargando(false));
  }, [visible, tipo]);

  const equipo = equipos.find(e => e.id === equipoId);

  async function guardar() {
    if (!fecha)  { Alert.alert('Campo requerido', 'Selecciona la fecha.'); return; }
    if (!equipo) { Alert.alert('Campo requerido', cfg.requerido); return; }
    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from(cfg.tabla).insert({
        tecnico_id:  user?.id ?? null,
        fecha,
        ...cfg.aFila(equipo),
        comentarios: comentarios.trim().toUpperCase() || null,
        estado:      'abierto',
      });
      if (error) throw error;
      onGuardado();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardando(false); }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sf.sheet}>
          <View style={[sf.sheetHeader, { backgroundColor: cfg.color }]}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>{cfg.titulo}</Text>
                <Text style={sf.sheetSub}>Nueva incidencia</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>

            <SelectorLista
              label={cfg.etiquetaBuscar}
              value={equipoId}
              onChange={setEquipoId}
              opciones={equipos.map(cfg.opcion)}
              placeholder={cargando ? 'Cargando inventario...' : cfg.placeholder}
              cargando={cargando}
              vacioTexto={cfg.vacio}
            />

            {equipo ? (
              <View style={[sac.infoBox, { backgroundColor: cfg.infoBg, borderColor: cfg.infoBorde }]}>
                <Text style={[sac.infoTitle, { color: cfg.color }]}>Equipo seleccionado</Text>
                {cfg.detalle(cfg.aFila(equipo)).filter(([, v]) => v).map(([label, v]) => (
                  <View key={label} style={sac.infoFila}>
                    <Text style={sac.infoLabel}>{label}</Text>
                    <Text style={sac.infoVal}>{v}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <CampoFecha value={fecha} onChange={setFecha} />

            <View style={sf.campo}>
              <Text style={sf.campoLabel}>💬 Observaciones</Text>
              <TextInput
                style={[sf.input, se.textarea]}
                value={comentarios}
                onChangeText={v => setComentarios(v.toUpperCase())}
                placeholder="Describe el problema o incidencia..."
                placeholderTextColor="#94A3B8"
                multiline numberOfLines={4} textAlignVertical="top"
                autoCapitalize="characters"
              />
            </View>
          </ScrollView>

          <View style={sf.footer}>
            <TouchableOpacity
              style={[sf.btnGuardar, { backgroundColor: cfg.color }, guardando && sf.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sf.btnGuardarTxt}>{cfg.titulo.split(' ')[0]} Registrar incidencia</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: ver / comentar / cerrar UPS o Impresora ─────────────────────────── */
function ModalVerIncidenciaInventario({ tipo, visible, onClose, registro, onGuardado }) {
  const cfg = INCIDENCIAS_INVENTARIO[tipo];
  const [comentarios,     setComentarios]     = useState([]);
  const [nuevoComentario, setNuevoComentario] = useState('');
  const [guardandoCom,    setGuardandoCom]    = useState(false);
  const [modoFinalizar,   setModoFinalizar]   = useState(false);
  const [fechaFin,        setFechaFin]        = useState('');
  const [guardandoFin,    setGuardandoFin]    = useState(false);

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase.from(cfg.tablaComentarios).select('*')
      .eq('incidencia_id', registro.id).order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario('');
    setModoFinalizar(false);
    setFechaFin(fechaHoy());
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from(cfg.tablaComentarios).insert({
        incidencia_id: registro.id,
        tecnico_id:    user?.id ?? null,
        comentario:    nuevoComentario.trim().toUpperCase(),
      });
      if (error) throw error;
      setNuevoComentario('');
      cargarComentarios();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true);
    try {
      const { error } = await supabase.from(cfg.tabla)
        .update({ estado: 'cerrado', fecha_fin: fechaFin || null })
        .eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardandoFin(false); }
  }

  if (!registro) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={[sf.sheet, { maxHeight: '95%' }]}>
          <View style={[sf.sheetHeader, { backgroundColor: abierto ? cfg.color : '#166534' }]}>
            <View style={sf.dragArea}><View style={sf.dragPill} /></View>
            <View style={sf.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sf.sheetTitulo}>{cfg.titulo}</Text>
                <Text style={sf.sheetSub} numberOfLines={1}>
                  {abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'} · {cfg.nombre(registro)}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sf.closeBtn}>
                <Text style={sf.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sf.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>

            <View style={sr.infoBox}>
              {cfg.detalle(registro).filter(([, v]) => v).map(([label, v]) => (
                <View key={label} style={sr.infoFila}>
                  <Text style={sr.infoLabel}>{label}</Text>
                  <Text style={sr.infoVal}>{v}</Text>
                </View>
              ))}
              <View style={sr.infoFila}>
                <Text style={sr.infoLabel}>📅 Fecha</Text>
                <Text style={sr.infoVal}>{fmtFecha(registro.fecha)}</Text>
              </View>
              {registro.comentarios ? (
                <View style={[sr.infoFila, { alignItems: 'flex-start' }]}>
                  <Text style={[sr.infoLabel, { marginTop: 2 }]}>💬 Detalle</Text>
                  <Text style={[sr.infoVal, { flex: 1 }]}>{registro.comentarios}</Text>
                </View>
              ) : null}
            </View>

            <View style={sf.seccionHeader}>
              <View style={sf.seccionLinea} />
              <Text style={sf.seccionLabel}>💬 AVANCES</Text>
              <View style={sf.seccionLinea} />
            </View>

            {comentarios.length === 0 ? (
              <View style={se.emptyComents}>
                <Text style={se.emptyCommentsTxt}>Sin avances registrados aún</Text>
              </View>
            ) : (
              comentarios.map((c, i) => (
                <View key={c.id || i} style={se.comentarioCard}>
                  <Text style={se.comentarioTxt}>{c.comentario}</Text>
                  <Text style={se.comentarioFecha}>{fmtDateTime(c.created_at)}</Text>
                </View>
              ))
            )}

            {abierto && (
              <View style={se.addCommentBox}>
                <TextInput style={[sf.input, se.textarea]}
                  value={nuevoComentario}
                  onChangeText={v => setNuevoComentario(v.toUpperCase())}
                  placeholder="Agregar avance o comentario..."
                  placeholderTextColor="#94A3B8"
                  multiline numberOfLines={3} textAlignVertical="top"
                  autoCapitalize="characters"
                />
                <TouchableOpacity
                  style={[se.addCommentBtn, { backgroundColor: cfg.color }, (!nuevoComentario.trim() || guardandoCom) && sf.btnDisabled]}
                  onPress={agregarComentario}
                  disabled={!nuevoComentario.trim() || guardandoCom} activeOpacity={0.8}>
                  {guardandoCom
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={se.addCommentBtnTxt}>➕ Agregar avance</Text>
                  }
                </TouchableOpacity>
              </View>
            )}

            {abierto && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>✅ CERRAR CASO</Text>
                  <View style={sf.seccionLinea} />
                </View>
                {!modoFinalizar ? (
                  <TouchableOpacity style={se.btnFinalizarOutline}
                    onPress={() => setModoFinalizar(true)} activeOpacity={0.8}>
                    <Text style={se.btnFinalizarOutlineTxt}>✅ Finalizar caso</Text>
                  </TouchableOpacity>
                ) : (
                  <CampoFecha value={fechaFin} onChange={setFechaFin} />
                )}
              </>
            )}

            {!abierto && registro.fecha_fin && (
              <>
                <View style={sf.seccionHeader}>
                  <View style={sf.seccionLinea} />
                  <Text style={sf.seccionLabel}>✅ CIERRE DEL CASO</Text>
                  <View style={sf.seccionLinea} />
                </View>
                <View style={[sr.infoBox, { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}>
                  <View style={sr.infoFila}>
                    <Text style={[sr.infoLabel, { color: '#166534' }]}>📅 Fecha cierre</Text>
                    <Text style={sr.infoVal}>{fmtFecha(registro.fecha_fin)}</Text>
                  </View>
                </View>
              </>
            )}
          </ScrollView>

          {abierto && modoFinalizar && (
            <View style={sf.footer}>
              <TouchableOpacity
                style={[sf.btnGuardar, { backgroundColor: '#166534' }, guardandoFin && sf.btnDisabled]}
                onPress={finalizar} disabled={guardandoFin} activeOpacity={0.85}>
                {guardandoFin
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={sf.btnGuardarTxt}>✅ Cerrar caso</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta: UPS / Impresora ───────────────────────────────────────────────── */
function TarjetaIncidenciaInventario({ item, onEditar }) {
  const cfg = INCIDENCIAS_INVENTARIO[item._tipo];
  const abierto = item.estado === 'abierto';
  const extra = cfg.detalle(item).slice(1).map(([, v]) => v).filter(Boolean).join('  ·  ');
  return (
    <TouchableOpacity style={s.tarjeta} onPress={() => onEditar(item)} activeOpacity={0.75}>
      <View style={[s.tarjetaBarra, { backgroundColor: abierto ? cfg.color : '#22C55E' }]} />
      <View style={s.tarjetaCuerpo}>
        <View style={s.tarjetaTop}>
          <Text style={[s.tarjetaTipo, { color: cfg.color }]}>{cfg.titulo}</Text>
          <View style={[s.badgeServidor, { backgroundColor: abierto ? cfg.infoBg : '#DCFCE7' }]}>
            <Text style={[s.badgeServidorTxt, { color: abierto ? cfg.color : '#16A34A' }]}>
              {abierto ? '🔴 Abierto' : '✅ Cerrado'}
            </Text>
          </View>
          <Text style={s.tarjetaFecha}>{fmtFecha(item.fecha)}</Text>
        </View>
        <Text style={s.tarjetaLocalidad} numberOfLines={1}>{cfg.nombre(item) || '—'}</Text>
        {extra ? <Text style={[s.tarjetaHorario, { marginBottom: 4 }]}>{extra}</Text> : null}
        {item.comentarios ? (
          <Text style={[s.tarjetaHorario, { fontStyle: 'italic' }]} numberOfLines={2}>
            {item.comentarios}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

/* ── Pantalla principal ─────────────────────────────────────────────────────── */
export default function IncidenciasScreen({ onMenuPress }) {
  const insets = useSafeAreaInsets();
  const [lista,       setLista]       = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [busqueda,    setBusqueda]    = useState('');
  const [modalTipo,      setModalTipo]      = useState(false);
  const [modalEnerg,     setModalEnerg]     = useState(false);
  const [seleccion,      setSeleccion]      = useState(null);
  const [modalRed,        setModalRed]        = useState(false);
  const [modalFinalRed,   setModalFinalRed]   = useState(false);
  const [seleccionRed,    setSeleccionRed]    = useState(null);
  const [modalEquipo,     setModalEquipo]     = useState(false);
  const [modalVerEquipo,  setModalVerEquipo]  = useState(false);
  const [seleccionEquipo, setSeleccionEquipo] = useState(null);
  const [modalAC,         setModalAC]         = useState(false);
  const [modalVerAC,      setModalVerAC]      = useState(false);
  const [seleccionAC,     setSeleccionAC]     = useState(null);
  // UPS e Impresoras: tipo del modal abierto ('ups' | 'impresora' | null)
  const [nuevaInv,        setNuevaInv]        = useState(null);
  const [verInv,          setVerInv]          = useState(null);
  const [seleccionInv,    setSeleccionInv]    = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const [
      { data: energData }, { data: redData }, { data: equipoData }, { data: acData },
      { data: upsData }, { data: impData },
    ] = await Promise.all([
      supabase.from('incidencias_energia').select('*').order('fecha',         { ascending: false }),
      supabase.from('incidencias_red').select('*').order('fecha_inicio',  { ascending: false }),
      supabase.from('incidencias_equipos').select('*').order('fecha',     { ascending: false }),
      supabase.from('incidencias_ac').select('*').order('fecha',          { ascending: false }),
      supabase.from('incidencias_ups').select('*').order('fecha',         { ascending: false }),
      supabase.from('incidencias_impresoras').select('*').order('fecha',  { ascending: false }),
    ]);
    const energ  = (energData   || []).map(r => ({ ...r, _tipo: 'energia' }));
    const red    = (redData     || []).map(r => ({ ...r, _tipo: 'red' }));
    const equipo = (equipoData  || []).map(r => ({ ...r, _tipo: 'equipo' }));
    const ac     = (acData      || []).map(r => ({ ...r, _tipo: 'ac' }));
    const ups    = (upsData     || []).map(r => ({ ...r, _tipo: 'ups' }));
    const imp    = (impData     || []).map(r => ({ ...r, _tipo: 'impresora' }));
    const getDate = r =>
      r._tipo === 'red' ? (r.fecha_inicio || '') : (r.fecha || '');
    const todo = [...energ, ...red, ...equipo, ...ac, ...ups, ...imp].sort((a, b) =>
      getDate(b).localeCompare(getDate(a))
    );
    setLista(todo);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  /* KPIs */
  const energiaItems  = lista.filter(r => r._tipo === 'energia');
  const redItems      = lista.filter(r => r._tipo === 'red');
  const equipoItems   = lista.filter(r => r._tipo === 'equipo');
  const acItems       = lista.filter(r => r._tipo === 'ac');
  const totalCortes   = energiaItems.length;
  const totalCaidasRed  = redItems.length;
  const totalEquipos    = equipoItems.length;
  const totalAC         = acItems.length;
  const totalUps        = lista.filter(r => r._tipo === 'ups').length;
  const totalImpresoras = lista.filter(r => r._tipo === 'impresora').length;
  // Energía no tiene estado abierto/cerrado; el resto de tipos sí
  const casosAbiertos   = lista.filter(r => r._tipo !== 'energia' && r.estado === 'abierto').length;

  /* Filtro búsqueda */
  const filtrados = lista.filter(r => {
    const q = busqueda.toLowerCase();
    if (!q) return true;
    if (r._tipo === 'energia') return [r.localidad, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'red')     return [r.numero_ticket, r.tipo, r.fecha_inicio].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'equipo')  return [r.equipo, r.numero_activo, r.detalle_falla, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'ac')      return [r.codigo_activo, r.ubicacion, r.area, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    if (INCIDENCIAS_INVENTARIO[r._tipo])
      return [...INCIDENCIAS_INVENTARIO[r._tipo].textoBusqueda(r), r.comentarios, r.fecha]
        .some(v => String(v || '').toLowerCase().includes(q));
    return true;
  });

  function abrirEditar(item) {
    if (INCIDENCIAS_INVENTARIO[item._tipo]) {
      setSeleccionInv(item);
      setVerInv(item._tipo);
    } else if (item._tipo === 'red') {
      setSeleccionRed(item);
      setModalFinalRed(true);
    } else if (item._tipo === 'equipo') {
      setSeleccionEquipo(item);
      setModalVerEquipo(true);
    } else if (item._tipo === 'ac') {
      setSeleccionAC(item);
      setModalVerAC(true);
    } else {
      setSeleccion(item);
      setModalEnerg(true);
    }
  }

  function onSelectTipo(tipo) {
    setModalTipo(false);
    if (tipo === 'energia') {
      setSeleccion(null);
      setModalEnerg(true);
    } else if (tipo === 'red') {
      setSeleccionRed(null);
      setModalRed(true);
    } else if (tipo === 'equipo') {
      setModalEquipo(true);
    } else if (tipo === 'ac') {
      setModalAC(true);
    } else if (INCIDENCIAS_INVENTARIO[tipo]) {
      setNuevaInv(tipo);
    }
  }

  return (
    <SafeAreaView style={s.root} edges={['top']}>

      {/* ── Header ── */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn}
          hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
          <View style={s.menuBtnInner}><Ionicons name="grid-outline" size={18} color="#fff" /></View>
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Incidencias</Text>
        <TouchableOpacity onPress={() => setModalTipo(true)} style={s.nuevoBtn}>
          <Text style={s.nuevoBtnTxt}>＋ Nueva</Text>
        </TouchableOpacity>
      </View>

      {/* ── KPI Cards (deslizable: son 7 tarjetas) ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }} contentContainerStyle={s.kpiRow}>
        <View style={[s.kpiCard, { backgroundColor: '#FFFBEB' }]}>
          <Text style={s.kpiEmoji}>⚡</Text>
          <Text style={[s.kpiVal, { color: '#B45309' }]}>{totalCortes}</Text>
          <Text style={s.kpiLabel}>Cortes E.</Text>
        </View>
        <View style={[s.kpiCard, { backgroundColor: '#EFF6FF' }]}>
          <Text style={s.kpiEmoji}>🌐</Text>
          <Text style={[s.kpiVal, { color: '#1E40AF' }]}>{totalCaidasRed}</Text>
          <Text style={s.kpiLabel}>Caídas red</Text>
        </View>
        <View style={[s.kpiCard, { backgroundColor: '#F5F3FF' }]}>
          <Text style={s.kpiEmoji}>🔧</Text>
          <Text style={[s.kpiVal, { color: '#6D28D9' }]}>{totalEquipos}</Text>
          <Text style={s.kpiLabel}>Equipos</Text>
        </View>
        <View style={[s.kpiCard, { backgroundColor: '#ECFEFF' }]}>
          <Text style={s.kpiEmoji}>❄️</Text>
          <Text style={[s.kpiVal, { color: '#0891B2' }]}>{totalAC}</Text>
          <Text style={s.kpiLabel}>A/C</Text>
        </View>
        <View style={[s.kpiCard, { backgroundColor: '#F0FDFA' }]}>
          <Text style={s.kpiEmoji}>🔋</Text>
          <Text style={[s.kpiVal, { color: '#0F766E' }]}>{totalUps}</Text>
          <Text style={s.kpiLabel}>UPS</Text>
        </View>
        <View style={[s.kpiCard, { backgroundColor: '#FFF7ED' }]}>
          <Text style={s.kpiEmoji}>🖨️</Text>
          <Text style={[s.kpiVal, { color: '#C2410C' }]}>{totalImpresoras}</Text>
          <Text style={s.kpiLabel}>Impresoras</Text>
        </View>
        <View style={[s.kpiCard, { backgroundColor: '#FEF2F2' }]}>
          <Text style={s.kpiEmoji}>🔴</Text>
          <Text style={[s.kpiVal, { color: '#DC2626' }]}>{casosAbiertos}</Text>
          <Text style={s.kpiLabel}>Abiertos</Text>
        </View>
      </ScrollView>

      {/* ── Buscador ── */}
      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Text style={s.searchIco}>🔍</Text>
          <TextInput style={s.searchInput} value={busqueda} onChangeText={setBusqueda}
            placeholder="Buscar localidad, ticket o fecha..." placeholderTextColor="#94A3B8" />
          {busqueda ? (
            <TouchableOpacity onPress={() => setBusqueda('')} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
              <Text style={s.searchClear}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* ── Contador ── */}
      <View style={s.contadorRow}>
        <Text style={s.contadorTxt}>
          {cargando ? 'Cargando...' : `${filtrados.length} incidencia${filtrados.length !== 1 ? 's' : ''}`}
        </Text>
      </View>

      {/* ── Lista ── */}
      {cargando ? (
        <View style={s.loader}><ActivityIndicator size="large" color={ACCENT} /></View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={i => `${i._tipo}_${i.id}`}
          renderItem={({ item }) =>
            item._tipo === 'red'    ? <TarjetaRed    item={item} onEditar={abrirEditar} /> :
            item._tipo === 'equipo' ? <TarjetaEquipo item={item} onEditar={abrirEditar} /> :
            item._tipo === 'ac'     ? <TarjetaAC     item={item} onEditar={abrirEditar} /> :
            INCIDENCIAS_INVENTARIO[item._tipo]
                                    ? <TarjetaIncidenciaInventario item={item} onEditar={abrirEditar} /> :
                                      <TarjetaEnergia item={item} onEditar={abrirEditar} />
          }
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyIco}>⚡</Text>
              <Text style={s.emptyTxt}>{busqueda ? 'Sin resultados' : 'Sin incidencias'}</Text>
              <Text style={s.emptySub}>
                {busqueda ? 'Prueba con otros términos' : 'Toca "＋ Nueva" para registrar un corte'}
              </Text>
            </View>
          }
          contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 88 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* ── FAB ── */}
      <TouchableOpacity
        style={[s.fab, { bottom: insets.bottom + 20 }]}
        onPress={() => setModalTipo(true)}
        activeOpacity={0.85}
      >
        <Text style={s.fabTxt}>＋</Text>
      </TouchableOpacity>

      {/* ── Modales ── */}
      <ModalTipoSelector
        visible={modalTipo}
        onClose={() => setModalTipo(false)}
        onSelect={onSelectTipo}
      />
      <ModalEnergia
        visible={modalEnerg}
        onClose={() => setModalEnerg(false)}
        registro={seleccion}
        onGuardado={() => { setModalEnerg(false); cargar(); }}
      />
      <ModalRed
        visible={modalRed}
        onClose={() => setModalRed(false)}
        onGuardado={() => { setModalRed(false); cargar(); }}
      />
      <ModalFinalizarRed
        visible={modalFinalRed}
        onClose={() => setModalFinalRed(false)}
        registro={seleccionRed}
        onGuardado={() => { setModalFinalRed(false); cargar(); }}
      />
      <ModalEquipo
        visible={modalEquipo}
        onClose={() => setModalEquipo(false)}
        onGuardado={() => { setModalEquipo(false); cargar(); }}
      />
      <ModalVerEquipo
        visible={modalVerEquipo}
        onClose={() => setModalVerEquipo(false)}
        registro={seleccionEquipo}
        onGuardado={() => { setModalVerEquipo(false); cargar(); }}
      />
      <ModalAC
        visible={modalAC}
        onClose={() => setModalAC(false)}
        onGuardado={() => { setModalAC(false); cargar(); }}
      />
      <ModalVerAC
        visible={modalVerAC}
        onClose={() => setModalVerAC(false)}
        registro={seleccionAC}
        onGuardado={() => { setModalVerAC(false); cargar(); }}
      />
      {nuevaInv && (
        <ModalIncidenciaInventario
          tipo={nuevaInv}
          visible
          onClose={() => setNuevaInv(null)}
          onGuardado={() => { setNuevaInv(null); cargar(); }}
        />
      )}
      {verInv && (
        <ModalVerIncidenciaInventario
          tipo={verInv}
          visible
          onClose={() => setVerInv(null)}
          registro={seleccionInv}
          onGuardado={() => { setVerInv(null); cargar(); }}
        />
      )}

    </SafeAreaView>
  );
}

/* ── Estilos pantalla principal ────────────────────────────────────────────── */
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F1F5F9' },

  header: {
    backgroundColor: ACCENT,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12,
  },
  menuBtn: {},
  menuBtnInner: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  menuIco:      { color: '#fff', fontSize: 18 },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 17, fontWeight: 'bold', textAlign: 'center' },
  nuevoBtn: {
    backgroundColor: '#F59E0B', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  nuevoBtnTxt: { color: '#fff', fontSize: 13, fontWeight: 'bold' },

  /* KPI */
  kpiRow: {
    flexDirection: 'row', gap: 8,
    paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4,
  },
  kpiCard: {
    width: 66, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 4,
    alignItems: 'center',
    elevation: 2, shadowColor: '#000',
    shadowOpacity: 0.07, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4,
  },
  kpiEmoji: { fontSize: 16, marginBottom: 3 },
  kpiVal:   { fontSize: 16, fontWeight: '800', lineHeight: 20, textAlign: 'center' },
  kpiLabel: {
    fontSize: 8.5, fontWeight: '700', textTransform: 'uppercase',
    letterSpacing: 0.4, marginTop: 2, textAlign: 'center', color: '#64748B',
  },

  /* Buscador */
  searchRow: { paddingHorizontal: 12, paddingTop: 8 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 14,
    borderWidth: 1, borderColor: '#E2E8F0',
    paddingHorizontal: 12, paddingVertical: 10, gap: 8,
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 }, shadowRadius: 3,
  },
  searchIco:   { fontSize: 14 },
  searchInput: { flex: 1, fontSize: 14, color: '#1e293b', padding: 0 },
  searchClear: { color: '#94A3B8', fontSize: 14, paddingLeft: 4 },

  contadorRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingTop: 8, paddingBottom: 2,
  },
  contadorTxt: { fontSize: 11, color: '#64748B', fontWeight: '600' },

  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  /* Tarjeta */
  tarjeta: {
    backgroundColor: '#fff', borderRadius: 14,
    flexDirection: 'row', overflow: 'hidden',
    elevation: 2, shadowColor: '#000',
    shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6,
  },
  tarjetaBarra:    { width: 4, backgroundColor: '#F59E0B' },
  tarjetaCuerpo:   { flex: 1, padding: 12 },
  tarjetaTop:      { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  tarjetaTipo:     { flex: 1, fontSize: 12, fontWeight: '700', color: '#92400E' },
  badgeServidor:   { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: '#EFF6FF' },
  badgeServidorTxt:{ fontSize: 10, fontWeight: '700', color: '#2563EB' },
  tarjetaFecha:    { fontSize: 10, color: '#94A3B8', fontWeight: '500' },
  tarjetaLocalidad:{ fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 8 },
  tarjetaTiempos:  { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  tarjetaHorario:  { fontSize: 11, color: '#64748B', fontWeight: '500', marginRight: 4 },
  tiempoChip: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFBEB', borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  tiempoChipRed:     { backgroundColor: '#EFF6FF' },
  tiempoChipTxt:     { fontSize: 11, fontWeight: '700', color: '#B45309' },
  tiempoChipTxtRed:  { color: '#2563EB' },

  empty: { alignItems: 'center', paddingTop: 60 },
  emptyIco: { fontSize: 44, marginBottom: 12 },
  emptyTxt: { fontSize: 16, fontWeight: '700', color: '#334155', marginBottom: 6 },
  emptySub: { fontSize: 13, color: '#94A3B8', textAlign: 'center', paddingHorizontal: 32 },

  fab: {
    position: 'absolute', right: 20,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: ACCENT,
    alignItems: 'center', justifyContent: 'center',
    elevation: 6, shadowColor: '#000',
    shadowOpacity: 0.25, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8,
  },
  fabTxt: { color: '#fff', fontSize: 28, lineHeight: 32 },
});

/* ── Estilos modal selector de tipo ───────────────────────────────────────── */
const st = StyleSheet.create({
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  sheetHeader: {
    backgroundColor: ACCENT,
    paddingHorizontal: 20, paddingTop: 0, paddingBottom: 16,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  dragArea: { alignItems: 'center', paddingTop: 10, marginBottom: 8 },
  dragPill: { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  sheetTitulo: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  sheetSub:    { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 2 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  closeTxt: { color: '#fff', fontSize: 14, fontWeight: 'bold' },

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
  tipoDesc:  { fontSize: 12, color: '#B45309', marginTop: 2 },
  tipoArrow: { color: '#94A3B8', fontSize: 22, fontWeight: '300' },
});

/* ── Estilos módulo Equipo Dañado ────────────────────────────────────────────── */
const se = StyleSheet.create({
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 0 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9,
    borderRadius: 10, borderWidth: 1.5,
    borderColor: '#DDD6FE', backgroundColor: '#F5F3FF',
  },
  chipActivo:    { backgroundColor: '#6D28D9', borderColor: '#6D28D9' },
  chipTxt:       { fontSize: 13, fontWeight: '700', color: '#6D28D9' },
  chipTxtActivo: { color: '#fff' },

  textarea: { minHeight: 88, paddingTop: 10 },

  emptyComents: {
    alignItems: 'center', paddingVertical: 16,
    backgroundColor: '#F8FAFC', borderRadius: 12,
    borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 12,
  },
  emptyCommentsTxt: { fontSize: 12, color: '#94A3B8', fontStyle: 'italic' },

  comentarioCard: {
    backgroundColor: '#F8FAFC', borderRadius: 12,
    borderWidth: 1, borderColor: '#E2E8F0',
    padding: 12, marginBottom: 8,
  },
  comentarioTxt:   { fontSize: 13, color: '#334155', lineHeight: 19 },
  comentarioFecha: { fontSize: 10, color: '#94A3B8', marginTop: 6, textAlign: 'right' },

  addCommentBox: { gap: 8, marginBottom: 14 },
  addCommentBtn: {
    backgroundColor: '#6D28D9', borderRadius: 12,
    paddingVertical: 11, alignItems: 'center',
  },
  addCommentBtnTxt: { color: '#fff', fontWeight: 'bold', fontSize: 13 },

  btnFinalizarOutline: {
    borderWidth: 2, borderColor: '#166534', borderRadius: 12,
    paddingVertical: 12, alignItems: 'center',
    backgroundColor: '#F0FDF4', marginBottom: 8,
  },
  btnFinalizarOutlineTxt: { color: '#166534', fontWeight: 'bold', fontSize: 14 },
});

/* ── Estilos específicos módulo Red ──────────────────────────────────────────── */
const sr = StyleSheet.create({
  /* Selector Claro / Starlink */
  tipoRow: { flexDirection: 'row', gap: 10 },
  tipoChip: {
    flex: 1, paddingVertical: 12, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#BFDBFE',
    backgroundColor: '#F0F9FF', alignItems: 'center',
  },
  tipoChipActivo: { backgroundColor: '#1E40AF', borderColor: '#1E40AF' },
  tipoChipTxt:    { fontSize: 14, fontWeight: '700', color: '#1E40AF' },
  tipoChipTxtActivo: { color: '#fff' },

  /* Caja de info (para modal finalizar) */
  infoBox: {
    backgroundColor: '#F8FAFC', borderRadius: 14,
    borderWidth: 1, borderColor: '#E2E8F0',
    padding: 14, marginBottom: 14, gap: 8,
  },
  infoFila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoLabel: { width: 90, fontSize: 11, fontWeight: '700', color: '#64748B', textTransform: 'uppercase' },
  infoVal:   { flex: 1, fontSize: 14, fontWeight: '600', color: '#1e293b' },
});

/* ── Estilos módulo Aire Acondicionado ───────────────────────────────────────── */
const sac = StyleSheet.create({
  infoBox: {
    backgroundColor: '#ECFEFF', borderRadius: 14,
    borderWidth: 1, borderColor: '#A5F3FC',
    padding: 14, marginBottom: 14, gap: 8,
  },
  infoTitle: { fontSize: 12, fontWeight: '700', color: '#0891B2', marginBottom: 4 },
  infoFila:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoLabel: { width: 90, fontSize: 11, fontWeight: '700', color: '#64748B', textTransform: 'uppercase' },
  infoVal:   { flex: 1, fontSize: 14, fontWeight: '600', color: '#1e293b' },
});

/* ── Estilos formulario Energía ───────────────────────────────────────────── */
const sf = StyleSheet.create({
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    maxHeight: '92%',
  },
  sheetHeader: {
    backgroundColor: ACCENT,
    paddingHorizontal: 20, paddingTop: 0, paddingBottom: 16,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  dragArea: { alignItems: 'center', paddingTop: 10, marginBottom: 8 },
  dragPill: { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  sheetTitulo: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  sheetSub:    { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 2 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  closeTxt: { color: '#fff', fontSize: 14, fontWeight: 'bold' },

  body: { paddingHorizontal: 18, paddingTop: 16 },

  campo:      { marginBottom: 14 },
  campoLabel:    { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  campoOpcional: { fontSize: 11, fontWeight: '500', color: '#94A3B8' },
  input: {
    borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 14, color: '#1e293b', backgroundColor: '#F8FAFC',
  },

  /* Botón selector de fecha / hora */
  pickerBtn: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 11,
    backgroundColor: '#F8FAFC',
  },
  pickerBtnTxt:         { flex: 1, fontSize: 14, color: '#1e293b', fontWeight: '500' },
  pickerBtnPlaceholder: { flex: 1, fontSize: 14, color: '#94A3B8' },
  pickerBtnIco:         { fontSize: 15, marginLeft: 6 },

  /* Sección separadora */
  seccionHeader: {
    flexDirection: 'row', alignItems: 'center',
    gap: 8, marginBottom: 12, marginTop: 4,
  },
  seccionLinea:  { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  seccionLabel:  { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.8 },

  filaHoras: { flexDirection: 'row', marginBottom: 0 },

  /* Resumen calculado */
  resumenBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FFFBEB', borderRadius: 12,
    padding: 12, marginBottom: 14,
    borderWidth: 1, borderColor: '#FDE68A',
  },
  resumenBoxDoble: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  resumenFila:     { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' },
  resumenIco:  { fontSize: 16 },
  resumenTxt:  { flex: 1, fontSize: 13, color: '#92400E', fontWeight: '600' },
  resumenVal:  { fontSize: 14, fontWeight: '900', color: '#B45309' },
  resumenNota: { fontSize: 10, color: '#B45309', marginTop: 6, fontStyle: 'italic', opacity: 0.7 },

  /* Toggle Sí / No */
  toggleRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F8FAFC', borderRadius: 14,
    padding: 12, marginBottom: 14, gap: 10,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  toggleBtns:     { flexDirection: 'row', gap: 8 },
  toggleBtn: {
    paddingHorizontal: 18, paddingVertical: 9,
    borderRadius: 10, borderWidth: 1.5, borderColor: '#CBD5E1',
    backgroundColor: '#fff',
  },
  toggleBtnActivo: {},
  toggleBtnTxt:    { fontSize: 13, fontWeight: '700', color: '#475569' },

  /* Footer */
  footer: {
    paddingHorizontal: 18, paddingTop: 10, paddingBottom: 20,
    borderTopWidth: 1, borderTopColor: '#F1F5F9',
    backgroundColor: '#fff',
  },
  btnGuardar: {
    backgroundColor: ACCENT, borderRadius: 14,
    paddingVertical: 15, alignItems: 'center',
  },
  btnDisabled:    { backgroundColor: '#CBD5E1' },
  btnGuardarTxt:  { color: '#fff', fontWeight: 'bold', fontSize: 15 },
});
