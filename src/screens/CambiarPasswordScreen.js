import React, { useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, ScrollView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/SupabaseService';
import { Text, TextInput } from '../components/AppText';

export default function CambiarPasswordScreen({ nombre, onCambiado }) {
  const [nuevaPass,    setNuevaPass]    = useState('');
  const [confirmaPass, setConfirmaPass] = useState('');
  const [verPass,      setVerPass]      = useState(false);
  const [guardando,    setGuardando]    = useState(false);

  const fortaleza = nuevaPass.length === 0 ? 0
    : nuevaPass.length < 8  ? 1
    : nuevaPass.length < 12 ? 2
    : 3;

  const fortalezaColor  = ['#E0E0E0', '#F44336', '#FF9800', '#4CAF50'][fortaleza];
  const fortalezaTexto  = ['', 'Muy corta', 'Aceptable', 'Segura'][fortaleza];
  const coinciden       = nuevaPass === confirmaPass && confirmaPass.length > 0;

  async function handleCambiar() {
    if (nuevaPass.length < 8) {
      Alert.alert('Contraseña muy corta', 'Debe tener al menos 8 caracteres.');
      return;
    }
    if (nuevaPass !== confirmaPass) {
      Alert.alert('No coinciden', 'Las contraseñas no son iguales.');
      return;
    }

    setGuardando(true);
    try {
      // 1. Cambiar contraseña en Supabase Auth
      const { error: errPass } = await supabase.auth.updateUser({ password: nuevaPass });
      if (errPass) throw errPass;

      // 2. Marcar perfil como ya cambiado
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from('profiles').update({ must_change_password: false }).eq('id', user.id);

      // Notificar a App.js para recargar el perfil y mostrar el dashboard
      if (onCambiado) onCambiado();
    } catch (err) {
      Alert.alert('Error', err.message || 'No se pudo cambiar la contraseña.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        {/* Icono */}
        <View style={styles.iconWrap}>
          <Text style={styles.icon}>🔐</Text>
        </View>

        <Text style={styles.titulo}>Cambio de contraseña</Text>
        <Text style={styles.subtitulo}>
          {nombre ? `Hola ${nombre}, tu` : 'Tu'} cuenta fue creada con una contraseña temporal.{'\n'}
          Crea una contraseña personal para continuar.
        </Text>

        {/* Aviso */}
        <View style={styles.aviso}>
          <Text style={styles.avisoIco}>⚠️</Text>
          <Text style={styles.avisoTxt}>
            No podrás usar la app hasta cambiar tu contraseña.
          </Text>
        </View>

        {/* Campo nueva contraseña */}
        <Text style={styles.label}>NUEVA CONTRASEÑA</Text>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            placeholder="Mínimo 8 caracteres"
            placeholderTextColor="#B0B0B0"
            value={nuevaPass}
            onChangeText={setNuevaPass}
            secureTextEntry={!verPass}
            autoCapitalize="none"
          />
          <TouchableOpacity onPress={() => setVerPass(v => !v)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.eye}>{verPass ? '🙈' : '👁️'}</Text>
          </TouchableOpacity>
        </View>

        {/* Indicador de fortaleza */}
        {nuevaPass.length > 0 && (
          <View style={styles.fortalezaWrap}>
            <View style={styles.barrasWrap}>
              {[1, 2, 3].map(i => (
                <View key={i} style={[styles.barra, { backgroundColor: fortaleza >= i ? fortalezaColor : '#E0E0E0' }]} />
              ))}
            </View>
            <Text style={[styles.fortalezaTxt, { color: fortalezaColor }]}>{fortalezaTexto}</Text>
          </View>
        )}

        {/* Campo confirmar */}
        <Text style={[styles.label, { marginTop: 16 }]}>CONFIRMAR CONTRASEÑA</Text>
        <View style={[styles.inputWrap, confirmaPass.length > 0 && {
          borderColor: coinciden ? '#4CAF50' : '#F44336',
        }]}>
          <TextInput
            style={styles.input}
            placeholder="Repite la contraseña"
            placeholderTextColor="#B0B0B0"
            value={confirmaPass}
            onChangeText={setConfirmaPass}
            secureTextEntry={!verPass}
            autoCapitalize="none"
          />
          {confirmaPass.length > 0 && (
            <Text style={{ fontSize: 16 }}>{coinciden ? '✅' : '❌'}</Text>
          )}
        </View>

        {/* Botón */}
        <TouchableOpacity
          style={[styles.btn, (guardando || !coinciden || nuevaPass.length < 8) && styles.btnDis]}
          onPress={handleCambiar}
          disabled={guardando || !coinciden || nuevaPass.length < 8}
          activeOpacity={0.85}
        >
          {guardando
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.btnTxt}>Establecer nueva contraseña</Text>
          }
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: '#F4F6FB' },
  scroll: { padding: 24, paddingTop: 40, alignItems: 'center' },

  iconWrap: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: '#FFF8E1', borderWidth: 2, borderColor: '#FFB300',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 20,
  },
  icon: { fontSize: 36 },

  titulo: {
    fontSize: 22, fontWeight: 'bold', color: '#1a2a1a',
    textAlign: 'center', marginBottom: 8,
  },
  subtitulo: {
    fontSize: 14, color: '#666', textAlign: 'center',
    lineHeight: 20, marginBottom: 20,
  },

  aviso: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FFF3E0', borderWidth: 1, borderColor: '#FFB300',
    borderRadius: 12, padding: 12, marginBottom: 28, width: '100%',
  },
  avisoIco: { fontSize: 18 },
  avisoTxt: { fontSize: 13, color: '#E65100', flex: 1, lineHeight: 18 },

  label: {
    alignSelf: 'flex-start',
    fontSize: 10, fontWeight: '700', letterSpacing: 1.2,
    color: '#666', marginBottom: 8,
  },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    width: '100%', borderWidth: 1.5, borderColor: '#DDD',
    borderRadius: 14, paddingHorizontal: 14, backgroundColor: '#fff',
    marginBottom: 4,
  },
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'ios' ? 14 : 11,
    fontSize: 15, color: '#1a2a1a',
  },
  eye: { fontSize: 18, opacity: 0.6, padding: 4 },

  fortalezaWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    alignSelf: 'flex-start', marginBottom: 4,
  },
  barrasWrap: { flexDirection: 'row', gap: 4 },
  barra: { width: 32, height: 4, borderRadius: 2 },
  fortalezaTxt: { fontSize: 11, fontWeight: '600' },

  btn: {
    width: '100%', backgroundColor: '#1B5E20',
    borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginTop: 28,
    elevation: 4,
    shadowColor: '#1B5E20', shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 4 }, shadowRadius: 10,
  },
  btnDis: { backgroundColor: '#A0A0A0', elevation: 0, shadowOpacity: 0 },
  btnTxt: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});
