/**
 * borrador.js — Utilidades de borrador local (AsyncStorage)
 *
 * Uso:
 *   import { cargarBorrador, guardarBorrador, borrarBorrador } from '../utils/borrador';
 *
 * Claves por módulo:
 *   'draft_sala_meeting'       → SalaMeetingScreen  (Sala de Reuniones)
 *   'draft_limpieza'           → SalaReunionesScreen (Limpieza Biométricos)
 *   'draft_mantenimiento'      → MantenimientosScreen (form nuevo)
 *   'draft_incidencia_energia' → IncidenciasScreen (form nuevo)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Lee el borrador guardado. Devuelve el objeto o null si no existe. */
export async function cargarBorrador(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Guarda el estado actual como borrador. */
export async function guardarBorrador(key, data) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

/** Elimina el borrador (después de un envío exitoso o al descartar). */
export async function borrarBorrador(key) {
  try {
    await AsyncStorage.removeItem(key);
  } catch {}
}
