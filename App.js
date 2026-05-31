import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, ActivityIndicator, PanResponder, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import DrawerMenu from './src/components/DrawerMenu';
import FormScreen from './src/screens/FormScreen';
import BuscarScreen from './src/screens/BuscarScreen';
import AltasScreen from './src/screens/AltasScreen';
import InventarioScreen from './src/screens/InventarioScreen';
import LoginScreen from './src/screens/LoginScreen';
import CambiarPasswordScreen from './src/screens/CambiarPasswordScreen';
import { supabase, obtenerPerfil } from './src/services/SupabaseService';

const INACTIVIDAD_MS = 5 * 60 * 1000; // 5 minutos
const ADVERTENCIA_MS = 30 * 1000;     // avisar 30 s antes

export default function App() {
  const [session,      setSession]      = useState(null);
  const [perfil,       setPerfil]       = useState(null);
  const [cargandoAuth, setCargandoAuth] = useState(true);
  const [screen,       setScreen]       = useState('bajas');
  const [drawerOpen,   setDrawerOpen]   = useState(false);
  const [showForm,     setShowForm]     = useState(false);
  const [advertencia,  setAdvertencia]  = useState(false);
  const [segundos,     setSegundos]     = useState(30);

  const timerPrincipal = useRef(null);
  const timerAviso     = useRef(null);
  const timerCuenta    = useRef(null);

  const cerrarPorInactividad = useCallback(async () => {
    clearTimeout(timerPrincipal.current);
    clearTimeout(timerAviso.current);
    clearInterval(timerCuenta.current);
    setAdvertencia(false);
    await supabase.auth.signOut();
  }, []);

  const reiniciarTimer = useCallback(() => {
    if (!session) return; // solo cuando hay sesión activa
    clearTimeout(timerPrincipal.current);
    clearTimeout(timerAviso.current);
    clearInterval(timerCuenta.current);
    setAdvertencia(false);
    setSegundos(30);

    timerAviso.current = setTimeout(() => {
      setAdvertencia(true);
      setSegundos(30);
      let s = 30;
      timerCuenta.current = setInterval(() => {
        s -= 1;
        setSegundos(s);
        if (s <= 0) clearInterval(timerCuenta.current);
      }, 1000);
    }, INACTIVIDAD_MS - ADVERTENCIA_MS);

    timerPrincipal.current = setTimeout(cerrarPorInactividad, INACTIVIDAD_MS);
  }, [session, cerrarPorInactividad]);

  // Iniciar/detener timer cuando cambia la sesión
  useEffect(() => {
    if (session) {
      reiniciarTimer();
    } else {
      clearTimeout(timerPrincipal.current);
      clearTimeout(timerAviso.current);
      clearInterval(timerCuenta.current);
      setAdvertencia(false);
    }
    return () => {
      clearTimeout(timerPrincipal.current);
      clearTimeout(timerAviso.current);
      clearInterval(timerCuenta.current);
    };
  }, [session]); // eslint-disable-line

  // PanResponder: detecta cualquier toque y reinicia el timer (sin consumir el toque)
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => { return false; },
      onMoveShouldSetPanResponderCapture:  () => { return false; },
    })
  ).current;

  useEffect(() => {
    // Sesión inicial
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      if (session) {
        const p = await obtenerPerfil();
        setPerfil(p);
      }
      setCargandoAuth(false);
    });

    // Escuchar cambios de auth (login / logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        if (session) {
          const p = await obtenerPerfil();
          setPerfil(p);
        } else {
          setPerfil(null);
          setScreen('bajas');
          setShowForm(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const abrirMenu  = () => setDrawerOpen(true);
  const cerrarMenu = () => setDrawerOpen(false);

  const navegarA = (destino) => {
    setScreen(destino);
    setShowForm(false);
    setDrawerOpen(false);
  };

  const abrirNuevaBaja = () => {
    setScreen('bajas');
    setShowForm(true);
    setDrawerOpen(false);
  };

  // ── Cargando sesión inicial ──
  if (cargandoAuth) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1B5E20' }}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
      </SafeAreaProvider>
    );
  }

  // ── Sin sesión → pantalla de login ──
  if (!session) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <LoginScreen />
      </SafeAreaProvider>
    );
  }

  // ── Contraseña temporal → forzar cambio antes de entrar ──
  if (perfil?.must_change_password) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <CambiarPasswordScreen
          nombre={perfil?.nombre}
          onCambiado={() => {
            // Recargar el perfil para que must_change_password sea false
            obtenerPerfil().then(p => setPerfil(p));
          }}
        />
      </SafeAreaProvider>
    );
  }

  // ── Con sesión → app principal ──
  const renderScreen = () => {
    if (screen === 'bajas') {
      if (showForm) {
        return (
          <FormScreen
            onVolver={() => setShowForm(false)}
            onMenuPress={abrirMenu}
          />
        );
      }
      return (
        <BuscarScreen
          onMenuPress={abrirMenu}
          onNuevo={abrirNuevaBaja}
        />
      );
    }
    if (screen === 'altas')      return <AltasScreen      onMenuPress={abrirMenu} />;
    if (screen === 'inventario') return <InventarioScreen onMenuPress={abrirMenu} />;
    return null;
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {/* View exterior detecta toques y reinicia el timer sin consumirlos */}
      <View
        style={{ flex: 1 }}
        onTouchStart={reiniciarTimer}
        onTouchMove={reiniciarTimer}
      >
        {renderScreen()}
        <DrawerMenu
          open={drawerOpen}
          onClose={cerrarMenu}
          onNavigate={navegarA}
          screenActual={screen}
          perfil={perfil}
        />

        {/* Banner de advertencia de inactividad */}
        {advertencia && (
          <View style={estilos.bannerWrap} pointerEvents="box-none">
            <View style={estilos.banner}>
              <Text style={estilos.bannerTxt}>
                ⚠ Sesión cerrará en <Text style={estilos.bannerSeg}>{segundos}s</Text> por inactividad
              </Text>
              <TouchableOpacity style={estilos.bannerBtn} onPress={reiniciarTimer}>
                <Text style={estilos.bannerBtnTxt}>Seguir conectado</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </SafeAreaProvider>
  );
}

const estilos = StyleSheet.create({
  bannerWrap: {
    position: 'absolute', bottom: 24, left: 16, right: 16,
    alignItems: 'center',
  },
  banner: {
    backgroundColor: '#78350f',
    borderWidth: 1,
    borderColor: '#d97706',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 8,
  },
  bannerTxt:    { color: '#fef3c7', fontSize: 13, flex: 1 },
  bannerSeg:    { fontWeight: 'bold', color: '#fde68a' },
  bannerBtn:    { backgroundColor: '#d97706', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  bannerBtnTxt: { color: '#1c1917', fontWeight: 'bold', fontSize: 12 },
});
