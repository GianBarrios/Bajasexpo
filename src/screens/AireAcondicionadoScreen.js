import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, TouchableOpacity, FlatList, StyleSheet, Alert, Modal, ScrollView, ActivityIndicator, StatusBar, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  guardarAc, obtenerAcs, buscarAcs, actualizarAc, eliminarAc,
  CAPACIDADES, grsDesdeCapacidad,
} from '../services/AcService';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

// ── Empresas predefinidas ─────────────────────────────────────────────────────

const EMPRESAS_DEFAULT = [
  'AGROSERVICIOS EL TRIUNFO S.A',
  'INVERSIONES TROPICALES DE GUATEMALA S.A',
  'SERVICIOS VARIOS S.A',
  'SANTA ROSA S.A',
];
const EMPRESAS_STORAGE_KEY = 'ac_empresas_custom';

async function cargarEmpresas() {
  try {
    const stored = await AsyncStorage.getItem(EMPRESAS_STORAGE_KEY);
    const custom = stored ? JSON.parse(stored) : [];
    return [...EMPRESAS_DEFAULT, ...custom.filter(e => !EMPRESAS_DEFAULT.includes(e))];
  } catch { return [...EMPRESAS_DEFAULT]; }
}

async function guardarEmpresaCustom(nombre, listaActual) {
  try {
    const custom = listaActual.filter(e => !EMPRESAS_DEFAULT.includes(e));
    if (!custom.includes(nombre)) {
      await AsyncStorage.setItem(EMPRESAS_STORAGE_KEY, JSON.stringify([...custom, nombre]));
    }
  } catch { /* silencioso */ }
}

// ── Estado vacío ──────────────────────────────────────────────────────────────

const VACIO = {
  activo: '', responsable: '', ubicacion: '', anioServicio: '',
  empresa: '', unidadNegocio: '', marca: '', capacidad: '', cultivo: '',
  refrigerante: 'R-410A', refrigeranteGrs: 0, area: '',
  estado: 'Activo', fechaBaja: '',
};

const ESTADOS_AC = ['Activo', 'De baja'];

/** Valida los campos obligatorios del formulario. Devuelve el mensaje de error o null. */
function validarFormAc(form) {
  if (!form.activo.trim())    return 'Ingresa el Activo.';
  if (!form.capacidad.trim()) return 'Selecciona la Capacidad.';
  if (form.estado === 'De baja' && !form.fechaBaja) return 'Ingresa la fecha de baja.';
  return null;
}

const CULTIVOS      = ['Palma', 'Banano', 'Plátano'];
const AREAS         = ['AGRICOLA', 'EXTRACTORA', 'TALLER'];
const REFRIGERANTES_DEFAULT = ['R-410A'];
const REFRIGERANTES_STORAGE_KEY = 'ac_refrigerantes_custom';

// ── Selector de empresa ───────────────────────────────────────────────────────

