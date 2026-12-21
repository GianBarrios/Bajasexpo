/**
 * MatrizMantenimientos — una fila por equipo y una columna por mes, igual que en la web.
 * Solo consulta: los registros se crean y editan desde MantenimientosScreen.
 * `version` cambia cuando hay que volver a leer los datos.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Modal, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/SupabaseService';
import KeyboardAwareSheet from './KeyboardAwareSheet';
import { Text, TextInput } from './AppText';
import { Estado } from './ui';
import { C, F, UI } from '../theme';
import {
  MESES, TIPOS_MATRIZ, abierta, conIncidencia, construirMatriz, cuantos, dias, sinMantenimiento,
} from '../utils/mantenimientos';

const FIJA = 118, MES = 54, MES_DOBLE = 78, TOTAL = 52, ULTIMO = 92;
const TABLAS = {
  registros:     ['mantenimientos', '*', 'fecha'],
  aires:         ['inventario_ac', 'id, activo, marca, capacidad, ubicacion, anio_servicio, estado', 'activo'],
  ups:           ['ups', 'id, nombre, serie', 'nombre'],
  impresoras:    ['impresoras', 'id, activo, empresa, modelo, ubicacion', 'ubicacion'],
  incAires:      ['incidencias_ac', '*', 'fecha'],
  incUps:        ['incidencias_ups', '*', 'fecha'],
  incImpresoras: ['incidencias_impresoras', '*', 'fecha'],
};
const AVANCES = { UPS: 'comentarios_ups', Aires: 'comentarios_ac' }; // los demás: comentarios_impresora

const fechaCorta = iso => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ── Celda de un mes ── */
function Celda({ fila, mes, anio, mesHoy, ancho, onAbrir }) {
  const { regs, incs, valor } = fila.meses[mes];
  const cuando = `${fila.label}, ${MESES[mes]} ${anio}`;
  const n = anio * 12 + mes;
  let contenido = null;
  if (regs.length || incs.length) {
    const roja = abierta(incs);
    contenido = (
      <>
        {regs.length > 0 && (
          <TouchableOpacity style={[s.caja, s.hecho]} onPress={() => onAbrir(fila, mes, false)}
            accessibilityRole="button" accessibilityLabel={`${cuando}: ${plural(valor ?? regs.length, 'mantenimiento', 'mantenimientos')}`}>
            <Text style={[s.cajaTxt, { color: C.primaryDark }]} numberOfLines={1}>{valor ?? dias(regs)}</Text>
          </TouchableOpacity>
        )}
        {incs.length > 0 && (
          <TouchableOpacity style={[s.caja, roja ? s.incAbierta : s.incCerrada]} onPress={() => onAbrir(fila, mes, true)}
            accessibilityRole="button" accessibilityLabel={`${cuando}: ${plural(incs.length, 'incidencia', 'incidencias')}${roja ? ', sin cerrar' : ''}`}>
            <Ionicons name="warning" size={11} color={roja ? C.white : C.error} />
            <Text style={[s.cajaTxt, { color: roja ? C.white : C.error }]} numberOfLines={1}>{dias(incs)}</Text>
          </TouchableOpacity>
        )}
      </>
    );
  } else if (fila.alta && n < fila.alta) {
    contenido = <View style={[s.caja, s.antes]} accessibilityLabel={`${cuando}: antes de la instalación`} />;
  } else if (fila.alta && n === fila.alta) {
    contenido = <View style={[s.caja, s.alta]}><Text style={[s.cajaTxt, { color: C.success }]}>Alta</Text></View>;
  } else if (n < mesHoy) {
    contenido = <Text style={s.punto}>·</Text>;
  }
  return <View style={[s.mes, { width: ancho }, n === mesHoy && s.mesHoy]}>{contenido}</View>;
}

