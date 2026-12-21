/**
 * SelectorLista — campo que abre una lista a pantalla completa con buscador
 * para elegir una opción (equivalente a un <select> de la web).
 *
 * Props:
 *   label, value, onChange(value)
 *   opciones:    [{ value, label }]  (label opcional, por defecto = value)
 *   placeholder: texto cuando no hay valor
 *   disabled, disabledTexto: bloquea el campo y muestra ese texto
 *   cargando:    muestra un indicador mientras llegan las opciones
 *   permitirQuitar: agrega la opción "Quitar selección" cuando hay valor
 *   aviso:       texto de advertencia bajo el campo (opcional)
 *   onAbrir:     se llama al abrir la lista (por ejemplo, para volver a pedirla)
 *   vacioTexto:  mensaje cuando no hay opciones
 */
import React, { useMemo, useState } from 'react';
import {
  View, TouchableOpacity, Modal, FlatList, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from './AppText';
import { UI } from '../theme';
import { sinIconos } from '../constants/iconos';

export default function SelectorLista({
  label, value, onChange, opciones = [], placeholder = 'Seleccionar',
  disabled = false, disabledTexto, cargando = false, permitirQuitar = false,
  aviso, onAbrir, vacioTexto = 'Sin opciones',
}) {
  const [abierto, setAbierto] = useState(false);
  const [filtro,  setFiltro]  = useState('');

  const items = useMemo(
    () => opciones.map(o => (typeof o === 'string' ? { value: o, label: o } : { label: o.value, ...o })),
    [opciones],
  );
  const actual = items.find(o => o.value === value);
  const texto  = disabled && disabledTexto ? disabledTexto : (actual?.label || value || placeholder);
  const tieneValor = !disabled && !!value;

  const filtradas = useMemo(() => {
    const q = filtro.trim().toUpperCase();
    return q ? items.filter(o => String(o.label).toUpperCase().includes(q)) : items;
  }, [items, filtro]);

  const elegir = (v) => { onChange(v); setAbierto(false); setFiltro(''); };

  return (
    <View style={{ marginBottom: 12 }}>
      {!!label && <Text style={UI.etiqueta}>{sinIconos(label)}</Text>}
      <TouchableOpacity
        disabled={disabled}
        style={[UI.campoFila, disabled && UI.campoLectura]}
        onPress={() => { setAbierto(true); onAbrir?.(); }} activeOpacity={0.7}>
        <Text style={{ flex: 1, fontSize: 14, color: tieneValor ? '#1e293b' : '#94a3b8' }} numberOfLines={1}>{texto}</Text>
        {cargando ? <ActivityIndicator size="small" color="#94a3b8" /> : <Text style={{ fontSize: 14, color: '#94a3b8' }}>▾</Text>}
      </TouchableOpacity>
      {!!aviso && <Text style={{ fontSize: 11, color: '#B45309', marginTop: 4 }}>{aviso}</Text>}

      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#F4F6FB' }} edges={['top', 'bottom']}>
          <View style={{ backgroundColor: '#0B1020', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 }}>
            <TouchableOpacity onPress={() => setAbierto(false)} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 16 }}>✕</Text>
            </TouchableOpacity>
            <Text style={{ flex: 1, color: '#fff', fontSize: 16, fontWeight: 'bold', textAlign: 'center' }} numberOfLines={1}>
              {sinIconos(label || placeholder)}
            </Text>
            <View style={{ width: 36 }} />
          </View>
          <TextInput
            style={{ margin: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: '#1e293b' }}
            placeholder="Buscar..."
            placeholderTextColor="#94a3b8"
            value={filtro}
            onChangeText={setFiltro}
            autoCapitalize="characters"
          />
          <FlatList
            data={filtradas}
            keyExtractor={item => String(item.value)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 30 }}
            ListHeaderComponent={permitirQuitar && tieneValor ? (
              <TouchableOpacity onPress={() => elegir('')} style={{ paddingVertical: 12, paddingHorizontal: 14 }}>
                <Text style={{ fontSize: 13, color: '#B91C1C', fontWeight: '600' }}>Quitar selección</Text>
              </TouchableOpacity>
            ) : null}
            renderItem={({ item }) => {
              const sel = item.value === value;
              return (
                <TouchableOpacity
                  onPress={() => elegir(item.value)}
                  style={{ backgroundColor: sel ? '#EEF0FF' : '#fff', borderRadius: 10, paddingVertical: 13, paddingHorizontal: 14, marginBottom: 6, borderWidth: 1, borderColor: sel ? '#C7CBFA' : '#E2E8F0', flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ flex: 1, fontSize: 14, color: '#1e293b', fontWeight: sel ? '700' : '400' }}>{item.label}</Text>
                  {sel && <Text style={{ color: '#4F46E5', fontWeight: 'bold' }}>✓</Text>}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <Text style={{ textAlign: 'center', color: '#94a3b8', marginTop: 40, paddingHorizontal: 30 }}>
                {cargando ? 'Cargando...' : items.length === 0 ? vacioTexto : 'Sin resultados'}
              </Text>
            }
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
