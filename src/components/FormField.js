import React from 'react';
import {
  View, StyleSheet,
} from 'react-native';
import { Text, TextInput } from './AppText';

const LINE_H = 34; // altura de cada línea visible

export function CampoForm({ label, value, onChangeText, multiline = false, lines = 3, placeholder, keyboardType = 'default', numeric = false }) {
  // Si numeric=true, filtra el texto para que solo pasen dígitos
  const handleChange = (text) => {
    onChangeText(numeric ? text.replace(/[^0-9]/g, '') : text);
  };

  if (multiline) {
    return (
      <View style={styles.wrapper}>
        <Text style={styles.label}>{label}</Text>
        {/* Contenedor con líneas horizontales visibles */}
        <View style={[styles.multilineBox, { height: lines * LINE_H }]}>
          {/* Líneas de fondo */}
          {Array.from({ length: lines }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.lineRow,
                { height: LINE_H },
                i < lines - 1 && styles.lineRowBorder,
              ]}
            />
          ))}
          {/* TextInput encima, fondo transparente */}
          <TextInput
            style={[styles.multilineInput, { height: lines * LINE_H, lineHeight: LINE_H }]}
            value={value}
            onChangeText={handleChange}
            placeholder={placeholder}
            placeholderTextColor="#aaa"
            multiline
            numberOfLines={lines}
            textAlignVertical="top"
            autoCapitalize="characters"
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={handleChange}
        placeholder={placeholder}
        placeholderTextColor="#aaa"
        keyboardType={numeric ? 'number-pad' : keyboardType}
        textAlignVertical="center"
        autoCapitalize={numeric ? 'none' : 'characters'}
      />
    </View>
  );
}

export function SeccionHeader({ titulo, icono }) {
  return (
    <View style={styles.seccion}>
      <Text style={styles.seccionIcono}>{icono}</Text>
      <Text style={styles.seccionTitulo}>{titulo}</Text>
    </View>
  );
}

export function CasillaCheck({ label, value, onToggle }) {
  return (
    <View style={styles.checkRow}>
      <Text
        style={[styles.checkbox, value && styles.checkboxActivo]}
        onPress={onToggle}
      >
        {value ? '☑' : '☐'}
      </Text>
      <Text style={styles.checkLabel} onPress={onToggle}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    color: '#444',
    marginBottom: 4,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    backgroundColor: '#fff',
    color: '#222',
  },
  // ── Multiline con líneas visibles ──────────────────────────
  multilineBox: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    backgroundColor: '#fff',
    overflow: 'hidden',
    position: 'relative',
  },
  lineRow: {
    width: '100%',
  },
  lineRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  multilineInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 10,
    paddingTop: 0,
    fontSize: 14,
    color: '#222',
    backgroundColor: 'transparent',
  },
  // ── Sección header ─────────────────────────────────────────
  seccion: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#C8E6C9',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 20,
    marginBottom: 12,
  },
  seccionIcono: {
    fontSize: 16,
    marginRight: 8,
  },
  seccionTitulo: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1B5E20',
    flexShrink: 1,
  },
  // ── Checkbox ───────────────────────────────────────────────
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  checkbox: {
    fontSize: 22,
    color: '#888',
    marginRight: 8,
    lineHeight: 26,
  },
  checkboxActivo: {
    color: '#2E7D32',
  },
  checkLabel: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
});
