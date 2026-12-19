import React, { useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, ScrollView, Platform,
} from 'react-native';
import { SafeAreaView } from '../components/Pantalla';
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

  const fortalezaColor  = ['#E2E8F0', '#DC2626', '#FF9800', '#4F46E5'][fortaleza];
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
            placeholderTextColor="#94A3B8"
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
                <View key={i} style={[styles.barra, { backgroundColor: fortaleza >= i ? fortalezaColor : '#E2E8F0' }]} />
              ))}
            </View>
            <Text style={[styles.fortalezaTxt, { color: fortalezaColor }]}>{fortalezaTexto}</Text>
          </View>
        )}

        {/* Campo confirmar */}
        <Text style={[styles.label, { marginTop: 16 }]}>CONFIRMAR CONTRASEÑA</Text>
        <View style={[styles.inputWrap, confirmaPass.length > 0 && {
          borderColor: coinciden ? '#4F46E5' : '#DC2626',
        }]}>
          <TextInput
            style={styles.input}
            placeholder="Repite la contraseña"
            placeholderTextColor="#94A3B8"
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
    backgroundColor: '#FEF3C7', borderWidth: 2, borderColor: '#B45309',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 20,
  },
  icon: { fontSize: 36 },

  titulo: {
    fontSize: 22, fontWeight: 'bold', color: '#0F172A',
    textAlign: 'center', marginBottom: 8,
  },
  subtitulo: {
    fontSize: 14, color: '#64748B', textAlign: 'center',
    lineHeight: 20, marginBottom: 20,
  },

  aviso: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#B45309',
    borderRadius: 12, padding: 12, marginBottom: 28, width: '100%',
  },
  avisoIco: { fontSize: 18 },
  avisoTxt: { fontSize: 13, color: '#B45309', flex: 1, lineHeight: 18 },

  label: {
    alignSelf: 'flex-start',
    fontSize: 10, fontWeight: '700', letterSpacing: 1.2,
    color: '#64748B', marginBottom: 8,
  },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    width: '100%', borderWidth: 1.5, borderColor: '#E2E8F0',
    borderRadius: 14, paddingHorizontal: 14, backgroundColor: '#fff',
    marginBottom: 4,
  },
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'ios' ? 14 : 11,
    fontSize: 15, color: '#0F172A',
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
    width: '100%', backgroundColor: '#4338CA',
    borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginTop: 28,
    elevation: 4,
    shadowColor: '#4338CA', shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 4 }, shadowRadius: 10,
  },
  btnDis: { backgroundColor: '#A0A0A0', elevation: 0, shadowOpacity: 0 },
  btnTxt: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});
