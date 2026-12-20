import React, { useRef } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, TextInput } from './AppText';
import { Seccion } from './ui';
import { C, F, UI } from '../theme';
import { aLineas, aTexto, cambiarLinea, MAX_POR_LINEA } from '../utils/textoEnLineas';
import { cambiarRenglon } from '../utils/eliminacion';

const ALTO_LINEA = 22;

export function CampoForm({ label, value, onChangeText, multiline = false, lines = 3, placeholder, keyboardType = 'default', numeric = false, autoCapitalize = 'characters' }) {
  // Si numeric=true, filtra el texto para que solo pasen dígitos
  const handleChange = (text) => {
    onChangeText(numeric ? text.replace(/[^0-9]/g, '') : text);
  };

  if (multiline) {
    return (
      <View style={styles.wrapper}>
        <Text style={UI.etiqueta}>{label}</Text>
        <TextInput
          style={[UI.campo, { minHeight: lines * ALTO_LINEA + 24, lineHeight: ALTO_LINEA }]}
          value={value}
          onChangeText={handleChange}
          placeholder={placeholder}
          placeholderTextColor={C.t4}
          multiline
          numberOfLines={lines}
          textAlignVertical="top"
          autoCapitalize={autoCapitalize}
        />
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Text style={UI.etiqueta}>{label}</Text>
      <TextInput
        style={UI.campo}
        value={value}
        onChangeText={handleChange}
        placeholder={placeholder}
        placeholderTextColor={C.t4}
        keyboardType={numeric ? 'number-pad' : keyboardType}
        textAlignVertical="center"
        autoCapitalize={numeric ? 'none' : autoCapitalize}
      />
    </View>
  );
}

/**
 * Texto que el formato imprime en renglones: un campo por renglón, con su límite.
 * Guarda el mismo texto de siempre, con un salto de línea entre renglones.
 * `limites`: máximo de cada renglón, si el formato los tiene de distinto largo.
 */
export function CampoLineas({ label, value, onChangeText, limites }) {
  const refs   = useRef([]);
  const partes = String(value || '').split('\n');
  const lineas = limites ? limites.map((_, i) => partes[i] || '') : aLineas(value);
  const max    = i => (limites ? limites[i] : MAX_POR_LINEA);

  const cambiar = (i) => (texto) => {
    // Enter: algunos teclados lo mandan como salto de línea en vez de 'siguiente'
    if (texto.length === lineas[i].length + 1 && texto.includes('\n')) {
      if (i < lineas.length - 1) refs.current[i + 1]?.focus();
      else refs.current[i]?.blur();
      return;
    }
    const { lineas: nuevas, foco } = limites
      ? cambiarRenglon(lineas, i, texto, limites)
      : cambiarLinea(lineas, i, texto);
    onChangeText(aTexto(nuevas));
    if (foco !== i) refs.current[foco]?.focus();
  };

  return (
    <View style={styles.wrapper}>
      <Text style={UI.etiqueta}>{label}</Text>
      <View style={styles.lineas}>
        {lineas.map((linea, i) => (
          <View key={i} style={[styles.linea, i > 0 && styles.lineaBorde]}>
            <Text style={styles.lineaNum}>{i + 1}</Text>
            <TextInput
              ref={r => { refs.current[i] = r; }}
              style={styles.lineaInput}
              value={linea}
              onChangeText={cambiar(i)}
              multiline // para verlo completo en pantalla; Enter pasa al siguiente renglón
              autoCapitalize="characters"
              accessibilityLabel={`${label}, línea ${i + 1}`}
              returnKeyType={i < lineas.length - 1 ? 'next' : 'done'}
              submitBehavior={i < lineas.length - 1 ? 'submit' : 'blurAndSubmit'}
              onSubmitEditing={() => refs.current[i + 1]?.focus()}
            />
            <Text style={[styles.lineaCuenta, linea.length >= max(i) && { color: C.warning }]}>
              {linea.length}/{max(i)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function SeccionHeader({ titulo }) {
  return <View style={styles.seccion}><Seccion label={titulo} /></View>;
}

export function CasillaCheck({ label, value, onToggle }) {
  return (
    <TouchableOpacity style={styles.checkRow} onPress={onToggle} activeOpacity={0.7}
      accessibilityRole="checkbox" accessibilityState={{ checked: !!value }}>
      <Ionicons name={value ? 'checkbox' : 'square-outline'} size={21} color={value ? C.primary : C.t4} />
      <Text style={styles.checkLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper:    { marginBottom: 14 },
  lineas:      { backgroundColor: C.surface, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, overflow: 'hidden' },
  linea:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  lineaBorde:  { borderTopWidth: 1, borderTopColor: C.border },
  lineaNum:    { fontFamily: F.mono, fontSize: 12, color: C.t4 },
  lineaInput:  { flex: 1, minWidth: 0, minHeight: 46, paddingVertical: 10, fontSize: 14, color: C.t1 },
  lineaCuenta: { fontFamily: F.mono, fontSize: 11, color: C.t4 },
  seccion:    { marginBottom: 10 },
  checkRow:   { ...UI.opcion, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  checkLabel: { flex: 1, fontSize: 13.5, fontWeight: '500', color: C.t1 },
});
