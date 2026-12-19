/** ActualizacionService.js — búsqueda manual de actualizaciones (menú lateral). */
import { Alert } from 'react-native';
import * as Updates from 'expo-updates';

/** false en Expo Go y en desarrollo, donde expo-updates no funciona */
export const ACTUALIZACIONES_ACTIVAS = Updates.isEnabled && !__DEV__;

/** "18/12 23:02": fecha de la versión que se está ejecutando, para saber si ya se actualizó */
export function fechaDeEstaVersion() {
  const f = Updates.createdAt;
  if (!f) return '';
  const p = n => String(n).padStart(2, '0');
  return `${p(f.getDate())}/${p(f.getMonth() + 1)} ${p(f.getHours())}:${p(f.getMinutes())}`;
}

function ofrecerReinicio() {
  Alert.alert(
    'Actualización lista',
    'La app se reiniciará para aplicarla. Si tienes un formulario sin guardar, guárdalo primero.',
    [
      { text: 'Más tarde', style: 'cancel' },
      { text: 'Actualizar ahora', onPress: () => Updates.reloadAsync().catch(() =>
        Alert.alert('No se pudo actualizar', 'Cierra la app por completo y vuelve a abrirla.')) },
    ],
  );
}

/** Busca, descarga y ofrece aplicar. `yaDescargada`: hay una lista esperando reinicio. */
export async function buscarActualizacion(yaDescargada) {
  if (!ACTUALIZACIONES_ACTIVAS) {
    Alert.alert('No disponible', 'Las actualizaciones solo funcionan en la app instalada (APK).');
    return;
  }
  try {
    const res = await Updates.checkForUpdateAsync();
    if (res.isAvailable || res.isRollBackToEmbedded) await Updates.fetchUpdateAsync();
    else if (!yaDescargada) {
      Alert.alert('Todo al día', 'Ya tienes la última versión.');
      return;
    }
    ofrecerReinicio();
  } catch (e) {
    if (yaDescargada) { ofrecerReinicio(); return; }
    Alert.alert('No se pudo buscar', `Revisa tu conexión a internet e intenta de nuevo.\n\n${e.message}`);
  }
}
