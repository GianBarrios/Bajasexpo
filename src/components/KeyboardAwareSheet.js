/**
 * KeyboardAwareSheet.js
 * Wrapper para bottom-sheet modales.
 *
 * ✅ Evita que el teclado tape los campos (behavior="padding")
 * ✅ Extiende el fondo blanco hasta cubrir la gesture bar / navigation bar
 * ✅ Permite cerrar tocando el fondo oscuro (opcional, pasa onClose={null} para deshabilitar)
 *
 * Uso:
 *   <Modal visible={visible} animationType="slide" transparent>
 *     <KeyboardAwareSheet onClose={onClose}>
 *       <View style={sheetStyle}>
 *         {content}
 *       </View>
 *     </KeyboardAwareSheet>
 *   </Modal>
 */
import React from 'react';
import {
  KeyboardAvoidingView, TouchableWithoutFeedback,
  View, Platform, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function KeyboardAwareSheet({ children, onClose, style }) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
      style={[ss.overlay, style]}
    >
      {/* Toca afuera para cerrar */}
      {onClose ? (
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={ss.backdrop} />
        </TouchableWithoutFeedback>
      ) : (
        <View style={ss.backdrop} />
      )}

      {/* Contenido del sheet */}
      {children}

      {/*
        Fondo blanco que cubre la gesture bar / navigation bar.
        Asegura que el sheet nunca quede encima de los botones del teléfono
        y que la zona inferior no se vea negra/semitransparente.
      */}
      <View style={{ height: Math.max(insets.bottom, 0), backgroundColor: '#fff' }} />
    </KeyboardAvoidingView>
  );
}

const ss = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
});
