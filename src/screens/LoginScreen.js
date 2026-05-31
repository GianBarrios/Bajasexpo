import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, Alert, Image, StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { login } from '../services/SupabaseService';

const DOMINIOS = ['@pahosa.com', '@alamo.com'];

export default function LoginScreen() {
  const [usuario,  setUsuario]  = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [verPass,  setVerPass]  = useState(false);
  const [dominio,  setDominio]  = useState(DOMINIOS[0]);
  const passRef = useRef(null);

  const handleLogin = async () => {
    if (!usuario.trim() || !password.trim()) {
      Alert.alert('Campos requeridos', 'Ingresa tu usuario y contraseña.');
      return;
    }
    setCargando(true);
    try {
      const email = usuario.trim().includes('@') ? usuario.trim() : `${usuario.trim()}${dominio}`;
      await login(email, password);
    } catch {
      Alert.alert('Acceso denegado', 'Usuario o contraseña incorrectos.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d2818" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.inner}
        keyboardVerticalOffset={Platform.OS === 'android' ? 0 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* ── Zona de marca ── */}
          <View style={styles.brandZone}>
            {/* Círculos decorativos */}
            <View style={styles.circulo1} />
            <View style={styles.circulo2} />

            <View style={styles.logoWrap}>
              <Image
                source={require('../../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.appNombre}>Soporte Tecnico</Text>
            <Text style={styles.appSub}>Gestión de Activos Fijos</Text>
          </View>

          {/* ── Tarjeta ── */}
          <View style={styles.card}>
            <Text style={styles.cardTitulo}>Bienvenido</Text>
            <Text style={styles.cardSub}>Ingresa tus credenciales para continuar</Text>

            {/* Campo usuario */}
            <View style={styles.campo}>
              <Text style={styles.label}>USUARIO</Text>
              <View style={styles.inputWrap}>
                <Text style={styles.inputIco}>👤</Text>
                <TextInput
                  style={styles.input}
                  placeholder="nombre de usuario"
                  placeholderTextColor="#C4C4C4"
                  value={usuario}
                  onChangeText={setUsuario}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  onSubmitEditing={() => passRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </View>

              {/* Selector de dominio */}
              <View style={styles.dominioWrap}>
                {DOMINIOS.map(d => (
                  <TouchableOpacity
                    key={d}
                    onPress={() => setDominio(d)}
                    style={[styles.dominioBtn, dominio === d && styles.dominioBtnActivo]}
                  >
                    <Text style={[styles.dominioBtnTxt, dominio === d && styles.dominioBtnTxtActivo]}>
                      {d}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Campo contraseña */}
            <View style={styles.campo}>
              <Text style={styles.label}>CONTRASEÑA</Text>
              <View style={styles.inputWrap}>
                <Text style={styles.inputIco}>🔒</Text>
                <TextInput
                  ref={passRef}
                  style={[styles.input, { flex: 1 }]}
                  placeholder="••••••••"
                  placeholderTextColor="#C4C4C4"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!verPass}
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity onPress={() => setVerPass(v => !v)} style={styles.eyeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.eyeIco}>{verPass ? '🙈' : '👁️'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Botón */}
            <TouchableOpacity
              style={[styles.btnLogin, cargando && styles.btnLoginDis]}
              onPress={handleLogin}
              disabled={cargando}
              activeOpacity={0.85}
            >
              {cargando
                ? <ActivityIndicator color="#fff" size="small" />
                : (
                  <View style={styles.btnLoginRow}>
                    <Text style={styles.btnLoginTxt}>Ingresar</Text>
                    <View style={styles.btnArrow}>
                      <Text style={styles.btnArrowTxt}>→</Text>
                    </View>
                  </View>
                )}
            </TouchableOpacity>
          </View>

          <Text style={styles.footer}>Soporte Tecnico · v2.0.0 · GCTS-F-722 / F-726</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const C = {
  bg:      '#0d2818',
  bgMid:   '#14432a',
  brand:   '#1B5E20',
  accent:  '#2E7D32',
  green:   '#4CAF50',
  white:   '#FFFFFF',
  offwhite:'#F8FAF8',
  border:  '#E2E8E2',
  label:   '#6B7B6B',
  placeholder: '#B8C8B8',
};

const styles = StyleSheet.create({
  safeArea:      { flex: 1, backgroundColor: C.bg },
  inner:         { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },

  // Zona de marca
  brandZone: {
    alignItems: 'center',
    marginBottom: 32,
    position: 'relative',
  },
  circulo1: {
    position: 'absolute',
    width: 180, height: 180, borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.04)',
    top: -40, right: -20,
  },
  circulo2: {
    position: 'absolute',
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.05)',
    top: 10, left: -30,
  },
  logoWrap: {
    width: 72, height: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  logo:      { width: 48, height: 48, tintColor: '#fff' },
  appNombre: {
    fontSize: 28, fontWeight: '900', color: C.white,
    letterSpacing: 4, marginBottom: 4,
  },
  appSub: {
    fontSize: 12.5, color: 'rgba(255,255,255,0.55)',
    letterSpacing: 0.5,
  },

  // Tarjeta
  card: {
    backgroundColor: C.white,
    borderRadius: 24,
    padding: 28,
    elevation: 20,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  cardTitulo: {
    fontSize: 20, fontWeight: 'bold',
    color: '#1a2a1a', marginBottom: 4,
  },
  cardSub: {
    fontSize: 13, color: '#6B7B6B',
    marginBottom: 24, lineHeight: 18,
  },

  // Campos
  campo:  { marginBottom: 18 },
  label: {
    fontSize: 10, fontWeight: '700',
    color: C.label, letterSpacing: 1.2,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: C.border,
    borderRadius: 14, paddingHorizontal: 12,
    backgroundColor: C.offwhite,
  },
  inputIco: { fontSize: 16, marginRight: 10, opacity: 0.6 },
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'ios' ? 14 : 11,
    fontSize: 15, color: '#1a2a1a',
  },
  eyeBtn:    { padding: 4 },
  eyeIco:    { fontSize: 16, opacity: 0.6 },

  // Selector de dominio
  dominioWrap: {
    flexDirection: 'row', gap: 8, marginTop: 8,
  },
  dominioBtn: {
    flex: 1, paddingVertical: 7, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#D0D8D0',
    alignItems: 'center', backgroundColor: '#F5F8F5',
  },
  dominioBtnActivo: {
    borderColor: '#1B5E20', backgroundColor: '#E8F5E9',
  },
  dominioBtnTxt: {
    fontSize: 12, fontWeight: '600', color: '#8A9A8A',
  },
  dominioBtnTxtActivo: {
    color: '#1B5E20',
  },

  // Botón
  btnLogin: {
    backgroundColor: C.brand,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    elevation: 4,
    shadowColor: C.brand,
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
  },
  btnLoginDis: { backgroundColor: '#A0A0A0', elevation: 0, shadowOpacity: 0 },
  btnLoginRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btnLoginTxt: {
    color: C.white, fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5,
  },
  btnArrow: {
    width: 26, height: 26, borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  btnArrowTxt: { color: '#fff', fontSize: 14, fontWeight: 'bold' },

  footer: {
    textAlign: 'center',
    color: 'rgba(255,255,255,0.3)',
    fontSize: 11,
    marginTop: 28,
    letterSpacing: 0.3,
  },
});
