import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, Animated,
  StyleSheet, Dimensions, Image,
  TouchableWithoutFeedback, ScrollView,
} from 'react-native';
import { logout } from '../services/SupabaseService';

const { width: SCREEN_W } = Dimensions.get('window');
const DRAWER_W = Math.min(SCREEN_W * 0.78, 290);

// ── Estructura del menú ────────────────────────────────────────────────────────
const SECCIONES = [
  {
    key: 'inventario',
    label: 'Inventario',
    emoji: '📦',
    color: '#1E88E5',
    bg: '#E3F2FD',
    items: [
      { key: 'inventario_ac',      label: 'Aire Acondicionado', emoji: '❄️' },
      { key: 'inventario_computo', label: 'Cómputo',            emoji: '💻' },
      { key: 'inventario_antenas', label: 'Antenas',            emoji: '📡' },
    ],
  },
  {
    key: 'formatos',
    label: 'Formatos',
    emoji: '📋',
    color: '#43A047',
    bg: '#E8F5E9',
    items: [
      { key: 'bajas',           label: 'Bajas',                    emoji: '📉' },
      { key: 'entrega_equipo',  label: 'Entrega de Equipo',        emoji: '🔄' },
      { key: 'eliminacion_info',label: 'Eliminación de Información',emoji: '🗑️' },
    ],
  },
  {
    key: 'reciclaje_grupo',
    label: 'Reciclaje',
    emoji: '♻️',
    color: '#00897B',
    bg: '#E0F2F1',
    items: [
      { key: 'reciclaje', label: 'Envío Desechos Informáticos', emoji: '♻️' },
      { key: 'control_desechos', label: 'Control de Desechos Ordinarios', emoji: '🗑️' },
    ],
  },
  {
    key: 'informes',
    label: 'Informes',
    emoji: '📊',
    color: '#8E24AA',
    bg: '#F3E5F5',
    items: [
      { key: 'sala_reuniones',    label: 'Sala de Reuniones',  emoji: '🏢' },
      { key: 'limpieza_gabinetes',label: 'Limpieza Gabinetes', emoji: '🧹' },
    ],
  },
  {
    key: 'seguimiento',
    label: 'Seguimiento',
    emoji: '📌',
    color: '#B45309',
    bg: '#FEF3C7',
    items: [
      { key: 'incidencias',    label: 'Incidencias',    emoji: '🚨' },
      { key: 'mantenimientos', label: 'Mantenimientos', emoji: '🔧' },
    ],
  },
  {
    key: 'catalogos',
    label: 'Catálogos',
    emoji: '🗂️',
    color: '#D97706',
    bg: '#FEF3C7',
    items: [
      { key: 'articulos', label: 'Artículos', emoji: '📦' },
    ],
  },
];

// ── Avatar con iniciales ───────────────────────────────────────────────────────
function Avatar({ nombre, size = 44 }) {
  const iniciales = (nombre || 'U')
    .split(' ')
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() || '')
    .join('');
  const colores = ['#43A047', '#26A69A', '#039BE5', '#7E57C2', '#EC407A', '#FF7043'];
  const color   = colores[(nombre || 'U').charCodeAt(0) % colores.length];
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 4, backgroundColor: color }]}>
      <Text style={[styles.avatarTxt, { fontSize: size * 0.4 }]}>{iniciales}</Text>
    </View>
  );
}

