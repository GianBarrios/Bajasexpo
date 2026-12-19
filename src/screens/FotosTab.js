import React from 'react';
import {
  View, Image, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SeccionHeader } from '../components/FormField';
import { Text } from '../components/AppText';

export default function FotosTab({ fotos, onChange }) {
  const seleccionarFoto = (numero) => {
    Alert.alert('Agregar foto', 'Elige una opción', [
      { text: '📷 Cámara', onPress: () => abrirCamara(numero) },
      { text: '🖼️ Galería', onPress: () => abrirGaleria(numero) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const abrirCamara = async (numero) => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso necesario', 'Se necesita acceso a la cámara para tomar fotos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.4,
    });
    if (!result.canceled && result.assets[0]) {
      onChange({ ...fotos, [`foto${numero}`]: { uri: result.assets[0].uri } });
    }
  };

  const abrirGaleria = async (numero) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso necesario', 'Se necesita acceso a la galería.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.4,
    });
    if (!result.canceled && result.assets[0]) {
      onChange({ ...fotos, [`foto${numero}`]: { uri: result.assets[0].uri } });
    }
  };

  const eliminar = (numero) => {
    onChange({ ...fotos, [`foto${numero}`]: null });
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <SeccionHeader titulo="FOTOS DEL EQUIPO" icono="📷" />
      <Text style={styles.info}>
        Las fotos se guardarán en la nube y se incrustarán en el archivo Excel.
      </Text>

      <FotoSlot
        numero={1}
        foto={fotos.foto1}
        onSeleccionar={() => seleccionarFoto(1)}
        onEliminar={() => eliminar(1)}
      />
      <FotoSlot
        numero={2}
        foto={fotos.foto2}
        onSeleccionar={() => seleccionarFoto(2)}
        onEliminar={() => eliminar(2)}
      />
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function FotoSlot({ numero, foto, onSeleccionar, onEliminar }) {
  // Estado de subida:
  // foto.driveId → subida exitosa a Google Drive
  // solo uri     → foto seleccionada localmente (se sube al guardar)
  const tieneUri    = !!foto?.uri;
  const subidaDrive = !!(foto?.driveId);

  return (
    <View style={styles.slot}>
      <View style={styles.slotHeader}>
        <Text style={styles.slotTitulo}>Foto {numero}</Text>
        {tieneUri && (
          subidaDrive
            ? <View style={styles.badge}><Text style={styles.badgeTxt}>☁ Drive</Text></View>
            : <View style={[styles.badge, styles.badgePending]}><Text style={styles.badgeTxt}>📱 Local</Text></View>
        )}
      </View>

      {foto ? (
        <View>
          <Image source={{ uri: foto.uri }} style={styles.preview} resizeMode="contain" />
          <TouchableOpacity style={styles.btnEliminar} onPress={onEliminar}>
            <Text style={styles.btnEliminarTxt}>🗑️  Eliminar foto</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.btnAgregar} onPress={onSeleccionar}>
          <Text style={styles.icono}>📷</Text>
          <Text style={styles.btnAgregarTxt}>Agregar Foto {numero}</Text>
          <Text style={styles.btnAgregarSub}>Toca para usar cámara o galería</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { padding: 16 },
  info: {
    fontSize: 13, color: '#666', marginBottom: 16,
    lineHeight: 18, textAlign: 'center',
  },
  slot: {
    marginBottom: 20,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
  },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  slotTitulo: {
    fontSize: 14, fontWeight: 'bold', color: '#1B5E20',
  },
  badge: {
    backgroundColor: '#2E7D32',
    borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2,
  },
  badgePending: {
    backgroundColor: '#F57F17',
  },
  badgeTxt: {
    color: '#fff', fontSize: 11, fontWeight: '600',
  },
  btnAgregar: {
    borderWidth: 2, borderColor: '#A5D6A7',
    borderStyle: 'dashed', borderRadius: 10,
    paddingVertical: 30, alignItems: 'center',
  },
  icono: { fontSize: 36, marginBottom: 8 },
  btnAgregarTxt: { fontSize: 15, color: '#2E7D32', fontWeight: '600' },
  btnAgregarSub: { fontSize: 12, color: '#aaa', marginTop: 4 },
  preview: {
    width: '100%', height: 220,
    borderRadius: 8, backgroundColor: '#f0f0f0',
  },
  btnEliminar: {
    marginTop: 10, padding: 10,
    backgroundColor: '#FFEBEE', borderRadius: 8,
    alignItems: 'center',
  },
  btnEliminarTxt: { color: '#C62828', fontSize: 14 },
});
