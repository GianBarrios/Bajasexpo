import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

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

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: {
    // Usar el fetch nativo de React Native explícitamente
    fetch: (...args) => fetch(...args),
  },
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
  await supabase.auth.signOut();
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
