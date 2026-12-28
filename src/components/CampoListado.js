/**
 * CampoListado.js — campo que se elige de un listado de Configuración.
 * Conserva un dato antiguo que no esté en el listado y lo avisa. Si el listado está vacío
 * (teléfono sin red que nunca lo ha leído), deja escribir para no bloquear el formulario.
 * `libre` es para una lista que depende de otro campo y puede estar vacía a propósito.
 */
import React from 'react';
import { CampoForm } from './FormField';
import SelectorLista from './SelectorLista';
import { enListado } from '../services/CatalogosService';

export default function CampoListado({ label, value, onChange, opciones, placeholder = 'Seleccionar', libre = !opciones.length, vacioTexto }) {
  if (libre) return <CampoForm label={label} value={value} onChangeText={onChange} />;
  const elegida = enListado(opciones, value);
  return (
    <SelectorLista label={label} value={elegida || value} onChange={onChange} opciones={opciones}
      placeholder={placeholder} vacioTexto={vacioTexto} permitirQuitar
      aviso={value && !elegida ? 'No está en el listado de Configuración. Elige una opción para actualizarlo.' : undefined} />
  );
}
