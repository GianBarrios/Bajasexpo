/**
 * EntregaFormularioScreen.js
 * Formulario de 4 tabs para crear un registro de Entrega de Equipo.
 *
 * Lógica principal:
 *  - El técnico ingresa el No. Activo → al salir del campo (onBlur / botón 🔍)
 *    se busca automáticamente en la tabla `inventario` de Supabase.
 *  - Si se encuentra, todos los campos de equipo/hardware se rellenan
 *    en modo lectura (editables si hay corrección).
 *  - "No. Envío" se eliminó del flujo (Excel lo deja en blanco).
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator, Modal, KeyboardAvoidingView, Platform, Switch, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { buscarEquipoPorActivo }                                 from '../services/InventarioService';
import { guardarEntrega, actualizarEntrega }                      from '../services/EntregaService';
import { supabase }                                              from '../services/SupabaseService';
import { generarEntregaPDF, compartirPDFEntrega }                from '../services/PdfEntregaService';
import { obtenerPerfil }                                         from '../services/SupabaseService';
import { WebView }                                              from 'react-native-webview';
import { C, T, R, SH, SHARED }                                  from '../theme';
import { FOTOS_EQUIPO, getSrcByKey }                             from '../constants/fotosEquipo';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

// ─── Canvas de firma (mismo que FirmaTab) ─────────────────────────────────────
const HTML_FIRMA = `
<!DOCTYPE html><html><head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no"/>
<style>
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:#f9fafb;display:flex;flex-direction:column;
    align-items:center;justify-content:center;
    height:100vh;overflow:hidden;touch-action:none;}
  #wrap{border:2px dashed #9ca3af;border-radius:12px;overflow:hidden;background:#fff;}
  #canvas{display:block;cursor:crosshair;touch-action:none;}
</style></head><body>
<div id="wrap"><canvas id="canvas"></canvas></div>
<script>
  const canvas=document.getElementById('canvas');
  const ctx=canvas.getContext('2d');
  const wrap=document.getElementById('wrap');
  let trazos=[],trazoActual=null;

  function dibujarGuia(){
    const W=canvas.width,H=canvas.height,guiaY=Math.round(H*0.55);
    ctx.save();
    ctx.beginPath();ctx.moveTo(W*0.06,guiaY);ctx.lineTo(W*0.94,guiaY);
    ctx.strokeStyle='#b0b0b0';ctx.lineWidth=1.5;ctx.stroke();
    ctx.font='13px sans-serif';ctx.fillStyle='#b0b0b0';
    ctx.fillText('Firme aquí',W*0.06,guiaY-6);
    ctx.restore();
  }
  function redibujarTodo(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    dibujarGuia();
    ctx.strokeStyle='#0B1020';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.lineJoin='round';
    for(const t of trazos){
      if(t.pts.length<2)continue;
      ctx.beginPath();ctx.moveTo(t.pts[0].x,t.pts[0].y);
      for(let i=1;i<t.pts.length;i++)ctx.lineTo(t.pts[i].x,t.pts[i].y);
      ctx.stroke();
    }
  }
  function resize(){
    const W=window.innerWidth-32,H=window.innerHeight-24;
    canvas.width=W;canvas.height=H;
    wrap.style.width=W+'px';wrap.style.height=H+'px';
    redibujarTodo();
  }
  resize();window.addEventListener('resize',resize);

  function getPos(e){
    const r=canvas.getBoundingClientRect(),src=e.touches?e.touches[0]:e;
    return{x:src.clientX-r.left,y:src.clientY-r.top};
  }
  let drawing=false;
  function start(e){e.preventDefault();drawing=true;const p=getPos(e);
    trazoActual={pts:[p]};ctx.strokeStyle='#0B1020';ctx.lineWidth=2.5;
    ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(p.x,p.y);}
  function move(e){e.preventDefault();if(!drawing||!trazoActual)return;
    const p=getPos(e);trazoActual.pts.push(p);ctx.lineTo(p.x,p.y);ctx.stroke();}
  function end(e){e.preventDefault();
    if(trazoActual){trazos.push(trazoActual);trazoActual=null;}drawing=false;}

  canvas.addEventListener('mousedown',start,{passive:false});
  canvas.addEventListener('mousemove',move,{passive:false});
  canvas.addEventListener('mouseup',end,{passive:false});
  canvas.addEventListener('touchstart',start,{passive:false});
  canvas.addEventListener('touchmove',move,{passive:false});
  canvas.addEventListener('touchend',end,{passive:false});

  function handleMsg(e){
    if(e.data==='limpiar'){trazos=[];trazoActual=null;redibujarTodo();}
    else if(e.data==='exportar'){
      const off=document.createElement('canvas');
      off.width=canvas.width;off.height=canvas.height;
      const c=off.getContext('2d');
      c.strokeStyle='#0B1020';c.lineWidth=2.5;c.lineCap='round';c.lineJoin='round';
      for(const t of trazos){if(t.pts.length<2)continue;
        c.beginPath();c.moveTo(t.pts[0].x,t.pts[0].y);
        for(let i=1;i<t.pts.length;i++)c.lineTo(t.pts[i].x,t.pts[i].y);c.stroke();}
      window.ReactNativeWebView.postMessage(JSON.stringify({tipo:'firma',data:off.toDataURL('image/png')}));
    }
  }
  document.addEventListener('message',handleMsg);
  window.addEventListener('message',handleMsg);
</script></body></html>
`;

// FOTOS_EQUIPO se importa desde ../constants/fotosEquipo

// ─── Tabs ─────────────────────────────────────────────────────────────────────

const TABS = [
  { key: 'equipo',   label: '💻 Equipo' },
  { key: 'datos',    label: '📋 Datos' },
  { key: 'software', label: '✅ Software' },
  { key: 'entrega',  label: '📝 Entrega' },
];

// ─── Estado inicial ───────────────────────────────────────────────────────────

const INICIAL = {
  // Tab 1
  nombre_colaborador: '',
  lugar_fecha: '',
  localidad: '',
  // Tab 2 (auto-llenados desde inventario)
  no_activo: '',
  marca: '',
  modelo: '',
  no_serie: '',
  procesador_arquitectura: '',
  procesador_familia: '',
  procesador_generacion: '',
  procesador_frecuencia: '',
  disco_duro: '',
  memoria_ram: '',
  software_so: '',
  // Tab 3
  dominio: false,
  correo: false,
  drivers: false,
  so_actualizado: false,
  usuario_admin: false,
  usuario_soporte: false,
  software_inventario: false,
  antivirus: false,
  cifrado: false,
  adobe_reader: false,
  team_viewer: false,
  backup: false,
  impresoras: false,
  team_mate: false,
  office: false,
  no_orden_compra: '',
  empresa: '',
  observaciones: '',
  // Tab 4
  estado_fisico: 'EQUIPO NUEVO',
  estado_fisico_entrega: '',
  nombre_tecnico: '',
  firma_tecnico: '',
};

// ─── Componentes de campo ─────────────────────────────────────────────────────

function Campo({ label, value, onChange, keyboardType = 'default',
  placeholder = '', multiline = false, readonly = false }) {
  return (
    <View style={st.campo}>
      <Text style={st.campoLabel}>{label}</Text>
      <TextInput
        style={[
          st.campoInput,
          multiline && { height: 72, textAlignVertical: 'top' },
          readonly && st.campoInputReadonly,
        ]}
        value={value}
        onChangeText={onChange}
        placeholder={readonly ? '—' : placeholder}
        placeholderTextColor="#B0B8B0"
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'default' ? 'characters' : 'none'}
        multiline={multiline}
        editable={!readonly}
      />
    </View>
  );
}

function FilaSwitch({ label, value, onChange }) {
  return (
    <View style={st.filaSwitch}>
      <Text style={st.filaSwitchLabel}>{label}</Text>
      <View style={st.filaSwitchRight}>
        <Text style={[st.filaSwitchVal, { color: value ? '#1B5E20' : '#9E9E9E' }]}>
          {value ? 'SI' : 'NO'}
        </Text>
        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{ false: '#E0E0E0', true: '#A5D6A7' }}
          thumbColor={value ? '#2E7D32' : '#9E9E9E'}
          ios_backgroundColor="#E0E0E0"
        />
      </View>
    </View>
  );
}

// ─── Tab 1: Datos del colaborador ─────────────────────────────────────────────

function TabDatos({ datos, onChange }) {
  const set = (k) => (v) => onChange({ ...datos, [k]: v });
  return (
    <ScrollView contentContainerStyle={st.tabContent} keyboardShouldPersistTaps="handled">
      <Text style={st.seccionTitulo}>Datos del destinatario</Text>
      <Campo
        label="Nombre del colaborador *"
        value={datos.nombre_colaborador}
        onChange={set('nombre_colaborador')}
      />
      <Campo
        label="Lugar y Fecha *"
        value={datos.lugar_fecha}
        onChange={set('lugar_fecha')}
        placeholder="Ej: Oficina Central, 10 Junio 2026"
      />
      <Campo
        label="Localidad"
        value={datos.localidad}
        onChange={set('localidad')}
        placeholder="Se llena desde inventario"
      />
    </ScrollView>
  );
}

// ─── Tab 2: Equipo (auto-fill desde inventario) ───────────────────────────────

function TabEquipo({ datos, onChange, onValidado, onFotoEquipo, modoEdicion }) {
  // En edición, el equipo ya viene relleno → mostrar campos directamente
  const yaRelleno = !!(datos.marca || datos.modelo || datos.no_serie);
  const set = (k) => (v) => {
    // Al cambiar el activo en modo nuevo, invalidar la búsqueda anterior
    if (k === 'no_activo' && !modoEdicion) {
      setEstadoBusq(null);
      onValidado(false);
    }
    onChange({ ...datos, [k]: v });
  };
  const [buscando,   setBuscando]   = useState(false);
  const [estadoBusq, setEstadoBusq] = useState(yaRelleno ? 'ok' : null);

  const buscarEnInventario = async (activo) => {
    const val = (activo || datos.no_activo || '').trim();
    if (!val) return;
    setBuscando(true);
    setEstadoBusq(null);
    onValidado(false);
    try {
      // Usa el servicio existente que ya tiene el mapeo correcto de columnas
      const equipo = await buscarEquipoPorActivo(val);

      if (!equipo) {
        setEstadoBusq('nf');
        onValidado(false);
        return;
      }

      // equipo ya viene mapeado por rowToEquipo con los nombres correctos
      onChange({
        ...datos,
        // Tab Equipo
        no_activo:               val,
        marca:                   equipo.marca              || '',
        modelo:                  equipo.modelo             || '',
        no_serie:                equipo.serie              || '',
        procesador_arquitectura: equipo.arq                || '',
        procesador_familia:      equipo.familia            || '',
        procesador_generacion:   equipo.generacionSKU      || '',
        procesador_frecuencia:   equipo.frec               || '',
        disco_duro:              equipo.almacenamiento     || '',
        memoria_ram:             equipo.ram                || '',
        // Tab Datos
        nombre_colaborador:      equipo.responsableActivo  || datos.nombre_colaborador,
        localidad:               equipo.localidad          || datos.localidad,
        // Tab Software
        no_orden_compra:         equipo.ordenC             || '',
        empresa:                 equipo.empresa            || '',
        observaciones:           equipo.otros              || '',
        lugar_fecha:             (() => {
          const loc   = equipo.localidad || datos.localidad || '';
          const hoy   = new Date();
          const dia   = String(hoy.getDate()).padStart(2, '0');
          const mes   = String(hoy.getMonth() + 1).padStart(2, '0');
          const anio  = hoy.getFullYear();
          const fecha = `${dia}/${mes}/${anio}`;
          return ['Oficina Central', loc, fecha].filter(Boolean).join(', ');
        })(),
      });
      // Foto: se elige manualmente en TabEntrega (ya no auto-selecciona)
      onFotoEquipo?.(null);
      setEstadoBusq('ok');
      onValidado(true);
    } catch (e) {
      console.warn('[TabEquipo] buscar:', e.message);
      setEstadoBusq('err');
      onValidado(false);
    } finally {
      setBuscando(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={st.tabContent} keyboardShouldPersistTaps="handled">

      {/* No. Activo */}
      <Text style={st.seccionTitulo}>Número de activo</Text>
      {modoEdicion ? (
        /* En edición: solo lectura */
        <View style={st.activoReadonlyWrap}>
          <Text style={st.activoReadonlyLabel}>No. Activo</Text>
          <Text style={st.activoReadonlyVal}>{datos.no_activo || '—'}</Text>
          <View style={[st.badge, st.badgeOk, { marginTop: 8 }]}>
            <Text style={st.badgeTxt}>✏️  Modo edición — modifica los campos necesarios</Text>
          </View>
        </View>
      ) : (
        <View style={st.activoRow}>
          <View style={{ flex: 1 }}>
            <Text style={st.campoLabel}>No. Activo *</Text>
            <TextInput
              style={[st.campoInput, st.campoInputActivo]}
              value={datos.no_activo}
              onChangeText={(v) => set('no_activo')(v.replace(/[^0-9]/g, ''))}
              placeholder="Ej: 12345"
              placeholderTextColor="#B0B8B0"
              keyboardType="numeric"
              autoCapitalize="none"
              onBlur={() => buscarEnInventario(datos.no_activo)}
              returnKeyType="search"
              onSubmitEditing={() => buscarEnInventario(datos.no_activo)}
            />
          </View>
          <TouchableOpacity
            style={[st.buscarBtn, buscando && st.buscarBtnDis]}
            onPress={() => buscarEnInventario(datos.no_activo)}
            disabled={buscando}
          >
            {buscando
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={st.buscarBtnTxt}>🔍</Text>
            }
          </TouchableOpacity>
        </View>
      )}

      {/* ── Estado: esperando activo (solo en modo nuevo) ── */}
      {!modoEdicion && estadoBusq === null && (
        <View style={st.bloqueHint}>
          <Text style={st.bloqueHintIco}>📦</Text>
          <Text style={st.bloqueHintTxt}>
            Ingresa el No. Activo y presiona 🔍 para cargar la información del equipo desde el inventario.
          </Text>
        </View>
      )}

      {/* ── Estado: equipo NO encontrado (solo en modo nuevo) ── */}
      {!modoEdicion && (estadoBusq === 'nf' || estadoBusq === 'err') && (
        <View style={st.bloqueError}>
          <Text style={st.bloqueErrorIco}>🚫</Text>
          <Text style={st.bloqueErrorTitulo}>
            {estadoBusq === 'nf'
              ? 'Activo no registrado en inventario'
              : 'Error al consultar el inventario'}
          </Text>
          <Text style={st.bloqueErrorMsg}>
            {estadoBusq === 'nf'
              ? 'Este número de activo no existe en el inventario.\nDebes agregar el equipo en el módulo de Inventario → Cómputo antes de crear una entrega.'
              : 'No se pudo conectar con el inventario. Verifica tu conexión e intenta de nuevo.'}
          </Text>
          <View style={st.bloqueErrorPaso}>
            <Text style={st.bloqueErrorPasoNum}>1</Text>
            <Text style={st.bloqueErrorPasoTxt}>Ve a Inventario → Cómputo desde el menú</Text>
          </View>
          <View style={st.bloqueErrorPaso}>
            <Text style={st.bloqueErrorPasoNum}>2</Text>
            <Text style={st.bloqueErrorPasoTxt}>Registra el equipo con el No. Activo correcto</Text>
          </View>
          <View style={st.bloqueErrorPaso}>
            <Text style={st.bloqueErrorPasoNum}>3</Text>
            <Text style={st.bloqueErrorPasoTxt}>Regresa aquí e ingresa el No. Activo de nuevo</Text>
          </View>
        </View>
      )}

      {/* ── Estado: equipo encontrado ── */}
      {estadoBusq === 'ok' && (
        <>
          <View style={[st.badge, st.badgeOk]}>
            <Text style={st.badgeTxt}>✓  Equipo encontrado en inventario</Text>
          </View>

          <Text style={[st.seccionTitulo, { marginTop: 4 }]}>Descripción del equipo</Text>
          <View style={st.infoGrid}>
            {[
              ['Marca', 'marca'],
              ['Modelo', 'modelo'],
              ['No. Serie', 'no_serie'],
            ].map(([label, key]) => (
              <View key={key} style={st.infoItem}>
                <Text style={st.infoLabel}>{label}</Text>
                <TextInput
                  style={st.infoInput}
                  value={datos[key]}
                  onChangeText={(v) => onChange({ ...datos, [key]: v })}
                  autoCapitalize="characters"
                />
              </View>
            ))}
          </View>

          <Text style={[st.seccionTitulo, { marginTop: 16 }]}>Características del Hardware</Text>
          <View style={st.infoGrid}>
            {[
              ['Arquitectura',       'procesador_arquitectura'],
              ['Familia',            'procesador_familia'],
              ['Generación / SKU',   'procesador_generacion'],
              ['Frecuencia',         'procesador_frecuencia'],
              ['Disco Duro (GB/TB)', 'disco_duro'],
              ['Memoria RAM (GB)',   'memoria_ram'],
            ].map(([label, key]) => (
              <View key={key} style={st.infoItem}>
                <Text style={st.infoLabel}>{label}</Text>
                <TextInput
                  style={st.infoInput}
                  value={datos[key]}
                  onChangeText={(v) => onChange({ ...datos, [key]: v })}
                  autoCapitalize="characters"
                />
              </View>
            ))}
          </View>

        </>
      )}
    </ScrollView>
  );
}

