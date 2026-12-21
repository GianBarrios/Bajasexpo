/**
 * SelectorHora — hoja para elegir una hora tocando botones: hora, minutos y a. m. / p. m.
 * Reemplaza al reloj de agujas de Android.
 * value y onChange usan "HH:MM" en formato de 24 horas.
 */
import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import KeyboardAwareSheet from './KeyboardAwareSheet';
import { Text } from './AppText';
import { sinIconos } from '../constants/iconos';
import { C, F, UI } from '../theme';

const HORAS   = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTOS = Array.from({ length: 12 }, (_, i) => i * 5);
const dos = n => String(n).padStart(2, '0');

/** Minutos desde medianoche; sin valor válido, la hora actual */
function aMinutos(str) {
  const [h, m] = String(str || '').split(':').map(Number);
  if (h >= 0 && h < 24 && m >= 0 && m < 60) return h * 60 + m;
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function Boton({ texto, activo, onPress, etiqueta, estilo }) {
  return (
    <TouchableOpacity style={[s.boton, activo && UI.opcionActiva, estilo]} onPress={onPress} activeOpacity={0.7}
      accessibilityRole="button" accessibilityLabel={etiqueta} accessibilityState={{ selected: !!activo }}>
      <Text style={[s.botonTxt, activo && { color: C.white }]}>{texto}</Text>
    </TouchableOpacity>
  );
}

export default function SelectorHora({ titulo, value, onChange, onCerrar }) {
  const [t, setT] = useState(() => aMinutos(value));
  const h24 = Math.floor(t / 60), min = t % 60, pm = h24 >= 12, h12 = h24 % 12 || 12;
  const poner = (h, m, tarde) => setT(((h % 12) + (tarde ? 12 : 0)) * 60 + m);
  const mover = d => setT(v => (v + d + 1440) % 1440);

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onCerrar}>
      <KeyboardAwareSheet onClose={onCerrar}>
        <View style={s.hoja}>
          <View style={s.cabecera}>
            <View style={{ flex: 1 }}>
              <Text style={UI.hojaTitulo} numberOfLines={1}>{sinIconos(titulo)}</Text>
              <Text style={UI.hojaSub}>Toca la hora y los minutos</Text>
            </View>
            <TouchableOpacity onPress={onCerrar} style={UI.hojaCerrar} accessibilityRole="button" accessibilityLabel="Cerrar sin cambiar la hora">
              <Ionicons name="close" size={18} color={C.t2} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={s.cuerpo} bounces={false}>
            <View style={s.resumen}>
              <Text style={s.hora} accessibilityLiveRegion="polite">{h12}:{dos(min)}</Text>
              <View style={s.turnos}>
                <Boton texto="a. m." activo={!pm} onPress={() => poner(h12, min, false)} etiqueta="Antes del mediodía" estilo={s.turno} />
                <Boton texto="p. m." activo={pm}  onPress={() => poner(h12, min, true)}  etiqueta="Después del mediodía" estilo={s.turno} />
              </View>
            </View>

            <Text style={UI.etiqueta}>Hora</Text>
            <View style={s.rejilla}>
              {HORAS.map(h => (
                <View key={h} style={s.celda}>
                  <Boton texto={String(h)} activo={h === h12} onPress={() => poner(h, min, pm)} etiqueta={`Hora ${h}`} />
                </View>
              ))}
            </View>

            <Text style={UI.etiqueta}>Minutos</Text>
            <View style={s.rejilla}>
              {MINUTOS.map(m => (
                <View key={m} style={s.celda}>
                  <Boton texto={dos(m)} activo={m === min} onPress={() => poner(h12, m, pm)} etiqueta={`Minuto ${m}`} />
                </View>
              ))}
            </View>

            <View style={s.ajuste}>
              <Text style={s.ajusteTxt}>Minuto exacto</Text>
              <Boton texto="− 1" onPress={() => mover(-1)} etiqueta="Un minuto menos" estilo={s.paso} />
              <Boton texto="+ 1" onPress={() => mover(1)}  etiqueta="Un minuto más"   estilo={s.paso} />
            </View>
          </ScrollView>

          <View style={s.pie}>
            <TouchableOpacity style={[UI.botonSecundario, { flex: 1 }]} onPress={() => setT(aMinutos())} accessibilityRole="button">
              <Text style={UI.botonSecundarioTxt}>Hora actual</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[UI.boton, { flex: 1 }]} accessibilityRole="button"
              onPress={() => { onChange(`${dos(h24)}:${dos(min)}`); onCerrar(); }}>
              <Text style={UI.botonTxt}>Aceptar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareSheet>
    </Modal>
  );
}

const s = StyleSheet.create({
  hoja:     { ...UI.hoja, maxHeight: '92%' },
  cabecera: { ...UI.hojaCabecera, flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 14 },
  cuerpo:   { padding: 16, paddingBottom: 14 },

  resumen: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16, marginBottom: 16 },
  hora:    { fontFamily: F.monoBold, fontSize: 38, color: C.t1 },
  turnos:  { flexDirection: 'row', gap: 6 },
  turno:   { paddingHorizontal: 14 },

  rejilla:  { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3, marginBottom: 12 },
  celda:    { width: `${100 / 6}%`, padding: 3 },
  boton:    { height: 44, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  botonTxt: { fontFamily: F.mono, fontSize: 15, color: C.t1 },

  ajuste:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ajusteTxt: { flex: 1, fontSize: 12.5, fontWeight: '600', color: C.t2 },
  paso:      { width: 64 },

  pie: { ...UI.hojaPie, flexDirection: 'row', gap: 10 },
});
