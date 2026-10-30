import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, ActivityIndicator, PanResponder, Text, TouchableOpacity, StyleSheet, BackHandler, AppState } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import DrawerMenu from './src/components/DrawerMenu';
import HomeScreen from './src/screens/HomeScreen';
import FormScreen from './src/screens/FormScreen';
import BuscarScreen from './src/screens/BuscarScreen';
import InventarioScreen from './src/screens/InventarioScreen';
import AireAcondicionadoScreen from './src/screens/AireAcondicionadoScreen';
import AntenasScreen from './src/screens/AntenasScreen';
import EntregaEquiposScreen from './src/screens/EntregaEquiposScreen';
import EntregaFormularioScreen from './src/screens/EntregaFormularioScreen';
import SalaReunionesScreen from './src/screens/SalaReunionesScreen';
import SalaMeetingScreen from './src/screens/SalaMeetingScreen';
import IncidenciasScreen from './src/screens/IncidenciasScreen';
import ReciclajeScreen from './src/screens/ReciclajeScreen';
import ControlDesechosScreen from './src/screens/ControlDesechosScreen';
import MantenimientosScreen from './src/screens/MantenimientosScreen';
import RequerimientoScreen  from './src/screens/RequerimientoScreen';
import ImpressorasScreen    from './src/screens/ImpressorasScreen';
import UpsScreen            from './src/screens/UpsScreen';
import ArticulosScreen      from './src/screens/ArticulosScreen';
import LoginScreen from './src/screens/LoginScreen';
import CambiarPasswordScreen from './src/screens/CambiarPasswordScreen';
import { supabase, obtenerPerfil, cierreSesionFueIntencional } from './src/services/SupabaseService';

// ── Pantalla genérica "Próximamente" ──────────────────────────────────────────
function PantallaProxima({ onMenuPress, titulo, emoji, color }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F5F7F5' }} edges={['top','bottom']}>
      <View style={{ backgroundColor: '#0d2818', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 }}>
        <TouchableOpacity onPress={onMenuPress} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 18 }}>☰</Text>
        </TouchableOpacity>
        <Text style={{ flex: 1, color: '#fff', fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginHorizontal: 8 }} numberOfLines={1}>{titulo.replace('\n', ' ')}</Text>
        <View style={{ width: 36 }} />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 }}>
        <View style={{ width: 90, height: 90, borderRadius: 26, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 24, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 3 }, shadowRadius: 8 }}>
          <Text style={{ fontSize: 44 }}>{emoji}</Text>
        </View>
        <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a2a1a', textAlign: 'center', marginBottom: 10 }}>{titulo}</Text>
        <View style={{ backgroundColor: color + '20', borderRadius: 20, paddingHorizontal: 18, paddingVertical: 8, borderWidth: 1, borderColor: color + '40' }}>
          <Text style={{ fontSize: 13, color, fontWeight: '700' }}>🚧  Próximamente</Text>
        </View>
        <Text style={{ fontSize: 13, color: '#9E9E9E', textAlign: 'center', marginTop: 18, lineHeight: 20 }}>
          Esta sección está en desarrollo.{'\n'}Estará disponible pronto.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const INACTIVIDAD_MS = 10 * 60 * 1000; // 10 minutos (igual que la versión web)
const ADVERTENCIA_MS = 30 * 1000;      // avisar 30 s antes

/** Detecta si un error de auth parece ser por falta de red (no debe sacar al usuario) */
function pareceErrorDeRed(e) {
  const msg = (e?.message || '').toLowerCase();
  return (
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('timeout') ||
    msg.includes('connection') ||
    msg.includes('offline')
  );
}

