import React, { useState, useEffect, useRef } from 'react';
import {
  ScrollView, StyleSheet, View, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { CampoForm, CampoLineas, SeccionHeader } from '../components/FormField';
import { buscarEquipoPorActivo } from '../services/InventarioService';
import { Text } from '../components/AppText';
import CampoListado from '../components/CampoListado';
import { enListado } from '../services/CatalogosService';

// Campos que se autocompletan desde inventario → diagnóstico
function mapearInventario(eq) {
  return {
    nombre:          eq.responsableActivo || '',
    procesador:      [eq.familia, eq.frec].filter(Boolean).join(' '),
    equipo:          eq.tipo              || '',
    memoriaRam:      eq.ram               || '',
    empresa:         eq.empresa           || '',
    marcaModelo:     [eq.marca, eq.modelo].filter(Boolean).join(' '),
  };
}

export default function DiagnosticoTab({ data, onChange, nombresEmpresas, ubicaciones }) {
  const set = (campo) => (valor) => onChange({ ...data, [campo]: valor });

  const [equipoEncontrado, setEquipoEncontrado] = useState(null);
  const [buscando,         setBuscando]         = useState(false);
  const [descartado,       setDescartado]       = useState(false);
  const debounceRef = useRef(null);

  // Buscar en inventario cada vez que cambia el código de activo
  useEffect(() => {
    setEquipoEncontrado(null);
    setDescartado(false);

    if (!data.codigoActivo?.trim()) return;

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setBuscando(true);
      const eq = await buscarEquipoPorActivo(data.codigoActivo);
      setBuscando(false);
      if (eq) setEquipoEncontrado(eq);
    }, 600);

    return () => clearTimeout(debounceRef.current);
  }, [data.codigoActivo]);

  const handleAutocompletar = () => {
    if (!equipoEncontrado) return;
    const nuevos = mapearInventario(equipoEncontrado);
    if (nombresEmpresas.length) nuevos.empresa = enListado(nombresEmpresas, nuevos.empresa) || data.empresa;
    onChange({ ...data, ...nuevos });
    setEquipoEncontrado(null);
    setDescartado(true);
  };

  const handleDescartar = () => {
    setEquipoEncontrado(null);
    setDescartado(true);
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SeccionHeader titulo="DATOS DEL USUARIO RESPONSABLE" icono="👤" />
      <CampoForm label="Nombre" value={data.nombre} onChangeText={set('nombre')} />
      <CampoForm label="Código" value={data.codigo} onChangeText={set('codigo')} numeric />
      <CampoListado label="Empresa" value={data.empresa} onChange={set('empresa')} opciones={nombresEmpresas} placeholder="Seleccionar empresa" />
      <CampoForm label="Puesto" value={data.puesto} onChangeText={set('puesto')} />
      <CampoListado label="Área en donde labora" value={data.area} onChange={set('area')} opciones={ubicaciones} placeholder="Seleccionar ubicación" />

      <SeccionHeader titulo="DESCRIPCIÓN DEL EQUIPO" icono="🖥️" />
      <CampoForm label="Código de Activo" value={data.codigoActivo} onChangeText={set('codigoActivo')} numeric />

      {/* Indicador de búsqueda */}
      {buscando && (
        <View style={styles.buscandoWrap}>
          <ActivityIndicator size="small" color="#4F46E5" />
          <Text style={styles.buscandoTxt}>Buscando en inventario...</Text>
        </View>
      )}

      {/* Banner de autocompletado */}
      {equipoEncontrado && !descartado && (
        <View style={styles.banner}>
          <View style={styles.bannerIcono}>
            <Text style={styles.bannerIco}>📦</Text>
          </View>
          <View style={styles.bannerCuerpo}>
            <Text style={styles.bannerTitulo}>Equipo encontrado en inventario</Text>
            <Text style={styles.bannerDetalle} numberOfLines={1}>
              {[equipoEncontrado.marca, equipoEncontrado.modelo].filter(Boolean).join(' ') || '—'}
            </Text>
            <Text style={styles.bannerDetalle} numberOfLines={1}>
              {[equipoEncontrado.tipo, equipoEncontrado.empresa].filter(Boolean).join('  ·  ')}
            </Text>
            <View style={styles.bannerBtns}>
              <TouchableOpacity style={styles.btnAutocompletar} onPress={handleAutocompletar}>
                <Text style={styles.btnAutocompletarTxt}>✔ Autocompletar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnDescartar} onPress={handleDescartar}>
                <Text style={styles.btnDescartarTxt}>Ignorar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      <CampoForm label="Procesador" value={data.procesador} onChangeText={set('procesador')} placeholder="ej: Intel Core i5-8400" />
      <CampoForm label="Equipo (tipo)" value={data.equipo} onChangeText={set('equipo')} placeholder="ej: Laptop, Desktop, Impresora" />
      <CampoForm label="Memoria RAM" value={data.memoriaRam} onChangeText={set('memoriaRam')} placeholder="ej: 8 GB DDR4" />
      <CampoForm label="Marca y Modelo" value={data.marcaModelo} onChangeText={set('marcaModelo')} placeholder="ej: HP ProBook 450 G5" />
      <CampoForm label="Tarjeta Madre" value={data.tarjetaMadre} onChangeText={set('tarjetaMadre')} />
      <CampoForm label="Sistema Operativo" value={data.sistemaOperativo} onChangeText={set('sistemaOperativo')} placeholder="ej: Windows 10 Pro 64-bit" />
      <View style={styles.row}>
        <View style={styles.half}>
          <CampoForm label="Disco Duro Usado" value={data.discoUsado} onChangeText={set('discoUsado')} placeholder="ej: 200 GB" />
        </View>
        <View style={styles.spacer} />
        <View style={styles.half}>
          <CampoForm label="Disco Duro Libre" value={data.discoLibre} onChangeText={set('discoLibre')} placeholder="ej: 300 GB" />
        </View>
      </View>

      <SeccionHeader titulo="DIAGNÓSTICO" icono="🔧" />
      <CampoLineas label="Descripción de la Falla" value={data.descripcionFalla} onChangeText={set('descripcionFalla')} />
      <CampoLineas label="Causa de la Falla" value={data.causaFalla} onChangeText={set('causaFalla')} />
      <CampoLineas label="Solución" value={data.solucion} onChangeText={set('solucion')} />
      <CampoForm label="Observaciones (Listar SW Licenciado)" value={data.observaciones} onChangeText={set('observaciones')} multiline />

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll:   { flex: 1, backgroundColor: '#F1F5F9' },
  content:  { padding: 16 },
  row:      { flexDirection: 'row' },
  half:     { flex: 1 },
  spacer:   { width: 10 },

  // Buscando
  buscandoWrap: {
    flexDirection: 'row', alignItems: 'center',
    gap: 8, marginBottom: 10,
  },
  buscandoTxt: { fontSize: 12, color: '#64748B' },

  // Banner de inventario encontrado
  banner: {
    flexDirection: 'row',
    backgroundColor: '#EEF0FF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    padding: 12,
    marginBottom: 14,
    gap: 10,
  },
  bannerIcono:  { justifyContent: 'flex-start', paddingTop: 2 },
  bannerIco:    { fontSize: 24 },
  bannerCuerpo: { flex: 1 },
  bannerTitulo: { fontSize: 13, fontWeight: 'bold', color: '#4338CA', marginBottom: 2 },
  bannerDetalle:{ fontSize: 12, color: '#388E3C', marginBottom: 1 },
  bannerBtns:   { flexDirection: 'row', gap: 8, marginTop: 10 },
  btnAutocompletar: {
    backgroundColor: '#4F46E5', borderRadius: 8,
    paddingHorizontal: 14, paddingVertical: 7,
  },
  btnAutocompletarTxt: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  btnDescartar: {
    borderWidth: 1, borderColor: '#C7D2FE',
    borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7,
  },
  btnDescartarTxt: { color: '#388E3C', fontSize: 13 },
});
