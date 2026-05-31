import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, Animated,
  StyleSheet, Dimensions, Image, TouchableWithoutFeedback,
} from 'react-native';
import { logout } from '../services/SupabaseService';

const { width: SCREEN_W } = Dimensions.get('window');
const DRAWER_W = Math.min(SCREEN_W * 0.78, 290);

const ITEMS = [
  { key: 'bajas',      label: 'Bajas',      desc: 'Reportes de baja'     },
  { key: 'altas',      label: 'Altas',      desc: 'Registros de entrada' },
  { key: 'inventario', label: 'Inventario', desc: 'Equipos registrados'  },
];

const ICONOS = {
  bajas:      { emoji:'📉', color:'#EF5350', bg:'#FFEBEE' },
  altas:      { emoji:'📈', color:'#43A047', bg:'#E8F5E9' },
  inventario: { emoji:'📦', color:'#1E88E5', bg:'#E3F2FD' },
};

// ── Avatar con iniciales ────────────────────────────────────────────────────
function Avatar({ nombre, size = 44 }) {
  const iniciales = (nombre || 'U')
    .split(' ')
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() || '')
    .join('');
  const colores = ['#43A047','#26A69A','#039BE5','#7E57C2','#EC407A','#FF7043'];
  const color   = colores[(nombre || 'U').charCodeAt(0) % colores.length];
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 4, backgroundColor: color }]}>
      <Text style={[styles.avatarTxt, { fontSize: size * 0.4 }]}>{iniciales}</Text>
    </View>
  );
}

export default function DrawerMenu({ open, onClose, onNavigate, screenActual, perfil }) {
  const slide   = useRef(new Animated.Value(-DRAWER_W)).current;
  const overlay = useRef(new Animated.Value(0)).current;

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
          {/* Círculo decorativo */}
          <View style={styles.headerCircle} />

          <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
          <Text style={styles.drawerTitulo}>Soporte Tecnico</Text>
          <Text style={styles.drawerSub}>Gestión de Activos Fijos</Text>

          {/* Usuario */}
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

        {/* ── Ítems ── */}
        {ITEMS.map((item) => {
          const activo = screenActual === item.key;
          const ico    = ICONOS[item.key];
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.item, activo && styles.itemActivo]}
              onPress={() => onNavigate(item.key)}
              activeOpacity={0.7}
            >
              {/* Indicador izquierdo */}
              {activo && <View style={styles.itemIndicador} />}

              <View style={[styles.itemIcoWrap, activo && { backgroundColor: ico.bg }]}>
                <Text style={styles.itemIco}>{ico.emoji}</Text>
              </View>
              <View style={styles.itemTexts}>
                <Text style={[styles.itemLabel, activo && { color: '#1B5E20', fontWeight: 'bold' }]}>
                  {item.label}
                </Text>
                <Text style={styles.itemDesc}>{item.desc}</Text>
              </View>
              {activo && (
                <View style={[styles.itemCheck, { backgroundColor: ico.color }]}>
                  <Text style={styles.itemCheckTxt}>✓</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}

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
    paddingTop: 52,
    paddingBottom: 24,
    paddingHorizontal: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  headerCircle: {
    position: 'absolute',
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.05)',
    right: -40, top: -40,
  },
  logo: {
    width: 90, height: 38,
    marginBottom: 6,
    tintColor: '#fff',
  },
  drawerTitulo: { color: '#fff', fontSize: 15, fontWeight: 'bold', letterSpacing: 2 },
  drawerSub:    { color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 2 },

  // Usuario
  userWrap: {
    flexDirection: 'row', alignItems: 'center',
    marginTop: 18, gap: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14, padding: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  avatar: {
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTxt: { color: '#fff', fontWeight: 'bold' },
  userInfo:  { flex: 1 },
  userNombre: { color: '#fff', fontSize: 13, fontWeight: '700' },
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
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#F0F4F0',
  },
  sepLabel: {
    fontSize: 10, fontWeight: '700',
    color: '#A0B0A0', letterSpacing: 1.5,
  },

  // Items
  item: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 13, paddingHorizontal: 16,
    marginHorizontal: 10, marginVertical: 2,
    borderRadius: 12, position: 'relative',
  },
  itemActivo: { backgroundColor: '#F0F9F0' },
  itemIndicador: {
    position: 'absolute', left: 0, top: 10, bottom: 10,
    width: 3, backgroundColor: '#1B5E20', borderRadius: 2,
  },
  itemIcoWrap: {
    width: 38, height: 38, borderRadius: 10,
    backgroundColor: '#F5F5F5',
    alignItems: 'center', justifyContent: 'center',
    marginRight: 12,
  },
  itemIco:    { fontSize: 18 },
  itemTexts:  { flex: 1 },
  itemLabel:  { fontSize: 15, color: '#2a2a2a', fontWeight: '500' },
  itemDesc:   { fontSize: 11, color: '#9E9E9E', marginTop: 1 },
  itemCheck: {
    width: 22, height: 22, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center',
  },
  itemCheckTxt: { color: '#fff', fontSize: 11, fontWeight: 'bold' },

  // Footer
  footer: {
    marginTop: 'auto',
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
  footerTxt: {
    fontSize: 10, color: '#C0C8C0',
    textAlign: 'center', marginTop: 8,
  },
});
