import React, { useState, useEffect, useRef } from 'react';
import {
  View, ActivityIndicator, BackHandler,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
import ProyectosScreen from './src/screens/ProyectosScreen';
import EliminacionScreen from './src/screens/EliminacionScreen';
import EliminacionFormScreen from './src/screens/EliminacionFormScreen';
import EscalamientosScreen from './src/screens/EscalamientosScreen';
import EscalamientoFormScreen from './src/screens/EscalamientoFormScreen';
import PrestamosScreen from './src/screens/PrestamosScreen';
import PrestamoFormScreen from './src/screens/PrestamoFormScreen';
import TrasladosScreen from './src/screens/TrasladosScreen';
import TrasladoFormScreen from './src/screens/TrasladoFormScreen';
import ActivacionesScreen from './src/screens/ActivacionesScreen';
import ActivacionFormScreen from './src/screens/ActivacionFormScreen';
import DiagnosticosScreen from './src/screens/DiagnosticosScreen';
import DiagnosticoFormScreen from './src/screens/DiagnosticoFormScreen';
import AvisoActualizacion from './src/components/AvisoActualizacion';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
// Se importa cada peso por separado para no incluir en la app los que no se usan
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';

// ── Pantalla de carga ─────────────────────────────────────────────────────────
function PantallaCarga() {
  return (
    <LinearGradient colors={['#0B1020', '#232A6B', '#4F46E5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color="#22D3EE" />
    </LinearGradient>
  );
}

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
  const [registroEditar, setRegistroEditar] = useState(null); // baja a editar
  const [entregaEditar,  setEntregaEditar]  = useState(null); // entrega a editar
  const [eliminacionEditar, setEliminacionEditar] = useState(null); // eliminación a editar
  const [escalamientoEditar, setEscalamientoEditar] = useState(null); // escalamiento a editar
  const [prestamoEditar, setPrestamoEditar] = useState(null); // préstamo a editar
  const [trasladoEditar, setTrasladoEditar] = useState(null); // traslado a editar
  const [activacionEditar, setActivacionEditar] = useState(null); // activación de Office a editar
  const [diagnosticoEditar, setDiagnosticoEditar] = useState(null); // diagnóstico a editar

  // Tipografía de la app (si falla la carga, se sigue con la fuente del sistema)
  const [fuentesListas, errorFuentes] = useFonts({
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
    JetBrainsMono_500Medium, JetBrainsMono_700Bold,
  });

  // Refs para que el BackHandler siempre lea el estado actual sin re-registrarse
  const drawerOpenRef = useRef(false);
  const showFormRef   = useRef(false);
  const screenRef     = useRef('home');
  useEffect(() => { drawerOpenRef.current = drawerOpen; }, [drawerOpen]);
  useEffect(() => { showFormRef.current   = showForm;   }, [showForm]);
  useEffect(() => { screenRef.current     = screen;     }, [screen]);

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
    const alCambiarSesion = async (event, session) => {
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
    };

    // Supabase avisa con la sesión bloqueada y espera a que esta función termine.
    // Si aquí dentro se le consulta algo, las dos partes se esperan para siempre y
    // toda la app se queda cargando (pasaba al renovarse la sesión, cada hora).
    // Por eso se atiende después de responderle.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setTimeout(() => alCambiarSesion(event, session), 0);
    });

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
        setEliminacionEditar(null);
        setEscalamientoEditar(null);
        setPrestamoEditar(null);
        setTrasladoEditar(null);
        setDiagnosticoEditar(null);
        setActivacionEditar(null);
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
  if (cargandoAuth || (!fuentesListas && !errorFuentes)) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <PantallaCarga />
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

    // ── Proyectos ──
    if (screen === 'proyectos') {
      return <ProyectosScreen onMenuPress={abrirMenu} perfil={perfil} />;
    }

    // ── Préstamo de Equipo ──
    if (screen === 'prestamo_equipo') {
      if (showForm) {
        return (
          <PrestamoFormScreen
            onVolver={() => { setShowForm(false); setPrestamoEditar(null); }}
            onMenuPress={abrirMenu}
            registroEditar={prestamoEditar}
            perfil={perfil}
          />
        );
      }
      return (
        <PrestamosScreen
          onMenuPress={abrirMenu}
          onNuevo={() => { setPrestamoEditar(null); setShowForm(true); }}
          onEditar={(r) => { setPrestamoEditar(r); setShowForm(true); }}
          perfil={perfil}
        />
      );
    }

    // ── Traslado de Activos ──
    if (screen === 'traslado_activos') {
      if (showForm) {
        return (
          <TrasladoFormScreen
            onVolver={() => { setShowForm(false); setTrasladoEditar(null); }}
            onMenuPress={abrirMenu}
            registroEditar={trasladoEditar}
            perfil={perfil}
          />
        );
      }
      return (
        <TrasladosScreen
          onMenuPress={abrirMenu}
          onNuevo={() => { setTrasladoEditar(null); setShowForm(true); }}
          onEditar={(r) => { setTrasladoEditar(r); setShowForm(true); }}
          perfil={perfil}
        />
      );
    }

    // ── Activación de Office ──
    if (screen === 'activacion_office') {
      if (showForm) {
        return (
          <ActivacionFormScreen
            onVolver={() => { setShowForm(false); setActivacionEditar(null); }}
            onMenuPress={abrirMenu}
            registroEditar={activacionEditar}
            perfil={perfil}
          />
        );
      }
      return (
        <ActivacionesScreen
          onMenuPress={abrirMenu}
          onNueva={() => { setActivacionEditar(null); setShowForm(true); }}
          onEditar={(r) => { setActivacionEditar(r); setShowForm(true); }}
          perfil={perfil}
        />
      );
    }

    // ── Diagnóstico Técnico ──
    if (screen === 'diagnostico_tecnico') {
      if (showForm) {
        return (
          <DiagnosticoFormScreen
            onVolver={() => { setShowForm(false); setDiagnosticoEditar(null); }}
            onMenuPress={abrirMenu}
            registroEditar={diagnosticoEditar}
            perfil={perfil}
          />
        );
      }
      return (
        <DiagnosticosScreen
          onMenuPress={abrirMenu}
          onNuevo={() => { setDiagnosticoEditar(null); setShowForm(true); }}
          onEditar={(r) => { setDiagnosticoEditar(r); setShowForm(true); }}
          perfil={perfil}
        />
      );
    }

    // ── Escalamientos ──
    if (screen === 'escalamientos') {
      if (showForm) {
        return (
          <EscalamientoFormScreen
            onVolver={() => { setShowForm(false); setEscalamientoEditar(null); }}
            onMenuPress={abrirMenu}
            registroEditar={escalamientoEditar}
            perfil={perfil}
          />
        );
      }
      return (
        <EscalamientosScreen
          onMenuPress={abrirMenu}
          onNuevo={() => { setEscalamientoEditar(null); setShowForm(true); }}
          onEditar={(r) => { setEscalamientoEditar(r); setShowForm(true); }}
          perfil={perfil}
        />
      );
    }

    // ── Eliminación de Información ──
    if (screen === 'eliminacion_info') {
      if (showForm) {
        return (
          <EliminacionFormScreen
            onVolver={() => { setShowForm(false); setEliminacionEditar(null); }}
            onMenuPress={abrirMenu}
            registroEditar={eliminacionEditar}
            perfil={perfil}
          />
        );
      }
      return (
        <EliminacionScreen
          onMenuPress={abrirMenu}
          onNueva={() => { setEliminacionEditar(null); setShowForm(true); }}
          onEditar={(r) => { setEliminacionEditar(r); setShowForm(true); }}
          perfil={perfil}
        />
      );
    }

    return null;
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        {renderScreen()}
        {/* Solo en Inicio: reiniciar en otra pantalla borraría un formulario a medio llenar */}
        <AvisoActualizacion visible={screen === 'home'} />
        <DrawerMenu
          open={drawerOpen}
          onClose={cerrarMenu}
          onNavigate={navegarA}
          screenActual={screen}
          perfil={perfil}
        />
      </View>
    </SafeAreaProvider>
  );
}
