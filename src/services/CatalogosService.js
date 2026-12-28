/**
 * CatalogosService.js — listados de Configuración (web) que alimentan los formularios.
 * Regla para todos los formatos:
 *   Empresa / compañía → empresas.nombre      N° de compañía → empresas.numero de esa misma empresa
 *   Ubicación / área donde labora → ubicaciones_finca      Localidad → areas_atencion
 */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './SupabaseService';
import { areasGuardadas, obtenerAreas } from './AreasService';
import { cargarUbicacionesFinca } from '../components/SelectorUbicacion';

const CACHE_EMPRESAS = '@bajasexpo_empresas';
const clave = t => String(t ?? '').trim().toUpperCase();

/** Opción del listado que corresponde a un texto, sin importar mayúsculas; '' si no está */
export const enListado = (opciones, texto) => (clave(texto) && opciones.find(o => clave(o) === clave(texto))) || '';

/** Números registrados con ese nombre de empresa (normalmente uno) */
export const numerosDeEmpresa = (empresas, nombre) =>
  clave(nombre) ? empresas.filter(e => clave(e.nombre) === clave(nombre)).map(e => e.numero) : [];

/** Número de la empresa, o '' si no está registrada o tiene más de uno */
export function numeroDeEmpresa(empresas, nombre) {
  const numeros = numerosDeEmpresa(empresas, nombre);
  return numeros.length === 1 ? numeros[0] : '';
}

/** Ficha de inventario con su empresa y localidad según los listados; vacías si no están en ellos */
export const fichaConListados = (ficha, { nombresEmpresas, areas }) => ({
  ...ficha,
  empresa:   nombresEmpresas.length ? enListado(nombresEmpresas, ficha.empresa) : ficha.empresa,
  localidad: areas.length ? enListado(areas, ficha.localidad) : ficha.localidad,
});

async function empresasGuardadas() {
  try { return JSON.parse(await AsyncStorage.getItem(CACHE_EMPRESAS)) || []; } catch { return []; }
}

/** Empresas [{numero,nombre}] del servidor, o las últimas guardadas si no hay red */
export async function obtenerEmpresas() {
  try {
    const { data, error } = await supabase.from('empresas').select('numero,nombre').order('nombre');
    if (error) throw error;
    // Una sesión vencida responde vacío sin error: no borra lo guardado
    if (!data?.length) return empresasGuardadas();
    AsyncStorage.setItem(CACHE_EMPRESAS, JSON.stringify(data)).catch(() => {});
    return data;
  } catch {
    return empresasGuardadas();
  }
}

const unicos = lista => [...new Set(lista.filter(Boolean))];

let ultimas = { empresas: [], nombresEmpresas: [], ubicaciones: [], areas: [] }; // para abrir otra pantalla ya con las listas

/** { empresas: [{numero,nombre}], nombresEmpresas, ubicaciones, areas }: primero lo guardado, luego lo del servidor */
export function useCatalogos() {
  const [listas, setListas] = useState(ultimas);
  useEffect(() => {
    let vivo = true;
    const poner = cambio => { ultimas = { ...ultimas, ...cambio }; if (vivo) setListas(ultimas); };
    const deEmpresas = e => { if (e.length) poner({ empresas: e, nombresEmpresas: unicos(e.map(x => x.nombre)) }); };
    const deAreas = a => { if (a.length) poner({ areas: unicos(a) }); };
    empresasGuardadas().then(deEmpresas).then(obtenerEmpresas).then(deEmpresas);
    areasGuardadas().then(deAreas).then(obtenerAreas).then(deAreas);
    cargarUbicacionesFinca().then(u => poner({ ubicaciones: unicos(u) }));
    return () => { vivo = false; };
  }, []);
  return listas;
}
