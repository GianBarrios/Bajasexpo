import React, { useState, useEffect } from 'react';
import {
  View, Text, Image, TouchableOpacity,
  StyleSheet, ScrollView, StatusBar, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';

// ── Definición de secciones y sus accesos directos ────────────────────────────

const SECCIONES = [
  {
    key:   'inventario',
    titulo:'Inventario',
    desc:  'Registro de equipos y activos',
    emoji: '📦',
    color: '#1E88E5',
    bg:    '#E3F2FD',
    borde: '#90CAF9',
    items: [
      { key:'inventario_ac',         label:'Aire Acondicionado', emoji:'❄️'  },
      { key:'inventario_computo',    label:'Cómputo',            emoji:'💻'  },
      { key:'inventario_antenas',    label:'Antenas',            emoji:'📡'  },
      { key:'inventario_impresoras', label:'Impresoras',         emoji:'🖨️'  },
      { key:'inventario_ups',        label:'UPS',                emoji:'🔋'  },
    ],
  },
  {
    key:   'formatos',
    titulo:'Formatos',
    desc:  'Reportes y documentos oficiales',
    emoji: '📋',
    color: '#2E7D32',
    bg:    '#E8F5E9',
    borde: '#A5D6A7',
    items: [
      { key:'bajas',            label:'Bajas',                     emoji:'📉' },
      { key:'entrega_equipo',   label:'Entrega de Equipo',         emoji:'🔄' },
      { key:'eliminacion_info', label:'Eliminación de Información', emoji:'🗑️' },
    ],
  },
  {
    key:   'informes',
    titulo:'Informes',
    desc:  'Registro de actividades e inspecciones',
    emoji: '📊',
    color: '#8E24AA',
    bg:    '#F3E5F5',
    borde: '#CE93D8',
    items: [
      { key:'sala_reuniones',     label:'Sala de Reuniones',  emoji:'🏢' },
      { key:'limpieza_gabinetes', label:'Limpieza Gabinetes', emoji:'🧹' },
    ],
  },
  {
    key:   'seguimiento',
    titulo:'Seguimiento',
    desc:  'Incidencias y mantenimientos técnicos',
    emoji: '📌',
    color: '#B45309',
    bg:    '#FEF3C7',
    borde: '#FDE68A',
    items: [
      { key:'incidencias',    label:'Incidencias',    emoji:'🚨' },
      { key:'mantenimientos', label:'Mantenimientos', emoji:'🔧' },
      { key:'requerimiento',  label:'Requerimiento',  emoji:'📋' },
    ],
  },
];

// ── Tarjeta de sección ────────────────────────────────────────────────────────

function TarjetaSeccion({ seccion, onNavigate }) {
  return (
    <View style={[s.tarjeta, { borderLeftColor: seccion.color }]}>
      {/* Cabecera */}
      <View style={s.tarjetaHeader}>
        <View style={[s.tarjetaIcoWrap, { backgroundColor: seccion.bg }]}>
          <Text style={s.tarjetaIco}>{seccion.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.tarjetaTitulo, { color: seccion.color }]}>{seccion.titulo}</Text>
          <Text style={s.tarjetaDesc}>{seccion.desc}</Text>
        </View>
      </View>

      {/* Sub-ítems */}
      <View style={s.itemsGrid}>
        {seccion.items.map(item => (
          <TouchableOpacity
            key={item.key}
            style={[s.itemBtn, { borderColor: seccion.borde }]}
            onPress={() => onNavigate(item.key)}
            activeOpacity={0.7}
          >
            <Text style={s.itemEmoji}>{item.emoji}</Text>
            <Text style={[s.itemLabel, { color: seccion.color }]} numberOfLines={2}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ── Pantalla principal ────────────────────────────────────────────────────────

function fmtFechaCorta(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y) || isNaN(mo) || isNaN(d)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', {
    day: 'numeric', month: 'short',
  });
}

export default function HomeScreen({ onMenuPress, onNavigate, perfil }) {
  const hora    = new Date().getHours();
  const saludo  = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const nombre  = perfil?.nombre?.split(' ')[0] || '';

  const [acAbiertos, setAcAbiertos] = useState([]);
  const [cargandoAC, setCargandoAC] = useState(true);

  useEffect(() => {
    supabase.from('incidencias_ac').select('id, fecha, codigo_activo, ubicacion, area')
      .eq('estado', 'abierto').order('fecha', { ascending: false })
      .then(({ data }) => { setAcAbiertos(data || []); setCargandoAC(false); })
      .catch(() => setCargandoAC(false));
  }, []);

  return (
    <SafeAreaView style={s.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d2818" />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onMenuPress} style={s.menuBtn}
          hitSlop={{ top:8, bottom:8, left:8, right:8 }}>
          <View style={s.menuBtnInner}>
            <Text style={s.menuIco}>☰</Text>
          </View>
        </TouchableOpacity>
        <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
        <View style={{ width: 42 }} />
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Bienvenida */}
        <View style={s.bienvenidaWrap}>
          <Text style={s.saludo}>{saludo}{nombre ? `, ${nombre}` : ''} 👋</Text>
          <Text style={s.subtitulo}>¿Qué deseas hacer hoy?</Text>
        </View>

        {/* Tarjetas de secciones */}
        {SECCIONES.map(sec => (
          <TarjetaSeccion key={sec.key} seccion={sec} onNavigate={onNavigate} />
        ))}

        {/* ── Widget: Incidencias A/C abiertas ── */}
        <View style={s.widgetCard}>
          <View style={s.widgetHeader}>
            <View style={s.widgetIcoWrap}>
              <Text style={s.widgetIco}>❄️</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.widgetTitulo}>Aires Acondicionados</Text>
              <Text style={s.widgetSub}>Incidencias abiertas</Text>
            </View>
            <TouchableOpacity onPress={() => onNavigate('incidencias')} activeOpacity={0.7}>
              <Text style={s.widgetVerTodo}>Ver todas →</Text>
            </TouchableOpacity>
          </View>

          {cargandoAC ? (
            <ActivityIndicator size="small" color="#0891B2" style={{ marginVertical: 14 }} />
          ) : acAbiertos.length === 0 ? (
            <View style={s.widgetEmpty}>
              <Text style={s.widgetEmptyTxt}>✅ Sin incidencias abiertas</Text>
            </View>
          ) : (
            acAbiertos.map(item => (
              <TouchableOpacity
                key={item.id}
                style={s.widgetItem}
                onPress={() => onNavigate('incidencias')}
                activeOpacity={0.75}
              >
                <View style={s.widgetItemBarra} />
                <View style={{ flex: 1, paddingLeft: 10 }}>
                  <Text style={s.widgetItemActivo}>Activo: {item.codigo_activo}</Text>
                  {(item.ubicacion || item.area) ? (
                    <Text style={s.widgetItemSub} numberOfLines={1}>
                      {[item.ubicacion, item.area].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}
                </View>
                <Text style={s.widgetItemFecha}>{fmtFechaCorta(item.fecha)}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Estilos ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F0' },

  header: {
    backgroundColor: '#0d2818',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuBtn: {},
  menuBtnInner: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  menuIco: { color: '#fff', fontSize: 18 },
  logo: {
    flex: 1, height: 34,
    tintColor: '#fff',
  },

  scroll:  { flex: 1 },
  content: { padding: 16, paddingTop: 20 },

  // Bienvenida
  bienvenidaWrap: {
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  saludo: {
    fontSize: 22, fontWeight: 'bold', color: '#1a2a1a', marginBottom: 4,
  },
  subtitulo: {
    fontSize: 14, color: '#6B7B6B',
  },

  // Tarjeta de sección
  tarjeta: {
    backgroundColor: '#fff',
    borderRadius: 18,
    marginBottom: 14,
    padding: 16,
    borderLeftWidth: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
  },
  tarjetaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  tarjetaIcoWrap: {
    width: 46, height: 46, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  tarjetaIco:    { fontSize: 22 },
  tarjetaTitulo: { fontSize: 16, fontWeight: '800', marginBottom: 2 },
  tarjetaDesc:   { fontSize: 12, color: '#8A9A8A' },

  // Grid de sub-ítems
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  itemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: '#FAFAFA',
    minWidth: '44%',
    flex: 1,
  },
  itemEmoji: { fontSize: 16 },
  itemLabel: { flex: 1, fontSize: 12.5, fontWeight: '600', lineHeight: 17 },

  // Widget incidencias A/C
  widgetCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    marginBottom: 14,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#0891B2',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
  },
  widgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  widgetIcoWrap: {
    width: 46, height: 46, borderRadius: 14,
    backgroundColor: '#ECFEFF',
    alignItems: 'center', justifyContent: 'center',
  },
  widgetIco:    { fontSize: 22 },
  widgetTitulo: { fontSize: 16, fontWeight: '800', color: '#0891B2', marginBottom: 2 },
  widgetSub:    { fontSize: 12, color: '#8A9A8A' },
  widgetVerTodo:{ fontSize: 12, fontWeight: '700', color: '#0891B2' },

  widgetEmpty: {
    paddingVertical: 12, alignItems: 'center',
    backgroundColor: '#F0FDF4', borderRadius: 12,
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  widgetEmptyTxt: { fontSize: 13, color: '#16A34A', fontWeight: '600' },

  widgetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginBottom: 6,
    overflow: 'hidden',
  },
  widgetItemBarra:  { width: 3, height: '100%', backgroundColor: '#0891B2', borderRadius: 2, minHeight: 36 },
  widgetItemActivo: { fontSize: 13, fontWeight: '700', color: '#1e293b' },
  widgetItemSub:    { fontSize: 11, color: '#64748B', marginTop: 2 },
  widgetItemFecha:  { fontSize: 10, color: '#94A3B8', fontWeight: '500', marginLeft: 8 },
});
