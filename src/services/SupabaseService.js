import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL  = 'https://thamhlhyrnoydscvgmnd.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRoYW1obGh5cm5veWRzY3ZnbW5kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3NDg3NTYsImV4cCI6MjA5NTMyNDc1Nn0.MEQoaKOGnQng_h_Au5Tb8DY4mMGISTkczknV6yk8V9Y';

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

/** Login con email (o usuario@pahosa.app) y contraseña */
export async function login(usuarioOEmail, password) {
  const email = usuarioOEmail.includes('@')
    ? usuarioOEmail
    : `${usuarioOEmail}@pahosa.app`;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

/** Cerrar sesión */
export async function logout() {
  await supabase.auth.signOut();
}

/** Obtiene el perfil del usuario actual (nombre, rol, empresa) */
export async function obtenerPerfil() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();
  if (error) return null;
  return data;
}
