/**
 * HistorialActivo.js — bajas, entregas, traslados, préstamos y activaciones de Office de un equipo del inventario.
 */
import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { Estado } from './ui';
import { historialActivo } from '../services/InventarioService';
import { fechaCorta, fechaISO } from '../utils/eliminacion';
import { C } from '../theme';

export default function HistorialActivo({ codigo }) {
  const [docs,  setDocs]  = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setDocs(null); setError('');
    historialActivo(codigo)
      .then(lista => { if (vigente) setDocs(lista); })
      .catch(e => { if (vigente) setError(e.message); });
    return () => { vigente = false; };
  }, [codigo]);

  if (error) return <Text style={[s.nota, { color: C.warning }]}>{error}</Text>;
  if (!docs) return <Text style={s.nota}>Cargando historial...</Text>;
  if (!docs.length) return <Text style={s.nota}>Sin documentos registrados con este código.</Text>;
  return (
    <View style={s.lista}>
      {docs.map((d, i) => (
        <View key={`${d.tipo}-${d.id}`} style={[s.doc, i > 0 && s.linea]}>
          <View style={s.fila}>
            <Text style={s.tipo}>{d.tipo}</Text>
            <Text style={s.fecha}>{fechaCorta(fechaISO(new Date(d.fecha)))}</Text>
          </View>
          <View style={s.fila}>
            <Text style={s.detalle}>{d.detalle}</Text>
            <Estado texto={d.estado} />
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  nota:    { fontSize: 13, color: C.t3, marginBottom: 14 },
  lista:   { backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 14 },
  doc:     { padding: 12, gap: 4 },
  linea:   { borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  fila:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tipo:    { fontSize: 13.5, fontWeight: '700', color: C.t1 },
  fecha:   { fontSize: 12, color: C.t3 },
  detalle: { flex: 1, fontSize: 13, color: C.t2 || C.t3 },
});