const FilaMeses = memo(function FilaMeses({ fila, anio, mesHoy, anchos, onAbrir }) {
  return (
    <View style={s.fila}>
      {MESES.map((m, i) => <Celda key={m} fila={fila} mes={i} anio={anio} mesHoy={mesHoy} ancho={anchos[i]} onAbrir={onAbrir} />)}
      <Text style={[s.dato, s.num, { width: TOTAL }, !fila.total && { color: C.warning }]}>{fila.total}</Text>
      <Text style={[s.dato, { width: ULTIMO }]}>{fila.ultimo ? fechaCorta(fila.ultimo) : 'Nunca'}</Text>
    </View>
  );
});

function Leyenda({ tipo }) {
  const item = (estilo, muestra, texto) => (
    <View style={s.leyItem} key={texto}>
      <View style={[s.leyCaja, estilo]}>{muestra}</View>
      <Text style={s.leyTxt}>{texto}</Text>
    </View>
  );
  const num = (color, texto = '14') => <Text style={[s.cajaTxt, { fontSize: 10, color }]}>{texto}</Text>;
  const comp = tipo === 'Computadoras';
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.leyenda}>
      {item(s.hecho, num(C.primaryDark, comp ? '5' : '14'), comp ? 'Cantidad de mantenimientos' : 'Mantenimiento (día)')}
      {!comp && item(s.incAbierta, <><Ionicons name="warning" size={9} color={C.white} />{num(C.white)}</>, 'Incidencia abierta')}
      {!comp && item(s.incCerrada, <><Ionicons name="warning" size={9} color={C.error} />{num(C.error)}</>, 'Cerrada')}
      {tipo === 'Aires' && item(s.alta, num(C.success, 'Alta'), 'Instalación')}
      {tipo === 'Aires' && item(s.antes, null, 'Antes de instalar')}
    </ScrollView>
  );
}

/* ── Hoja con lo que hay en una celda ── */
function DetalleCelda({ celda, onCerrar }) {
  const [avances, setAvances] = useState([]);
  useEffect(() => {
    setAvances([]);
    if (!celda?.incs.length) return undefined;
    let vigente = true;
    supabase.from(AVANCES[celda.tipo] || 'comentarios_impresora').select('*')
      .in('incidencia_id', celda.incs.map(i => i.id)).order('created_at', { ascending: true })
      .then(({ data }) => { if (vigente) setAvances(data || []); });
    return () => { vigente = false; };
  }, [celda]);
  if (!celda) return null;

  const linea = (etiqueta, valor) => (valor === null || valor === undefined || valor === '' ? null : (
    <View style={s.detLinea} key={etiqueta}>
      <Text style={s.detEtiqueta}>{etiqueta}</Text>
      <Text style={s.detValor}>{String(valor)}</Text>
    </View>
  ));
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onCerrar}>
      <KeyboardAwareSheet onClose={onCerrar}>
        <View style={s.hoja}>
          <View style={s.hojaCab}>
            <View style={{ flex: 1 }}>
              <Text style={UI.hojaTitulo} numberOfLines={1}>{celda.fila.label}</Text>
              <Text style={UI.hojaSub} numberOfLines={1}>
                {[`${MESES[celda.mes]} ${celda.anio}`, celda.fila.detalle, celda.fila.extra].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <TouchableOpacity onPress={onCerrar} style={UI.hojaCerrar} accessibilityRole="button" accessibilityLabel="Cerrar">
              <Ionicons name="close" size={18} color={C.t2} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14 }}>
            {celda.incs.map(i => (
              <View key={`i${i.id}`} style={[UI.panel, { borderColor: '#FECACA' }]}>
                <View style={s.detCab}>
                  <Text style={[s.detFecha, { color: C.error }]}>Incidencia · {fechaCorta(i.fecha)}</Text>
                  <Estado texto={i.estado === 'abierto' ? 'Abierta' : 'Cerrada'} tono={i.estado === 'abierto' ? 'error' : 'ok'} />
                </View>
                {linea('Falla', i.comentarios)}
                {avances.filter(a => a.incidencia_id === i.id).map(a => (
                  <Text key={a.id} style={s.avance}>{fechaCorta(a.created_at)}  {a.comentario}</Text>
                ))}
              </View>
            ))}
            {celda.regs.map(r => (
              <View key={r.id} style={UI.panel}>
                <View style={s.detCab}>
                  <Text style={s.detFecha}>Mantenimiento · {fechaCorta(r.fecha)}</Text>
                  {r.estado ? <Estado texto={r.estado} /> : null}
                </View>
                {linea('Cantidad', r.cantidad)}
                {linea('Equipo', r.equipo)}
                {linea('Trabajo', r.descripcion)}
                {linea('Técnico', r.tecnico_asignado)}
                {linea('Refrigerante', r.gramos_refrigerante ? `${r.gramos_refrigerante} g` : null)}
                {linea('Costo', r.costo)}
                {linea('Finca', r.finca)}
                {linea('Observaciones', r.observaciones)}
              </View>
            ))}
          </ScrollView>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