export default function App() {
  const [session,        setSession]        = useState(null);
  const [perfil,         setPerfil]         = useState(null);
  const [cargandoAuth,   setCargandoAuth]   = useState(true);
  const [screen,         setScreen]         = useState('home'); // pantalla inicial = home
  const [drawerOpen,     setDrawerOpen]     = useState(false);
  const [showForm,       setShowForm]       = useState(false);
  const [advertencia,    setAdvertencia]    = useState(false);
  const [segundos,       setSegundos]       = useState(30);
  const [registroEditar, setRegistroEditar] = useState(null); // baja a editar
  const [entregaEditar,  setEntregaEditar]  = useState(null); // entrega a editar

  const timerCuenta     = useRef(null);
  const ultimaActividad = useRef(Date.now());

  // Refs para que el BackHandler siempre lea el estado actual sin re-registrarse
  const drawerOpenRef = useRef(false);
  const showFormRef   = useRef(false);
  const screenRef     = useRef('home');
  useEffect(() => { drawerOpenRef.current = drawerOpen; }, [drawerOpen]);
  useEffect(() => { showFormRef.current   = showForm;   }, [showForm]);
  useEffect(() => { screenRef.current     = screen;     }, [screen]);

  const cerrarPorInactividad = useCallback(async () => {
    clearInterval(timerCuenta.current);
    setAdvertencia(false);
    await supabase.auth.signOut();
  }, []);

  const marcarActividad = useCallback(() => {
    ultimaActividad.current = Date.now();
  }, []);

  const verificarInactividad = useCallback(() => {
    const restante = INACTIVIDAD_MS - (Date.now() - ultimaActividad.current);
    if (restante <= 0) { cerrarPorInactividad(); return; }
    if (restante <= ADVERTENCIA_MS) {
      setAdvertencia(true);
      setSegundos(Math.max(1, Math.ceil(restante / 1000)));
    } else {
      setAdvertencia(false);
    }
  }, [cerrarPorInactividad]);

  // Iniciar/detener el chequeo de inactividad cuando cambia la sesión.
  // Se mide con marcas de tiempo (Date.now) en vez de un solo setTimeout
  // largo: el sistema operativo pausa los timers de JS cuando la app pasa a
  // segundo plano (pantalla bloqueada, se cambia a otra app), así que ese
  // setTimeout podía no disparar nunca al volver. Un intervalo corto que
  // recalcula el tiempo transcurrido real se autocorrige apenas la app
  // vuelve a primer plano (ver listener de AppState más abajo).
  useEffect(() => {
    if (!session) {
      clearInterval(timerCuenta.current);
      setAdvertencia(false);
      return;
    }
    marcarActividad();
    verificarInactividad();
    timerCuenta.current = setInterval(verificarInactividad, 1000);

    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') verificarInactividad();
    });

    return () => {
      clearInterval(timerCuenta.current);
      sub.remove();
    };
    // Se usa session?.user?.id (no `session`) porque Supabase crea un objeto
    // `session` nuevo cada vez que refresca el token en segundo plano (algo
    // automático, sin que el usuario toque nada). Si este efecto dependiera
    // de `session`, cada refresco de token volvía a llamar marcarActividad()
    // y reiniciaba el contador de inactividad para siempre, por lo que la
    // sesión nunca se cerraba por inactividad.
  }, [session?.user?.id, marcarActividad, verificarInactividad]);

  // PanResponder: detecta cualquier toque y reinicia el timer (sin consumir el toque)
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => { return false; },
      onMoveShouldSetPanResponderCapture:  () => { return false; },
    })
  ).current;

  useEffect(() => {
    // Timeout de seguridad: si tras 10 segundos el auth no resuelve,
    // forzar la pantalla de login para no quedar atascado en el spinner.
    const safetyTimeout = setTimeout(() => {
      console.warn('[App] Auth timeout, forzando pantalla de login');
      setCargandoAuth(false);
    }, 10000);

    // Sesión inicial — siempre llama a setCargandoAuth(false) aunque falle
    supabase.auth.getSession()
      .then(async ({ data: { session } }) => {
        setSession(session);
        if (session) {
          // obtenerPerfil tiene su propio timeout y cache, no puede colgar
          const p = await obtenerPerfil().catch(() => null);
          setPerfil(p);
        }
      })
      .catch((e) => {
        console.warn('[App] Error al obtener sesión:', e.message);
      })
      .finally(() => {
        clearTimeout(safetyTimeout);
        setCargandoAuth(false);
      });

    // Escuchar cambios de auth (login / logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_OUT' && !cierreSesionFueIntencional()) {
          // Supabase disparó SIGNED_OUT automáticamente sin que el usuario
          // tocara "Cerrar sesión". Puede ser por falta de red (no debe
          // sacarlo) o porque el token realmente venció y ya no se pudo
          // refrescar (si hay red, sí hay que reflejarlo — si no, el
          // usuario sigue "adentro" con una sesión muerta sin poder
          // guardar nada, y sin enterarse).
          try {
            const { data, error } = await supabase.auth.refreshSession();
            if (data?.session) {
              setSession(data.session);
              return;
            }
            if (error && pareceErrorDeRed(error)) {
              console.log('[App] SIGNED_OUT automático ignorado (sin conexión)');
              return;
            }
          } catch (e) {
            if (pareceErrorDeRed(e)) {
              console.log('[App] SIGNED_OUT automático ignorado (sin conexión)');
              return;
            }
          }
          // Sesión realmente vencida (con red, no se pudo refrescar):
          // se refleja más abajo (session llega null) para pedir reautenticación.
        }

        setSession(session);
        if (session) {
          const p = await obtenerPerfil().catch(() => null);
          setPerfil(p);
        } else {
          setPerfil(null);
          setScreen('home');
          setShowForm(false);
        }
      }
    );

    return () => {
      clearTimeout(safetyTimeout);
      subscription.unsubscribe();
    };
  }, []);

  // ── Botón físico Atrás (Android) ──
  // Se registra una sola vez; lee el estado actual por refs para evitar gaps
  // entre re-registros que dejaban el drawer congelado al presionar 2 veces rápido.
  useEffect(() => {
    const onBackPress = () => {
      if (drawerOpenRef.current) {
        setDrawerOpen(false);
        return true;
      }
      if (showFormRef.current) {
        setShowForm(false);
        setRegistroEditar(null);
        setEntregaEditar(null);
        return true;
      }
      if (screenRef.current !== 'home') {
        setScreen('home');
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, []); // sin dependencias — se registra una sola vez

  const abrirMenu  = () => setDrawerOpen(true);
  const cerrarMenu = () => setDrawerOpen(false);

  const navegarA = (destino) => {
    setScreen(destino);
    setShowForm(false);
    setDrawerOpen(false);
  };

  const abrirNuevaBaja = () => {
    setRegistroEditar(null);
    setScreen('bajas');
    setShowForm(true);
    setDrawerOpen(false);
  };

  const abrirEditarBaja = (registro) => {
    setRegistroEditar(registro);
    setScreen('bajas');
    setShowForm(true);
    setDrawerOpen(false);
  };

  const abrirEditarEntrega = (item) => {
    setEntregaEditar(item);
    setScreen('entrega_equipo');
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
    // ── Home ──
    if (screen === 'home') {
      return (
        <HomeScreen
          onMenuPress={abrirMenu}
          onNavigate={navegarA}
          perfil={perfil}
        />
      );
    }

    // ── Formatos: Bajas ──
    if (screen === 'bajas') {
      if (showForm) {
        return (
          <FormScreen
            onVolver={() => { setShowForm(false); setRegistroEditar(null); }}
            onMenuPress={abrirMenu}
            registroEditar={registroEditar}
          />
        );
      }
      return (
        <BuscarScreen
          onMenuPress={abrirMenu}
          onNuevo={abrirNuevaBaja}
          onEditar={abrirEditarBaja}
        />
      );
    }

    // ── Inventario: Cómputo ──
    if (screen === 'inventario_computo') return <InventarioScreen onMenuPress={abrirMenu} />;

    // ── Inventario: Aire Acondicionado ──
    if (screen === 'inventario_ac') return <AireAcondicionadoScreen onMenuPress={abrirMenu} />;

    // ── Inventario: Antenas ──
    if (screen === 'inventario_antenas')  return <AntenasScreen onMenuPress={abrirMenu} />;

    // ── Inventario: Impresoras ──
    if (screen === 'inventario_impresoras') return <ImpressorasScreen onMenuPress={abrirMenu} />;
    if (screen === 'inventario_ups')        return <UpsScreen         onMenuPress={abrirMenu} />;

    // ── Entrega de Equipos ──
    if (screen === 'entrega_equipo') {
      if (showForm) {
        return (
          <EntregaFormularioScreen
            onVolver={() => { setShowForm(false); setEntregaEditar(null); }}
            onMenuPress={abrirMenu}
            entregaEditar={entregaEditar}
          />
        );
      }
      return (
        <EntregaEquiposScreen
          onMenuPress={abrirMenu}
          onNueva={() => { setEntregaEditar(null); setShowForm(true); }}
          onEditar={abrirEditarEntrega}
        />
      );
    }

    // ── Reciclaje ──
    if (screen === 'reciclaje') {
      return <ReciclajeScreen onMenuPress={abrirMenu} />;
    }

    // ── Control de Desechos Ordinarios ──
    if (screen === 'control_desechos') {
      return <ControlDesechosScreen onMenuPress={abrirMenu} />;
    }

    // ── Limpieza de Biométricos ──
    if (screen === 'limpieza_gabinetes') {
      return <SalaReunionesScreen onMenuPress={abrirMenu} />;
    }

    // ── Sala de Reuniones ──
    if (screen === 'sala_reuniones') {
      return <SalaMeetingScreen onMenuPress={abrirMenu} />;
    }

    // ── Incidencias ──
    if (screen === 'incidencias') {
      return <IncidenciasScreen onMenuPress={abrirMenu} />;
    }

    // ── Mantenimientos ──
    if (screen === 'mantenimientos') {
      return <MantenimientosScreen onMenuPress={abrirMenu} />;
    }

    // ── Requerimiento ──
    if (screen === 'requerimiento') {
      return <RequerimientoScreen onMenuPress={abrirMenu} />;
    }

    // ── Artículos ──
    if (screen === 'articulos') {
      return <ArticulosScreen onMenuPress={abrirMenu} />;
    }

    // ── Pantallas en desarrollo ──
    const PROXIMAS = {
      eliminacion_info: { titulo: 'Eliminación de Información', emoji: '🗑️', color: '#43A047' },
    };
    if (PROXIMAS[screen]) {
      const cfg = PROXIMAS[screen];
      return <PantallaProxima onMenuPress={abrirMenu} titulo={cfg.titulo} emoji={cfg.emoji} color={cfg.color} />;
    }

    return null;
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {/* View exterior detecta toques y marca actividad sin consumirlos */}
      <View
        style={{ flex: 1 }}
        onTouchStart={marcarActividad}
        onTouchMove={marcarActividad}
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
              <TouchableOpacity style={estilos.bannerBtn} onPress={() => { marcarActividad(); setAdvertencia(false); }}>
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
