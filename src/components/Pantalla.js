/**
 * Pantalla — reemplazo de SafeAreaView para los módulos. Pinta la zona de la barra
 * de estado con el color del encabezado, para que los íconos blancos (hora, batería)
 * se lean en cualquier versión de Android. Acepta los mismos `style` y `edges`.
 */
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';

export function SafeAreaView({ style, edges = ['top', 'bottom'], children }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ flex: 1 }, style]}>
      {edges.includes('top') && <View style={{ height: insets.top, backgroundColor: C.headerBg }} />}
      {children}
      {edges.includes('bottom') && <View style={{ height: insets.bottom }} />}
    </View>
  );
}
