import React from 'react';
import {
  View, TouchableOpacity, StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  header: {
    backgroundColor: '#1B5E20',
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 14,
  },
  menuBtn: { padding: 4, width: 40 },
  menuIco: { color: '#fff', fontSize: 22 },
  headerTitle: { flex: 1, color: '#fff', fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  icono: { fontSize: 72, marginBottom: 20 },
  titulo: { fontSize: 20, fontWeight: 'bold', color: '#333', marginBottom: 12 },
  sub: { fontSize: 14, color: '#888', textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  badge: {
    backgroundColor: '#E8F5E9', paddingVertical: 8,
    paddingHorizontal: 24, borderRadius: 20,
  },
  badgeTxt: { color: '#2E7D32', fontWeight: 'bold', fontSize: 14 },
});
