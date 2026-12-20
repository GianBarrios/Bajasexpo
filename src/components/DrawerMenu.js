import React, { useEffect, useRef, useState } from 'react';
import {
  View, TouchableOpacity, Animated, StyleSheet, Dimensions, Image,
  TouchableWithoutFeedback, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUpdates } from 'expo-updates';
import { logout } from '../services/SupabaseService';
import { buscarActualizacion, fechaDeEstaVersion } from '../services/ActualizacionService';
import { Text } from './AppText';
import { C, G } from '../theme';
import { SECCIONES, iniciales } from '../constants/modulos';

const { width: SCREEN_W } = Dimensions.get('window');
const DRAWER_W = Math.min(SCREEN_W * 0.84, 320);

// ── Ítem del menú ─────────────────────────────────────────────────────────────
function Item({ item, seccion, activo, onPress }) {
  const contenido = (
    <>
      <View style={[st.itemIco, activo ? st.itemIcoActivo : { backgroundColor: seccion.color + '22' }]}>
        <Ionicons name={item.icono} size={17} color={activo ? '#fff' : seccion.color} />
      </View>
      <Text style={[st.itemTxt, activo && st.itemTxtActivo]} numberOfLines={1}>{item.label}</Text>
      {activo && <View style={st.itemPunto} />}
    </>
  );
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75}>
      {activo ? (
        <LinearGradient colors={G.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={st.item}>
          {contenido}
        </LinearGradient>
      ) : (
        <View style={st.item}>{contenido}</View>
      )}
    </TouchableOpacity>
  );
}

