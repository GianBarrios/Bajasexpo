/**
 * PantallaHeader — encabezado moderno con degradado oscuro para las pantallas.
 * Props: titulo, subtitulo, onMenuPress, accion ({ label, icono, onPress }), children
 * (children se muestra debajo del título, por ejemplo tarjetas de resumen).
 */
import React from 'react';
import { View, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import { C, G } from '../theme';

export default function PantallaHeader({ titulo, subtitulo, onMenuPress, accion, children }) {
  return (
    <LinearGradient colors={G.ink} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.wrap}>
      <StatusBar barStyle="light-content" backgroundColor={C.headerBg} />
      <View style={s.orbe} />
      <SafeAreaView edges={['top']}>
        <View style={s.fila}>
          <TouchableOpacity onPress={onMenuPress} style={s.btn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="grid-outline" size={18} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={s.titulo} numberOfLines={1}>{titulo}</Text>
            {!!subtitulo && <Text style={s.sub} numberOfLines={1}>{subtitulo}</Text>}
          </View>
          {accion ? (
            <TouchableOpacity onPress={accion.onPress} activeOpacity={0.85}>
              <LinearGradient colors={G.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.accion}>
                {!!accion.icono && <Ionicons name={accion.icono} size={16} color="#fff" />}
                <Text style={s.accionTxt}>{accion.label}</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : <View style={{ width: 38 }} />}
        </View>
        {children}
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 16, overflow: 'hidden' },
  orbe: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(79,70,229,0.28)', top: -90, right: -60,
  },
  fila: { flexDirection: 'row', alignItems: 'center', paddingTop: 10 },
  btn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  titulo: { color: '#fff', fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  sub:    { color: 'rgba(255,255,255,0.55)', fontSize: 12, marginTop: 1 },
  accion: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 13, paddingVertical: 9, borderRadius: 12,
  },
  accionTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
