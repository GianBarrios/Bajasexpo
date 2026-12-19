/**
 * OfflineService.js
 * Maneja la cola de registros guardados sin conexión.
 * Usa AsyncStorage para persistir los datos entre cierres de app.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const QUEUE_KEY = '@bajasexpo_offline_queue';

/** Agrega un registro a la cola offline. Retorna el localId generado. */
export async function agregarAColaOffline(item) {
  const cola = await obtenerColaOffline();
  const localId = Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
  cola.push({
    ...item,
    localId,
    guardadoEn: new Date().toISOString(),
  });
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(cola));
  return localId;
}

/** Obtiene todos los registros pendientes de sincronizar */
export async function obtenerColaOffline() {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Elimina un registro de la cola por su localId */
export async function eliminarDeColaOffline(localId) {
  const cola = await obtenerColaOffline();
  await AsyncStorage.setItem(
    QUEUE_KEY,
    JSON.stringify(cola.filter(i => i.localId !== localId))
  );
}

/** Retorna la cantidad de registros pendientes (de todos los módulos) */
export async function contarPendientes() {
  const cola = await obtenerColaOffline();
  return cola.length;
}

/**
 * La cola es compartida por varios módulos (bajas, inventario, A/C, antenas,
 * reciclaje, control de desechos). Cada módulo marca sus items con `tipo`.
 * Las bajas se guardan con tipo 'baja'; los items sin `tipo` son bajas
 * guardadas por versiones anteriores de la app, antes de existir el campo.
 */
export function esItemBaja(item) {
  return !item?.tipo || item.tipo === 'baja';
}

/** Obtiene solo las bajas pendientes de sincronizar */
export async function obtenerBajasOffline() {
  const cola = await obtenerColaOffline();
  return cola.filter(esItemBaja);
}

/** Retorna la cantidad de bajas pendientes de sincronizar */
export async function contarBajasPendientes() {
  const bajas = await obtenerBajasOffline();
  return bajas.length;
}

/** Convierte un item de la cola al formato de registro compatible con el resto de la app */
export function queueItemToRegistro(item) {
  return {
    id:            `offline_${item.localId}`,
    fechaCreacion: item.guardadoEn,
    tecnicoId:     item.userId,
    diagnostico:   item.diagnostico   || {},
    bajas:         { ...(item.bajas || {}), estado: item.bajas?.estado || 'Pendiente de firmar' },
    fotos:         item.fotos         || {},
    archivos:      item.archivos      || {},
    _offline:      true,  // flag para mostrar indicador en la UI
  };
}
