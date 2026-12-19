import React from 'react';
import {
  View, Image, TouchableOpacity, StyleSheet, ScrollView, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../components/AppText';
import { C, G, R, SH } from '../theme';
import { SECCIONES, ACCESOS_RAPIDOS, iniciales } from '../constants/modulos';

function fechaLarga() {
  const t = new Date().toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ── Mosaico de un módulo ─────────────────────────────────────────────────────
function Mosaico({ item, seccion, onPress }) {
  return (
    <TouchableOpacity style={s.mosaico} onPress={onPress} activeOpacity={0.75}>
      <View style={[s.mosaicoIco, { backgroundColor: seccion.soft }]}>
        <Ionicons name={item.icono} size={22} color={seccion.color} />
      </View>
      <Text style={s.mosaicoLabel} numberOfLines={2}>{item.label}</Text>
    </TouchableOpacity>
  );
}

// ── Sección de módulos ───────────────────────────────────────────────────────
function Seccion({ seccion, onNavigate }) {
  return (
    <View style={s.seccion}>
      <View style={s.seccionHead}>
        <View style={[s.seccionDot, { backgroundColor: seccion.color }]} />
        <Text style={s.seccionTitulo}>{seccion.titulo}</Text>
        <Text style={s.seccionDesc}>{seccion.desc}</Text>
      </View>
      <View style={s.grid}>
        {seccion.items.map(item => (
          <Mosaico key={item.key} item={item} seccion={seccion} onPress={() => onNavigate(item.key)} />
        ))}
      </View>
    </View>
  );
}

// ── Pantalla principal ───────────────────────────────────────────────────────
export default function HomeScreen({ onMenuPress, onNavigate, perfil }) {
  const hora   = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const nombre = perfil?.nombre?.split(' ')[0] || '';
  const esSupervisor = perfil?.rol === 'supervisor';
  const totalModulos = SECCIONES.reduce((n, sec) => n + sec.items.length, 0);

  return (
    <SafeAreaView style={s.container} edges={['bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={C.headerBg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>

        {/* ── Hero ── */}
        <LinearGradient colors={G.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
          <View style={s.orbe1} />
          <View style={s.orbe2} />
          <SafeAreaView edges={['top']}>
            <View style={s.topBar}>
              <TouchableOpacity onPress={onMenuPress} style={s.glassBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="grid-outline" size={19} color="#fff" />
              </TouchableOpacity>
              <View style={s.marca}>
                <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
                <Text style={s.marcaTxt}>Soporte Técnico</Text>
              </View>
              <View style={s.avatar}>
                <Text style={s.avatarTxt}>{iniciales(perfil?.nombre)}</Text>
              </View>
            </View>

            <Text style={s.fecha}>{fechaLarga()}</Text>
            <Text style={s.saludo}>{saludo}{nombre ? `,\n${nombre}` : ''}</Text>
            <View style={s.chips}>
              <View style={s.chip}>
                <Ionicons name={esSupervisor ? 'star' : 'hardware-chip-outline'} size={12} color={C.accent} />
                <Text style={s.chipTxt}>{esSupervisor ? 'Supervisor' : 'Técnico'}</Text>
              </View>
              <View style={s.chip}>
                <Ionicons name="apps-outline" size={12} color={C.accent} />
                <Text style={s.chipTxt}>{totalModulos} módulos</Text>
              </View>
            </View>
          </SafeAreaView>
        </LinearGradient>

        {/* ── Accesos rápidos ── */}
        <View style={s.rapidos}>
          {ACCESOS_RAPIDOS.map(a => (
            <TouchableOpacity key={a.key} style={s.rapido} onPress={() => onNavigate(a.key)} activeOpacity={0.8}>
              <LinearGradient colors={G.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.rapidoIco}>
                <Ionicons name={a.icono} size={20} color="#fff" />
              </LinearGradient>
              <Text style={s.rapidoTxt} numberOfLines={1}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Módulos ── */}
        <View style={{ paddingHorizontal: 16 }}>
          {SECCIONES.map(sec => (
            <Seccion key={sec.key} seccion={sec} onNavigate={onNavigate} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  hero: {
    paddingHorizontal: 20, paddingBottom: 64,
    borderBottomLeftRadius: 32, borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  orbe1: {
    position: 'absolute', width: 240, height: 240, borderRadius: 120,
    backgroundColor: 'rgba(34,211,238,0.12)', right: -90, top: -60,
  },
  orbe2: {
    position: 'absolute', width: 160, height: 160, borderRadius: 80,
    backgroundColor: 'rgba(99,102,241,0.25)', left: -70, bottom: -90,
  },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingTop: 10, marginBottom: 26 },
  glassBtn: {
    width: 40, height: 40, borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center', justifyContent: 'center',
  },
  marca:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  logo:     { width: 26, height: 26, tintColor: '#fff' },
  marcaTxt: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 0.4 },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(34,211,238,0.18)',
    borderWidth: 1.5, borderColor: 'rgba(34,211,238,0.6)',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTxt: { color: '#fff', fontSize: 14, fontWeight: '800' },

  fecha:  { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '500', marginBottom: 6 },
  saludo: { color: '#fff', fontSize: 28, fontWeight: '800', lineHeight: 36, letterSpacing: -0.5 },
  chips:  { flexDirection: 'row', gap: 8, marginTop: 16 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6,
  },
  chipTxt: { color: '#fff', fontSize: 12, fontWeight: '600' },

  rapidos: {
    flexDirection: 'row', justifyContent: 'space-between',
    marginHorizontal: 16, marginTop: -40, marginBottom: 8,
    backgroundColor: C.surface, borderRadius: R.xl,
    paddingVertical: 16, paddingHorizontal: 10,
    ...SH.modal, shadowOpacity: 0.12,
  },
  rapido:    { flex: 1, alignItems: 'center', gap: 8 },
  rapidoIco: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rapidoTxt: { fontSize: 11.5, fontWeight: '600', color: C.t2 },

  seccion:     { marginTop: 22 },
  seccionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 },
  seccionDot:  { width: 8, height: 8, borderRadius: 4 },
  seccionTitulo: { fontSize: 16, fontWeight: '800', color: C.t1, letterSpacing: -0.2 },
  seccionDesc:   { flex: 1, fontSize: 12, color: C.t3, textAlign: 'right' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  mosaico: {
    width: '31.4%', minHeight: 108,
    backgroundColor: C.surface, borderRadius: R.lg,
    borderWidth: 1, borderColor: C.borderL,
    padding: 12, justifyContent: 'space-between',
    ...SH.card,
  },
  mosaicoIco:   { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  mosaicoLabel: { fontSize: 12.5, fontWeight: '700', color: C.t1, marginTop: 10, lineHeight: 16 },
});
