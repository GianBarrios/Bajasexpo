// La plantilla GAMS-F-213 solo tiene espacio para 20 filas (13-32)
export const CONTROL_DESECHOS_MAX_REGISTROS = 20;

export function registroVacio() {
  return {
    fecha: new Date().toISOString().slice(0, 10),
    descripcion: '',
    organico: '', papelCarton: '', plastico: '', metal: '', vidrio: '', inorganico: '',
    tipoManejo: '', disposicionFinal: '',
  };
}
