/**
 * AppText / AppTextInput — reemplazos de Text y TextInput de React Native que
 * aplican la tipografía de la app (Plus Jakarta Sans) en todas las pantallas.
 *
 * Las pantallas importan `Text` y `TextInput` desde aquí en lugar de
 * 'react-native', y siguen usando fontWeight normalmente: aquí se traduce el
 * peso a la variante de la fuente (Android no aplica bien fontWeight sobre
 * fuentes personalizadas, por eso se elige el archivo de fuente correcto y se
 * quita el fontWeight).
 *
 * Si un estilo ya trae su propio fontFamily, se respeta tal cual.
 */
import React from 'react';
import { Text as RNText, TextInput as RNTextInput, StyleSheet } from 'react-native';
import { F } from '../theme';

const PESOS = {
  '100': F.regular, '200': F.regular, '300': F.regular,
  '400': F.regular, normal: F.regular,
  '500': F.medium,
  '600': F.semibold,
  '700': F.bold, bold: F.bold,
  '800': F.extrabold, '900': F.extrabold,
};

function conFuente(style) {
  const plano = StyleSheet.flatten(style) || {};
  if (plano.fontFamily) return style;
  const familia = PESOS[String(plano.fontWeight ?? '400')] || F.regular;
  return [style, { fontFamily: familia, fontWeight: 'normal' }];
}

export function Text({ style, ...props }) {
  return <RNText {...props} style={conFuente(style)} />;
}

export function TextInput({ style, ...props }) {
  return <RNTextInput {...props} style={conFuente(style)} />;
}

export default Text;