function SelectorEmpresa({ valor, onChange }) {
  const [empresas,      setEmpresas]      = useState(EMPRESAS_DEFAULT);
  const [mostrarInput,  setMostrarInput]  = useState(false);
  const [nuevaEmpresa,  setNuevaEmpresa]  = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    cargarEmpresas().then(setEmpresas);
  }, []);

  const seleccionar = (emp) => {
    onChange(valor === emp ? '' : emp);
    setMostrarInput(false);
  };

  const confirmarNueva = async () => {
    const nombre = nuevaEmpresa.trim().toUpperCase();
    if (!nombre) return;
    // si ya existe solo seleccionarla
    const nuevaLista = empresas.includes(nombre)
      ? empresas
      : [...empresas, nombre];
    if (!empresas.includes(nombre)) {
      await guardarEmpresaCustom(nombre, nuevaLista);
      setEmpresas(nuevaLista);
    }
    onChange(nombre);
    setMostrarInput(false);
    setNuevaEmpresa('');
  };

  const cancelarNueva = () => { setMostrarInput(false); setNuevaEmpresa(''); };

  return (
    <View style={sf.selectorWrap}>
      <Text style={sf.selectorLabel}>Empresa</Text>
      <View style={{ gap: 7 }}>
        {empresas.map(emp => {
          const activo = valor === emp;
          return (
            <TouchableOpacity
              key={emp}
              style={[sf.empresaBtn, activo && sf.empresaBtnActivo]}
              onPress={() => seleccionar(emp)}
              activeOpacity={0.7}
            >
              <Text style={[sf.empresaBtnTxt, activo && sf.empresaBtnTxtActivo]} numberOfLines={2}>
                {emp}
              </Text>
              {activo && <Text style={sf.empresaCheckmark}>✓</Text>}
            </TouchableOpacity>
          );
        })}

        {!mostrarInput ? (
          <TouchableOpacity
            style={sf.empresaBtnOtro}
            onPress={() => { setMostrarInput(true); setTimeout(() => inputRef.current?.focus(), 100); }}
            activeOpacity={0.7}
          >
            <Text style={sf.empresaBtnOtroTxt}>➕  Otra empresa...</Text>
          </TouchableOpacity>
        ) : (
          <View style={sf.empresaInputBox}>
            <TextInput
              ref={inputRef}
              style={sf.empresaInputField}
              value={nuevaEmpresa}
              onChangeText={t => setNuevaEmpresa(t.toUpperCase())}
              placeholder="NOMBRE DE LA EMPRESA"
              placeholderTextColor="#B0BAC0"
              autoCapitalize="characters"
              returnKeyType="done"
              onSubmitEditing={confirmarNueva}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <TouchableOpacity style={sf.empresaBtnCancelar} onPress={cancelarNueva} activeOpacity={0.8}>
                <Text style={sf.empresaBtnCancelarTxt}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={sf.empresaBtnGuardar} onPress={confirmarNueva} activeOpacity={0.8}>
                <Text style={sf.empresaBtnGuardarTxt}>✓  Guardar y seleccionar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

// ── Selector de capacidad ─────────────────────────────────────────────────────

function SelectorCapacidad({ valor, onChange }) {
  return (
    <View style={sf.selectorWrap}>
      <Text style={sf.selectorLabel}>Capacidad (BTU) *</Text>
      <View style={sf.selectorRow}>
        {CAPACIDADES.map(cap => {
          const activo = valor === cap;
          return (
            <TouchableOpacity
              key={cap}
              style={[sf.selectorBtn, activo && sf.selectorBtnActivo]}
              onPress={() => onChange(cap)}
              activeOpacity={0.7}
            >
              <Text style={[sf.selectorBtnTxt, activo && sf.selectorBtnTxtActivo]}>
                {cap}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ── Selector de cultivo ───────────────────────────────────────────────────────

function SelectorCultivo({ valor, onChange }) {
  return (
    <View style={sf.selectorWrap}>
      <Text style={sf.selectorLabel}>Cultivo</Text>
      <View style={sf.selectorRow}>
        {CULTIVOS.map(c => {
          const activo = valor === c;
          return (
            <TouchableOpacity
              key={c}
              style={[sf.cultivoBtn, activo && sf.cultivoBtnActivo]}
              onPress={() => onChange(activo ? '' : c)}
              activeOpacity={0.7}
            >
              <Text style={[sf.cultivoBtnTxt, activo && sf.cultivoBtnTxtActivo]}>
                {c}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ── Selector de área ─────────────────────────────────────────────────────────

function SelectorArea({ valor, onChange }) {
  return (
    <View style={sf.selectorWrap}>
      <Text style={sf.selectorLabel}>Área</Text>
      <View style={sf.selectorRow}>
        {AREAS.map(a => {
          const activo = valor === a;
          return (
            <TouchableOpacity
              key={a}
              style={[sf.areaBtn, activo && sf.areaBtnActivo]}
              onPress={() => onChange(activo ? '' : a)}
              activeOpacity={0.7}
            >
              <Text style={[sf.areaBtnTxt, activo && sf.areaBtnTxtActivo]}>
                {a}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ── Selector de estado ───────────────────────────────────────────────────────

function SelectorEstado({ valor, onChange }) {
  return (
    <View style={sf.selectorWrap}>
      <Text style={sf.selectorLabel}>Estado</Text>
      <View style={sf.selectorRow}>
        {ESTADOS_AC.map(e => {
          const activo = (valor || 'Activo') === e;
          const deBaja = e === 'De baja';
          return (
            <TouchableOpacity
              key={e}
              style={[sf.areaBtn, activo && (deBaja ? sf.estadoBajaActivo : sf.estadoActivo)]}
              onPress={() => onChange(e)}
              activeOpacity={0.7}
            >
              <Text style={[sf.areaBtnTxt, activo && sf.areaBtnTxtActivo]}>{e}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ── Selector de refrigerante ──────────────────────────────────────────────────

async function cargarRefrigerantes() {
  try {
    const stored = await AsyncStorage.getItem(REFRIGERANTES_STORAGE_KEY);
    const custom = stored ? JSON.parse(stored) : [];
    return [...REFRIGERANTES_DEFAULT, ...custom.filter(r => !REFRIGERANTES_DEFAULT.includes(r))];
  } catch { return [...REFRIGERANTES_DEFAULT]; }
}

async function guardarRefrigeranteCustom(nombre, listaActual) {
  try {
    const custom = listaActual.filter(r => !REFRIGERANTES_DEFAULT.includes(r));
    if (!custom.includes(nombre)) {
      await AsyncStorage.setItem(REFRIGERANTES_STORAGE_KEY, JSON.stringify([...custom, nombre]));
    }
  } catch { /* silencioso */ }
}

function SelectorRefrigerante({ valor, onChange }) {
  const [lista,        setLista]        = useState(REFRIGERANTES_DEFAULT);
  const [mostrarInput, setMostrarInput] = useState(false);
  const [nuevo,        setNuevo]        = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    cargarRefrigerantes().then(setLista);
  }, []);

  const seleccionar = (ref) => {
    onChange(valor === ref ? '' : ref);
    setMostrarInput(false);
  };

  const confirmarNuevo = async () => {
    const nombre = nuevo.trim().toUpperCase();
    if (!nombre) return;
    const nuevaLista = lista.includes(nombre) ? lista : [...lista, nombre];
    if (!lista.includes(nombre)) {
      await guardarRefrigeranteCustom(nombre, nuevaLista);
      setLista(nuevaLista);
    }
    onChange(nombre);
    setMostrarInput(false);
    setNuevo('');
  };

  return (
    <View style={sf.selectorWrap}>
      <Text style={sf.selectorLabel}>Refrigerante</Text>
      <View style={sf.selectorRow}>
        {lista.map(ref => {
          const activo = valor === ref;
          const esDefault = ref === 'R-410A';
          return (
            <TouchableOpacity
              key={ref}
              style={[
                sf.refBtn,
                activo && sf.refBtnActivo,
                esDefault && !activo && sf.refBtnDefault,
              ]}
              onPress={() => seleccionar(ref)}
              activeOpacity={0.7}
            >
              <Text style={[sf.refBtnTxt, activo && sf.refBtnTxtActivo, esDefault && !activo && sf.refBtnTxtDefault]}>
                {ref}{esDefault ? ' ★' : ''}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {!mostrarInput ? (
        <TouchableOpacity
          style={sf.refBtnOtro}
          onPress={() => { setMostrarInput(true); setTimeout(() => inputRef.current?.focus(), 100); }}
          activeOpacity={0.7}
        >
          <Text style={sf.refBtnOtroTxt}>➕  Otro refrigerante...</Text>
        </TouchableOpacity>
      ) : (
        <View style={[sf.empresaInputBox, { marginTop: 8 }]}>
          <TextInput
            ref={inputRef}
            style={sf.empresaInputField}
            value={nuevo}
            onChangeText={t => setNuevo(t.toUpperCase())}
            placeholder="Ej: R-407C"
            placeholderTextColor="#B0BAC0"
            autoCapitalize="characters"
            returnKeyType="done"
            onSubmitEditing={confirmarNuevo}
          />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <TouchableOpacity style={sf.empresaBtnCancelar}
              onPress={() => { setMostrarInput(false); setNuevo(''); }} activeOpacity={0.8}>
              <Text style={sf.empresaBtnCancelarTxt}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={sf.empresaBtnGuardar} onPress={confirmarNuevo} activeOpacity={0.8}>
              <Text style={sf.empresaBtnGuardarTxt}>✓  Guardar y seleccionar</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

// ── Selector de fecha ─────────────────────────────────────────────────────────

function CampoFecha({ label, value, onChange }) {
  const [show, setShow] = useState(false);

  // Parsear "DD/MM/YYYY" a Date
  const parseDate = (str) => {
    if (!str) return new Date();
    const parts = str.split('/');
    if (parts.length === 3) return new Date(parts[2], parts[1] - 1, parts[0]);
    return new Date();
  };

  const formatDate = (date) =>
    `${String(date.getDate()).padStart(2,'0')}/${String(date.getMonth()+1).padStart(2,'0')}/${date.getFullYear()}`;

  return (
    <View style={sf.campoWrap}>
      <Text style={sf.campoLabel}>{label}</Text>
      <TouchableOpacity style={sf.fechaInput} onPress={() => setShow(true)} activeOpacity={0.7}>
        <Text style={value ? sf.fechaTxt : sf.fechaPlaceholder}>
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
            if (date) onChange(formatDate(date));
          }}
        />
      )}
    </View>
  );
}

// ── Campo simple ──────────────────────────────────────────────────────────────

function Campo({ label, value, onChange, placeholder, required, keyboard }) {
  const handleChange = (txt) => {
    if (keyboard === 'numeric') onChange(txt.replace(/[^0-9]/g, ''));
    else if (keyboard === 'unidad') onChange(txt.toUpperCase()); // letras + números + decimales, en mayúsculas
    else onChange(txt.toUpperCase());
  };

  // "unidad": teclado completo (letras + números + punto decimal)
  const kbType = keyboard === 'numeric' ? 'numeric' : 'default';

  return (
    <View style={sf.campoWrap}>
      <Text style={sf.campoLabel}>{label}{required && ' *'}</Text>
      <TextInput
        style={sf.campoInput}
        value={value}
        onChangeText={handleChange}
        placeholder={placeholder || ''}
        placeholderTextColor="#B0BAC0"
        keyboardType={kbType}
        autoCapitalize={keyboard === 'numeric' ? 'none' : 'characters'}
      />
    </View>
  );
}

// ── Bloque de campos del formulario (reutilizado en Nuevo y Editar) ───────────

function CamposFormAc({ form, set }) {
  const grs = grsDesdeCapacidad(form.capacidad);
  return (
    <>
      <Campo label="Activo"           value={form.activo}       onChange={set('activo')}       required keyboard="numeric" />
      <Campo label="Responsable"      value={form.responsable}  onChange={set('responsable')}  />
      <Campo label="Ubicación"        value={form.ubicacion}    onChange={set('ubicacion')}    />
      <CampoFecha label="Año de puesta en servicio" value={form.anioServicio} onChange={set('anioServicio')} />
      <SelectorEmpresa valor={form.empresa} onChange={set('empresa')} />
      <Campo label="Unidad de Negocio" value={form.unidadNegocio} onChange={set('unidadNegocio')} keyboard="unidad" />
      <Campo label="Marca del Equipo" value={form.marca}        onChange={set('marca')}        />
      <SelectorCultivo    valor={form.cultivo}     onChange={set('cultivo')}     />
      <SelectorArea       valor={form.area}        onChange={set('area')}        />
      <SelectorRefrigerante valor={form.refrigerante} onChange={set('refrigerante')} />
      <SelectorCapacidad  valor={form.capacidad}   onChange={set('capacidad')}   />
      <SelectorEstado     valor={form.estado}      onChange={set('estado')}      />
      {form.estado === 'De baja' && (
        <CampoFecha label="Fecha de baja *" value={form.fechaBaja} onChange={set('fechaBaja')} />
      )}

      {/* Refrigerante en grs — solo lectura */}
      <View style={sf.campoWrap}>
        <Text style={sf.campoLabel}>Refrigerante en GRS  (automático)</Text>
        <View style={sf.campoInputReadonly}>
          <Text style={sf.campoReadonlyTxt}>
            {grs > 0 ? `${grs} grs` : '— selecciona la capacidad'}
          </Text>
        </View>
      </View>
    </>
  );
}

// ── Tarjeta en la lista ───────────────────────────────────────────────────────

function TarjetaAc({ ac, onPress }) {
  return (
    <TouchableOpacity style={tst.tarjeta} onPress={() => onPress(ac)} activeOpacity={0.75}>
      <View style={{ height: 3, backgroundColor: '#1E88E5' }} />
      <View style={{ padding: 14 }}>
        <View style={tst.top}>
          <View style={tst.activoBadge}>
            <Text style={tst.activoTxt}>{ac.activo || '—'}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {ac.estado === 'De baja' && (
              <View style={tst.bajaBadge}>
                <Text style={tst.bajaTxt}>De baja</Text>
              </View>
            )}
            {!!ac.capacidad && (
              <View style={tst.capBadge}>
                <Text style={tst.capTxt}>{ac.capacidad} BTU</Text>
              </View>
            )}
          </View>
        </View>
        <Text style={tst.marca}>{ac.marca || 'Sin marca'}</Text>
        {(!!ac.empresa || !!ac.unidadNegocio) && (
          <View style={tst.numRow}>
            {!!ac.empresa && (
              <View style={tst.numChip}>
                <Text style={tst.numLabel}>Empresa</Text>
                <Text style={tst.numVal}>{ac.empresa}</Text>
              </View>
            )}
            {!!ac.unidadNegocio && (
              <View style={tst.numChip}>
                <Text style={tst.numLabel}>Unidad de Negocio</Text>
                <Text style={tst.numVal}>{ac.unidadNegocio}</Text>
              </View>
            )}
          </View>
        )}
        <Text style={tst.sub}>
          {[ac.ubicacion, ac.cultivo, ac.area].filter(Boolean).join('  ·  ') || '—'}
        </Text>
        {ac.refrigeranteGrs > 0 && (
          <View style={tst.refRow}>
            <Text style={tst.refLabel}>Refrigerante: </Text>
            <Text style={tst.refVal}>{ac.refrigerante || '—'}  ·  {ac.refrigeranteGrs} grs</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// ── Modal detalle / edición ───────────────────────────────────────────────────

function ModalDetalle({ ac, visible, onClose, onGuardado, onEliminado }) {
  const [modo,      setModo]      = useState('ver');
  const [form,      setForm]      = useState(VACIO);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (ac) { setForm({ ...ac }); setModo('ver'); }
  }, [ac]);

  if (!ac) return null;

  const set = campo => val => {
    if (campo === 'capacidad') {
      setForm(f => ({ ...f, capacidad: val, refrigeranteGrs: grsDesdeCapacidad(val) }));
    } else {
      setForm(f => ({ ...f, [campo]: val }));
    }
  };

  const handleGuardar = async () => {
    const err = validarFormAc(form);
    if (err) return Alert.alert('Campo requerido', err);
    setGuardando(true);
    try {
      await actualizarAc(form);
      onGuardado({ ...form, refrigeranteGrs: grsDesdeCapacidad(form.capacidad) });
      setModo('ver');
    } catch (e) { Alert.alert('Error', e.message); }
    finally { setGuardando(false); }
  };

  const handleEliminar = () =>
    Alert.alert('Eliminar equipo', `¿Eliminar "${ac.activo || 'este equipo'}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        await eliminarAc(ac.id); onEliminado(ac.id); onClose();
      }},
    ]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={det.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor="#0B1020" />
        <View style={det.header}>
          <TouchableOpacity onPress={onClose} style={det.btnBack}>
            <View style={det.btnBackInner}><Text style={det.btnBackTxt}>←</Text></View>
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 8 }}>
            <Text style={det.headerTitulo} numberOfLines={1}>{ac.activo || 'Equipo'}</Text>
            <Text style={det.headerSub} numberOfLines={1}>{ac.marca || 'Aire Acondicionado'}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {modo === 'ver' && (
              <TouchableOpacity onPress={() => setModo('editar')} style={det.btnEdit}>
                <View style={det.btnEditInner}><Text style={{ fontSize: 16 }}>✏️</Text></View>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={handleEliminar} style={det.btnDel}>
              <View style={det.btnDelInner}><Text style={{ fontSize: 16 }}>🗑</Text></View>
            </TouchableOpacity>
          </View>
        </View>

        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {modo === 'ver' ? (
            <>
              <View style={det.seccion}>
                <Text style={det.seccionTitulo}>Datos del Equipo</Text>
                <Fila label="Activo"                    valor={ac.activo} />
                <Fila label="Responsable"               valor={ac.responsable} />
                <Fila label="Ubicación"                 valor={ac.ubicacion} />
                <Fila label="Año de puesta en servicio" valor={ac.anioServicio} />
                <Fila label="Empresa"                   valor={ac.empresa} />
                <Fila label="Unidad de Negocio"         valor={ac.unidadNegocio} />
                <Fila label="Marca"                     valor={ac.marca} />
                <Fila label="Cultivo"                   valor={ac.cultivo} />
                <Fila label="Área"                      valor={ac.area} />
                <Fila label="Estado"                    valor={ac.estado || 'Activo'} />
                {ac.estado === 'De baja' && <Fila label="Fecha de baja" valor={ac.fechaBaja} />}
              </View>
              <View style={det.seccion}>
                <Text style={det.seccionTitulo}>Refrigeración</Text>
                <Fila label="Capacidad"         valor={ac.capacidad ? `${ac.capacidad} BTU` : '—'} />
                <Fila label="Refrigerante"      valor={ac.refrigerante} />
                <Fila label="Refrigerante (grs)" valor={ac.refrigeranteGrs ? `${ac.refrigeranteGrs} grs` : '—'} highlight />
              </View>
            </>
          ) : (
            <>
              <CamposFormAc form={form} set={set} />
              <TouchableOpacity
                style={[det.btnGuardar, guardando && { opacity: 0.6 }]}
                onPress={handleGuardar} disabled={guardando} activeOpacity={0.8}
              >
                {guardando ? <ActivityIndicator color="#fff" /> : <Text style={det.btnGuardarTxt}>Guardar cambios</Text>}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function Fila({ label, valor, highlight }) {
  return (
    <View style={det.fila}>
      <Text style={det.filaLabel}>{label}</Text>
      <Text style={[det.filaValor, highlight && det.filaHighlight]}>{valor || '—'}</Text>
    </View>
  );
}

// ── Modal nuevo ───────────────────────────────────────────────────────────────

function ModalNuevo({ visible, onClose, onGuardado }) {
  const [form,      setForm]      = useState(VACIO);
  const [guardando, setGuardando] = useState(false);

  const set = campo => val => {
    if (campo === 'capacidad') {
      setForm(f => ({ ...f, capacidad: val, refrigeranteGrs: grsDesdeCapacidad(val) }));
    } else {
      setForm(f => ({ ...f, [campo]: val }));
    }
  };

  const handleGuardar = async () => {
    const err = validarFormAc(form);
    if (err) return Alert.alert('Campo requerido', err);
    setGuardando(true);
    try {
      const nuevo = await guardarAc(form);
      onGuardado(nuevo);
      setForm(VACIO);
      onClose();
      if (nuevo?._offline) {
        Alert.alert(
          '⚠️ Guardado sin internet',
          'El equipo se guardó en el dispositivo y se sincronizará automáticamente cuando recuperes la conexión.',
          [{ text: 'Entendido' }]
        );
      }
    } catch (e) { Alert.alert('Error al guardar', e.message); }
    finally { setGuardando(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => { setForm(VACIO); onClose(); }}>
      <SafeAreaView style={det.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor="#0B1020" />
        <View style={det.header}>
          <TouchableOpacity onPress={() => { setForm(VACIO); onClose(); }} style={det.btnBack}>
            <View style={det.btnBackInner}><Text style={det.btnBackTxt}>✕</Text></View>
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 8 }}>
            <Text style={det.headerTitulo}>Nuevo Aire Acondicionado</Text>
            <Text style={det.headerSub}>Registro de inventario</Text>
          </View>
        </View>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <CamposFormAc form={form} set={set} />
          <TouchableOpacity
            style={[det.btnGuardar, guardando && { opacity: 0.6 }]}
            onPress={handleGuardar} disabled={guardando} activeOpacity={0.8}
          >
            {guardando ? <ActivityIndicator color="#fff" /> : <Text style={det.btnGuardarTxt}>➕  Guardar equipo</Text>}
          </TouchableOpacity>
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// ── Pantalla principal ────────────────────────────────────────────────────────

export default function AireAcondicionadoScreen({ onMenuPress }) {
  const [equipos,      setEquipos]      = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [query,        setQuery]        = useState('');
  const [seleccion,    setSeleccion]    = useState(null);
  const [modalDetalle, setModalDetalle] = useState(false);
  const [modalNuevo,   setModalNuevo]   = useState(false);

  const cargar = useCallback(async (txt = '') => {
    setCargando(true);
    try {
      const res = txt.trim() ? await buscarAcs(txt) : await obtenerAcs();
      setEquipos(res);
    } catch (e) { Alert.alert('Error', e.message); setEquipos([]); }
    finally { setCargando(false); }
  }, []);

  useEffect(() => { cargar(''); }, [cargar]);
  useEffect(() => {
    const t = setTimeout(() => cargar(query), 300);
    return () => clearTimeout(t);
  }, [query, cargar]);

  return (
    <SafeAreaView style={lst.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0B1020" />

      <View style={lst.header}>
        <TouchableOpacity onPress={onMenuPress} style={lst.menuBtn} hitSlop={{ top:8,bottom:8,left:8,right:8 }}>
          <View style={lst.menuBtnInner}><Ionicons name="grid-outline" size={18} color="#fff" /></View>
        </TouchableOpacity>
        <Text style={lst.headerTitulo}>Inventario A/C</Text>
        <TouchableOpacity style={lst.nuevoBtn} onPress={() => setModalNuevo(true)}>
          <Text style={lst.nuevoBtnTxt}>＋ Nuevo</Text>
        </TouchableOpacity>
      </View>

      <View style={lst.buscadorWrap}>
        <Text style={lst.buscadorIco}>🔍</Text>
        <TextInput
          style={lst.buscador}
          placeholder="Activo, empresa, marca, cultivo..."
          placeholderTextColor="#B0BAC0"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top:8,bottom:8,left:8,right:8 }}>
            <Text style={{ color: '#B0B8B0', fontSize: 15 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ paddingHorizontal: 16, marginBottom: 4 }}>
        <Text style={{ fontSize: 12, color: '#6B7B6B' }}>
          {cargando ? 'Cargando...' : `${equipos.length} equipo${equipos.length !== 1 ? 's' : ''}`}
        </Text>
      </View>

      {cargando ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color="#1E88E5" size="large" />
          <Text style={{ color: '#9E9E9E', marginTop: 12 }}>Cargando equipos...</Text>
        </View>
      ) : (
        <FlatList
          data={equipos}
          keyExtractor={item => String(item.id)}
          renderItem={({ item }) => <TarjetaAc ac={item} onPress={ac => { setSeleccion(ac); setModalDetalle(true); }} />}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 30 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={() => (
            <View style={{ alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 }}>
              <View style={{ width: 80, height: 80, borderRadius: 24, backgroundColor: '#E3F2FD', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <Text style={{ fontSize: 40 }}>❄️</Text>
              </View>
              <Text style={{ fontSize: 17, fontWeight: 'bold', color: '#3a4a3a', marginBottom: 8 }}>
                {query ? 'Sin resultados' : 'Sin equipos registrados'}
              </Text>
              <Text style={{ fontSize: 13, color: '#8A9A8A', textAlign: 'center', lineHeight: 20, marginBottom: 28 }}>
                {query ? `No se encontraron equipos para "${query}"` : 'Toca "+ Nuevo" para registrar el primer equipo.'}
              </Text>
              {!query && (
                <TouchableOpacity
                  style={{ backgroundColor: '#1E88E5', borderRadius: 14, paddingHorizontal: 28, paddingVertical: 13 }}
                  onPress={() => setModalNuevo(true)}
                >
                  <Text style={{ color: '#fff', fontSize: 14, fontWeight: 'bold' }}>＋ Registrar equipo</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}

      <ModalNuevo
        visible={modalNuevo}
        onClose={() => setModalNuevo(false)}
        onGuardado={nuevo => setEquipos(prev => [nuevo, ...prev])}
      />
      <ModalDetalle
        ac={seleccion}
        visible={modalDetalle}
        onClose={() => setModalDetalle(false)}
        onGuardado={act => setEquipos(prev => prev.map(e => e.id === act.id ? act : e))}
        onEliminado={id => setEquipos(prev => prev.filter(e => e.id !== id))}
      />
    </SafeAreaView>
  );
}

// ── Estilos ───────────────────────────────────────────────────────────────────

const sf = StyleSheet.create({
  campoWrap:  { marginBottom: 14 },
  campoLabel: { fontSize: 12, fontWeight: '700', color: '#555', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 },
  campoInput: {
    borderWidth: 1, borderColor: '#D8E4D8', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 14, color: '#1a2a1a', backgroundColor: '#FAFCFA',
  },
  campoInputReadonly: {
    borderWidth: 1, borderColor: '#A5D6A7', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13, backgroundColor: '#E8F5E9',
  },
  campoReadonlyTxt: { fontSize: 15, color: '#1B5E20', fontWeight: '700' },

  // Fecha
  fechaInput: {
    borderWidth: 1, borderColor: '#D8E4D8', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, backgroundColor: '#FAFCFA',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  fechaTxt:         { fontSize: 14, color: '#1a2a1a' },
  fechaPlaceholder: { fontSize: 14, color: '#B0BAC0' },

  // Selector genérico
  selectorWrap:  { marginBottom: 14 },
  selectorLabel: { fontSize: 12, fontWeight: '700', color: '#555', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  selectorRow:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selectorBtn: {
    paddingHorizontal: 14, paddingVertical: 9,
    borderRadius: 10, borderWidth: 1.5, borderColor: '#D0D8E8', backgroundColor: '#F5F7FF',
  },
  selectorBtnActivo:    { backgroundColor: '#1E88E5', borderColor: '#1565C0' },
  selectorBtnTxt:       { fontSize: 13, color: '#555', fontWeight: '600' },
  selectorBtnTxtActivo: { color: '#fff' },

  // Empresa
  empresaBtn: {
    paddingHorizontal: 14, paddingVertical: 12,
    borderRadius: 12, borderWidth: 1.5, borderColor: '#D0D8E8',
    backgroundColor: '#F5F7FF',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  empresaBtnActivo:    { backgroundColor: '#1E88E5', borderColor: '#1565C0' },
  empresaBtnTxt:       { flex: 1, fontSize: 13, color: '#455A64', fontWeight: '600', lineHeight: 18 },
  empresaBtnTxtActivo: { color: '#fff' },
  empresaCheckmark:    { color: '#fff', fontSize: 15, fontWeight: 'bold', marginLeft: 8 },
  empresaBtnOtro: {
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#A5D6A7', borderStyle: 'dashed',
    backgroundColor: '#F1F8E9', alignItems: 'center',
  },
  empresaBtnOtroTxt: { fontSize: 13, color: '#2E7D32', fontWeight: '700' },
  empresaInputBox: {
    borderWidth: 1.5, borderColor: '#90CAF9', borderRadius: 12,
    padding: 12, backgroundColor: '#E3F2FD',
  },
  empresaInputField: {
    borderWidth: 1, borderColor: '#BBDEFB', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: '#1a2a1a', backgroundColor: '#fff',
  },
  empresaBtnCancelar: {
    flex: 1, paddingVertical: 10, borderRadius: 10,
    backgroundColor: '#EF5350', alignItems: 'center',
  },
  empresaBtnCancelarTxt: { color: '#fff', fontWeight: '700', fontSize: 13 },
  empresaBtnGuardar: {
    flex: 2, paddingVertical: 10, borderRadius: 10,
    backgroundColor: '#1E88E5', alignItems: 'center',
  },
  empresaBtnGuardarTxt: { color: '#fff', fontWeight: '700', fontSize: 13 },

  // Cultivo
  cultivoBtn: {
    flex: 1, paddingVertical: 11, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#C8E6C9', backgroundColor: '#F1F8E9',
    alignItems: 'center',
  },
  cultivoBtnActivo:    { backgroundColor: '#2E7D32', borderColor: '#1B5E20' },
  cultivoBtnTxt:       { fontSize: 13, color: '#2E7D32', fontWeight: '700' },
  cultivoBtnTxtActivo: { color: '#fff' },
  // ── Selector de refrigerante ──
  refBtn: {
    paddingHorizontal: 14, paddingVertical: 9,
    borderRadius: 10, borderWidth: 1.5, borderColor: '#D0D8E8', backgroundColor: '#F5F7FF',
  },
  refBtnDefault: {
    borderColor: '#0277BD', backgroundColor: '#E1F5FE',
  },
  refBtnActivo: { backgroundColor: '#0277BD', borderColor: '#01579B' },
  refBtnTxt:       { fontSize: 13, color: '#555', fontWeight: '600' },
  refBtnTxtDefault: { color: '#01579B', fontWeight: '700' },
  refBtnTxtActivo: { color: '#fff', fontWeight: '700' },
  refBtnOtro: {
    marginTop: 8, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#A5D6A7', borderStyle: 'dashed',
    backgroundColor: '#F1F8E9', alignItems: 'center',
  },
  refBtnOtroTxt: { fontSize: 13, color: '#2E7D32', fontWeight: '700' },

  // ── Selector de área ──
  areaBtn: {
    flex: 1, paddingVertical: 11, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#B0BEC5', backgroundColor: '#ECEFF1',
    alignItems: 'center',
  },
  areaBtnActivo:    { backgroundColor: '#0277BD', borderColor: '#01579B' },
  areaBtnTxt:       { fontSize: 13, color: '#37474F', fontWeight: '700' },
  areaBtnTxtActivo: { color: '#fff' },

  // ── Selector de estado ──
  estadoActivo:     { backgroundColor: '#2E7D32', borderColor: '#1B5E20' },
  estadoBajaActivo: { backgroundColor: '#C62828', borderColor: '#B71C1C' },
});

const tst = StyleSheet.create({
  tarjeta: {
    backgroundColor: '#fff', borderRadius: 16, marginBottom: 10,
    overflow: 'hidden', elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.07, shadowOffset: { width: 0, height: 1 }, shadowRadius: 4,
  },
  top:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  activoBadge: { backgroundColor: '#E3F2FD', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#BBDEFB' },
  activoTxt:   { color: '#1565C0', fontSize: 12, fontWeight: 'bold' },
  capBadge:    { backgroundColor: '#E8EAF6', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#C5CAE9' },
  capTxt:      { color: '#3949AB', fontSize: 11, fontWeight: '700' },
  bajaBadge:   { backgroundColor: '#FFEBEE', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#FFCDD2' },
  bajaTxt:     { color: '#C62828', fontSize: 11, fontWeight: '700' },
  marca:       { fontSize: 15, fontWeight: 'bold', color: '#1a2a1a', marginBottom: 3 },
  sub:         { fontSize: 12, color: '#5a6a5a', marginBottom: 4 },
  numRow:      { flexDirection: 'row', gap: 8, marginBottom: 6, flexWrap: 'wrap' },
  numChip:     { backgroundColor: '#EEF2FF', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: '#C7D2FE' },
  numLabel:    { fontSize: 9, color: '#6366F1', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  numVal:      { fontSize: 13, color: '#312E81', fontWeight: '800' },
  refRow:      { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  refLabel:    { fontSize: 11.5, color: '#8A9A8A' },
  refVal:      { fontSize: 11.5, color: '#1E88E5', fontWeight: '600' },
});

const lst = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#F4F6FB' },
  header:       { backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  menuBtn:      {},
  menuBtnInner: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  menuIco:      { color: '#fff', fontSize: 18 },
  headerTitulo: { flex: 1, color: '#fff', fontSize: 17, fontWeight: 'bold', textAlign: 'center' },
  nuevoBtn:     { backgroundColor: '#1E88E5', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  nuevoBtnTxt:  { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  buscadorWrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', margin: 12,
    borderRadius: 14, borderWidth: 1, borderColor: '#D8E4EE', paddingHorizontal: 12,
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 1 }, shadowRadius: 4,
  },
  buscadorIco: { fontSize: 16, marginRight: 8, opacity: 0.5 },
  buscador:    { flex: 1, paddingVertical: 11, fontSize: 14, color: '#1a2a2a' },
});

const det = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6FB' },
  header:    { backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, gap: 8 },
  btnBack:   {},
  btnBackInner:  { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  btnBackTxt:    { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  headerTitulo:  { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  headerSub:     { color: 'rgba(255,255,255,0.55)', fontSize: 11, marginTop: 1 },
  btnEdit:       {},
  btnEditInner:  { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  btnDel:        {},
  btnDelInner:   { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(239,68,68,0.2)', alignItems: 'center', justifyContent: 'center' },
  seccion:       { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 12, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  seccionTitulo: { fontSize: 11, fontWeight: '700', color: '#8A9A8A', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F4F6FB' },
  fila:          { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F8FAF8' },
  filaLabel:     { width: '45%', fontSize: 12, color: '#8A9A8A', fontWeight: '500' },
  filaValor:     { flex: 1, fontSize: 12, color: '#2a3a2a', lineHeight: 17 },
  filaHighlight: { color: '#1E88E5', fontWeight: '700', fontSize: 13 },
  btnGuardar:    { backgroundColor: '#1E88E5', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 8, elevation: 2 },
  btnGuardarTxt: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
});
