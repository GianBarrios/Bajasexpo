/**
 * PanelFirmas.js — firmas de varias personas: se elige quién firma y cada una
 * usa su propio recuadro. Igual que PanelFirmas de la web.
 */
import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import { CampoForm } from './FormField';
import FirmaTab from '../screens/FirmaTab';
import { C, UI } from '../theme';

export default function PanelFirmas({ firmantes, firmas, nombres, onFirma, onNombre, nota }) {
  const [quien, setQuien] = useState(firmantes[0].key);
  const actual = firmantes.find(f => f.key === quien);
  return (
    <View style={{ flex: 1 }}>
      <View style={s.cabecera}>
        <Text style={s.nota}>{nota ? `${nota} ` : ''}Toca «Usar esta firma» antes de pasar a otra persona.</Text>
        <View style={s.fila}>
          {firmantes.map(({ key, label }) => (
            <TouchableOpacity key={key} style={[UI.opcion, s.firmante, quien === key && UI.opcionActiva]} onPress={() => setQuien(key)}
              accessibilityRole="radio" accessibilityState={{ checked: quien === key }}>
              <Text style={[UI.opcionTxt, s.firmanteTxt, quien === key && UI.opcionTxtActiva]} numberOfLines={1}>{label}</Text>
              {!!firmas[key] && <Ionicons name="checkmark-circle" size={15} color={quien === key ? '#fff' : C.success} />}
            </TouchableOpacity>
          ))}
        </View>
        <CampoForm label={`Nombre: ${actual.titulo.toLowerCase()}`} value={nombres[quien]} onChangeText={v => onNombre(quien, v)} />
      </View>
      {/* key: cada persona firma en un recuadro limpio */}
      <FirmaTab key={quien} firma={firmas[quien] || null} onChange={v => onFirma(quien, v)} />
    </View>
  );
}

const s = StyleSheet.create({
  cabecera:    { paddingHorizontal: 12, paddingTop: 12, backgroundColor: '#F1F5F9' },
  nota:        { fontSize: 12.5, color: C.t3, marginBottom: 10 },
  fila:        { flexDirection: 'row', gap: 10, marginBottom: 12 },
  firmante:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  firmanteTxt: { fontSize: 12.5, flexShrink: 1 },
});
