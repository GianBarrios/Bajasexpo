import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, Alert,
  StatusBar, ScrollView, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { login } from '../services/SupabaseService';

/* ─── Opciones de empresa ─── */
const OPCIONES = [
  { label: 'Pahosa', value: '@pahosa.com' },
  { label: 'Alamo',  value: '@alamo.com'  },
];

/* ─── Dropdown de empresa (imita el <select> de la web) ─── */
function EmpresaSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const seleccionada = OPCIONES.find(o => o.value === value) || OPCIONES[0];

  return (
    <View style={{ marginTop: 8, zIndex: 10 }}>
      {/* Caja principal */}
      <TouchableOpacity
        style={[styles.selectBox, open && styles.selectBoxOpen]}
        onPress={() => setOpen(v => !v)}
        activeOpacity={0.8}
      >
        {/* Icono edificio */}
        <View style={styles.selectIcoWrap}>
          <Text style={styles.selectIco}>⊞</Text>
        </View>
        <Text style={styles.selectText}>{seleccionada.label}</Text>
        {/* Chevron */}
        <View style={[styles.chevron, open && styles.chevronOpen]}>
          <Text style={styles.chevronTxt}>›</Text>
        </View>
      </TouchableOpacity>

      {/* Lista desplegable */}
      {open && (
        <View style={styles.dropdownList}>
          {OPCIONES.map(opt => {
            const activo = opt.value === value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.dropdownItem, activo && styles.dropdownItemActivo]}
                onPress={() => { onChange(opt.value); setOpen(false); }}
                activeOpacity={0.7}
              >
                <Text style={[styles.dropdownItemTxt, activo && styles.dropdownItemTxtActivo]}>
                  {opt.label}
                </Text>
                {activo && <Text style={styles.dropdownCheck}>✓</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

/* ─── Ícono de usuario (SVG aproximado con View) ─── */
function IcoUsuario() {
  return (
    <View style={styles.fieldIco}>
      <View style={[styles.icoCircle, { width: 8, height: 8, borderRadius: 4, marginBottom: 1 }]} />
      <View style={[styles.icoCircle, { width: 13, height: 6, borderRadius: 3 }]} />
    </View>
  );
}

/* ─── Ícono de candado ─── */
function IcoCandado() {
  return (
    <View style={styles.fieldIco}>
      <View style={[styles.icoLockTop, { borderRadius: 4 }]} />
      <View style={[styles.icoLockBody]} />
    </View>
  );
}

/* ─── Pantalla principal ─── */
export default function LoginScreen() {
  const [usuario,  setUsuario]  = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [verPass,  setVerPass]  = useState(false);
  const [dominio,  setDominio]  = useState(OPCIONES[0].value);
  const passRef = useRef(null);

  const handleLogin = async () => {
    if (!usuario.trim() || !password.trim()) {
      Alert.alert('Campos requeridos', 'Ingresa tu usuario y contraseña.');
      return;
    }
    setCargando(true);
    try {
      const email = usuario.trim().includes('@')
        ? usuario.trim()
        : `${usuario.trim()}${dominio}`;
      await login(email, password);
    } catch {
      Alert.alert('Acceso denegado', 'Usuario o contraseña incorrectos. Verifica tus datos e intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d2818" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >

          {/* ── Zona de marca ── */}
          <View style={styles.brandZone}>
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
              <Text style={styles.label}>Usuario</Text>
              <View style={styles.inputWrap}>
                <IcoUsuario />
                <TextInput
                  style={styles.input}
                  placeholder="nombre de usuario"
                  placeholderTextColor="#9ca3af"
                  value={usuario}
                  onChangeText={setUsuario}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  onSubmitEditing={() => passRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </View>
              {/* Selector de empresa */}
              <EmpresaSelect value={dominio} onChange={setDominio} />
            </View>

            {/* Campo contraseña */}
            <View style={styles.campo}>
              <Text style={styles.label}>Contraseña</Text>
              <View style={styles.inputWrap}>
                <IcoCandado />
                <TextInput
                  ref={passRef}
                  style={[styles.input, { flex: 1 }]}
                  placeholder="••••••••"
                  placeholderTextColor="#9ca3af"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!verPass}
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity
                  onPress={() => setVerPass(v => !v)}
                  style={styles.eyeBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {/* Ojo abierto / cerrado */}
                  {verPass ? (
                    <View style={styles.eyeIconWrap}>
                      <View style={styles.eyeSlash} />
                      <View style={[styles.eyeOval, { opacity: 0.45 }]} />
                    </View>
                  ) : (
                    <View style={styles.eyeIconWrap}>
                      <View style={styles.eyeOval} />
                      <View style={styles.eyePupil} />
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Botón ingresar */}
            <TouchableOpacity
              style={[styles.btnLogin, cargando && styles.btnLoginDis]}
              onPress={handleLogin}
              disabled={cargando}
              activeOpacity={0.85}
            >
              {cargando
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={styles.btnLoginTxt}>Ingresar</Text>
              }
            </TouchableOpacity>
          </View>

          <Text style={styles.footer}>Soporte Tecnico · v2.0.0 · GCTS-F-722 / F-726</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ─── Estilos ─── */
const styles = StyleSheet.create({
  safeArea:     { flex: 1, backgroundColor: '#0d2818' },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },

  /* Zona de marca */
  brandZone: { alignItems: 'center', marginBottom: 32, position: 'relative' },
  circulo1: {
    position: 'absolute', width: 180, height: 180, borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.04)', top: -40, right: -20,
  },
  circulo2: {
    position: 'absolute', width: 120, height: 120, borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.05)', top: 10, left: -30,
  },
  logoWrap: {
    width: 72, height: 72, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  logo:      { width: 48, height: 48, tintColor: '#fff' },
  appNombre: { fontSize: 26, fontWeight: '900', color: '#fff', letterSpacing: 3, marginBottom: 4 },
  appSub:    { fontSize: 12.5, color: 'rgba(255,255,255,0.55)', letterSpacing: 0.4 },

  /* Tarjeta */
  card: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 28,
    elevation: 20,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  cardTitulo: { fontSize: 22, fontWeight: 'bold', color: '#111827', marginBottom: 4 },
  cardSub:    { fontSize: 13, color: '#6b7280', marginBottom: 24, lineHeight: 19 },

  /* Campos */
  campo:    { marginBottom: 18 },
  label:    { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 7 },

  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#d1d5db',
    borderRadius: 14, paddingHorizontal: 12,
    backgroundColor: '#f9fafb',
  },
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'ios' ? 13 : 10,
    fontSize: 15, color: '#111827',
  },

  /* Ícono usuario */
  fieldIco:   { width: 20, alignItems: 'center', marginRight: 10 },
  icoCircle:  { backgroundColor: '#9ca3af' },
  icoLockTop: {
    width: 10, height: 6,
    borderTopLeftRadius: 5, borderTopRightRadius: 5,
    borderWidth: 2, borderColor: '#9ca3af',
    borderBottomWidth: 0,
    marginBottom: -1,
  },
  icoLockBody: {
    width: 13, height: 9,
    borderRadius: 2,
    backgroundColor: '#9ca3af',
  },

  /* Ojo */
  eyeBtn:      { padding: 6, marginLeft: 4 },
  eyeIconWrap: { width: 20, height: 14, alignItems: 'center', justifyContent: 'center' },
  eyeOval: {
    width: 18, height: 11,
    borderRadius: 8,
    borderWidth: 2, borderColor: '#9ca3af',
    position: 'absolute',
  },
  eyePupil: {
    width: 5, height: 5,
    borderRadius: 3,
    backgroundColor: '#9ca3af',
  },
  eyeSlash: {
    position: 'absolute',
    width: 22, height: 2,
    backgroundColor: '#9ca3af',
    borderRadius: 1,
    transform: [{ rotate: '-35deg' }],
    zIndex: 2,
  },

  /* Selector empresa */
  selectBox: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#d1d5db',
    borderRadius: 14, paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 9,
    backgroundColor: '#f9fafb',
  },
  selectBoxOpen: { borderColor: '#16a34a', backgroundColor: '#f0fdf4' },
  selectIcoWrap: { width: 20, marginRight: 10, alignItems: 'center' },
  selectIco:     { fontSize: 14, color: '#9ca3af' },
  selectText:    { flex: 1, fontSize: 15, color: '#374151', fontWeight: '500' },
  chevron: {
    width: 20, height: 20,
    alignItems: 'center', justifyContent: 'center',
    transform: [{ rotate: '90deg' }],
  },
  chevronOpen:  { transform: [{ rotate: '-90deg' }] },
  chevronTxt:   { fontSize: 20, color: '#9ca3af', lineHeight: 22 },

  /* Dropdown */
  dropdownList: {
    marginTop: 4,
    borderWidth: 1.5, borderColor: '#d1d5db',
    borderRadius: 14,
    backgroundColor: '#fff',
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000', shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 4 }, shadowRadius: 8,
  },
  dropdownItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  dropdownItemActivo:    { backgroundColor: '#f0fdf4' },
  dropdownItemTxt:       { flex: 1, fontSize: 15, color: '#374151' },
  dropdownItemTxtActivo: { color: '#166534', fontWeight: '600' },
  dropdownCheck:         { fontSize: 15, color: '#16a34a', fontWeight: 'bold' },

  /* Botón */
  btnLogin: {
    backgroundColor: '#1A6B35',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    elevation: 4,
    shadowColor: '#1A6B35',
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
  },
  btnLoginDis: { backgroundColor: '#9ca3af', elevation: 0, shadowOpacity: 0 },
  btnLoginTxt: { color: '#fff', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.3 },

  footer: {
    textAlign: 'center',
    color: 'rgba(255,255,255,0.3)',
    fontSize: 11,
    marginTop: 28,
    letterSpacing: 0.3,
  },
});
