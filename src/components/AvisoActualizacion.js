/**
 * AvisoActualizacion — avisa que hay una versión nueva (EAS Update) ya descargada
 * y permite aplicarla al momento.
 *
 * - expo-updates ya busca al abrir la app; aquí se busca también al volver a ella.
 * - La descarga es silenciosa: el aviso solo sale cuando reiniciar es inmediato.
 * - `visible` lo controla App.js: solo en Inicio, porque reiniciar borra lo que
 *   esté a medio llenar en un formulario.
 * - "Más tarde" lo oculta; la actualización se aplica sola al volver a abrir la app.
 * - En Expo Go y en desarrollo expo-updates está desactivado: no muestra nada.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, AppState } from 'react-native';
import * as Updates from 'expo-updates';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import { C, G, R, SH } from '../theme';
import { ACTUALIZACIONES_ACTIVAS as ACTIVO } from '../services/ActualizacionService';

const INTERVALO_MS = 60 * 1000; // no buscar más de una vez por minuto

export default function AvisoActualizacion({ visible }) {
  const insets = useSafeAreaInsets();
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const [pospuesta,   setPospuesta]   = useState(null);
  const [reiniciando, setReiniciando] = useState(false);
  const ultimaBusqueda = useRef(Date.now()); // al abrir ya busca expo-updates

  useEffect(() => {
    if (!ACTIVO) return undefined;
    const sub = AppState.addEventListener('change', async (estado) => {
      if (estado !== 'active' || Date.now() - ultimaBusqueda.current < INTERVALO_MS) return;
      ultimaBusqueda.current = Date.now();
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable || res.isRollBackToEmbedded) await Updates.fetchUpdateAsync();
      } catch (e) {
        // Sin conexión u otro fallo: se reintenta más adelante
        console.log('[Actualización] No se pudo buscar:', e.message);
      }
    });
    return () => sub.remove();
  }, []);

  // Identifica la descarga, para volver a avisar si después llega otra más nueva
  const idDescarga = downloadedUpdate?.updateId || String(downloadedUpdate?.createdAt || 'pendiente');

  if (!ACTIVO || !visible || !isUpdatePending || pospuesta === idDescarga) return null;

  async function aplicar() {
    setReiniciando(true);
    try {
      await Updates.reloadAsync();
    } catch {
      setReiniciando(false);
      Alert.alert('No se pudo actualizar', 'Cierra la app por completo y vuelve a abrirla para aplicar la actualización.');
    }
  }

  return (
    <View style={[s.wrap, { bottom: insets.bottom + 16 }]}>
      <View style={s.fila}>
        <LinearGradient colors={G.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.ico}>
          <Ionicons name="cloud-download-outline" size={20} color="#fff" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={s.titulo}>Actualización disponible</Text>
          <Text style={s.sub}>Ya está descargada. La app se reiniciará en unos segundos.</Text>
        </View>
      </View>
      <View style={s.botones}>
        <TouchableOpacity style={s.btnTarde} onPress={() => setPospuesta(idDescarga)} disabled={reiniciando} activeOpacity={0.8}>
          <Text style={s.btnTardeTxt}>Más tarde</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.btnAplicar} onPress={aplicar} disabled={reiniciando} activeOpacity={0.85}>
          {reiniciando
            ? <ActivityIndicator size="small" color="#fff" />
            : <Text style={s.btnAplicarTxt}>Actualizar ahora</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    position: 'absolute', left: 16, right: 16,
    backgroundColor: C.headerBg, borderRadius: R.xl, padding: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    ...SH.modal,
  },
  fila:   { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ico:    { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  titulo: { color: '#fff', fontSize: 15, fontWeight: '800' },
  sub:    { color: 'rgba(255,255,255,0.65)', fontSize: 12, lineHeight: 17, marginTop: 2 },
  botones: { flexDirection: 'row', gap: 10, marginTop: 14 },
  btnTarde: {
    flex: 1, minHeight: 44, borderRadius: R.md, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  btnTardeTxt: { color: 'rgba(255,255,255,0.85)', fontSize: 13.5, fontWeight: '600' },
  btnAplicar: {
    flex: 1.4, minHeight: 44, borderRadius: R.md, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.primary,
  },
  btnAplicarTxt: { color: '#fff', fontSize: 13.5, fontWeight: '700' },
});
