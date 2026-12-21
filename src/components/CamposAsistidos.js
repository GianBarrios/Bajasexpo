/**
 * CamposAsistidos.js — campos con ayuda que comparten Escalamientos y Préstamos.
 */
import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import SelectorHora from './SelectorHora';
import { CampoForm } from './FormField';
import { C, UI } from '../theme';

/** Campo libre con opciones para tocar. Al escribir, muestra las que coinciden. */
export function CampoSugerido({ opciones, value, onChangeText, ...props }) {
  const q = value.trim().toUpperCase();
  const elegida  = opciones.some(o => o.toUpperCase() === q);
  const visibles = elegida ? [] : opciones.filter(o => o.toUpperCase().includes(q)).slice(0, 12);
  return (
    <View>
      <CampoForm {...props} value={value} onChangeText={onChangeText} />
      {visibles.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          style={s.sugerencias} contentContainerStyle={{ gap: 6 }}>
          {visibles.map(o => (
            <TouchableOpacity key={o} style={s.sugerencia} onPress={() => onChangeText(o)} accessibilityRole="button">
              <Text style={s.sugerenciaTxt}>{o}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

/** Fecha u hora: `modo` 'date' | 'time' */
export function CampoReloj({ label, texto, icono, modo, valor, onChange }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={{ flex: 1, marginBottom: 14 }}>
      <Text style={UI.etiqueta}>{label}</Text>
      <TouchableOpacity style={UI.campoFila} onPress={() => setAbierto(true)} accessibilityLabel={label}>
        <Text style={{ fontSize: 14, color: C.t1 }}>{texto}</Text>
        <Ionicons name={icono} size={17} color={C.t3} />
      </TouchableOpacity>
      {abierto && modo === 'time' && (
        <SelectorHora titulo={label} onCerrar={() => setAbierto(false)}
          value={`${valor.getHours()}:${valor.getMinutes()}`}
          onChange={hhmm => { const d = new Date(valor); d.setHours(...hhmm.split(':').map(Number), 0, 0); onChange(d); }} />
      )}
      {abierto && modo !== 'time' && (
        <DateTimePicker mode={modo} display="default" value={valor}
          onChange={(e, d) => { setAbierto(false); if (e?.type !== 'dismissed' && d) onChange(d); }} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  sugerencias:   { flexGrow: 0, marginTop: -6, marginBottom: 14 },
  sugerencia:    { backgroundColor: C.primarySoft, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 8 },
  sugerenciaTxt: { fontSize: 12.5, fontWeight: '600', color: C.primaryDark },
});