// ─── Tab 3: Checklist + Compra ────────────────────────────────────────────────

function TabSoftware({ datos, onChange }) {
  const toggle = (k) => () => onChange({ ...datos, [k]: !datos[k] });
  const set    = (k) => (v) => onChange({ ...datos, [k]: v });

  const ITEMS = [
    ['dominio',             'Equipo agregado a Dominio'],
    ['correo',              'Configuración de Correo'],
    ['drivers',             'Actualización de Drivers'],
    ['so_actualizado',      'Actualización de Sistema Operativo'],
    ['usuario_admin',       'Usuario Administrador Local'],
    ['usuario_soporte',     'Usuario Local Soporte'],
    ['software_inventario', 'Software de inventario'],
    ['antivirus',           'Antivirus'],
    ['cifrado',             'Cifrado'],
    ['adobe_reader',        'Adobe Reader'],
    ['team_viewer',         'Team Viewer'],
    ['backup',              'Backup (DLO / OneDrive)'],
    ['impresoras',          'Impresoras'],
    ['team_mate',           'Team Mate (Jefaturas, Gerencias y Subdirecciones)'],
    ['office',              'Office 365 / Office Standard'],
  ];

  return (
    <ScrollView contentContainerStyle={st.tabContent} keyboardShouldPersistTaps="handled">
      <Text style={st.seccionTitulo}>Checklist de configuración (SI / NO)</Text>
      <View style={st.checklistBox}>
        {ITEMS.map(([key, label]) => (
          <FilaSwitch key={key} label={label} value={datos[key]} onChange={toggle(key)} />
        ))}
      </View>

      <Text style={[st.seccionTitulo, { marginTop: 16 }]}>Orden de compra</Text>
      <Campo label="No. Orden de Compra" value={datos.no_orden_compra} onChange={set('no_orden_compra')} />
      <Campo label="Empresa"             value={datos.empresa}         onChange={set('empresa')} />
      <Campo label="Observaciones"       value={datos.observaciones}   onChange={set('observaciones')} multiline />
    </ScrollView>
  );
}

