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
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, Modal,
  KeyboardAvoidingView, Platform, Switch, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { buscarEquipoPorActivo }                                 from '../services/InventarioService';
import { guardarEntrega }                                        from '../services/EntregaService';
import { generarEntregaExcel, compartirExcelEntrega }            from '../services/ExcelEntregaService';
import { generarEntregaPDF, compartirPDFEntrega }                from '../services/PdfEntregaService';
import { obtenerPerfil }                                         from '../services/SupabaseService';
import { WebView }                                              from 'react-native-webview';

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
    ctx.strokeStyle='#1a1a2e';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.lineJoin='round';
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
    trazoActual={pts:[p]};ctx.strokeStyle='#1a1a2e';ctx.lineWidth=2.5;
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
      c.strokeStyle='#1a1a2e';c.lineWidth=2.5;c.lineCap='round';c.lineJoin='round';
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

// ─── Imágenes por tipo de equipo (precargadas) ────────────────────────────────
// Coloca tus fotos reales en assets/equipos/ con el mismo nombre de archivo.
const FOTOS_EQUIPO = [
  { key: 'laptop',               label: 'Laptop',              src: require('../../assets/equipos/laptop.png') },
  { key: 'desktop',              label: 'Desktop',             src: require('../../assets/equipos/desktop.png') },
  { key: 'impresora_multifunc',  label: 'Imp. Multifuncional', src: require('../../assets/equipos/impresora_multifuncional.png') },
  { key: 'impresora_termica',    label: 'Imp. Térmica',        src: require('../../assets/equipos/impresora_termica.png') },
  { key: 'tablet_samsung',       label: 'Tablet Samsung',      src: require('../../assets/equipos/tablet_samsung.png') },
  { key: 'telefono_ip',          label: 'Teléfono IP',         src: require('../../assets/equipos/telefono_ip.png') },
  { key: 'amplificador',         label: 'Amplificador',        src: require('../../assets/equipos/amplificador.png') },
  { key: 'starlink',             label: 'Starlink',            src: require('../../assets/equipos/starlink.png') },
];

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