// ── Menú lateral ──────────────────────────────────────────────────────────────
export default function DrawerMenu({ open, onClose, onNavigate, screenActual, perfil }) {
  const insets  = useSafeAreaInsets();
  const slide   = useRef(new Animated.Value(-DRAWER_W)).current;
  const overlay = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(open);
  const { isUpdatePending } = useUpdates();
  const [buscando, setBuscando] = useState(false);

  const handleActualizar = async () => {
    setBuscando(true);
    await buscarActualizacion(isUpdatePending);
    setBuscando(false);
  };

  useEffect(() => {
    if (open) setVisible(true);
    Animated.parallel([
      Animated.spring(slide, { toValue: open ? 0 : -DRAWER_W, tension: 80, friction: 12, useNativeDriver: true }),
      Animated.timing(overlay, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: true }),
    ]).start(({ finished }) => { if (finished && !open) setVisible(false); }); // al reabrirlo a medio cerrar no se oculta
  }, [open]);

  if (!visible) return null;

  const esSupervisor = perfil?.rol === 'supervisor';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View style={[st.overlay, { opacity: overlay }]} />
      </TouchableWithoutFeedback>

      <Animated.View style={[st.drawer, { transform: [{ translateX: slide }] }]}>
        <LinearGradient colors={G.ink} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={st.orbe} />

        {/* ── Encabezado ── */}
        <View style={[st.head, { paddingTop: insets.top + 18 }]}>
          <View style={st.marcaFila}>
            <LinearGradient colors={G.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.marcaIco}>
              <Image source={require('../../assets/logo.png')} style={st.logo} resizeMode="contain" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={st.marcaTitulo}>Soporte Técnico</Text>
              <Text style={st.marcaSub}>Gestión de activos · TI</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={st.cerrar} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={18} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
          </View>

          {perfil && (
            <View style={st.usuario}>
              <View style={st.avatar}>
                <Text style={st.avatarTxt}>{iniciales(perfil.nombre)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.usuarioNombre} numberOfLines={1}>{perfil.nombre}</Text>
                <View style={st.rol}>
                  <Ionicons name={esSupervisor ? 'star' : 'hardware-chip-outline'} size={10} color={C.accent} />
                  <Text style={st.rolTxt}>{esSupervisor ? 'Supervisor' : 'Técnico'}</Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* ── Navegación ── */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 16 }}
          showsVerticalScrollIndicator={false}>
          <TouchableOpacity onPress={() => onNavigate('home')} activeOpacity={0.75}>
            {screenActual === 'home' ? (
              <LinearGradient colors={G.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={st.item}>
                <View style={[st.itemIco, st.itemIcoActivo]}><Ionicons name="home" size={17} color="#fff" /></View>
                <Text style={[st.itemTxt, st.itemTxtActivo]}>Inicio</Text>
              </LinearGradient>
            ) : (
              <View style={st.item}>
                <View style={[st.itemIco, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                  <Ionicons name="home-outline" size={17} color="#fff" />
                </View>
                <Text style={st.itemTxt}>Inicio</Text>
              </View>
            )}
          </TouchableOpacity>

          {SECCIONES.map(sec => (
            <View key={sec.key}>
              <Text style={st.seccion}>{sec.titulo.toUpperCase()}</Text>
              {sec.items.map(item => (
                <Item key={item.key} item={item} seccion={sec}
                  activo={screenActual === item.key}
                  onPress={() => onNavigate(item.key)} />
              ))}
            </View>
          ))}
        </ScrollView>

        {/* ── Pie ── */}
        <View style={[st.pie, { paddingBottom: insets.bottom + 14 }]}>
          <TouchableOpacity style={st.actualizar} activeOpacity={0.8} onPress={handleActualizar} disabled={buscando}>
            <Ionicons name="cloud-download-outline" size={18} color={C.accent} />
            <Text style={st.actualizarTxt}>
              {buscando ? 'Buscando...' : isUpdatePending ? 'Actualización lista: aplicar' : 'Buscar actualizaciones'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={st.salir} activeOpacity={0.8}
            onPress={async () => { onClose(); await logout(); }}>
            <Ionicons name="log-out-outline" size={18} color="#FCA5A5" />
            <Text style={st.salirTxt}>Cerrar sesión</Text>
          </TouchableOpacity>
          <Text style={st.version}>v2.0.0{fechaDeEstaVersion() ? ` · ${fechaDeEstaVersion()}` : ''} · GCTS-F-722 / F-726</Text>
        </View>
      </Animated.View>
    </View>
  );
}

// ── Estilos ──────────────────────────────────────────────────────────────────
const st = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: C.overlay },
  drawer: {
    position: 'absolute', left: 0, top: 0, bottom: 0, width: DRAWER_W,
    borderTopRightRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden',
    elevation: 24, shadowColor: '#000', shadowOpacity: 0.4,
    shadowOffset: { width: 8, height: 0 }, shadowRadius: 20,
  },
  orbe: {
    position: 'absolute', width: 220, height: 220, borderRadius: 110,
    backgroundColor: 'rgba(79,70,229,0.28)', top: -80, right: -90,
  },

  head:       { paddingHorizontal: 18, paddingBottom: 16 },
  marcaFila:  { flexDirection: 'row', alignItems: 'center', gap: 12 },
  marcaIco:   { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  logo:       { width: 26, height: 26, tintColor: '#fff' },
  marcaTitulo:{ color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  marcaSub:   { color: 'rgba(255,255,255,0.5)', fontSize: 11.5, marginTop: 1 },
  cerrar: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center', justifyContent: 'center',
  },

  usuario: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)',
    borderRadius: 16, padding: 12,
  },
  avatar: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(34,211,238,0.15)',
    borderWidth: 1.5, borderColor: 'rgba(34,211,238,0.55)',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTxt:     { color: '#fff', fontSize: 14, fontWeight: '800' },
  usuarioNombre: { color: '#fff', fontSize: 14, fontWeight: '700' },
  rol:    { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  rolTxt: { color: C.accent, fontSize: 11, fontWeight: '600' },

  seccion: {
    color: 'rgba(255,255,255,0.38)', fontSize: 10.5, fontWeight: '700',
    letterSpacing: 1.4, marginTop: 18, marginBottom: 6, marginLeft: 8,
  },
  item: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 9, paddingHorizontal: 8,
    borderRadius: 14, marginBottom: 2,
  },
  itemIco:       { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  itemIcoActivo: { backgroundColor: 'rgba(255,255,255,0.2)' },
  itemTxt:       { flex: 1, color: 'rgba(255,255,255,0.82)', fontSize: 13.5, fontWeight: '500' },
  itemTxtActivo: { color: '#fff', fontWeight: '700' },
  itemPunto:     { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff', marginRight: 4 },

  pie: { paddingHorizontal: 18, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  salir: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14,
    backgroundColor: 'rgba(248,113,113,0.10)',
    borderWidth: 1, borderColor: 'rgba(248,113,113,0.2)',
  },
  actualizar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8,
    paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)',
  },
  actualizarTxt: { flex: 1, color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
  salirTxt: { color: '#FCA5A5', fontSize: 14, fontWeight: '700' },
  version:  { color: 'rgba(255,255,255,0.3)', fontSize: 10.5, textAlign: 'center', marginTop: 10 },
});