// ─── Tab 4: Entrega ───────────────────────────────────────────────────────────

const ESTADOS_FISICOS = ['EQUIPO NUEVO', 'EQUIPO SEMINUEVO', 'EQUIPO REACONDICIONADO', 'EQUIPO USADO'];

function TabEntrega({ datos, onChange, fotoEquipo, onFotoChange, modelosCustom = [] }) {
  const set = (k) => (v) => onChange({ ...datos, [k]: v });
  const wvRef = useRef(null);
  const [modalFirma, setModalFirma] = useState(false);
  const [busqFoto, setBusqFoto] = useState(() => fotoEquipo?.label || (fotoEquipo?.key ? FOTOS_EQUIPO.find(f => f.key === fotoEquipo.key)?.label : '') || '');
  const [listaAbierta, setListaAbierta] = useState(false);

  // Lista combinada: personalizados primero, luego predefinidos
  const todosModelos = [
    ...modelosCustom.map(m => ({
      key:      'custom_' + m.id,
      label:    m.label,
      src:      { uri: m.imagen },
      imagen:   m.imagen,
      esCustom: true,
    })),
    ...FOTOS_EQUIPO,
  ];

  const inject = (cmd) =>
    wvRef.current?.injectJavaScript(`document.dispatchEvent(new MessageEvent('message',{data:'${cmd}'}));true;`);

  const onMensaje = useCallback((event) => {
    try {
      const { tipo, data } = JSON.parse(event.nativeEvent.data);
      if (tipo === 'firma') { set('firma_tecnico')(data); setModalFirma(false); }
    } catch {}
  }, [datos, onChange]);

  const fotosFiltradas = todosModelos.filter(f =>
    f.label.toLowerCase().includes(busqFoto.toLowerCase())
  );

  const seleccionar = (item) => {
    onFotoChange?.(item);
    setBusqFoto(item.label);
    setListaAbierta(false);
  };

  const limpiar = () => {
    onFotoChange?.(null);
    setBusqFoto('');
    setListaAbierta(false);
  };

  return (
    <ScrollView
      contentContainerStyle={st.tabContent}
      keyboardShouldPersistTaps="handled"
    >
      {/* ── Selector de foto del equipo ── */}
      <Text style={st.seccionTitulo}>📷 Foto del equipo</Text>
      <View style={st.fotoBuscadorWrap}>
        <TextInput
          style={st.fotoBuscadorInput}
          placeholder="Buscar equipo..."
          placeholderTextColor="#9E9E9E"
          value={busqFoto}
          onChangeText={t => { setBusqFoto(t); setListaAbierta(true); }}
          onFocus={() => setListaAbierta(true)}
        />
        {busqFoto ? (
          <TouchableOpacity onPress={limpiar} style={st.fotoBuscadorClear}>
            <Text style={st.fotoBuscadorClearTxt}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Lista desplegable */}
      {listaAbierta && fotosFiltradas.length > 0 && (
        <View style={st.fotoLista}>
          {fotosFiltradas.map(item => (
            <TouchableOpacity
              key={item.key}
              style={st.fotoListaItem}
              onPress={() => seleccionar(item)}
            >
              <Image source={item.src} style={st.fotoListaThumb} resizeMode="contain" />
              <Text style={st.fotoListaLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Foto seleccionada grande */}
      {fotoEquipo && !listaAbierta && (
        <View style={st.fotoEquipoWrap}>
          <Image source={fotoEquipo.src} style={st.fotoEquipoImg} resizeMode="contain" />
        </View>
      )}

      <Text style={[st.seccionTitulo, { marginTop: 16 }]}>Estado del equipo</Text>

      <View style={st.campo}>
        <Text style={st.campoLabel}>Estado Físico *</Text>
        <View style={st.estadoRow}>
          {ESTADOS_FISICOS.map(e => (
            <TouchableOpacity
              key={e}
              style={[st.estadoBtn, datos.estado_fisico === e && st.estadoBtnActivo]}
              onPress={() => set('estado_fisico')(e)}
            >
              <Text style={[st.estadoBtnTxt, datos.estado_fisico === e && st.estadoBtnTxtActivo]}>
                {e.replace('EQUIPO ', '')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Nombre del usuario — solo lectura, viene del perfil */}
      <Text style={[st.seccionTitulo, { marginTop: 16 }]}>Nombre del usuario</Text>
      <View style={st.tecnicoReadOnly}>
        <Text style={st.tecnicoReadOnlyTxt}>{datos.nombre_tecnico || '—'}</Text>
      </View>

      {/* Firma del usuario */}
      <Text style={[st.seccionTitulo, { marginTop: 16 }]}>Firma del usuario</Text>
      {datos.firma_tecnico ? (
        <View style={st.firmaPreviewWrap}>
          <Image
            source={{ uri: datos.firma_tecnico }}
            style={st.firmaPreviewImg}
            resizeMode="contain"
          />
          <TouchableOpacity
            style={st.firmaBorrarBtn}
            onPress={() => set('firma_tecnico')('')}
          >
            <Text style={st.firmaBorrarTxt}>🗑  Limpiar firma</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={st.firmaAbrirBtn}
          onPress={() => setModalFirma(true)}
        >
          <Text style={st.firmaAbrirTxt}>✍️  Toca aquí para firmar</Text>
        </TouchableOpacity>
      )}

      {/* Modal de firma — pantalla completa para evitar conflicto con ScrollView */}
      <Modal visible={modalFirma} transparent={false} animationType="slide">
        <SafeAreaView style={st.firmaModal}>
          <Text style={st.firmaModalTitulo}>Firma del usuario</Text>
          <Text style={st.firmaModalSub}>Firme con el dedo dentro del recuadro</Text>
          <View style={st.firmaModalCanvas}>
            <WebView
              ref={wvRef}
              source={{ html: HTML_FIRMA }}
              style={{ flex: 1 }}
              scrollEnabled={false}
              onMessage={onMensaje}
              originWhitelist={['*']}
              javaScriptEnabled
              bounces={false}
              overScrollMode="never"
            />
          </View>
          <View style={st.firmaBotonesRow}>
            <TouchableOpacity style={st.firmaLimpiarBtn} onPress={() => inject('limpiar')}>
              <Text style={st.firmaLimpiarTxt}>🗑  Limpiar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={st.firmaConfirmarBtn} onPress={() => inject('exportar')}>
              <Text style={st.firmaConfirmarTxt}>✅  Confirmar firma</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={st.firmaCancelarBtn} onPress={() => setModalFirma(false)}>
            <Text style={st.firmaCancelarTxt}>Cancelar</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function EntregaFormularioScreen({ onVolver, onMenuPress, entregaEditar }) {
  const modoEdicion = !!entregaEditar;
  const [tabActiva,      setTabActiva]      = useState(0);
  const [datos,          setDatos]          = useState(
    entregaEditar ? { ...INICIAL, ...entregaEditar } : { ...INICIAL }
  );
  const [generando,      setGenerando]      = useState(false);
  const [modalVisible,   setModal]          = useState(false);
  const [archivos,       setArchivos]       = useState({ pdf: null });
  const [activoValidado, setActivoValidado] = useState(modoEdicion);
  const [modelosCustom,  setModelosCustom]  = useState([]);

  // Cargar modelos personalizados del catálogo web
  useEffect(() => {
    supabase.from('modelos_equipo').select('id, label, imagen')
      .order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setModelosCustom(data); })
      .catch(() => {});
  }, []);

  // Pre-llenar foto desde archivos guardados en la entrega (modo edición)
  const [fotoEquipo, setFotoEquipo] = useState(() => {
    if (!modoEdicion) return null;
    const imagen = entregaEditar?.archivos?.foto_imagen;
    if (imagen && imagen.includes('base64,')) {
      const label = entregaEditar?.archivos?.foto_label || '';
      return { key: 'custom_loaded', src: { uri: imagen }, imagen, label, esCustom: true };
    }
    const key = entregaEditar?.archivos?.foto_key;
    if (!key) return null;
    const src = getSrcByKey(key);
    const label = FOTOS_EQUIPO.find(f => f.key === key)?.label || '';
    return src ? { key, src, label } : null;
  });

  // Auto-llenar nombre del técnico desde el perfil al abrir el formulario (solo modo nuevo)
  useEffect(() => {
    if (modoEdicion) return; // en edición ya viene relleno
    obtenerPerfil()
      .then(perfil => {
        if (perfil?.nombre) {
          setDatos(d => ({ ...d, nombre_tecnico: perfil.nombre }));
        }
      })
      .catch(() => {});
  }, [modoEdicion]);

  const validar = () => {
    if (!datos.no_activo?.trim()) {
      Alert.alert('Campo requerido', 'Ingresa el No. Activo\n(pestaña Equipo)');
      setTabActiva(0); return false;
    }
    if (!modoEdicion && !activoValidado) {
      Alert.alert(
        'Activo no validado',
        'El No. Activo no existe en el inventario.\n\nAgrega el equipo en Inventario → Cómputo y vuelve a intentarlo.',
        [{ text: 'Entendido', onPress: () => setTabActiva(0) }]
      );
      return false;
    }
    if (!datos.nombre_colaborador?.trim()) {
      Alert.alert('Campo requerido', 'Ingresa el nombre del colaborador\n(pestaña Datos)');
      setTabActiva(1); return false;
    }
    if (!datos.lugar_fecha?.trim()) {
      Alert.alert('Campo requerido', 'Ingresa el lugar y fecha\n(pestaña Datos)');
      setTabActiva(1); return false;
    }
    if (!datos.nombre_tecnico?.trim()) {
      Alert.alert('Campo requerido', 'Ingresa el nombre del técnico\n(pestaña Entrega)');
      setTabActiva(3); return false;
    }
    return true;
  };

  const handleGuardar = async () => {
    if (!validar()) return;

    // Validar entrega duplicada para el mismo activo (solo en registros nuevos)
    if (!modoEdicion && datos.no_activo?.trim()) {
      try {
        const { data: dup } = await supabase
          .from('entregas')
          .select('id')
          .eq('no_activo', datos.no_activo.trim())
          .maybeSingle();
        if (dup) {
          Alert.alert(
            'Activo duplicado',
            `Ya existe una entrega registrada para el activo "${datos.no_activo.trim()}".\n\nVerifica el número antes de continuar.`,
            [{ text: 'Entendido' }]
          );
          setTabActiva(0);
          return;
        }
      } catch {
        // Si falla la consulta por red, se permite continuar
      }
    }

    setGenerando(true);
    try {
      const datosFinales = { ...datos };

      // No incluir firma_tecnico (base64 grande) en el PDF local.
      // Pasar el src de la foto del equipo para que el servicio lo convierta a base64.
      const datosParaArchivos = {
        ...datosFinales,
        firma_tecnico:   null,
        foto_equipo_src: fotoEquipo?.src ?? null,
      };

      const pdfPath = await generarEntregaPDF(datosParaArchivos);

      const fotoKey    = fotoEquipo?.esCustom ? null : (fotoEquipo?.key || null);
      const fotoImagen = fotoEquipo?.esCustom ? (fotoEquipo?.imagen || null) : null;
      const fotoLabel  = fotoEquipo?.label || null;

      if (modoEdicion) {
        await actualizarEntrega(entregaEditar.id, { ...datosFinales, foto_imagen: fotoImagen, foto_label: fotoLabel }, fotoKey);
      } else {
        await guardarEntrega(datosFinales, { pdf: pdfPath, foto_key: fotoKey, foto_imagen: fotoImagen, foto_label: fotoLabel });
      }
      setArchivos({ pdf: pdfPath });
      setModal(true);
    } catch (e) {
      Alert.alert('Error', `No se pudo guardar: ${e.message}`);
    } finally {
      setGenerando(false);
    }
  };

  return (
    <SafeAreaView style={st.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={st.header}>
        <TouchableOpacity onPress={onMenuPress} style={st.headerBtn}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={st.headerTitle}>{modoEdicion ? 'Editar Entrega de Equipo' : 'Nueva Entrega de Equipo'}</Text>
        <TouchableOpacity onPress={onVolver} style={st.volverBtn}>
          <Text style={st.volverTxt}>← Volver</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={st.tabBar}>
        {TABS.map((tab, i) => (
          <TouchableOpacity
            key={tab.key}
            style={[st.tab, tabActiva === i && st.tabActiva]}
            onPress={() => setTabActiva(i)}
          >
            <Text style={[st.tabTxt, tabActiva === i && st.tabTxtActivo]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
      >
        <View style={{ flex: 1 }}>
          {/* Todos los tabs permanecen montados; solo se ocultan para preservar su estado local */}
          <View style={[{ flex: 1 }, tabActiva !== 0 && { display: 'none' }]}>
            <TabEquipo   datos={datos} onChange={setDatos} onValidado={setActivoValidado} onFotoEquipo={setFotoEquipo} modoEdicion={modoEdicion} />
          </View>
          <View style={[{ flex: 1 }, tabActiva !== 1 && { display: 'none' }]}>
            <TabDatos    datos={datos} onChange={setDatos} />
          </View>
          <View style={[{ flex: 1 }, tabActiva !== 2 && { display: 'none' }]}>
            <TabSoftware datos={datos} onChange={setDatos} />
          </View>
          <View style={[{ flex: 1 }, tabActiva !== 3 && { display: 'none' }]}>
            <TabEntrega  datos={datos} onChange={setDatos} fotoEquipo={fotoEquipo} onFotoChange={setFotoEquipo} modelosCustom={modelosCustom} />
          </View>
        </View>

        <TouchableOpacity
          style={[st.guardarBtn, (generando || (!modoEdicion && !activoValidado)) && st.guardarBtnDis]}
          onPress={handleGuardar}
          disabled={generando}
        >
          {generando
            ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={st.guardarBtnTxt}>Generando archivos...</Text>
              </View>
            : (!modoEdicion && !activoValidado)
              ? <Text style={st.guardarBtnTxt}>🔒  Valida el activo para continuar</Text>
              : <Text style={st.guardarBtnTxt}>{modoEdicion ? '💾  Actualizar Registro' : '💾  Guardar y Generar Reportes'}</Text>
          }
        </TouchableOpacity>
      </KeyboardAvoidingView>

      {/* Modal de éxito */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={st.modalOverlay}>
          <View style={st.modalBox}>
            <Text style={st.modalIco}>✅</Text>
            <Text style={st.modalTitle}>{modoEdicion ? '¡Registro Actualizado!' : '¡Entrega Guardada!'}</Text>
            <Text style={st.modalSub}>{modoEdicion ? 'Los cambios se guardaron. ¿Deseas compartir el PDF?' : 'El PDF se generó correctamente. ¿Deseas compartirlo?'}</Text>

            <TouchableOpacity
              style={[st.modalBtn, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}
              onPress={() => { setModal(false); compartirPDFEntrega(archivos.pdf); }}
            >
              <Text style={st.modalBtnIco}>📄</Text>
              <View>
                <Text style={[st.modalBtnTxt, { color: '#991B1B' }]}>Compartir PDF</Text>
                <Text style={st.modalBtnSub}>Listo para imprimir</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={st.modalCerrar} onPress={() => setModal(false)}>
              <Text style={st.modalCerrarTxt}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  // ── Header ──
  header:       { ...SHARED.header },
  headerBtn:    { ...SHARED.headerIconBtn },
  headerBtnTxt: { ...SHARED.headerIconTxt, fontSize: T.sm },
  headerTitle:  { ...SHARED.headerTitle },
  volverBtn:    { ...SHARED.headerBackBtn },
  volverTxt:    { ...SHARED.headerBackTxt },

  // ── Tabs ──
  tabBar:      { ...SHARED.tabBar },
  tab:         { ...SHARED.tab },
  tabActiva:   { ...SHARED.tabActiva },
  tabTxt:      { ...SHARED.tabTxt },
  tabTxtActivo:{ ...SHARED.tabTxtActivo },

  tabContent: { padding: 14, paddingBottom: 24 },

  // ── Sección título ──
  seccionTitulo: { ...SHARED.sectionTitle, marginBottom: 10 },

  // ── Campo de formulario ──
  campo:              { marginBottom: 12 },
  campoLabel:         { ...SHARED.inputLabel },
  campoInput:         { ...SHARED.input },
  campoInputReadonly: { ...SHARED.input, ...SHARED.inputReadonly },
  fila2: { flexDirection: 'row' },

  // ── Activo + botón buscar ──
  activoRow:       { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginBottom: 8 },
  campoInputActivo:{ fontSize: T.lg, fontWeight: '700', letterSpacing: 0.5 },
  activoReadonlyWrap: { marginBottom: 8 },
  activoReadonlyLabel: { fontSize: T.xs, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', marginBottom: 4, letterSpacing: 0.3 },
  activoReadonlyVal:   { fontSize: T.xl, fontWeight: '800', color: '#111827', letterSpacing: 0.5 },
  buscarBtn: {
    backgroundColor: C.primary, borderRadius: R.md,
    width: 46, height: 46, marginBottom: 2,
    alignItems: 'center', justifyContent: 'center', ...SH.card,
  },
  buscarBtnDis: { backgroundColor: C.disabled },
  buscarBtnTxt: { fontSize: 18 },

  // ── Badges de estado ──
  badge:    { borderRadius: R.sm, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12, borderWidth: 1 },
  badgeOk:  { backgroundColor: C.successBg, borderColor: C.accent },
  badgeWarn:{ backgroundColor: C.warningBg, borderColor: '#FCD34D' },
  badgeErr: { backgroundColor: C.errorBg,   borderColor: '#FCA5A5' },
  badgeTxt: { fontSize: T.sm, fontWeight: '600', color: C.t1 },

  // ── Panel hint ──
  bloqueHint: {
    marginTop: 8, borderRadius: R.lg, padding: 20,
    backgroundColor: C.surface2, borderWidth: 1, borderColor: C.borderL,
    alignItems: 'center',
  },
  bloqueHintIco: { fontSize: 36, marginBottom: 10 },
  bloqueHintTxt: { fontSize: T.sm, color: C.t3, textAlign: 'center', lineHeight: 20 },

  // ── Panel de bloqueo ──
  bloqueError: {
    marginTop: 8, borderRadius: R.lg, padding: 20,
    backgroundColor: C.errorBg, borderWidth: 1.5, borderColor: '#FCA5A5',
  },
  bloqueErrorIco:    { fontSize: 36, textAlign: 'center', marginBottom: 10 },
  bloqueErrorTitulo: { fontSize: T.md, fontWeight: '700', color: C.error, marginBottom: 8, textAlign: 'center' },
  bloqueErrorMsg:    { fontSize: T.sm, color: C.error, lineHeight: 19, marginBottom: 16, textAlign: 'center' },
  bloqueErrorPaso: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8, gap: 10 },
  bloqueErrorPasoNum: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: C.error, color: C.white,
    fontSize: T.xs, fontWeight: '700',
    textAlign: 'center', lineHeight: 22, overflow: 'hidden',
  },
  bloqueErrorPasoTxt: { flex: 1, fontSize: T.sm, color: C.t1, lineHeight: 18, paddingTop: 2 },

  // ── Grid de info del inventario ──
  infoGrid: {
    backgroundColor: C.surface2, borderRadius: R.md,
    borderWidth: 1, borderColor: C.border,
    overflow: 'hidden', marginBottom: 4,
  },
  infoItem: {
    borderBottomWidth: 1, borderBottomColor: C.borderL,
    paddingHorizontal: 12, paddingVertical: 9,
  },
  infoLabel: {
    fontSize: T.xs, fontWeight: '700', color: C.t2,
    textTransform: 'uppercase', marginBottom: 3, letterSpacing: 0.3,
  },
  infoInput: {
    fontSize: T.base, color: C.t1, fontWeight: '500',
    paddingVertical: 0, backgroundColor: 'transparent',
  },

  // ── Checklist ──
  checklistBox: {
    backgroundColor: C.surface, borderRadius: R.lg,
    borderWidth: 1, borderColor: C.borderL,
    overflow: 'hidden', marginBottom: 4,
  },
  filaSwitch: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: C.borderL,
    justifyContent: 'space-between',
  },
  filaSwitchLabel: { flex: 1, fontSize: T.sm, color: C.t1, marginRight: 8 },
  filaSwitchRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filaSwitchVal:   { fontSize: T.xs, fontWeight: '700', width: 22, textAlign: 'right' },

  // ── Estado físico ──
  estadoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  estadoBtn: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: R.md,
    paddingHorizontal: 10, paddingVertical: 7, backgroundColor: C.surface,
  },
  estadoBtnActivo:    { borderColor: C.primary, backgroundColor: C.successBg },
  estadoBtnTxt:       { fontSize: T.xs, color: C.t3, fontWeight: '600' },
  estadoBtnTxtActivo: { color: C.primary, fontWeight: '800' },

  // ── Botón guardar ──
  guardarBtn: {
    backgroundColor: C.primary,
    marginHorizontal: 16, marginTop: 8, marginBottom: 12,
    borderRadius: R.lg, paddingVertical: 15, alignItems: 'center', ...SH.fab,
  },
  guardarBtnDis: { backgroundColor: C.disabled, elevation: 0, shadowOpacity: 0,
                   marginHorizontal: 16, marginTop: 8, marginBottom: 12,
                   borderRadius: R.lg, paddingVertical: 15, alignItems: 'center' },
  guardarBtnTxt: { color: C.white, fontSize: T.md, fontWeight: '700' },

  // ── Modal éxito ──
  modalOverlay: { flex: 1, backgroundColor: C.overlay, justifyContent: 'center', alignItems: 'center' },
  modalBox: {
    backgroundColor: C.surface, borderRadius: R.xl,
    padding: 26, marginHorizontal: 22,
    alignItems: 'center', width: '90%', ...SH.modal,
  },
  modalIco:   { fontSize: 46, marginBottom: 8 },
  modalTitle: { fontSize: T.xl, fontWeight: '800', color: C.primary, marginBottom: 4 },
  modalSub:   { fontSize: T.sm, color: C.t3, marginBottom: 16, textAlign: 'center', lineHeight: 18 },
  modalBtn: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: R.md, padding: 14, marginBottom: 10,
    width: '100%', gap: 12, borderWidth: 1,
  },
  modalBtnIco:      { fontSize: 28 },
  modalBtnTxt:      { fontSize: T.base, fontWeight: '700' },
  modalBtnSub:      { fontSize: T.xs, color: C.t3, marginTop: 1 },
  modalBtnAmbos:    { backgroundColor: C.primary, borderRadius: R.md,
                      paddingVertical: 12, paddingHorizontal: 20,
                      marginBottom: 10, width: '100%', alignItems: 'center' },
  modalBtnAmbosTxt: { color: C.white, fontSize: T.base, fontWeight: '700' },
  modalCerrar:      { paddingVertical: 10, paddingHorizontal: 20 },
  modalCerrarTxt:   { color: C.t3, fontSize: T.base },

  // ── Buscador de foto del equipo ──
  fotoBuscadorWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: C.border, borderRadius: R.md,
    backgroundColor: C.surface, marginTop: 6, paddingHorizontal: 10, ...SH.card,
  },
  fotoBuscadorInput:    { flex: 1, height: 46, fontSize: T.md, color: C.t1 },
  fotoBuscadorClear:    { padding: 6 },
  fotoBuscadorClearTxt: { fontSize: T.base, color: C.disabled },

  // ── Lista desplegable de fotos ──
  fotoLista: {
    borderWidth: 1, borderColor: C.border, borderRadius: R.md,
    backgroundColor: C.surface, marginTop: 4, overflow: 'hidden', ...SH.card,
  },
  fotoListaItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, paddingHorizontal: 12,
    borderBottomWidth: 1, borderBottomColor: C.borderL,
  },
  fotoListaThumb: { width: 40, height: 40, borderRadius: R.sm, marginRight: 12 },
  fotoListaLabel: { fontSize: T.md, color: C.t1 },

  // ── Foto seleccionada ──
  fotoEquipoWrap: {
    marginTop: 8, alignItems: 'center',
    backgroundColor: C.surface2, borderRadius: R.md,
    padding: 12, borderWidth: 1, borderColor: C.borderL,
  },
  fotoEquipoImg: { width: '100%', height: 180, borderRadius: R.sm },

  // ── Técnico solo lectura ──
  tecnicoReadOnly: {
    backgroundColor: C.surface2, borderRadius: R.md, borderWidth: 1.5,
    borderColor: C.border, paddingHorizontal: 12, paddingVertical: 11, marginTop: 4,
  },
  tecnicoReadOnlyTxt: { fontSize: T.md, color: C.t2, fontWeight: '600' },

  // ── Firma ──
  firmaCanvasWrap: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: R.md,
    overflow: 'hidden', marginTop: 4, backgroundColor: C.surface,
  },
  firmaHint: { position: 'absolute', top: 8, left: 12, fontSize: T.xs, color: C.disabled, zIndex: 1 },
  firmaAbrirBtn: {
    marginTop: 4, paddingVertical: 20, borderRadius: R.md,
    borderWidth: 2, borderColor: C.primary, borderStyle: 'dashed',
    alignItems: 'center', backgroundColor: C.successBg,
  },
  firmaAbrirTxt: { color: C.primary, fontSize: T.md, fontWeight: '700' },

  // ── Modal de firma ──
  firmaModal:       { flex: 1, backgroundColor: C.bg, padding: 16 },
  firmaModalTitulo: { fontSize: T.xl, fontWeight: '700', color: C.primary, textAlign: 'center', marginBottom: 4 },
  firmaModalSub:    { fontSize: T.sm, color: C.t3, textAlign: 'center', marginBottom: 12 },
  firmaModalCanvas: {
    flex: 1, borderWidth: 2, borderColor: C.border, borderRadius: R.md,
    overflow: 'hidden', backgroundColor: C.surface, marginBottom: 12,
  },
  firmaCancelarBtn: { alignItems: 'center', paddingVertical: 12 },
  firmaCancelarTxt: { color: C.t3, fontSize: T.base },
  firmaCanvas:      { height: 180 },
  firmaBotonesRow:  { flexDirection: 'row', gap: 10, marginTop: 10 },
  firmaLimpiarBtn: {
    flex: 1, paddingVertical: 11, borderRadius: R.md,
    backgroundColor: C.warningBg, borderWidth: 1, borderColor: '#FCD34D',
    alignItems: 'center',
  },
  firmaLimpiarTxt:   { color: C.warning, fontSize: T.sm, fontWeight: '600' },
  firmaConfirmarBtn: { flex: 2, paddingVertical: 11, borderRadius: R.md, backgroundColor: C.primary, alignItems: 'center' },
  firmaConfirmarTxt: { color: C.white, fontSize: T.sm, fontWeight: '700' },
  firmaPreviewWrap:  { marginTop: 4, alignItems: 'center' },
  firmaPreviewImg:   { width: '100%', height: 160, borderRadius: R.sm, borderWidth: 1, borderColor: C.border },
  firmaBorrarBtn: {
    marginTop: 8, paddingVertical: 6, paddingHorizontal: 16,
    backgroundColor: C.errorBg, borderRadius: R.sm, borderWidth: 1, borderColor: '#FCA5A5',
  },
  firmaBorrarTxt: { color: C.error, fontSize: T.sm, fontWeight: '600' },
});
