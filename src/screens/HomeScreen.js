import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen({ onMenuPress, onNuevoReporte }) {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onMenuPress} style={styles.menuBtn}>
          <Text style={styles.menuIco}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bajas de Activos Fijos</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.body}>
        <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
        <Text style={styles.sistema}>Sistema de Gestión de Sostenibilidad</Text>
        <Text style={styles.formato}>Formato de Baja de Activo Fijo</Text>
        <Text style={styles.codigo}>Código: GCTS-F-722</Text>

        <TouchableOpacity style={styles.btnNuevo} onPress={onNuevoReporte}>
          <Text style={styles.btnNuevoTxt}>➕  Crear Nuevo Reporte</Text>
        </TouchableOpacity>

        <Text style={styles.info}>
          El reporte genera un archivo Excel (.xlsx){'\n'}y un PDF con el formato oficial.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    backgroundColor: '#1B5E20',
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 14,
  },
  menuBtn: { padding: 4, width: 40 },
  menuIco: { color: '#fff', fontSize: 22 },
  headerTitle: { flex: 1, color: '#fff', fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  logo: { width: 200, height: 90, marginBottom: 24 },
  sistema: { fontSize: 16, fontWeight: '600', color: '#2E7D32', textAlign: 'center', marginBottom: 6 },
  formato: { fontSize: 14, color: '#555', textAlign: 'center', marginBottom: 2 },
  codigo: { fontSize: 12, color: '#888', marginBottom: 40 },
  btnNuevo: {
    backgroundColor: '#2E7D32', borderRadius: 12,
    paddingVertical: 16, paddingHorizontal: 32,
    width: '100%', alignItems: 'center', marginBottom: 20,
    elevation: 3, shadowColor: '#000',
    shadowOpacity: 0.15, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4,
  },
  btnNuevoTxt: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  info: { fontSize: 12, color: '#aaa', textAlign: 'center', lineHeight: 18 },
});
