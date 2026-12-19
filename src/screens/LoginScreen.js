import React, { useState, useRef, useEffect } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView,
  Platform, Alert, StatusBar, ScrollView, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { login, supabase } from '../services/SupabaseService';
import { dominioDeArea } from '../utils/areas';
import { Text, TextInput } from '../components/AppText';
import { C, G, R } from '../theme';

/* ─── Áreas de atención: se leen del catálogo; estas se usan si no hay conexión ─── */
const AREAS_RESPALDO = ['PAHOSA', 'ALAMO'];

/* ─── Campo con ícono ─── */
function Campo({ icono, enfocado, children }) {
  return (
    <View style={[s.campo, enfocado && s.campoFoco]}>
      <Ionicons name={icono} size={18} color={enfocado ? C.primary : C.t4} style={{ marginRight: 10 }} />
      {children}
    </View>
  );
}

export default function LoginScreen() {
  const [usuario,  setUsuario]  = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [verPass,  setVerPass]  = useState(false);
  const [dominio,  setDominio]  = useState(dominioDeArea('PAHOSA'));
  const [areas,    setAreas]    = useState(AREAS_RESPALDO);
  const [foco,     setFoco]     = useState(null);
  const passRef = useRef(null);

  useEffect(() => {
    supabase.from('areas_atencion').select('nombre').order('nombre')
      .then(({ data }) => { if (data?.length) setAreas(data.map(a => a.nombre)); }, () => {});
  }, []);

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
    <LinearGradient colors={G.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <StatusBar barStyle="light-content" backgroundColor={C.headerBg} />
      <View style={s.orbe1} />
      <View style={s.orbe2} />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false} bounces={false}>

            {/* ── Marca ── */}
            <View style={s.marca}>
              <LinearGradient colors={G.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.marcaIco}>
                <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
              </LinearGradient>
              <Text style={s.titulo}>Soporte Técnico</Text>
              <Text style={s.sub}>Plataforma de gestión de activos de TI</Text>
            </View>

            {/* ── Tarjeta ── */}
            <View style={s.card}>
              <Text style={s.cardTitulo}>Iniciar sesión</Text>
              <Text style={s.cardSub}>Usa tus credenciales corporativas</Text>

              <Text style={s.label}>Área de atención</Text>
              <View style={s.segmento}>
                {areas.map(nombre => {
                  const valor  = dominioDeArea(nombre);
                  const activo = valor === dominio;
                  return (
                    <TouchableOpacity key={nombre} style={[s.segBtn, activo && s.segBtnActivo]}
                      onPress={() => setDominio(valor)} activeOpacity={0.8}>
                      <Text style={[s.segTxt, activo && s.segTxtActivo]} numberOfLines={1}>{nombre}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={s.label}>Usuario</Text>
              <Campo icono="person-outline" enfocado={foco === 'u'}>
                <TextInput
                  style={s.input}
                  placeholder="nombre de usuario"
                  placeholderTextColor={C.t4}
                  value={usuario}
                  onChangeText={setUsuario}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  onFocus={() => setFoco('u')}
                  onBlur={() => setFoco(null)}
                  onSubmitEditing={() => passRef.current?.focus()}
                  blurOnSubmit={false}
                />
                {!usuario.includes('@') && !!usuario && (
                  <Text style={s.dominio}>{dominio}</Text>
                )}
              </Campo>

              <Text style={s.label}>Contraseña</Text>
              <Campo icono="lock-closed-outline" enfocado={foco === 'p'}>
                <TextInput
                  ref={passRef}
                  style={s.input}
                  placeholder="••••••••"
                  placeholderTextColor={C.t4}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!verPass}
                  returnKeyType="done"
                  onFocus={() => setFoco('p')}
                  onBlur={() => setFoco(null)}
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity onPress={() => setVerPass(v => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Ionicons name={verPass ? 'eye-off-outline' : 'eye-outline'} size={19} color={C.t3} />
                </TouchableOpacity>
              </Campo>

              <TouchableOpacity onPress={handleLogin} disabled={cargando} activeOpacity={0.85} style={{ marginTop: 10 }}>
                <LinearGradient colors={cargando ? [C.disabled, C.disabled] : G.brand}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.btn}>
                  {cargando
                    ? <ActivityIndicator color="#fff" size="small" />
                    : (
                      <>
                        <Text style={s.btnTxt}>Ingresar</Text>
                        <Ionicons name="arrow-forward" size={18} color="#fff" />
                      </>
                    )}
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <View style={s.pie}>
              <Ionicons name="shield-checkmark-outline" size={13} color="rgba(255,255,255,0.45)" />
              <Text style={s.pieTxt}>Conexión segura · v2.0.0</Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

/* ─── Estilos ─── */
const s = StyleSheet.create({
  orbe1: {
    position: 'absolute', width: 320, height: 320, borderRadius: 160,
    backgroundColor: 'rgba(34,211,238,0.12)', top: -110, right: -120,
  },
  orbe2: {
    position: 'absolute', width: 260, height: 260, borderRadius: 130,
    backgroundColor: 'rgba(99,102,241,0.22)', bottom: -100, left: -110,
  },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 32 },

  marca:    { alignItems: 'center', marginBottom: 28 },
  marcaIco: {
    width: 76, height: 76, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
    shadowColor: '#22D3EE', shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 6 }, elevation: 10,
  },
  logo:   { width: 44, height: 44, tintColor: '#fff' },
  titulo: { fontSize: 28, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  sub:    { fontSize: 13, color: 'rgba(255,255,255,0.6)', marginTop: 6 },

  card: {
    backgroundColor: C.surface, borderRadius: 28, padding: 24,
    elevation: 20, shadowColor: '#000', shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 12 }, shadowRadius: 24,
  },
  cardTitulo: { fontSize: 22, fontWeight: '800', color: C.t1, letterSpacing: -0.3 },
  cardSub:    { fontSize: 13, color: C.t3, marginTop: 4, marginBottom: 20 },

  label: { fontSize: 12, fontWeight: '700', color: C.t2, marginBottom: 8, marginTop: 4 },

  segmento: {
    flexDirection: 'row', flexWrap: 'wrap', backgroundColor: C.bg, borderRadius: 14,
    padding: 4, marginBottom: 14, borderWidth: 1, borderColor: C.borderL,
  },
  segBtn:       { flexGrow: 1, flexBasis: '46%', paddingVertical: 10, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center' },
  segBtnActivo: {
    backgroundColor: C.surface,
    shadowColor: '#0F172A', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  segTxt:       { fontSize: 14, fontWeight: '600', color: C.t3 },
  segTxtActivo: { color: C.primary, fontWeight: '700' },

  campo: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: C.border, borderRadius: R.md,
    paddingHorizontal: 14, backgroundColor: C.surface2, marginBottom: 14,
  },
  campoFoco: { borderColor: C.primary, backgroundColor: C.surface },
  input: {
    flex: 1, paddingVertical: Platform.OS === 'ios' ? 14 : 11,
    fontSize: 15, color: C.t1,
  },
  dominio: { fontSize: 13, color: C.t3, fontWeight: '500' },

  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: R.lg, paddingVertical: 16,
  },
  btnTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },

  pie:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 24 },
  pieTxt: { color: 'rgba(255,255,255,0.45)', fontSize: 11.5 },
});
