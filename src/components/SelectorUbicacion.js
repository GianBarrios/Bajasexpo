/**
 * SelectorUbicacion — elige la ubicación desde el catálogo "Ubicaciones de finca"
 * (tabla ubicaciones_finca), igual que la versión web.
 *
 * - El catálogo se guarda en cache local para poder usarse sin internet.
 * - Si el registro ya tiene una ubicación que no está en el catálogo (dato antiguo
 *   escrito a mano), se muestra tal cual hasta que el usuario elija otra.
 */
import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/SupabaseService';
import SelectorLista from './SelectorLista';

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

export default function SelectorUbicacion({ label = 'Ubicación', value, onChange }) {
  const [opciones, setOpciones] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vivo = true;
    cargarUbicacionesFinca().then(l => { if (vivo) { setOpciones(l); setCargando(false); } });
    return () => { vivo = false; };
  }, []);

  const val = (value || '').toUpperCase();
  const fueraDeCatalogo = !cargando && !!val && !opciones.includes(val);

  return (
    <SelectorLista
      label={label}
      value={val}
      onChange={onChange}
      opciones={opciones}
      placeholder="Seleccionar ubicación"
      cargando={cargando}
      permitirQuitar
      aviso={fueraDeCatalogo ? 'Esta ubicación no está en el catálogo. Elige una de la lista para actualizarla.' : undefined}
      vacioTexto="No hay ubicaciones en el catálogo. Un supervisor puede agregarlas en la web (Configuración)."
    />
  );
}
