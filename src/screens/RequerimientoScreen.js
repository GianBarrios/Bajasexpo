import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Modal, ScrollView, ActivityIndicator, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from '../components/KeyboardAwareSheet';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { CampoLabel, Ficha, InfoFila, Seccion } from '../components/ui';
import { C, UI } from '../theme';
import { cantidadDe, esArticulo, faltaEnSolicitud, filaDeSolicitud } from '../utils/requerimientos';

const ACCENT       = '#4F46E5';
const TONER_ACCENT = '#4F46E5';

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

/* ── Selector de impresora ───────────────────────────────────────────────────── */
function ImpressoraPicker({ impresoras, value, onChange }) {
  const [texto,   setTexto]   = useState('');
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    setTexto(value ? `${value.modelo || 'Sin modelo'} — ${value.empresa || ''}` : '');
  }, [value]);

  const filtrados = texto.length > 0 && !value
    ? impresoras.filter(a =>
        (a.modelo || '').toLowerCase().includes(texto.toLowerCase()) ||
        String(a.activo || '').toLowerCase().includes(texto.toLowerCase())
      ).slice(0, 6)
    : [];

  function seleccionar(imp) {
    onChange(imp);
    setTexto(`${imp.modelo || 'Sin modelo'} — ${imp.empresa || ''}`);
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
        style={[s.input, value && { borderColor: TONER_ACCENT }]}
        value={texto}
        onChangeText={onChangeTexto}
        onFocus={() => setAbierto(true)}
        placeholder="Buscar por modelo o código de activo..."
        placeholderTextColor="#94A3B8"
        autoCapitalize="characters"
      />
      {abierto && filtrados.length > 0 && (
        <View style={s.dropdown}>
          {filtrados.map(a => (
            <TouchableOpacity key={a.id} onPress={() => seleccionar(a)}
              style={s.dropdownItem} activeOpacity={0.7}>
              <Text style={[s.dropdownCodigo, { color: TONER_ACCENT }]}>#{a.activo || '—'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.dropdownNombre}>{a.modelo || 'Sin modelo'}</Text>
                {a.empresa ? <Text style={{ fontSize: 11, color: '#94A3B8' }}>{a.empresa}</Text> : null}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

/* ── Fila de ítem dentro del formulario (equipo) ─────────────────────────────── */
function ItemRow({ item, index, articulos, onChange, onRemove }) {
  return (
    <View style={s.itemBox}>
      <View style={s.itemBoxHeader}>
        <View style={s.itemBoxNum}>
          <Text style={s.itemBoxNumTxt}>{index + 1}</Text>
        </View>
        <Text style={s.itemBoxTitulo}>Artículo {index + 1}</Text>
        <TouchableOpacity onPress={onRemove} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
          <Text style={s.itemBoxDel}>✕</Text>
        </TouchableOpacity>
      </View>

      <CampoLabel label="📦 Artículo" />
      <ArticuloPicker
        articulos={articulos}
        value={item.articulo}
        onChange={art => onChange({ ...item, articulo: art })}
      />

      {esArticulo(item.articulo) ? (
        <>
          <CampoLabel label="Cantidad" />
          <TextInput
            style={s.input}
            value={item.cantidad}
            onChangeText={v => onChange({ ...item, cantidad: v.replace(/\D/g, '') })}
            placeholder="Ej: 2"
            placeholderTextColor="#94A3B8"
            keyboardType="numeric"
            maxLength={5}
          />
        </>
      ) : (<>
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
      </>)}
    </View>
  );
}

/* ── Fila de ítem de toner en formulario ─────────────────────────────────────── */
const TONER_ITEM_VACIO = () => ({ id: mkId(), impresora: null, cantidad: '', numero_caso: '' });

function TonerItemRow({ item, index, impresoras, onChange, onRemove }) {
  return (
    <View style={[s.itemBox, { borderColor: '#EDE9FE' }]}>
      <View style={s.itemBoxHeader}>
        <View style={[s.itemBoxNum, { backgroundColor: TONER_ACCENT }]}>
          <Text style={s.itemBoxNumTxt}>{index + 1}</Text>
        </View>
        <Text style={s.itemBoxTitulo}>Toner {index + 1}</Text>
        <TouchableOpacity onPress={onRemove} hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
          <Text style={s.itemBoxDel}>✕</Text>
        </TouchableOpacity>
      </View>
      <CampoLabel label="🖨 Modelo de impresora" />
      <ImpressoraPicker
        impresoras={impresoras}
        value={item.impresora}
        onChange={imp => onChange({ ...item, impresora: imp })}
      />
      <CampoLabel label="🔢 Cantidad solicitada" />
      <TextInput
        style={s.input}
        value={item.cantidad}
        onChangeText={v => onChange({ ...item, cantidad: v })}
        placeholder="Ej: 2"
        placeholderTextColor="#94A3B8"
        keyboardType="numeric"
      />
      <CampoLabel label="🎫 Número de caso" opcional />
      <TextInput
        style={s.input}
        value={item.numero_caso}
        onChangeText={v => onChange({ ...item, numero_caso: v.toUpperCase() })}
        placeholder="Ej: CASO-2026-0042"
        placeholderTextColor="#94A3B8"
        autoCapitalize="characters"
      />
    </View>
  );
}

/* ── Modal: nuevo requerimiento (equipo) ─────────────────────────────────────── */
const ITEM_VACIO = () => ({
  id: mkId(),
  articulo: null,
  cantidad: '',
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
    const falta = faltaEnSolicitud({ fecha, autoriza: nombreAutoriza, items });
    if (falta) { setError(falta); return; }
    setGuardando(true); setError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id ?? null;
      const { error: err } = await supabase.from('requerimientos')
        .insert(filaDeSolicitud({ fecha, autoriza: nombreAutoriza, items, tecnicoId: uid }));
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={sh.header}>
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

            <CampoLabel label="✅ Nombre de quien autoriza" opcional={!items.some(i => esArticulo(i.articulo))} />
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
              style={[sh.btnGuardar, guardando && sh.btnDisabled]}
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
      categoria:          i.categoria,
      cantidad:           cantidadDe(i),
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
          <View style={sh.header}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>{itemsActivos.every(esArticulo) ? '📋 Completar requerimiento' : '🏷 Activos Fijos'}</Text>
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
                <Seccion label={`ARTÍCULO ${idx + 1}: ${item.tipo.toUpperCase()}${esArticulo(item) ? ` (CANTIDAD ${item.cantidad})` : ''}`} />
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
                {!esArticulo(item) && (<>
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
                </>)}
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
              style={[sh.btnGuardar, { backgroundColor: C.success }, guardando && sh.btnDisabled]}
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

/* ── Modal: ver detalle (equipo) ─────────────────────────────────────────────── */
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
          <View style={sh.header}>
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
                {esArticulo(item) && (
                  <InfoFila label="Cantidad" valor={String(cantidadDe(item))} />
                )}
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

/* ── Modal: nuevo toner ──────────────────────────────────────────────────────── */
function ModalNuevoToner({ visible, onClose, onGuardado }) {
  const [fecha,      setFecha]      = useState('');
  const [items,      setItems]      = useState([TONER_ITEM_VACIO()]);
  const [impresoras, setImpresoras] = useState([]);
  const [guardando,  setGuardando]  = useState(false);
  const [error,      setError]      = useState('');

  useEffect(() => {
    if (!visible) return;
    setFecha(fechaHoy());
    setItems([TONER_ITEM_VACIO()]);
    setError('');
    supabase.from('impresoras').select('*').eq('estado', 'Activo')
      .order('modelo').then(({ data }) => setImpresoras(data || []));
  }, [visible]);

  async function guardar() {
    if (!fecha) { setError('Selecciona la fecha.'); return; }
    for (let i = 0; i < items.length; i++) {
      if (!items[i].impresora) { setError(`Selecciona la impresora del toner ${i + 1}.`); return; }
      if (!items[i].cantidad.trim()) { setError(`Ingresa la cantidad del toner ${i + 1}.`); return; }
    }
    setGuardando(true); setError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id ?? null;
      const itemsGuardar = items.map(it => ({
        impresora_id:    it.impresora.id,
        modelo:          it.impresora.modelo || null,
        empresa:         it.impresora.empresa || null,
        activo:          it.impresora.activo || null,
        modelo_toner:    it.impresora.modelo_toner || null,
        cantidad:        parseInt(it.cantidad) || 1,
        numero_caso:     it.numero_caso.trim() || null,
        fecha_recepcion: null,
      }));
      const { error: err } = await supabase.from('requerimientos_toner').insert({
        tecnico_id: uid,
        fecha,
        items:      itemsGuardar,
        estado:     'pendiente de recibir',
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
          <View style={sh.header}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>🖨 Toner de Impresora</Text>
                <Text style={sh.sub}>Nueva solicitud de toner</Text>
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

            <Seccion label={`TONERS (${items.length})`} />
            {items.map((item, index) => (
              <TonerItemRow
                key={item.id}
                item={item}
                index={index}
                impresoras={impresoras}
                onChange={nuevo => setItems(prev => prev.map(i => i.id === item.id ? { ...i, ...nuevo } : i))}
                onRemove={() => { if (items.length > 1) setItems(prev => prev.filter(i => i.id !== item.id)); }}
              />
            ))}
            <TouchableOpacity
              style={[s.addItemBtn, { borderColor: TONER_ACCENT }]}
              onPress={() => setItems(prev => [...prev, TONER_ITEM_VACIO()])}
              activeOpacity={0.8}>
              <Text style={[s.addItemBtnTxt, { color: TONER_ACCENT }]}>＋ Agregar otro toner</Text>
            </TouchableOpacity>
          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, guardando && sh.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnGuardarTxt}>🖨  Guardar solicitud de toner</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: recepción de toner ───────────────────────────────────────────────── */
function ModalRecepcionToner({ visible, onClose, registro, onGuardado }) {
  const [itemsLocal, setItemsLocal] = useState([]);
  const [guardando,  setGuardando]  = useState(false);
  const [error,      setError]      = useState('');

  useEffect(() => {
    if (!visible || !registro) return;
    setItemsLocal((registro.items || []).map(i => ({ ...i })));
    setError('');
  }, [visible, registro]);

  function setItemFecha(idx, fecha) {
    setItemsLocal(arr => arr.map((item, i) => i === idx ? { ...item, fecha_recepcion: fecha } : item));
  }

  async function guardar() {
    setGuardando(true); setError('');
    try {
      const todosRecibidos = itemsLocal.every(i => i.fecha_recepcion);
      const { error: err } = await supabase.from('requerimientos_toner').update({
        items:  itemsLocal,
        estado: todosRecibidos ? 'completado' : 'pendiente de recibir',
      }).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  if (!registro) return null;
  const recibidos = itemsLocal.filter(i => i.fecha_recepcion).length;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={sh.header}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>📦 Recepción de Toner</Text>
                <Text style={sh.sub}>{recibidos}/{itemsLocal.length} recibido{recibidos !== 1 ? 's' : ''}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={sh.closeBtn}>
                <Text style={sh.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={sh.body} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
            {itemsLocal.map((item, idx) => (
              <View key={idx}>
                <Seccion label={`TONER ${idx + 1}${item.fecha_recepcion ? ' ✅' : ''}`} />
                <View style={[s.responsableBadge, { backgroundColor: '#F5F3FF', borderColor: '#EDE9FE' }]}>
                  <Text style={[s.responsableBadgeTxt, { color: TONER_ACCENT }]}>
                    🖨 {item.modelo || 'Sin modelo'}
                  </Text>
                  {item.empresa ? (
                    <Text style={[s.responsableBadgeTxt, { marginTop: 2, fontSize: 11, color: '#6B21A8' }]}>
                      🏢 {item.empresa}
                    </Text>
                  ) : null}
                  {item.modelo_toner ? (
                    <Text style={[s.responsableBadgeTxt, { marginTop: 2, fontSize: 11, color: '#6B21A8' }]}>
                      🔖 Toner: {item.modelo_toner}
                    </Text>
                  ) : null}
                  <Text style={[s.responsableBadgeTxt, { marginTop: 2, fontSize: 11, color: '#6B21A8' }]}>
                    🔢 Cantidad solicitada: {item.cantidad}
                  </Text>
                  {item.numero_caso ? (
                    <Text style={[s.responsableBadgeTxt, { marginTop: 2, fontSize: 11, color: '#6B21A8' }]}>
                      🎫 Caso: {item.numero_caso}
                    </Text>
                  ) : null}
                </View>
                <CampoFecha
                  label="📅 Fecha de recepción"
                  value={item.fecha_recepcion || ''}
                  onChange={fecha => setItemFecha(idx, fecha)}
                />
              </View>
            ))}
          </ScrollView>

          <View style={sh.footer}>
            {error ? <Text style={sh.errorTxt}>{error}</Text> : null}
            <TouchableOpacity
              style={[sh.btnGuardar, { backgroundColor: C.success }, guardando && sh.btnDisabled]}
              onPress={guardar} disabled={guardando} activeOpacity={0.85}>
              {guardando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={sh.btnGuardarTxt}>✅  Guardar recepción</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Modal: ver toner ────────────────────────────────────────────────────────── */
function ModalVerToner({ visible, onClose, registro }) {
  if (!registro) return null;
  const completado = registro.estado === 'completado';
  const items = registro.items || [];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={sh.sheet}>
          <View style={sh.header}>
            <View style={sh.dragArea}><View style={sh.dragPill} /></View>
            <View style={sh.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={sh.titulo}>🖨 Toner de Impresora</Text>
                <Text style={sh.sub}>
                  {completado ? '✅ Completado' : '🕐 Pendiente de recibir'} · {items.length} toner{items.length !== 1 ? 's' : ''}
                </Text>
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

            <Seccion label={`TONERS (${items.length})`} />
            {items.map((item, idx) => (
              <View key={idx} style={s.itemDetalle}>
                <View style={s.itemDetalleHeader}>
                  <View style={[s.itemDetalleNum, { backgroundColor: item.fecha_recepcion ? '#166534' : TONER_ACCENT }]}>
                    <Text style={s.itemDetalleNumTxt}>{idx + 1}</Text>
                  </View>
                  <Text style={s.itemDetalleTipo}>{item.modelo || 'Sin modelo'}</Text>
                </View>
                {item.empresa      && <InfoFila label="🏢 Empresa"      valor={item.empresa} />}
                {item.modelo_toner && <InfoFila label="🔖 Toner"        valor={item.modelo_toner} />}
                <InfoFila label="🔢 Cantidad"   valor={String(item.cantidad)} />
                {item.numero_caso  && <InfoFila label="🎫 N.º de caso"  valor={item.numero_caso} />}
                <InfoFila label="📅 Recepción"  valor={item.fecha_recepcion ? fmtFecha(item.fecha_recepcion) : '—'} />
              </View>
            ))}
          </ScrollView>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

/* ── Tarjeta equipo ──────────────────────────────────────────────────────────── */
function TarjetaReq({ item, onPress }) {
  const completado = item.estado === 'completado';
  const items = item.items?.length ? item.items : null;
  const count = items ? items.length : 1;
  const primerTipo = items ? (items[0]?.tipo || items[0]?.nombre || '—') : (item.tipo || '—');
  const responsables = items
    ? [...new Set(items.map(i => i.nombre_responsable).filter(Boolean))].join(' · ') : '';

  return (
    <Ficha modulo="requerimiento" onPress={() => onPress(item)}
      id={item.numero_requerimiento || 'SIN NÚMERO'}
      estado={completado ? 'Completado' : 'Pendiente'}
      titulo={count > 1 ? `${primerTipo} y ${count - 1} más` : primerTipo}
      datos={[['Cantidad', String((items || [item]).reduce((n, i) => n + cantidadDe(i), 0))],
        responsables || !item.nombre_autoriza ? ['Responsable', responsables || '—'] : ['Autoriza', item.nombre_autoriza]]}
      fecha={fmtFecha(item.fecha)} />
  );
}

/* ── Tarjeta toner ───────────────────────────────────────────────────────────── */
function TarjetaToner({ item, onPress }) {
  const completado = item.estado === 'completado';
  const items = item.items || [];
  const count = items.length;
  const primerModelo = count > 0 ? (items[0]?.modelo || '—') : '—';

  return (
    <Ficha modulo="requerimiento" icono="print-outline" onPress={() => onPress(item)}
      id="TÓNER" estado={completado ? 'Completado' : 'Pendiente de recibir'} tono={completado ? 'ok' : 'alerta'}
      titulo={count > 1 ? `${primerModelo} y ${count - 1} más` : primerModelo}
      datos={[['Tóner solicitados', String(count)]]}
      fecha={fmtFecha(item.fecha)} />
  );
}

/* ── PANTALLA PRINCIPAL ──────────────────────────────────────────────────────── */
export default function RequerimientoScreen({ onMenuPress }) {
  const [tipoVista,       setTipoVista]       = useState('equipo');

  // Estado equipo
  const [lista,           setLista]           = useState([]);
  const [cargando,        setCargando]        = useState(true);
  const [busqueda,        setBusqueda]        = useState('');
  const [modalNuevo,      setModalNuevo]      = useState(false);
  const [modalActivos,    setModalActivos]    = useState(false);
  const [modalVer,        setModalVer]        = useState(false);
  const [seleccion,       setSeleccion]       = useState(null);
  const [reqPendiente,    setReqPendiente]    = useState(null);

  // Estado toner
  const [listaToner,      setListaToner]      = useState([]);
  const [cargandoToner,   setCargandoToner]   = useState(true);
  const [busquedaToner,   setBusquedaToner]   = useState('');
  const [modalNuevoToner, setModalNuevoToner] = useState(false);
  const [modalRecepcion,  setModalRecepcion]  = useState(false);
  const [modalVerToner,   setModalVerToner]   = useState(false);
  const [seleccionToner,  setSeleccionToner]  = useState(null);
  const [tonerPendiente,  setTonerPendiente]  = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('requerimientos')
      .select('*').order('fecha', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  const cargarToner = useCallback(async () => {
    setCargandoToner(true);
    const { data } = await supabase.from('requerimientos_toner')
      .select('*').order('fecha', { ascending: false });
    setListaToner(data || []);
    setCargandoToner(false);
  }, []);

  useEffect(() => { cargar(); cargarToner(); }, [cargar, cargarToner]);

  const filtrados = lista.filter(r => {
    const q = busqueda.toLowerCase();
    if (!q) return true;
    const textoItems = (r.items || []).map(i =>
      [i.tipo, i.nombre, i.nombre_responsable].filter(Boolean).join(' ')
    ).join(' ');
    return [r.tipo, r.nombre_responsable, r.numero_requerimiento, r.fecha, textoItems]
      .some(v => (v || '').toLowerCase().includes(q));
  });

  const filtradosToner = listaToner.filter(r => {
    const q = busquedaToner.toLowerCase();
    if (!q) return true;
    const textoItems = (r.items || []).map(i =>
      [i.modelo, i.empresa, i.modelo_toner].filter(Boolean).join(' ')
    ).join(' ');
    return [r.fecha, textoItems].some(v => (v || '').toLowerCase().includes(q));
  });

  const pendientes       = lista.filter(r => r.estado === 'pendiente').length;
  const completados      = lista.filter(r => r.estado === 'completado').length;
  const pendientesToner  = listaToner.filter(r => r.estado === 'pendiente de recibir').length;
  const completadosToner = listaToner.filter(r => r.estado === 'completado').length;

  function abrirTarjeta(item) {
    if (item.estado === 'pendiente') {
      setReqPendiente(item);
      setModalActivos(true);
    } else {
      setSeleccion(item);
      setModalVer(true);
    }
  }

  function abrirTarjetaToner(item) {
    if (item.estado === 'pendiente de recibir') {
      setTonerPendiente(item);
      setModalRecepcion(true);
    } else {
      setSeleccionToner(item);
      setModalVerToner(true);
    }
  }

  function onPressMas() {
    if (tipoVista === 'equipo') setModalNuevo(true);
    else setModalNuevoToner(true);
  }

  const esEquipo = tipoVista === 'equipo';
  const cargandoActual = esEquipo ? cargando : cargandoToner;
  const listaActual = esEquipo ? filtrados : filtradosToner;

  return (
    <SafeAreaView style={s.screen} edges={['top','bottom']}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Requerimientos</Text>
        <TouchableOpacity
          onPress={onPressMas}
          style={[s.fabBtn, { backgroundColor: esEquipo ? ACCENT : TONER_ACCENT }]}
          activeOpacity={0.85}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs tipo */}
      <View style={s.tabsRow}>
        <TouchableOpacity
          style={[s.tab, esEquipo && s.tabActivo]}
          onPress={() => setTipoVista('equipo')}
          activeOpacity={0.75}>
          <Text style={[s.tabTxt, esEquipo && s.tabTxtActivo]}>💻 Equipo de Computación</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tab, !esEquipo && { ...s.tabActivo, borderColor: TONER_ACCENT, backgroundColor: '#F5F3FF' }]}
          onPress={() => setTipoVista('toner')}
          activeOpacity={0.75}>
          <Text style={[s.tabTxt, !esEquipo && { ...s.tabTxtActivo, color: TONER_ACCENT }]}>🖨 Toner de Impresora</Text>
        </TouchableOpacity>
      </View>

      {/* KPIs */}
      {esEquipo ? (
        <View style={s.kpiRow}>
          <View style={s.kpi}>
            <Text style={[s.kpiNum, { color: ACCENT }]}>{lista.length}</Text>
            <Text style={s.kpiLabel}>Total</Text>
          </View>
          <View style={s.kpi}>
            <Text style={[s.kpiNum, { color: '#B45309' }]}>{pendientes}</Text>
            <Text style={s.kpiLabel}>Pendientes</Text>
          </View>
          <View style={s.kpi}>
            <Text style={[s.kpiNum, { color: '#166534' }]}>{completados}</Text>
            <Text style={s.kpiLabel}>Completados</Text>
          </View>
        </View>
      ) : (
        <View style={s.kpiRow}>
          <View style={s.kpi}>
            <Text style={[s.kpiNum, { color: TONER_ACCENT }]}>{listaToner.length}</Text>
            <Text style={s.kpiLabel}>Total</Text>
          </View>
          <View style={s.kpi}>
            <Text style={[s.kpiNum, { color: '#6B21A8' }]}>{pendientesToner}</Text>
            <Text style={s.kpiLabel}>Pendientes</Text>
          </View>
          <View style={s.kpi}>
            <Text style={[s.kpiNum, { color: '#166534' }]}>{completadosToner}</Text>
            <Text style={s.kpiLabel}>Completados</Text>
          </View>
        </View>
      )}

      {/* Buscador */}
      <View style={s.searchWrap}>
        <Text style={s.searchIco}>🔍</Text>
        <TextInput
          value={esEquipo ? busqueda : busquedaToner}
          onChangeText={esEquipo ? setBusqueda : setBusquedaToner}
          placeholder={esEquipo ? 'Buscar por artículo, responsable, fecha...' : 'Buscar por modelo, empresa...'}
          placeholderTextColor="#94A3B8"
          style={s.searchInput}
        />
        {(esEquipo ? busqueda : busquedaToner) ? (
          <TouchableOpacity onPress={() => esEquipo ? setBusqueda('') : setBusquedaToner('')}>
            <Text style={{ color: '#94A3B8', fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Lista */}
      {cargandoActual ? (
        <View style={s.centrado}>
          <ActivityIndicator size="large" color={esEquipo ? ACCENT : TONER_ACCENT} />
        </View>
      ) : listaActual.length === 0 ? (
        <View style={s.centrado}>
          <Text style={{ fontSize: 40, marginBottom: 12 }}>{esEquipo ? '📋' : '🖨'}</Text>
          <Text style={s.emptyTxt}>Sin requerimientos</Text>
          <Text style={s.emptySub}>
            {(esEquipo ? busqueda : busquedaToner) ? 'Prueba con otros términos' : 'Toca ＋ para registrar uno'}
          </Text>
        </View>
      ) : esEquipo ? (
        <FlatList
          data={listaActual}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <TarjetaReq item={item} onPress={abrirTarjeta} />}
          contentContainerStyle={{ padding: 14, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <FlatList
          data={listaActual}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <TarjetaToner item={item} onPress={abrirTarjetaToner} />}
          contentContainerStyle={{ padding: 14, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Modales equipo */}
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

      {/* Modales toner */}
      <ModalNuevoToner
        visible={modalNuevoToner}
        onClose={() => setModalNuevoToner(false)}
        onGuardado={() => { setModalNuevoToner(false); cargarToner(); }}
      />
      <ModalRecepcionToner
        visible={modalRecepcion}
        onClose={() => { setModalRecepcion(false); setTonerPendiente(null); cargarToner(); }}
        registro={tonerPendiente}
        onGuardado={() => { setModalRecepcion(false); setTonerPendiente(null); cargarToner(); }}
      />
      <ModalVerToner
        visible={modalVerToner}
        onClose={() => { setModalVerToner(false); setSeleccionToner(null); }}
        registro={seleccionToner}
      />
    </SafeAreaView>
  );
}

/* ── Estilos ─────────────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: '#F8FAFC' },
  header:        { ...UI.cabecera, flexDirection: 'row' },
  menuBtn:       { ...UI.cabeceraBoton },
  headerTitulo:  { ...UI.cabeceraTitulo, flex: 1, marginHorizontal: 8 },
  fabBtn:        { ...UI.cabeceraAccion },

  tabsRow:       { ...UI.pestanas },
  tab:           { ...UI.pestana },
  tabActivo:     { ...UI.pestanaActiva },
  tabTxt:        { ...UI.pestanaTxt },
  tabTxtActivo:  { ...UI.pestanaTxtActiva },

  kpiRow:        { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  kpi:           { ...UI.kpi, flex: 1 },
  kpiNum:        { ...UI.kpiValor },
  kpiLabel:      { ...UI.kpiEtiqueta },

  searchWrap:    { ...UI.buscador, marginHorizontal: 14, gap: 8, marginBottom: 4 },
  searchIco:     { fontSize: 16 },
  searchInput:   { ...UI.buscadorTxt, flex: 1 },

  centrado:      { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  emptyTxt:      { ...UI.vacioTitulo },
  emptySub:      { ...UI.vacioTxt, marginTop: 4 },


  // Form
  input:         { ...UI.campo },

  dropdown:      { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, marginTop: 4, overflow: 'hidden', zIndex: 100, elevation: 8, shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
  dropdownItem:  { paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', flexDirection: 'row', alignItems: 'center', gap: 8 },
  dropdownCodigo:{ fontSize: 11, fontWeight: '700', color: ACCENT, minWidth: 36 },
  dropdownNombre:{ fontSize: 13, color: '#334155', fontWeight: '500', flex: 1 },

  // Bloque de ítem en el formulario
  itemBox:       { ...UI.panel, marginBottom: 12 },
  itemBoxHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  itemBoxNum:    { width: 24, height: 24, borderRadius: 12, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  itemBoxNumTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },
  itemBoxTitulo: { flex: 1, fontSize: 13, fontWeight: '700', color: '#334155' },
  itemBoxDel:    { fontSize: 16, color: '#EF4444', fontWeight: '700' },

  addItemBtn:    { ...UI.botonSecundario, marginTop: 4 },
  addItemBtnTxt: { ...UI.botonSecundarioTxt },

  // Badge responsable
  responsableBadge:    { backgroundColor: '#FEF3C7', borderRadius: 10, borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 12, paddingVertical: 8, marginBottom: 4 },
  responsableBadgeTxt: { fontSize: 13, color: '#92400E', fontWeight: '600' },


  // Detalle ítem en ModalVer
  itemDetalle:       { ...UI.panel, marginBottom: 8 },
  itemDetalleHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  itemDetalleNum:    { width: 22, height: 22, borderRadius: 11, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  itemDetalleNumTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },
  itemDetalleTipo:   { flex: 1, fontSize: 13, fontWeight: '700', color: '#1E293B' },
});

const sh = StyleSheet.create({
  sheet:         { ...UI.hoja, height: '85%' },
  header:        { ...UI.hojaCabecera },
  dragArea:      { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  dragPill:      { ...UI.hojaPastilla },
  titleRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo:        { ...UI.hojaTitulo },
  sub:           { ...UI.hojaSub, marginTop: 2 },
  closeBtn:      { ...UI.hojaCerrar },
  closeTxt:      { ...UI.hojaCerrarTxt },
  body:          { flex: 1, paddingHorizontal: 16 },
  footer:        { ...UI.hojaPie },
  btnGuardar:    { ...UI.boton },
  btnDisabled:   { ...UI.botonInactivo },
  btnGuardarTxt: { ...UI.botonTxt },
  errorTxt:      { color: '#DC2626', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
