/**
 * ui.js — piezas visuales comunes de los módulos (estilo "ficha técnica").
 * Solo dibujan: no guardan datos ni llaman al servidor.
 *
 *   Ficha        tarjeta de lista: identificador, estado, título y datos en columnas
 *   Estado       etiqueta de estado con punto de color
 *   BotonIcono   botón cuadrado pequeño (PDF, eliminar…)
 *   Seccion      título de sección dentro de un formulario
 *   CampoLabel   etiqueta de un campo
 *   Fila / InfoFila / FilaDet   par etiqueta–valor en pantallas de detalle
 *   PanelDatos   panel con título para agrupar filas
 */
import React from 'react';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import { C, F, UI } from '../theme';
import { sinIconos } from '../constants/iconos';
import { buscarModulo } from '../constants/modulos';

// ── Tonos de estado ──────────────────────────────────────────────────────────
export const TONOS = {
  ok:     { texto: C.success, fondo: C.successBg, punto: '#10B981' },
  alerta: { texto: C.warning, fondo: C.warningBg, punto: '#F59E0B' },
  error:  { texto: C.error,   fondo: C.errorBg,   punto: '#EF4444' },
  info:   { texto: C.info,    fondo: C.infoBg,    punto: '#3B82F6' },
  marca:  { texto: C.primaryDark, fondo: C.primarySoft, punto: C.primary },
  neutro: { texto: C.t2,      fondo: '#F1F5F9',   punto: C.t4 },
};

const TONO_DE_ESTADO = {
  'activo': 'ok', 'nuevo': 'info', 'reparación': 'alerta', 'proceso de baja': 'alerta',
  'baja': 'error', 'de baja': 'error', 'deshabilitado': 'error', 'dañado': 'error',
  'por realizar': 'info', 'pendiente de firmar': 'alerta', 'firmadas': 'info', 'firmada': 'ok', 'firmado': 'ok', 'entregadas a af': 'ok',
  'en mantenimiento': 'alerta', 'fuera de servicio': 'error',
  'pendiente': 'alerta', 'en proceso': 'info', 'completado': 'ok',
  'escalado': 'alerta', 'resuelto': 'ok',
  'prestado': 'info', 'vencido': 'error', 'devuelto': 'ok',
};

/** Tono de un estado conocido; neutro si no está en la lista */
export function tonoDe(estado) {
  return TONO_DE_ESTADO[String(estado || '').toLowerCase()] || 'neutro';
}

/** Códigos, series, IP, fechas numéricas: se muestran en letra monoespaciada */
export function esDatoTecnico(v) {
  const t = String(v ?? '');
  return /\d/.test(t) && /^[\w.:#/\-]+$/.test(t);
}

export function Estado({ texto, tono, grande }) {
  if (!texto) return null;
  const t = TONOS[tono || tonoDe(texto)];
  return (
    <View style={[s.estado, { backgroundColor: t.fondo }, grande && s.estadoGrande]}>
      <View style={[s.estadoPunto, { backgroundColor: t.punto }]} />
      <Text style={[s.estadoTxt, { color: t.texto }, grande && { fontSize: 12.5 }]} numberOfLines={1}>{texto}</Text>
    </View>
  );
}

export function BotonIcono({ icono, onPress, peligro, cargando, etiqueta }) {
  const color = peligro ? C.error : C.primary;
  return (
    <TouchableOpacity onPress={onPress} disabled={cargando} activeOpacity={0.7}
      accessibilityRole="button" accessibilityLabel={etiqueta}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }} style={s.botonIcono}>
      {cargando ? <ActivityIndicator size="small" color={color} /> : <Ionicons name={icono} size={17} color={color} />}
    </TouchableOpacity>
  );
}

/**
 * Tarjeta de lista.
 * @param modulo   key de constants/modulos.js: define ícono y color
 * @param icono    ícono distinto al del módulo (opcional)
 * @param id       identificador técnico (activo, ticket, No.)
 * @param datos    [[etiqueta, valor, anchoCompleto?]] — los vacíos no se muestran
 * @param nota     texto libre (falla, comentario)
 * @param acciones elementos BotonIcono
 */
