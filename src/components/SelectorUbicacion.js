/**
 * SelectorUbicacion.js — lee el listado "Ubicaciones de finca" (tabla ubicaciones_finca) y lo
 * guarda en el teléfono para usarlo sin internet. El campo que lo muestra es CampoListado.js.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/SupabaseService';

const CACHE_KEY = '@bajasexpo_ubicaciones_finca';

/** Carga el catálogo de ubicaciones (Supabase, o cache local si no hay red). */
export async function cargarUbicacionesFinca() {
  try {
    const { data, error } = await supabase
      .from('ubicaciones_finca')
      .select('nombre')
      .order('nombre');
    if (error) throw error;
    const lista = (data || []).map(u => (u.nombre || '').toUpperCase()).filter(Boolean);
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(lista)).catch(() => {});
    return lista;
  } catch {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
}