function TabEquipo({ datos, onChange, onValidado, onFotoEquipo }) {
  const set = (k) => (v) => {
    // Al cambiar el activo, invalidar la búsqueda anterior
    if (k === 'no_activo') {
      setEstadoBusq(null);
      onValidado(false);
    }
    onChange({ ...datos, [k]: v });
  };
  const [buscando,   setBuscando]   = useState(false);
  const [estadoBusq, setEstadoBusq] = useState(null); // null | 'ok' | 'nf' | 'err'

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

      {/* No. Activo — único campo de entrada manual */}
      <Text style={st.seccionTitulo}>Número de activo</Text>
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

      {/* ── Estado: esperando activo ── */}
      {estadoBusq === null && (
        <View style={st.bloqueHint}>
          <Text style={st.bloqueHintIco}>📦</Text>
          <Text style={st.bloqueHintTxt}>
            Ingresa el No. Activo y presiona 🔍 para cargar la información del equipo desde el inventario.
          </Text>
        </View>
      )}

      {/* ── Estado: equipo NO encontrado ── */}
      {(estadoBusq === 'nf' || estadoBusq === 'err') && (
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

function TabEntrega({ datos, onChange, fotoEquipo, onFotoChange }) {
  const set = (k) => (v) => onChange({ ...datos, [k]: v });
  const wvRef = useRef(null);
  const [modalFirma, setModalFirma] = useState(false);
  const [busqFoto, setBusqFoto]     = useState('');
  const [listaAbierta, setListaAbierta] = useState(false);

  const inject = (cmd) =>
    wvRef.current?.injectJavaScript(`document.dispatchEvent(new MessageEvent('message',{data:'${cmd}'}));true;`);

  const onMensaje = useCallback((event) => {
    try {
      const { tipo, data } = JSON.parse(event.nativeEvent.data);
      if (tipo === 'firma') { set('firma_tecnico')(data); setModalFirma(false); }
    } catch {}
  }, [datos, onChange]);

  const fotosFiltradas = FOTOS_EQUIPO.filter(f =>
    f.label.toLowerCase().includes(busqFoto.toLowerCase())
  );

  const seleccionar = (item) => {
    onFotoChange?.({ key: item.key, src: item.src });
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

export default function EntregaFormularioScreen({ onVolver, onMenuPress }) {
  const [tabActiva,      setTabActiva]      = useState(0);
  const [datos,          setDatos]          = useState({ ...INICIAL });
  const [generando,      setGenerando]      = useState(false);
  const [modalVisible,   setModal]          = useState(false);
  const [archivos,       setArchivos]       = useState({ xlsx: null, pdf: null });
  const [activoValidado, setActivoValidado] = useState(false);
  const [fotoEquipo,     setFotoEquipo]     = useState(null);

  // Auto-llenar nombre del técnico desde el perfil al abrir el formulario
  useEffect(() => {
    obtenerPerfil()
      .then(perfil => {
        if (perfil?.nombre) {
          setDatos(d => ({ ...d, nombre_tecnico: perfil.nombre }));
        }
      })
      .catch(() => {});
  }, []);

  const validar = () => {
    if (!datos.no_activo?.trim()) {
      Alert.alert('Campo requerido', 'Ingresa el No. Activo\n(pestaña Equipo)');
      setTabActiva(0); return false;
    }
    if (!activoValidado) {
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
    setGenerando(true);
    try {
      const datosFinales = { ...datos };

      // Para PDF/Excel local no incluir firma_tecnico (base64 grande rompe expo-print)
      // La firma se guarda en Supabase y se usa solo en el PDF del web
      const datosParaArchivos = { ...datosFinales, firma_tecnico: null };

      const [xlsxPath, pdfPath] = await Promise.all([
        generarEntregaExcel(datosParaArchivos),
        generarEntregaPDF(datosParaArchivos),
      ]);

      await guardarEntrega(datosFinales, { xlsx: xlsxPath, pdf: pdfPath });
      setArchivos({ xlsx: xlsxPath, pdf: pdfPath });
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
          <Text style={st.headerBtnTxt}>☰</Text>
        </TouchableOpacity>
        <Text style={st.headerTitle}>Nueva Entrega de Equipo</Text>
        <TouchableOpacity onPress={onVolver} style={st.headerBtn}>
          <Text style={st.headerBtnTxt}>← Volver</Text>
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
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={{ flex: 1 }}>
          {/* Todos los tabs permanecen montados; solo se ocultan para preservar su estado local */}
          <View style={[{ flex: 1 }, tabActiva !== 0 && { display: 'none' }]}>
            <TabEquipo   datos={datos} onChange={setDatos} onValidado={setActivoValidado} onFotoEquipo={setFotoEquipo} />
          </View>
          <View style={[{ flex: 1 }, tabActiva !== 1 && { display: 'none' }]}>
            <TabDatos    datos={datos} onChange={setDatos} />
          </View>
          <View style={[{ flex: 1 }, tabActiva !== 2 && { display: 'none' }]}>
            <TabSoftware datos={datos} onChange={setDatos} />
          </View>
          <View style={[{ flex: 1 }, tabActiva !== 3 && { display: 'none' }]}>
            <TabEntrega  datos={datos} onChange={setDatos} fotoEquipo={fotoEquipo} onFotoChange={setFotoEquipo} />
          </View>
        </View>

        <TouchableOpacity
          style={[st.guardarBtn, (generando || !activoValidado) && st.guardarBtnDis]}
          onPress={handleGuardar}
          disabled={generando}
        >
          {generando
            ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={st.guardarBtnTxt}>Generando archivos...</Text>
              </View>
            : !activoValidado
              ? <Text style={st.guardarBtnTxt}>🔒  Valida el activo para continuar</Text>
              : <Text style={st.guardarBtnTxt}>💾  Guardar y Generar Reportes</Text>
          }
        </TouchableOpacity>
      </KeyboardAvoidingView>

      {/* Modal de éxito */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={st.modalOverlay}>
          <View style={st.modalBox}>
            <Text style={st.modalIco}>✅</Text>
            <Text style={st.modalTitle}>¡Entrega Guardada!</Text>
            <Text style={st.modalSub}>Los reportes se generaron correctamente. ¿Deseas compartirlos?</Text>

            <TouchableOpacity
              style={[st.modalBtn, { backgroundColor: '#E8F5E9', borderColor: '#A5D6A7' }]}
              onPress={() => { setModal(false); compartirExcelEntrega(archivos.xlsx); }}
            >
              <Text style={st.modalBtnIco}>📊</Text>
              <View>
                <Text style={[st.modalBtnTxt, { color: '#1B5E20' }]}>Compartir Excel</Text>
                <Text style={st.modalBtnSub}>Formato GAFS-F-236</Text>
              </View>
            </TouchableOpacity>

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

            <TouchableOpacity
              style={st.modalBtnAmbos}
              onPress={() => {
                setModal(false);
                compartirExcelEntrega(archivos.xlsx);
                setTimeout(() => compartirPDFEntrega(archivos.pdf), 1500);
              }}
            >
              <Text style={st.modalBtnAmbosTxt}>📤  Compartir ambos archivos</Text>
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
  container: { flex: 1, backgroundColor: '#F5F7F5' },

  header: {
    backgroundColor: '#0d2818',
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 12,
  },
  headerBtn:    { padding: 4 },
  headerBtnTxt: { color: '#fff', fontSize: 13 },
  headerTitle:  { color: '#fff', fontSize: 15, fontWeight: 'bold', flex: 1, textAlign: 'center' },

  tabBar: { flexDirection: 'row', backgroundColor: '#14432a' },
  tab: {
    flex: 1, paddingVertical: 9, alignItems: 'center',
    borderBottomWidth: 3, borderBottomColor: 'transparent',
  },
  tabActiva:    { borderBottomColor: '#fff' },
  tabTxt:       { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '500' },
  tabTxtActivo: { color: '#fff', fontWeight: 'bold' },

  tabContent: { padding: 14, paddingBottom: 24 },

  seccionTitulo: {
    fontSize: 11, fontWeight: '800', color: '#1B5E20',
    textTransform: 'uppercase', letterSpacing: 0.5,
    marginBottom: 10,
    borderLeftWidth: 3, borderLeftColor: '#4CAF50', paddingLeft: 8,
  },

  campo: { marginBottom: 12 },
  campoLabel: {
    fontSize: 11, fontWeight: '700', color: '#5a6a5a',
    marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.3,
  },
  campoInput: {
    backgroundColor: '#fff', borderRadius: 10,
    borderWidth: 1.5, borderColor: '#D8E8D8',
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: '#1a2a1a',
  },
  campoInputReadonly: {
    backgroundColor: '#F0F4F0', borderColor: '#C8D8C8', color: '#4a5a4a',
  },
  fila2: { flexDirection: 'row' },

  // Activo + botón buscar
  activoRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginBottom: 8 },
  campoInputActivo: { fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  buscarBtn: {
    backgroundColor: '#2E7D32', borderRadius: 10,
    width: 44, height: 44, marginBottom: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  buscarBtnDis: { backgroundColor: '#9E9E9E' },
  buscarBtnTxt: { fontSize: 18 },

  // Badges de estado
  badge: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12, borderWidth: 1 },
  badgeOk:   { backgroundColor: '#E8F5E9', borderColor: '#A5D6A7' },
  badgeWarn: { backgroundColor: '#FFF8E1', borderColor: '#FFD54F' },
  badgeErr:  { backgroundColor: '#FFEBEE', borderColor: '#EF9A9A' },
  badgeTxt:  { fontSize: 12, fontWeight: '600', color: '#1a2a1a' },

  // Panel hint (sin búsqueda aún)
  bloqueHint: {
    marginTop: 8, borderRadius: 14, padding: 20,
    backgroundColor: '#F5F7F5', borderWidth: 1, borderColor: '#D8E8D8',
    alignItems: 'center',
  },
  bloqueHintIco: { fontSize: 36, marginBottom: 10 },
  bloqueHintTxt: { fontSize: 13, color: '#7a8a7a', textAlign: 'center', lineHeight: 20 },

  // Panel de bloqueo (no encontrado / error)
  bloqueError: {
    marginTop: 8, borderRadius: 14, padding: 20,
    backgroundColor: '#FFF5F5', borderWidth: 1.5, borderColor: '#FFCDD2',
  },
  bloqueErrorIco:    { fontSize: 36, textAlign: 'center', marginBottom: 10 },
  bloqueErrorTitulo: { fontSize: 15, fontWeight: 'bold', color: '#C62828', marginBottom: 8, textAlign: 'center' },
  bloqueErrorMsg:    { fontSize: 12, color: '#6a2a2a', lineHeight: 19, marginBottom: 16, textAlign: 'center' },
  bloqueErrorPaso: {
    flexDirection: 'row', alignItems: 'flex-start',
    marginBottom: 8, gap: 10,
  },
  bloqueErrorPasoNum: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: '#C62828', color: '#fff',
    fontSize: 11, fontWeight: 'bold',
    textAlign: 'center', lineHeight: 22,
    overflow: 'hidden',
  },
  bloqueErrorPasoTxt: { flex: 1, fontSize: 12, color: '#4a1a1a', lineHeight: 18, paddingTop: 2 },

  // Grid de info del inventario (editable)
  infoGrid: {
    backgroundColor: '#F0F6F0', borderRadius: 12,
    borderWidth: 1, borderColor: '#C8DCC8',
    overflow: 'hidden', marginBottom: 4,
  },
  infoItem: {
    borderBottomWidth: 1, borderBottomColor: '#DDE8DD',
    paddingHorizontal: 12, paddingVertical: 8,
  },
  infoLabel: {
    fontSize: 10, fontWeight: '700', color: '#5a7a5a',
    textTransform: 'uppercase', marginBottom: 3,
  },
  infoInput: {
    fontSize: 14, color: '#1a2a1a', fontWeight: '500',
    paddingVertical: 0, backgroundColor: 'transparent',
  },

  // Checklist
  checklistBox: {
    backgroundColor: '#fff', borderRadius: 14,
    borderWidth: 1, borderColor: '#E0EBE0',
    overflow: 'hidden', marginBottom: 4,
  },
  filaSwitch: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 9,
    borderBottomWidth: 1, borderBottomColor: '#F0F4F0',
    justifyContent: 'space-between',
  },
  filaSwitchLabel: { flex: 1, fontSize: 12, color: '#2a3a2a', marginRight: 8 },
  filaSwitchRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filaSwitchVal:   { fontSize: 11, fontWeight: '700', width: 22, textAlign: 'right' },

  // Estado físico
  estadoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  estadoBtn: {
    borderWidth: 1.5, borderColor: '#D0D8D0', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#fff',
  },
  estadoBtnActivo: { borderColor: '#2E7D32', backgroundColor: '#E8F5E9' },
  estadoBtnTxt:    { fontSize: 11, color: '#8A9A8A', fontWeight: '600' },
  estadoBtnTxtActivo: { color: '#1B5E20', fontWeight: '800' },

  // Botón guardar
  guardarBtn: {
    backgroundColor: '#2E7D32',
    marginHorizontal: 16, marginTop: 8, marginBottom: 12,
    borderRadius: 12, paddingVertical: 14, alignItems: 'center',
    elevation: 4,
  },
  guardarBtnDis: { backgroundColor: '#aaa' },
  guardarBtnTxt: { color: '#fff', fontSize: 15, fontWeight: 'bold' },

  // Modal éxito
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center', alignItems: 'center',
  },
  modalBox: {
    backgroundColor: '#fff', borderRadius: 20,
    padding: 24, marginHorizontal: 24,
    alignItems: 'center', width: '88%',
  },
  modalIco:   { fontSize: 44, marginBottom: 6 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#1B5E20', marginBottom: 4 },
  modalSub:   { fontSize: 13, color: '#777', marginBottom: 16, textAlign: 'center' },
  modalBtn: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, padding: 12, marginBottom: 10,
    width: '100%', gap: 12, borderWidth: 1,
  },
  modalBtnIco:  { fontSize: 28 },
  modalBtnTxt:  { fontSize: 14, fontWeight: 'bold' },
  modalBtnSub:  { fontSize: 11, color: '#666', marginTop: 1 },
  modalBtnAmbos: {
    backgroundColor: '#1B5E20', borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 20,
    marginBottom: 10, width: '100%', alignItems: 'center',
  },
  modalBtnAmbosTxt: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  modalCerrar:    { paddingVertical: 8 },
  modalCerrarTxt: { color: '#888', fontSize: 14 },

  // Buscador de foto
  fotoBuscadorWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#CFD8DC', borderRadius: 10,
    backgroundColor: '#fff', marginTop: 6, paddingHorizontal: 10,
  },
  fotoBuscadorInput: {
    flex: 1, height: 44, fontSize: 15, color: '#263238',
  },
  fotoBuscadorClear: { padding: 6 },
  fotoBuscadorClearTxt: { fontSize: 14, color: '#90A4AE' },
  // Lista desplegable
  fotoLista: {
    borderWidth: 1, borderColor: '#CFD8DC', borderRadius: 10,
    backgroundColor: '#fff', marginTop: 4, overflow: 'hidden',
  },
  fotoListaItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, paddingHorizontal: 12,
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  fotoListaThumb: { width: 40, height: 40, borderRadius: 6, marginRight: 12 },
  fotoListaLabel: { fontSize: 15, color: '#263238' },
  // Foto seleccionada grande
  fotoEquipoWrap: {
    marginTop: 8, alignItems: 'center',
    backgroundColor: '#F0F4F0', borderRadius: 12,
    padding: 12, borderWidth: 1, borderColor: '#C8D8C8',
  },
  fotoEquipoImg: { width: '100%', height: 180, borderRadius: 8 },

  // Nombre técnico solo lectura
  tecnicoReadOnly: {
    backgroundColor: '#ECEFF1', borderRadius: 8, borderWidth: 1,
    borderColor: '#CFD8DC', paddingHorizontal: 12, paddingVertical: 10,
    marginTop: 4,
  },
  tecnicoReadOnlyTxt: { fontSize: 15, color: '#37474F', fontWeight: '600' },

  // Firma
  firmaCanvasWrap: {
    borderWidth: 1.5, borderColor: '#B0BEC5', borderRadius: 10,
    overflow: 'hidden', marginTop: 4, backgroundColor: '#fff',
  },
  firmaHint: {
    position: 'absolute', top: 8, left: 12,
    fontSize: 11, color: '#B0BEC5', zIndex: 1,
  },
  firmaAbrirBtn: {
    marginTop: 4, paddingVertical: 18, borderRadius: 10,
    borderWidth: 2, borderColor: '#2E7D32', borderStyle: 'dashed',
    alignItems: 'center', backgroundColor: '#F1F8E9',
  },
  firmaAbrirTxt: { color: '#2E7D32', fontSize: 15, fontWeight: '700' },
  // Modal de firma
  firmaModal: { flex: 1, backgroundColor: '#F5F7F5', padding: 16 },
  firmaModalTitulo: { fontSize: 18, fontWeight: 'bold', color: '#1B5E20', textAlign: 'center', marginBottom: 4 },
  firmaModalSub:    { fontSize: 12, color: '#888', textAlign: 'center', marginBottom: 12 },
  firmaModalCanvas: { flex: 1, borderWidth: 2, borderColor: '#B0BEC5', borderRadius: 10, overflow: 'hidden', backgroundColor: '#fff', marginBottom: 12 },
  firmaCancelarBtn: { alignItems: 'center', paddingVertical: 12 },
  firmaCancelarTxt: { color: '#888', fontSize: 14 },
  firmaCanvas:     { height: 180 },
  firmaBotonesRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  firmaLimpiarBtn: { flex: 1, paddingVertical: 10, borderRadius: 8,
                     backgroundColor: '#FFF3E0', borderWidth: 1, borderColor: '#FFCC80',
                     alignItems: 'center' },
  firmaLimpiarTxt: { color: '#E65100', fontSize: 13, fontWeight: '600' },
  firmaConfirmarBtn:{ flex: 2, paddingVertical: 10, borderRadius: 8,
                      backgroundColor: '#2E7D32', alignItems: 'center' },
  firmaConfirmarTxt:{ color: '#fff', fontSize: 13, fontWeight: '700' },
  firmaPreviewWrap:{ marginTop: 4, alignItems: 'center' },
  firmaPreviewImg: { width: '100%', height: 160, borderRadius: 8, borderWidth: 1, borderColor: '#CFD8DC' },
  firmaBorrarBtn:  { marginTop: 8, paddingVertical: 6, paddingHorizontal: 16,
                     backgroundColor: '#FFEBEE', borderRadius: 8, borderWidth: 1, borderColor: '#FFCDD2' },
  firmaBorrarTxt:  { color: '#C62828', fontSize: 13, fontWeight: '600' },
});
