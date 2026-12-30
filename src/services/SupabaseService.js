import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

export const SUPABASE_URL  = 'https://thamhlhyrnoydscvgmnd.supabase.co';
export const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRoYW1obGh5cm5veWRzY3ZnbW5kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3NDg3NTYsImV4cCI6MjA5NTMyNDc1Nn0.MEQoaKOGnQng_h_Au5Tb8DY4mMGISTkczknV6yk8V9Y';

const PERFIL_CACHE_KEY = '@bajasexpo_perfil_cache';

/**
 * Flag para distinguir un cierre de sesión intencional (el usuario tocó
 * "Cerrar sesión") de uno automático (Supabase no pudo refrescar el token
 * porque no había internet).  Solo se debe mostrar el login en el primer caso.
 */
let _cierreSesionIntencional = false;

export function cierreSesionFueIntencional() {
  const valor = _cierreSesionIntencional;
  _cierreSesionIntencional = false; // reset para la próxima vez
  return valor;
}

const LIMITE_MS = 20000;

/**
 * fetch con límite de espera para las lecturas y la renovación de la sesión:
 * si la conexión quedó muerta mientras el teléfono dormía, falla en vez de
 * cargar para siempre. Los guardados no se cortan, porque podrían haber llegado
 * al servidor y se duplicarían al reintentarlos.
 */
async function fetchConLimite(url, opciones = {}) {
  const metodo = (opciones.method || 'GET').toUpperCase();
  if (metodo !== 'GET' && metodo !== 'HEAD' && !String(url).includes('/auth/v1/token')) return fetch(url, opciones);

  const control = new AbortController();
  const cancelar = () => control.abort();
  if (opciones.signal?.aborted) cancelar();
  opciones.signal?.addEventListener('abort', cancelar);
  let vencido = false;
  const reloj = setTimeout(() => { vencido = true; cancelar(); }, LIMITE_MS);
  try {
    return await fetch(url, { ...opciones, signal: control.signal });
  } catch (e) {
    if (!vencido) throw e;
    const error = new Error('Network request failed: timeout');
    error.name = 'AbortError'; // para que Supabase no lo reintente varias veces
    throw error;
  } finally {
    clearTimeout(reloj);
    opciones.signal?.removeEventListener('abort', cancelar);
  }
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: {
    fetch: fetchConLimite,
  },
});

// La sesión solo se renueva con la app a la vista: en segundo plano Android
// detiene los relojes. Al volver se revisa de inmediato.
AppState.addEventListener('change', (estado) => {
  if (estado === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/** Login con email completo y contraseña */
export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

/** Cerrar sesión (intencional — el usuario tocó el botón) */
export async function logout() {
  _cierreSesionIntencional = true;   // marcar ANTES de llamar signOut
  await supabase.auth.signOut({ scope: 'local' }); // solo este teléfono: no cierra la web
  // Limpiar cache de perfil al cerrar sesión
  await AsyncStorage.removeItem(PERFIL_CACHE_KEY).catch(() => {});
}

/**
 * Obtiene el perfil del usuario actual.
 * - Si hay conexión: consulta Supabase y guarda en cache local.
 * - Si no hay conexión: retorna el perfil cacheado del último login exitoso.
 * - Timeout de 6 segundos para no bloquear el arranque de la app.
 */
export async function obtenerPerfil() {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return null;

  // Leer cache primero (disponible siempre, con o sin internet)
  let perfilCacheado = null;
  try {
    const raw = await AsyncStorage.getItem(PERFIL_CACHE_KEY);
    if (raw) perfilCacheado = JSON.parse(raw);
  } catch {}

  // Intentar obtener perfil actualizado con timeout de 6 segundos
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .abortSignal(controller.signal)
      .single();

    clearTimeout(timeoutId);

    if (!error && data) {
      // Guardar en cache para uso offline
      await AsyncStorage.setItem(PERFIL_CACHE_KEY, JSON.stringify(data)).catch(() => {});
      return data;
    }
  } catch (e) {
    // Sin red o timeout: usar cache
    console.log('[SupabaseService] Perfil desde cache (sin conexión)');
  }

  return perfilCacheado;
}