export default function MatrizMantenimientos({ version }) {
  const hoy = new Date();
  const mesHoy = hoy.getFullYear() * 12 + hoy.getMonth();
  const [datos,    setDatos]    = useState(null);
  const [error,    setError]    = useState(false);
  const [tipo,     setTipo]     = useState('Computadoras');
  const [anio,     setAnio]     = useState(hoy.getFullYear());
  const [busqueda, setBusqueda] = useState('');
  const [filtro,   setFiltro]   = useState(''); // '' | 'sin' | 'inc'
  const [celda,    setCelda]    = useState(null);
  const cuerpo = useRef(null);
  // El encabezado de meses se mueve con el desplazamiento lateral de la tabla
  const [lateral] = useState(() => new Animated.Value(0));
  const estiloMeses = useMemo(() => ({
    flexDirection: 'row', height: 33, transform: [{ translateX: Animated.multiply(lateral, -1) }],
  }), [lateral]);
  const alDesplazar = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { x: lateral } } }],
    { useNativeDriver: Platform.OS !== 'web' }), [lateral]);

  const cargar = useCallback(async () => {
    setError(false);
    const claves = Object.keys(TABLAS);
    try {
      const res = await Promise.all(claves.map(k => {
        const [tabla, campos, orden] = TABLAS[k];
        return supabase.from(tabla).select(campos).order(orden, { ascending: orden !== 'fecha' });
      }));
      if (res.some(r => r.error)) throw new Error('lectura');
      setDatos(Object.fromEntries(claves.map((k, i) => [k, res[i].data || []])));
    } catch { setError(true); }
  }, []);
  useEffect(() => { cargar(); }, [cargar, version]);

  const todas = useMemo(() => (datos ? construirMatriz(tipo, anio, datos) : []), [datos, tipo, anio]);
  const q = busqueda.trim().toLowerCase();
  const filas = useMemo(() => todas.filter(f =>
    (tipo === 'Computadoras' || !q || [f.label, f.detalle, f.extra].some(v => String(v || '').toLowerCase().includes(q))) &&
    (filtro !== 'sin' || sinMantenimiento(f, anio)) && (filtro !== 'inc' || conIncidencia(f)),
  ), [todas, tipo, q, filtro, anio]);
  // Un mes con mantenimiento e incidencia en el mismo equipo necesita más ancho
  const anchos = useMemo(() => MESES.map((_, m) =>
    (filas.some(f => f.meses[m].regs.length && f.meses[m].incs.length) ? MES_DOBLE : MES)), [filas]);

  const abrir = useCallback((fila, mes, soloIncidencias) => {
    const { regs, incs } = fila.meses[mes];
    setCelda({ fila, mes, anio, tipo, regs: soloIncidencias ? [] : regs, incs });
  }, [anio, tipo]);

  // Al abrir, el mes actual queda a la vista; en otros años se empieza por enero
  const desde = anio === hoy.getFullYear() ? Math.max(0, hoy.getMonth() - 2) : 0;
  const inicio = useRef(0);
  inicio.current = anchos.slice(0, desde).reduce((a, b) => a + b, 0);
  const irAlInicio = useCallback(() => {
    if (!cuerpo.current) return;
    cuerpo.current.scrollTo({ x: inicio.current, y: 0, animated: false });
    lateral.setValue(inicio.current);
  }, [lateral]);
  useEffect(() => { irAlInicio(); }, [tipo, anio, irAlInicio]);

  if (error || !datos) {
    return (
      <View style={s.centrado}>
        {error ? (
          <>
            <Text style={UI.vacioTitulo}>No se pudieron cargar los datos</Text>
            <Text style={UI.vacioTxt}>Revisa tu conexión a internet</Text>
            <TouchableOpacity style={[UI.botonSecundario, { marginTop: 14 }]} onPress={cargar}>
              <Text style={UI.botonSecundarioTxt}>Reintentar</Text>
            </TouchableOpacity>
          </>
        ) : <ActivityIndicator size="large" color={C.headerBg} />}
      </View>
    );
  }

  const total = todas.reduce((t, f) => t + f.total, 0);
  const abiertas = todas.reduce((t, f) => t + f.meses.reduce((n, m) => n + m.incs.filter(i => i.estado === 'abierto').length, 0), 0);
  const esComp = tipo === 'Computadoras';
  const kpis = esComp ? [
    { l: `En ${anio}`, v: total },
    { l: 'Meses con registro', v: todas[0].meses.filter(m => m.regs.length).length },
  ] : [
    { l: 'Equipos', v: todas.length, k: '' },
    { l: 'Sin mant.', v: todas.filter(f => sinMantenimiento(f, anio)).length, k: 'sin', color: C.warning },
    { l: 'Con incid.', v: todas.filter(conIncidencia).length, k: 'inc', color: C.error },
    { l: 'Inc. abiertas', v: abiertas },
    { l: `Mant. ${anio}`, v: total },
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.tipos}>
        {TIPOS_MATRIZ.map(t => (
          <TouchableOpacity key={t} style={[s.tipo, tipo === t && UI.opcionActiva]} accessibilityRole="button"
            accessibilityState={{ selected: tipo === t }} onPress={() => { setTipo(t); setFiltro(''); }}>
            <Text style={[UI.opcionTxt, tipo === t && UI.opcionTxtActiva]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={s.kpis}>
        {kpis.map(({ l, v, k, color }) => (
          <TouchableOpacity key={l} disabled={k === undefined} activeOpacity={0.7} accessibilityLabel={`${l}: ${v}`}
            onPress={() => setFiltro(f => (f === k ? '' : k))}
            style={[s.kpi, k !== undefined && k === filtro && { backgroundColor: C.primarySoft }]}>
            <Text style={[s.kpiValor, color && v > 0 && { color }]}>{v}</Text>
            <Text style={s.kpiEtiqueta} numberOfLines={2}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.barra}>
        <View style={s.anio}>
          <TouchableOpacity style={s.anioBtn} onPress={() => setAnio(a => a - 1)} accessibilityRole="button" accessibilityLabel="Año anterior">
            <Ionicons name="chevron-back" size={16} color={C.t2} />
          </TouchableOpacity>
          <Text style={s.anioTxt}>{anio}</Text>
          <TouchableOpacity style={s.anioBtn} onPress={() => setAnio(a => a + 1)} accessibilityRole="button" accessibilityLabel="Año siguiente">
            <Ionicons name="chevron-forward" size={16} color={C.t2} />
          </TouchableOpacity>
        </View>
        {!esComp && (
          <View style={s.buscador}>
            <Ionicons name="search" size={15} color={C.t4} />
            <TextInput style={s.buscadorTxt} value={busqueda} onChangeText={setBusqueda}
              placeholder="Buscar equipo..." placeholderTextColor={C.t4} />
            {busqueda ? (
              <TouchableOpacity onPress={() => setBusqueda('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Borrar búsqueda">
                <Ionicons name="close" size={16} color={C.t3} />
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>

      <Leyenda tipo={tipo} />

      {filas.length === 0 ? (
        <View style={s.centrado}>
          <Text style={UI.vacioTitulo}>Sin equipos para {tipo}</Text>
          <Text style={UI.vacioTxt}>{q || filtro ? 'Prueba con otra búsqueda o filtro' : 'Registra equipos en el inventario'}</Text>
        </View>
      ) : (
        <View style={s.tabla}>
          {/* Los meses quedan fijos arriba y siguen el desplazamiento lateral de la tabla */}
          <View style={s.cabecera}>
            <View style={[s.fija, s.cabFija]}>
              <Text style={s.cabTxt}>{{ Aires: 'Activo', UPS: 'Nombre', Computadoras: 'Equipo' }[tipo] || 'Ubicación'}</Text>
            </View>
            <View style={{ flex: 1, overflow: 'hidden' }}>
              <Animated.View style={estiloMeses}>
              {MESES.map((m, i) => {
                const actual = anio * 12 + i === mesHoy;
                return (
                  <View key={m} style={[s.cabMes, { width: anchos[i] }, actual && s.cabMesHoy]}>
                    <Text style={[s.cabTxt, actual && { color: C.primary, fontWeight: '700' }]}>{m}</Text>
                  </View>
                );
              })}
              <Text style={[s.cabTxt, s.num, s.cabDato, { width: TOTAL }]}>Total</Text>
              <Text style={[s.cabTxt, s.cabDato, { width: ULTIMO }]}>Último</Text>
              </Animated.View>
            </View>
          </View>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row' }}>
              <View style={s.fija}>
                {filas.map(f => (
                  <View key={f.id} style={[s.fila, s.nombre]}>
                    <Text style={s.nombreTxt} numberOfLines={1}>{f.label}</Text>
                    {f.detalle ? <Text style={s.nombreSub} numberOfLines={1}>{f.detalle}</Text> : null}
                  </View>
                ))}
                {filas.length > 1 && <View style={[s.fila, s.nombre, s.pie]}><Text style={s.pieTxt}>Total por mes</Text></View>}
              </View>
              <Animated.ScrollView ref={cuerpo} horizontal showsHorizontalScrollIndicator={false} bounces={false}
                onLayout={irAlInicio} scrollEventThrottle={16}
                onScroll={alDesplazar}>
                <View>
                  {filas.map(f => <FilaMeses key={f.id} fila={f} anio={anio} mesHoy={mesHoy} anchos={anchos} onAbrir={abrir} />)}
                  {filas.length > 1 && (
                    <View style={[s.fila, s.pie]}>
                      {MESES.map((m, i) => (
                        <Text key={m} style={[s.dato, s.pieNum, { width: anchos[i] }]}>{filas.reduce((t, f) => t + cuantos(f.meses[i]), 0)}</Text>
                      ))}
                      <Text style={[s.dato, s.num, { width: TOTAL, color: C.t1 }]}>{filas.reduce((t, f) => t + f.total, 0)}</Text>
                      <View style={{ width: ULTIMO }} />
                    </View>
                  )}
                </View>
              </Animated.ScrollView>
            </View>
          </ScrollView>
        </View>
      )}

      <DetalleCelda celda={celda} onCerrar={() => setCelda(null)} />
    </View>
  );
}

const linea = { borderBottomWidth: 1, borderBottomColor: C.borderL };
const s = StyleSheet.create({
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },

  tipos: { gap: 6, paddingHorizontal: 12, paddingTop: 10 },
  tipo:  { ...UI.opcion, paddingVertical: 8 },

  kpis: { flexDirection: 'row', marginHorizontal: 12, marginTop: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 10, overflow: 'hidden' },
  kpi:  { flex: 1, paddingVertical: 7, paddingHorizontal: 8, borderRightWidth: 1, borderRightColor: C.borderL },
  kpiValor:    { fontFamily: F.monoBold, fontSize: 16, color: C.t1 },
  kpiEtiqueta: { fontSize: 10.5, color: C.t3, marginTop: 1 },

  barra:    { flexDirection: 'row', gap: 8, paddingHorizontal: 12, marginTop: 10 },
  anio:     { flexDirection: 'row', alignItems: 'center', height: 40, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 10 },
  anioBtn:  { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  anioTxt:  { fontFamily: F.mono, fontSize: 14, color: C.t1 },
  buscador: { ...UI.buscador, flex: 1, height: 40 },
  buscadorTxt: { ...UI.buscadorTxt, minWidth: 0, paddingVertical: 0 },

  leyenda:  { gap: 12, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' },
  leyItem:  { flexDirection: 'row', alignItems: 'center', gap: 5 },
  leyCaja:  { minWidth: 22, height: 18, paddingHorizontal: 4, borderRadius: 3, borderWidth: 1, flexDirection: 'row', gap: 2, alignItems: 'center', justifyContent: 'center' },
  leyTxt:   { fontSize: 11, color: C.t3 },

  tabla:    { flex: 1, backgroundColor: C.surface, borderTopWidth: 1, borderColor: C.border },
  cabecera: { flexDirection: 'row', height: 34, backgroundColor: C.surface2, borderBottomWidth: 1, borderBottomColor: C.border },
  cabTxt:   { fontSize: 12, fontWeight: '500', color: C.t3 },
  cabFija:  { justifyContent: 'center', paddingHorizontal: 12 },
  cabMes:   { flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  cabMesHoy:{ borderBottomColor: C.primary },
  cabDato:  { flexShrink: 0, paddingHorizontal: 8, lineHeight: 33 },

  fija:   { width: FIJA, borderRightWidth: 1, borderRightColor: C.border },
  fila:   { height: 42, flexDirection: 'row', alignItems: 'center', ...linea },
  nombre: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', paddingLeft: 12, paddingRight: 6 },
  nombreTxt: { fontFamily: F.monoBold, fontSize: 12, color: C.t1 },
  nombreSub: { fontSize: 10.5, color: C.t3 },

  mes:     { height: 41, padding: 3, flexDirection: 'row', gap: 2, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderRightColor: C.borderL },
  mesHoy:  { backgroundColor: C.surface2 },
  punto:   { color: '#CBD5E1', fontSize: 14 },
  caja:    { flex: 1, height: 32, borderRadius: 4, borderWidth: 1, flexDirection: 'row', gap: 2, alignItems: 'center', justifyContent: 'center' },
  cajaTxt: { fontFamily: F.mono, fontSize: 11.5 },
  hecho:      { backgroundColor: C.primarySoft, borderColor: '#C7D2FE' },
  incAbierta: { backgroundColor: C.error, borderColor: C.error },
  incCerrada: { backgroundColor: C.surface, borderColor: '#FCA5A5' },
  alta:       { backgroundColor: C.surface, borderColor: '#34D399' },
  antes:      { backgroundColor: C.borderL, borderColor: C.borderL },
  dato:    { fontFamily: F.mono, fontSize: 11.5, color: C.t2, paddingHorizontal: 8 },
  num:     { textAlign: 'right' },
  pie:     { backgroundColor: C.surface2 },
  pieTxt:  { fontSize: 11.5, fontWeight: '600', color: C.t1 },
  pieNum:  { textAlign: 'center', paddingHorizontal: 0, color: C.t1 },

  hoja:     { ...UI.hoja, height: '65%' },
  hojaCab:  { ...UI.hojaCabecera, flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 14 },
  detCab:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  detFecha: { fontSize: 13, fontWeight: '700', color: C.t1 },
  detLinea: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  detEtiqueta: { width: 100, fontSize: 12.5, color: C.t3 },
  detValor:    { flex: 1, fontSize: 13, fontWeight: '600', color: C.t1 },
  avance:      { fontSize: 12.5, color: C.t2, marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: C.borderL },
});
