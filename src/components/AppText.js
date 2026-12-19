/**
 * AppText / AppTextInput — reemplazos de Text y TextInput de React Native.
 *
 * 1. Tipografía: aplican Plus Jakarta Sans según el fontWeight (Android no combina
 *    bien fontWeight con fuentes propias, por eso se elige el archivo de fuente).
 *    Un estilo con su propio fontFamily (p. ej. F.mono) se respeta.
 * 2. Íconos: los emojis y flechas dentro del texto se dibujan como íconos de línea
 *    (Ionicons) del mismo tamaño y color que el texto. Ver constants/iconos.js.
 */
import React from 'react';
import { Text as RNText, TextInput as RNTextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F } from '../theme';
import { ICONOS, RE_ICONOS } from '../constants/iconos';

const PESOS = {
  '100': F.regular, '200': F.regular, '300': F.regular,
  '400': F.regular, normal: F.regular,
  '500': F.medium,
  '600': F.semibold,
  '700': F.bold, bold: F.bold,
  '800': F.extrabold, '900': F.extrabold,
};

function conFuente(style, plano) {
  if (plano.fontFamily) return [style, { fontWeight: 'normal' }];
  const familia = PESOS[String(plano.fontWeight ?? '400')] || F.regular;
  return [style, { fontFamily: familia, fontWeight: 'normal' }];
}

function conIconos(children, plano) {
  return React.Children.map(children, hijo => {
    if (typeof hijo !== 'string' || !RE_ICONOS.test(hijo)) return hijo;
    const tam   = plano.fontSize || 14;
    const color = plano.color || C.t3;
    return hijo.split(RE_ICONOS).map((parte, i) => {
      const icono = ICONOS[parte];
      if (!icono) return parte || null;
      return (
        <Ionicons key={i} name={icono.nombre || icono} size={tam + 1}
          color={icono.color || color} />
      );
    });
  });
}

export function Text({ style, children, ...props }) {
  const plano = StyleSheet.flatten(style) || {};
  return <RNText {...props} style={conFuente(style, plano)}>{conIconos(children, plano)}</RNText>;
}

export function TextInput({ style, ...props }) {
  const plano = StyleSheet.flatten(style) || {};
  return <RNTextInput {...props} style={conFuente(style, plano)} />;
}

export default Text;