export function Ficha({ modulo, icono, id, estado, tono, titulo, subtitulo, datos = [], nota, fecha, pie, acciones, onPress }) {
  const mod   = buscarModulo(modulo);
  const color = mod?.seccion.color || C.primary;
  const visibles = datos.filter(d => d && d[1] !== null && d[1] !== undefined && String(d[1]).trim() !== '');
  return (
    <TouchableOpacity style={s.ficha} onPress={onPress} activeOpacity={0.8}>
      <View style={s.cabeza}>
        <View style={[s.icono, { backgroundColor: mod?.seccion.soft || C.primarySoft }]}>
          <Ionicons name={icono || mod?.icono || 'cube-outline'} size={19} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={s.filaId}>
            {id ? <Text style={s.id} numberOfLines={1}>{id}</Text> : <View />}
            <Estado texto={estado} tono={tono} />
          </View>
          <Text style={s.titulo} numberOfLines={2}>{titulo || '—'}</Text>
          {subtitulo ? <Text style={s.subtitulo} numberOfLines={1}>{subtitulo}</Text> : null}
        </View>
      </View>

      {visibles.length > 0 && (
        <View style={s.datos}>
          {visibles.map(([etiqueta, valor, ancho]) => (
            <View key={etiqueta} style={[s.dato, ancho && { width: '100%' }]}>
              <Text style={s.datoEtiqueta} numberOfLines={1}>{etiqueta}</Text>
              <Text style={[s.datoValor, esDatoTecnico(valor) && s.mono]} numberOfLines={1}>{String(valor)}</Text>
            </View>
          ))}
        </View>
      )}

      {nota ? <Text style={s.nota} numberOfLines={2}>{nota}</Text> : null}

      {(fecha || pie || acciones) ? (
        <View style={s.pie}>
          <Text style={s.fecha} numberOfLines={1}>{fecha || ''}</Text>
          <View style={s.pieDer}>
            {pie}
            {acciones}
          </View>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

/** Indicador pequeño para el pie de la ficha: ícono + texto */
export function Marca({ icono, texto, tono = 'neutro' }) {
  const t = TONOS[tono];
  return (
    <View style={s.marca}>
      <Ionicons name={icono} size={13} color={t.texto} />
      <Text style={[s.marcaTxt, { color: t.texto }]}>{texto}</Text>
    </View>
  );
}

// ── Formularios ──────────────────────────────────────────────────────────────
export function Seccion({ label }) {
  return (
    <View style={s.seccion}>
      <Text style={s.seccionTxt}>{sinIconos(label)}</Text>
      <View style={s.seccionLinea} />
    </View>
  );
}

export function CampoLabel({ label, opcional }) {
  return (
    <Text style={[UI.etiqueta, { marginTop: 12 }]}>
      {sinIconos(label)}{opcional ? <Text style={s.opcional}> (opcional)</Text> : null}
    </Text>
  );
}

// ── Detalle ──────────────────────────────────────────────────────────────────
export function Fila({ label, valor, highlight }) {
  return (
    <View style={UI.dato}>
      <Text style={UI.datoEtiqueta}>{sinIconos(label)}</Text>
      <Text style={[UI.datoValor, esDatoTecnico(valor) && s.mono, highlight && { color: C.primary }]}>{valor || '—'}</Text>
    </View>
  );
}

/** Igual que Fila, pero no se muestra si no hay valor */
export function InfoFila({ label, valor }) {
  return valor ? <Fila label={label} valor={valor} /> : null;
}
export function FilaDet({ label, value }) {
  return value ? <Fila label={label} valor={value} /> : null;
}

export function PanelDatos({ titulo, children }) {
  return (
    <View style={UI.panel}>
      <Text style={UI.tituloPanel}>{titulo}</Text>
      {children}
    </View>
  );
}

// ── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  ficha:     { ...UI.tarjeta, padding: 14 },
  cabeza:    { flexDirection: 'row', gap: 12 },
  icono:     { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  filaId:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 22 },
  id:        { flexShrink: 1, fontFamily: F.monoBold, fontSize: 13, color: C.primary },
  titulo:    { fontSize: 15, fontWeight: '700', color: C.t1, lineHeight: 20, marginTop: 3 },
  subtitulo: { fontSize: 12.5, color: C.t3, marginTop: 1 },

  estado:       { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, flexShrink: 0 },
  estadoGrande: { paddingHorizontal: 10, paddingVertical: 5 },
  estadoPunto:  { width: 6, height: 6, borderRadius: 3 },
  estadoTxt:    { fontSize: 11, fontWeight: '700' },

  datos: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.borderL },
  dato:  { width: '50%', paddingRight: 10 },
  datoEtiqueta: { fontSize: 11, color: C.t3, marginBottom: 2 },
  datoValor:    { fontSize: 13, fontWeight: '600', color: C.t1 },
  mono:  { fontFamily: F.mono, fontSize: 12.5 },
  nota:  { fontSize: 12.5, color: C.t2, lineHeight: 18, marginTop: 10, backgroundColor: C.surface2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },

  pie:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.borderL },
  pieDer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fecha:  { flexShrink: 1, fontFamily: F.mono, fontSize: 11.5, color: C.t3 },
  marca:  { flexDirection: 'row', alignItems: 'center', gap: 4 },
  marcaTxt:   { fontSize: 11.5, fontWeight: '600' },
  botonIcono: { width: 34, height: 34, borderRadius: 8, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },

  seccion:      { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20, marginBottom: 4 },
  seccionTxt:   { fontSize: 12, fontWeight: '800', color: C.primary, letterSpacing: 0.4 },
  seccionLinea: { flex: 1, height: 1, backgroundColor: C.border },
  opcional:     { fontSize: 12, color: C.t4, fontWeight: '500' },
});