// ── Sección colapsable ─────────────────────────────────────────────────────────
function Seccion({ seccion, screenActual, onNavigate, expandida, onToggle }) {
  const anim = useRef(new Animated.Value(expandida ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: expandida ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [expandida]);

  // Altura máxima estimada: 56px por ítem
  const maxH = anim.interpolate({
    inputRange:  [0, 1],
    outputRange: [0, seccion.items.length * 56],
  });

  const hayItemActivo = seccion.items.some(i => i.key === screenActual);

  return (
    <View style={styles.seccionWrap}>
      {/* Cabecera de sección */}
      <TouchableOpacity
        style={[styles.seccionHeader, hayItemActivo && styles.seccionHeaderActiva]}
        onPress={onToggle}
        activeOpacity={0.7}
      >
        <View style={[styles.seccionIcoWrap, { backgroundColor: seccion.bg }]}>
          <Text style={styles.seccionIco}>{seccion.emoji}</Text>
        </View>
        <Text style={[
          styles.seccionLabel,
          hayItemActivo && { color: seccion.color, fontWeight: '700' },
        ]}>
          {seccion.label}
        </Text>
        <Text style={[styles.seccionArrow, expandida && styles.seccionArrowOpen]}>›</Text>
      </TouchableOpacity>

      {/* Sub-ítems animados */}
      <Animated.View style={{ overflow: 'hidden', maxHeight: maxH }}>
        {seccion.items.map((item) => {
          const activo = screenActual === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.subItem, activo && { backgroundColor: seccion.bg }]}
              onPress={() => onNavigate(item.key)}
              activeOpacity={0.7}
            >
              {activo && (
                <View style={[styles.subIndicador, { backgroundColor: seccion.color }]} />
              )}
              <View style={styles.subIcoWrap}>
                <Text style={styles.subIco}>{item.emoji}</Text>
              </View>
              <Text
                style={[
                  styles.subLabel,
                  activo && { color: seccion.color, fontWeight: '700' },
                ]}
                numberOfLines={2}
              >
                {item.label}
              </Text>
              {activo && (
                <View style={[styles.subCheck, { backgroundColor: seccion.color }]}>
                  <Text style={styles.subCheckTxt}>✓</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </Animated.View>
    </View>
  );
}

// ── Drawer principal ───────────────────────────────────────────────────────────
export default function DrawerMenu({ open, onClose, onNavigate, screenActual, perfil }) {
  const slide   = useRef(new Animated.Value(-DRAWER_W)).current;
  const overlay = useRef(new Animated.Value(0)).current;

  // Sección activa empieza abierta; las demás cerradas
  const seccionActiva = SECCIONES.find(s => s.items.some(i => i.key === screenActual))?.key
    || 'formatos';
  const [expandidas, setExpandidas] = useState({ [seccionActiva]: true });

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slide, {
        toValue: open ? 0 : -DRAWER_W,
        tension: 80, friction: 10,
        useNativeDriver: true,
      }),
      Animated.timing(overlay, {
        toValue: open ? 1 : 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [open]);

  // Al navegar a un ítem, asegurarse de expandir su sección
  const handleNavigate = (key) => {
    const seccion = SECCIONES.find(s => s.items.some(i => i.key === key));
    if (seccion) {
      setExpandidas(prev => ({ ...prev, [seccion.key]: true }));
    }
    onNavigate(key);
  };

  const toggleSeccion = (key) => {
    setExpandidas(prev => ({ ...prev, [key]: !prev[key] }));
  };

  if (!open && slide._value === -DRAWER_W) return null;

  const esSupervisor = perfil?.rol === 'supervisor';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View style={[styles.overlay, { opacity: overlay }]} />
      </TouchableWithoutFeedback>

      <Animated.View style={[styles.drawer, { transform: [{ translateX: slide }] }]}>

        {/* ── Header ── */}
        <View style={styles.drawerHeader}>
          <View style={styles.headerCircle} />
          <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
          <Text style={styles.drawerTitulo}>Soporte Tecnico</Text>
          <Text style={styles.drawerSub}>Gestión de Activos Fijos</Text>

          {perfil && (
            <View style={styles.userWrap}>
              <Avatar nombre={perfil.nombre} />
              <View style={styles.userInfo}>
                <Text style={styles.userNombre} numberOfLines={1}>{perfil.nombre}</Text>
                <View style={[styles.rolBadge, esSupervisor && styles.rolBadgeSup]}>
                  <Text style={[styles.rolTxt, esSupervisor && styles.rolTxtSup]}>
                    {esSupervisor ? '★ Supervisor' : '⚙ Técnico'}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* ── Separador ── */}
        <View style={styles.sep}>
          <Text style={styles.sepLabel}>MENÚ</Text>
        </View>

        {/* ── Secciones ── */}
        <ScrollView
          style={styles.menuScroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 12 }}
        >
          {SECCIONES.map((seccion) => (
            <Seccion
              key={seccion.key}
              seccion={seccion}
              screenActual={screenActual}
              onNavigate={handleNavigate}
              expandida={!!expandidas[seccion.key]}
              onToggle={() => toggleSeccion(seccion.key)}
            />
          ))}
        </ScrollView>

        {/* ── Footer ── */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={async () => { onClose(); await logout(); }}
            activeOpacity={0.8}
          >
            <View style={styles.logoutIcoWrap}>
              <Text style={styles.logoutIco}>🚪</Text>
            </View>
            <Text style={styles.logoutTxt}>Cerrar sesión</Text>
          </TouchableOpacity>
          <Text style={styles.footerTxt}>v2.0.0 — GCTS-F-722 / F-726</Text>
        </View>

      </Animated.View>
    </View>
  );
}

// ── Estilos ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  drawer: {
    position: 'absolute', left: 0, top: 0, bottom: 0,
    width: DRAWER_W,
    backgroundColor: '#fff',
    elevation: 20,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: { width: 6, height: 0 },
    shadowRadius: 12,
    flexDirection: 'column',
  },

  // Header
  drawerHeader: {
    backgroundColor: '#0d2818',
    paddingTop: 52, paddingBottom: 24, paddingHorizontal: 20,
    position: 'relative', overflow: 'hidden',
  },
  headerCircle: {
    position: 'absolute',
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.05)',
    right: -40, top: -40,
  },
  logo:        { width: 90, height: 38, marginBottom: 6, tintColor: '#fff' },
  drawerTitulo:{ color: '#fff', fontSize: 15, fontWeight: 'bold', letterSpacing: 2 },
  drawerSub:   { color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 2 },

  // Usuario
  userWrap: {
    flexDirection: 'row', alignItems: 'center',
    marginTop: 18, gap: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14, padding: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  avatar:    { alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { color: '#fff', fontWeight: 'bold' },
  userInfo:  { flex: 1 },
  userNombre:{ color: '#fff', fontSize: 13, fontWeight: '700' },
  rolBadge: {
    marginTop: 4, alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  rolBadgeSup: { backgroundColor: 'rgba(255,215,0,0.2)', borderColor: 'rgba(255,215,0,0.4)' },
  rolTxt:    { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '600' },
  rolTxtSup: { color: '#FFD700' },

  // Separador
  sep: {
    paddingHorizontal: 20, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#F0F4F0',
  },
  sepLabel: { fontSize: 10, fontWeight: '700', color: '#A0B0A0', letterSpacing: 1.5 },

  // Scroll del menú
  menuScroll: { flex: 1 },

  // Sección
  seccionWrap: { marginHorizontal: 8, marginTop: 4 },
  seccionHeader: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 11, paddingHorizontal: 10,
    borderRadius: 12,
  },
  seccionHeaderActiva: { backgroundColor: '#F8FFF8' },
  seccionIcoWrap: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    marginRight: 10,
  },
  seccionIco:   { fontSize: 17 },
  seccionLabel: { flex: 1, fontSize: 14, color: '#2a2a2a', fontWeight: '600' },
  seccionArrow: {
    fontSize: 20, color: '#B0B8B0', fontWeight: '300',
    transform: [{ rotate: '0deg' }],
  },
  seccionArrowOpen: {
    transform: [{ rotate: '90deg' }],
    color: '#555',
  },

  // Sub-ítems
  subItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, paddingHorizontal: 10,
    marginLeft: 12, marginRight: 0,
    borderRadius: 10, marginBottom: 2,
    position: 'relative',
  },
  subIndicador: {
    position: 'absolute', left: 0, top: 8, bottom: 8,
    width: 3, borderRadius: 2,
  },
  subIcoWrap: {
    width: 30, height: 30, borderRadius: 8,
    backgroundColor: '#F5F5F5',
    alignItems: 'center', justifyContent: 'center',
    marginRight: 10, marginLeft: 6,
  },
  subIco:   { fontSize: 14 },
  subLabel: { flex: 1, fontSize: 13, color: '#444', lineHeight: 18 },
  subCheck: {
    width: 20, height: 20, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  subCheckTxt: { color: '#fff', fontSize: 10, fontWeight: 'bold' },

  // Footer
  footer: {
    paddingTop: 8, paddingBottom: 24,
    borderTopWidth: 1, borderTopColor: '#F0F0F0',
  },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 13, paddingHorizontal: 20,
    marginHorizontal: 10, borderRadius: 12,
  },
  logoutIcoWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#FFEBEE',
    alignItems: 'center', justifyContent: 'center',
    marginRight: 12,
  },
  logoutIco: { fontSize: 16 },
  logoutTxt: { fontSize: 14, color: '#E53935', fontWeight: '600' },
  footerTxt: { fontSize: 10, color: '#C0C8C0', textAlign: 'center', marginTop: 8 },
});
