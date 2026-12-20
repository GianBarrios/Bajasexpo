import { Alert } from 'react-native';

/** Pregunta con Cancelar y otro botón. Devuelve true si se toca ese otro botón. */
export const confirmar = (titulo, mensaje, boton, style) => new Promise(ok => Alert.alert(titulo, mensaje, [
  { text: 'Cancelar', style: 'cancel', onPress: () => ok(false) },
  { text: boton, style, onPress: () => ok(true) },
], { cancelable: true, onDismiss: () => ok(false) }));
