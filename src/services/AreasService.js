/**
 * AreasService.js — catálogo de áreas de atención (tabla `areas_atencion`, se edita en la web).
 * Se pide directo a la API pública, sin pasar por la sesión: la pantalla de inicio la necesita
 * aunque haya una sesión vencida guardada en el teléfono.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SUPABASE_ANON, SUPABASE_URL } from './SupabaseService';

const CACHE = '@bajasexpo_areas_atencion';
// Solo para un teléfono que nunca ha podido leer el catálogo
const RESPALDO = ['ALAMO', 'PAHOSA', 'PAPSA', 'SANTA ROSA'];
const ESPERAS = [2000, 5000, 15000]; // reintentos

export async function areasGuardadas() {
  try { return JSON.parse(await AsyncStorage.getItem(CACHE)) || []; } catch { return []; }
}

/** Áreas del servidor, o null si no se pudieron leer */
async function leerAreas() {
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), 8000);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/areas_atencion?select=nombre&order=nombre`, {
      headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${SUPABASE_ANON}` }, signal: control.signal,
    });
    if (!res.ok) return null;
    const areas = (await res.json()).map(a => a.nombre).filter(Boolean);
    if (!areas.length) return null;
    AsyncStorage.setItem(CACHE, JSON.stringify(areas)).catch(() => {});
    return areas;
  } catch {
    return null;
  } finally {
    clearTimeout(limite);
  }
}

/** Áreas del servidor, o la última lista guardada si no hay red */
export async function obtenerAreas() {
  return (await leerAreas()) || areasGuardadas();
}

/** { areas, actualizada, cargando, recargar }: reintenta sola si falla la conexión */
export function useAreas() {
  const [areas,       setAreas]       = useState(RESPALDO);
  const [actualizada, setActualizada] = useState(false);
  const [cargando,    setCargando]    = useState(true);
  const lista = useRef(false), enCurso = useRef(false), montado = useRef(true);

  const recargar = useCallback(async () => {
    if (enCurso.current) return;
    enCurso.current = true;
    setCargando(true);
    const nuevas = await leerAreas();
    enCurso.current = false;
    if (!montado.current) return;
    if (nuevas) { lista.current = true; setAreas(nuevas); setActualizada(true); }
    setCargando(false);
  }, []);

  useEffect(() => {
    montado.current = true;
    areasGuardadas().then(g => { if (montado.current && g.length && !lista.current) setAreas(g); });
    recargar();
    const relojes = ESPERAS.map(ms => setTimeout(() => { if (!lista.current) recargar(); }, ms));
    return () => { montado.current = false; relojes.forEach(clearTimeout); };
  }, [recargar]);

  return { areas, actualizada, cargando, recargar };
}
