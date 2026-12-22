import React from 'react';
import {
  View, Image, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SeccionHeader } from '../components/FormField';
import { Text } from '../components/AppText';
import { UI } from '../theme';

const INFO = 'Las fotos se guardarán en la nube y se incrustarán en el archivo Excel.';

const ESPACIOS = [{ key: 'foto1', label: 'Foto 1' }, { key: 'foto2', label: 'Foto 2' }];

/** espacios: [{ key, label }], una foto por cada uno */
export default function FotosTab({ fotos, onChange, titulo = 'FOTOS DEL EQUIPO', info = INFO, espacios = ESPACIOS }) {
  const seleccionarFoto = (clave) => {
    Alert.alert('Agregar foto', 'Elige una opción', [
      { text: '📷 Cámara', onPress: () => abrirCamara(clave) },
      { text: '🖼️ Galería', onPress: () => abrirGaleria(clave) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const abrirCamara = async (clave) => {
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
      onChange({ ...fotos, [clave]: { uri: result.assets[0].uri } });
    }
  };

  const abrirGaleria = async (clave) => {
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
      onChange({ ...fotos, [clave]: { uri: result.assets[0].uri } });
    }
  };

  const eliminar = (clave) => {
    onChange({ ...fotos, [clave]: null });
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <SeccionHeader titulo={titulo} icono="📷" />
      <Text style={styles.info}>
        {info}
      </Text>

      {espacios.map(({ key, label }) => (
        <FotoSlot
          key={key}
          label={label}
          foto={fotos[key]}
          onSeleccionar={() => seleccionarFoto(key)}
          onEliminar={() => eliminar(key)}
        />
      ))}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function FotoSlot({ label, foto, onSeleccionar, onEliminar }) {
  // Estado de subida:
  // foto.driveId → subida exitosa a Google Drive
  // solo uri     → foto seleccionada localmente (se sube al guardar)
  const tieneUri    = !!foto?.uri;
  const subidaDrive = !!(foto?.driveId);

  return (
    <View style={styles.slot}>
      <View style={styles.slotHeader}>
        <Text style={styles.slotTitulo}>{label}</Text>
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
          <Text style={styles.btnAgregarTxt}>{/^foto/i.test(label) ? `Agregar ${label}` : `Agregar foto de ${label}`}</Text>
          <Text style={styles.btnAgregarSub}>Toca para usar cámara o galería</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#F1F5F9' },
  content: { padding: 16 },
  info: {
    fontSize: 13, color: '#64748B', marginBottom: 16,
    lineHeight: 18, textAlign: 'center',
  },
  slot: { ...UI.panel, marginBottom: 20 },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  slotTitulo: {
    fontSize: 14, fontWeight: 'bold', color: '#4338CA',
  },
  badge: {
    backgroundColor: '#4F46E5',
    borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2,
  },
  badgePending: {
    backgroundColor: '#B45309',
  },
  badgeTxt: {
    color: '#fff', fontSize: 11, fontWeight: '600',
  },
  btnAgregar: {
    borderWidth: 2, borderColor: '#C7D2FE',
    borderStyle: 'dashed', borderRadius: 10,
    paddingVertical: 30, alignItems: 'center',
  },
  icono: { fontSize: 36, marginBottom: 8 },
  btnAgregarTxt: { fontSize: 15, color: '#4F46E5', fontWeight: '600' },
  btnAgregarSub: { fontSize: 12, color: '#94A3B8', marginTop: 4 },
  preview: {
    width: '100%', height: 220,
    borderRadius: 8, backgroundColor: '#F1F5F9',
  },
  btnEliminar: {
    marginTop: 10, padding: 10,
    backgroundColor: '#FEF2F2', borderRadius: 8,
    alignItems: 'center',
  },
  btnEliminarTxt: { color: '#DC2626', fontSize: 14 },
});
