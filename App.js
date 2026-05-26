import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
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

export default function App() {
  const [session,      setSession]      = useState(null);
  const [perfil,       setPerfil]       = useState(null);
  const [cargandoAuth, setCargandoAuth] = useState(true);
  const [screen,       setScreen]       = useState('bajas');
  const [drawerOpen,   setDrawerOpen]   = useState(false);
  const [showForm,     setShowForm]     = useState(false);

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
      {renderScreen()}
      <DrawerMenu
        open={drawerOpen}
        onClose={cerrarMenu}
        onNavigate={navegarA}
        screenActual={screen}
        perfil={perfil}
      />
    </SafeAreaProvider>
  );
}
