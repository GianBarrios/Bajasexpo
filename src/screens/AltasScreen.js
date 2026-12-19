import React from 'react';
import {
  View, TouchableOpacity, StyleSheet,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
import { Text } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';

export default function AltasScreen({ onMenuPress }) {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onMenuPress} style={styles.menuBtn}>
          <Ionicons name="grid-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Altas</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.body}>
        <Text style={styles.icono}>📈</Text>
        <Text style={styles.titulo}>Módulo de Altas</Text>
        <Text style={styles.sub}>
          Aquí podrás registrar el ingreso de nuevos activos fijos al inventario, completando el formulario de alta con todos los datos del equipo.
        </Text>
        <View style={styles.badge}>
          <Text style={styles.badgeTxt}>Próximamente</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  header: {
    backgroundColor: '#4338CA',
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 14,
  },
  menuBtn: { padding: 4, width: 40 },
  headerTitle: { flex: 1, color: '#fff', fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  icono: { fontSize: 72, marginBottom: 20 },
  titulo: { fontSize: 20, fontWeight: 'bold', color: '#0F172A', marginBottom: 12 },
  sub: { fontSize: 14, color: '#64748B', textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  badge: {
    backgroundColor: '#EEF0FF', paddingVertical: 8,
    paddingHorizontal: 24, borderRadius: 20,
  },
  badgeTxt: { color: '#4F46E5', fontWeight: 'bold', fontSize: 14 },
});
