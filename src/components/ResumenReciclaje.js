import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, Share, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import KeyboardAwareSheet from './KeyboardAwareSheet';
import { Text } from './AppText';
import { resumirActas, textoResumen, totalDe } from '../utils/resumenReciclaje';
import { C, UI } from '../theme';

/** Cuántos equipos de cada tipo llevan las actas recibidas. Sin elegir insumos, cuenta todos. */
export default function ResumenReciclaje({ actas, onClose }) {
  const [elegidos, setElegidos] = useState([]);
  const grupos = useMemo(() => resumirActas(actas), [actas]);
  const usados = elegidos.length ? grupos.filter(g => elegidos.includes(g.tipo)) : grupos;
  const alternar = tipo => setElegidos(l => (l.includes(tipo) ? l.filter(t => t !== tipo) : [...l, tipo]));

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAwareSheet onClose={onClose}>
        <View style={s.hoja}>
          <View style={UI.hojaCabecera}>
            <View style={s.arrastre}><View style={UI.hojaPastilla} /></View>
            <View style={s.fila}>
              <View style={{ flex: 1 }}>
                <Text style={UI.hojaTitulo}>Resumen de lo enviado</Text>
                <Text style={UI.hojaSub}>{actas.length} {actas.length === 1 ? 'acta' : 'actas'}. Marca uno o varios insumos para contar solo esos.</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={UI.hojaCerrar} accessibilityRole="button" accessibilityLabel="Cerrar">
                <Text style={UI.hojaCerrarTxt}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={{ flex: 1, paddingHorizontal: 16 }} contentContainerStyle={{ paddingBottom: 16 }}>
            {grupos.length === 0 && <Text style={s.vacio}>Estas actas no tienen equipos.</Text>}
            {grupos.map(g => {
              const activo = elegidos.includes(g.tipo);
              const color = elegidos.length && !activo ? C.t3 : C.t1;
              return (
                <View key={g.tipo} style={s.grupo}>
                  <TouchableOpacity style={s.insumo} onPress={() => alternar(g.tipo)} activeOpacity={0.7}
                    accessibilityRole="checkbox" accessibilityState={{ checked: activo }} accessibilityLabel={`${g.tipo}, ${g.cantidad}`}>
                    <Ionicons name={activo ? 'checkbox' : 'square-outline'} size={20} color={activo ? C.primary : C.t3} />
                    <Text style={[s.tipo, { color }]}>{g.tipo}</Text>
                    <Text style={[s.cantidad, { color }]}>{g.cantidad}</Text>
                  </TouchableOpacity>
                  {activo && g.detalle.map(d => (
                    <View key={d.descripcion} style={s.detalle}>
                      <Text style={[s.detalleTxt, { flex: 1 }]}>{d.descripcion}</Text>
                      <Text style={s.detalleTxt}>{Math.round(d.cantidad * 100) / 100}</Text>
                    </View>
                  ))}
                </View>
              );
            })}
          </ScrollView>

          <View style={UI.hojaPie}>
            <View style={[s.fila, { marginBottom: 10 }]}>
              <Text style={s.totalTxt}>{elegidos.length ? `Total de ${elegidos.length} ${elegidos.length === 1 ? 'insumo' : 'insumos'}` : 'Total enviado'}</Text>
              <Text style={s.total}>{totalDe(usados)}</Text>
            </View>
            <TouchableOpacity style={[UI.boton, !usados.length && UI.botonInactivo]} disabled={!usados.length} activeOpacity={0.85}
              onPress={() => Share.share({ message: textoResumen(usados, actas.length) }).catch(() => {})}>
              <Text style={UI.botonTxt}>Compartir resumen</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

const s = StyleSheet.create({
  hoja:       { ...UI.hoja, height: '85%' },
  arrastre:   { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  fila:       { flexDirection: 'row', alignItems: 'center', gap: 10 },
  vacio:      { ...UI.vacioTxt, textAlign: 'center', marginTop: 24 },
  grupo:      { borderBottomWidth: 1, borderBottomColor: '#EEF2F7', paddingVertical: 4 },
  insumo:     { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  tipo:       { flex: 1, fontSize: 14, fontWeight: '600' },
  cantidad:   { fontSize: 15, fontWeight: '700' },
  detalle:    { flexDirection: 'row', gap: 10, paddingLeft: 30, paddingBottom: 6 },
  detalleTxt: { fontSize: 12, color: C.t2 },
  totalTxt:   { flex: 1, fontSize: 13, color: C.t2 },
  total:      { fontSize: 20, fontWeight: '800', color: C.t1 },
});
