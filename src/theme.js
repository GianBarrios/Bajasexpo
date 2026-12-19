/**
 * theme.js — Sistema de diseño de la app (estilo "tech": tinta oscura + índigo/cian)
 * Todos los módulos deben importar desde aquí.
 *
 * Tipografía: Plus Jakarta Sans. El componente AppText (src/components/AppText.js)
 * elige la variante correcta según el fontWeight, así que en los estilos basta con
 * usar fontWeight como siempre.
 */

// ─── Colores ──────────────────────────────────────────────────────────────────
export const C = {
  // Marca
  headerBg:    '#0B1020',   // Tinta: encabezados y fondos oscuros
  tabBg:       '#141B34',   // Barra de pestañas sobre fondo oscuro
  ink2:        '#1E2547',   // Tinta secundaria (tarjetas sobre fondo oscuro)
  primary:     '#4F46E5',   // Índigo: botones y acciones principales
  primaryDark: '#4338CA',
  primarySoft: '#EEF0FF',   // Fondo suave índigo
  accent:      '#22D3EE',   // Cian: acentos, indicadores activos
  accentSoft:  '#E6FBFF',

  // Superficies
  bg:       '#F4F6FB',      // Fondo de página
  surface:  '#FFFFFF',      // Tarjetas y paneles
  surface2: '#F8FAFD',      // Superficie secundaria

  // Texto
  t1: '#0F172A',            // Texto principal
  t2: '#334155',            // Texto secundario
  t3: '#64748B',            // Texto tenue / meta
  t4: '#94A3B8',            // Placeholders

  // Bordes
  border:  '#E2E8F0',
  borderL: '#EEF2F7',

  // Semánticos
  success:  '#047857',
  successBg:'#D1FAE5',
  warning:  '#B45309',
  warningBg:'#FEF3C7',
  error:    '#B91C1C',
  errorBg:  '#FEE2E2',
  info:     '#1D4ED8',
  infoBg:   '#DBEAFE',

  overlay: 'rgba(8,11,24,0.6)',
  white:   '#FFFFFF',
  disabled:'#A5AEC0',
};

// ─── Degradados (expo-linear-gradient) ───────────────────────────────────────
export const G = {
  brand: ['#4F46E5', '#06B6D4'],          // Índigo → cian (botones, acentos)
  ink:   ['#0B1020', '#1B1F4B'],          // Encabezados oscuros
  hero:  ['#0B1020', '#232A6B', '#4F46E5'],
};

// ─── Familias tipográficas (cargadas en App.js) ──────────────────────────────
export const F = {
  regular:   'PlusJakartaSans_400Regular',
  medium:    'PlusJakartaSans_500Medium',
  semibold:  'PlusJakartaSans_600SemiBold',
  bold:      'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  mono:      'JetBrainsMono_500Medium',   // datos técnicos: códigos, series, IP
  monoBold:  'JetBrainsMono_700Bold',
};

// ─── Tamaños de letra ────────────────────────────────────────────────────────
export const T = {
  xs:   10,
  sm:   12,
  base: 14,
  md:   15,
  lg:   17,
  xl:   20,
  xxl:  26,
};

// ─── Radio de borde ───────────────────────────────────────────────────────────
export const R = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   22,
};

// ─── Sombras ─────────────────────────────────────────────────────────────────
export const SH = {
  card: {
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
  },
  fab: {
    elevation: 6,
    shadowColor: '#4F46E5',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 14,
  },
  modal: {
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
};

// ─── Componentes compartidos ──────────────────────────────────────────────────
export const SHARED = {
  // Encabezado de pantalla
  header: {
    backgroundColor: C.headerBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  headerTitle: {
    color: C.white,
    fontSize: T.lg,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconTxt: { color: C.white, fontSize: 18 },

  // Botón "← Volver"
  headerBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    gap: 4,
  },
  headerBackTxt: {
    color: C.white,
    fontSize: 13,
    fontWeight: '600',
  },

  // Barra de pestañas
  tabBar: {
    flexDirection: 'row',
    backgroundColor: C.headerBg,
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 6,
  },
  tab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  tabActiva: { backgroundColor: C.primary },
  tabTxt: { color: 'rgba(255,255,255,0.6)', fontSize: T.sm, fontWeight: '600' },
  tabTxtActivo: { color: C.white, fontWeight: '700', fontSize: T.sm },

  // Tarjeta
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.borderL,
    overflow: 'hidden',
    ...SH.card,
  },

  // Buscador
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 4,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: T.base,
    color: C.t1,
  },

  // Título de sección
  sectionTitle: {
    fontSize: T.xs,
    fontWeight: '800',
    color: C.primary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 14,
    paddingLeft: 8,
    borderLeftWidth: 3,
    borderLeftColor: C.accent,
  },

  // Campos
  inputLabel: {
    fontSize: T.xs,
    fontWeight: '700',
    color: C.t3,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  input: {
    backgroundColor: C.surface,
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.border,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: T.base,
    color: C.t1,
  },
  inputReadonly: {
    backgroundColor: C.surface2,
    borderColor: C.borderL,
    color: C.t2,
  },

  // Botón primario
  btnPrimary: {
    backgroundColor: C.primary,
    borderRadius: R.lg,
    paddingVertical: 15,
    alignItems: 'center',
    ...SH.fab,
  },
  btnPrimaryTxt: {
    color: C.white,
    fontSize: T.md,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  btnDisabled: { backgroundColor: C.disabled, elevation: 0, shadowOpacity: 0 },

  // Insignia de estado
  badge: {
    borderRadius: R.xl,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  badgeTxt: { fontSize: T.xs, fontWeight: '700' },

  // Estado vacío
  emptyWrap: {
    flex: 1, alignItems: 'center',
    justifyContent: 'center', padding: 40,
  },
  emptyIcoWrap: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: C.primarySoft,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 18,
  },
  emptyIco:    { fontSize: 40 },
  emptyTitle:  { fontSize: T.md, fontWeight: '700', color: C.t1, textAlign: 'center', marginBottom: 8 },
  emptySub:    { fontSize: T.sm, color: C.t3, textAlign: 'center', lineHeight: 20, marginBottom: 28 },
};

// ─── Estilos de módulos ("ficha técnica") ────────────────────────────────────
// Los usan las hojas de estilo de cada pantalla: { ...UI.campo, marginBottom: 8 }.
// Bordes finos, sin sombras y esquinas de 10: se prioriza leer datos.
const fila = { flexDirection: 'row', alignItems: 'center' };
const bordeCampo = '#CBD5E1';
export const UI = {
  // Tarjetas y paneles
  tarjeta: { backgroundColor: C.surface, borderRadius: 12, borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  panel:   { backgroundColor: C.surface, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14, marginBottom: 12 },
  tituloPanel: { fontSize: 13, fontWeight: '800', color: C.t1, marginBottom: 8 },

  // Pares etiqueta–valor
  dato:         { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.borderL },
  datoEtiqueta: { width: '40%', fontSize: 12.5, color: C.t3 },
  datoValor:    { flex: 1, fontSize: 13, fontWeight: '600', color: C.t1, lineHeight: 18 },

  // Campos de formulario
  etiqueta:     { fontSize: 12.5, fontWeight: '600', color: C.t2, marginBottom: 6 },
  campo:        { backgroundColor: C.surface, borderWidth: 1, borderColor: bordeCampo, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, color: C.t1 },
  campoFila:    { ...fila, justifyContent: 'space-between', backgroundColor: C.surface, borderWidth: 1, borderColor: bordeCampo, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12 },
  campoLectura: { backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12 },
  tituloSeccion:{ fontSize: 13, fontWeight: '800', color: C.primary, marginTop: 8, marginBottom: 12, letterSpacing: 0.2 },

  // Opciones (chips y botones de selección)
  opcion:          { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: bordeCampo, backgroundColor: C.surface },
  opcionActiva:    { backgroundColor: C.primary, borderColor: C.primary },
  opcionTxt:       { fontSize: 13, fontWeight: '600', color: C.t2 },
  opcionTxtActiva: { color: C.white, fontWeight: '700' },

  // Botones
  boton:           { backgroundColor: C.primary, borderRadius: 10, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  botonTxt:        { color: C.white, fontSize: 14.5, fontWeight: '700' },
  botonInactivo:   { opacity: 0.5 },
  botonSecundario: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.primary, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  botonSecundarioTxt: { color: C.primary, fontSize: 13.5, fontWeight: '700' },

  // Encabezado de módulo
  cabecera:       { ...fila, backgroundColor: C.headerBg, paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  cabeceraTitulo: { flex: 1, color: C.white, fontSize: 17, fontWeight: '800', textAlign: 'left', letterSpacing: -0.2 },
  cabeceraSub:    { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 1 },
  cabeceraBoton:  { width: 38, height: 38, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  cabeceraAccion: { ...fila, justifyContent: 'center', minHeight: 38, minWidth: 38, borderRadius: 10, backgroundColor: C.primary, paddingHorizontal: 12 },
  cabeceraAccionTxt: { color: C.white, fontSize: 13, fontWeight: '700' },

  // Hojas inferiores (formularios y detalle)
  hoja:         { backgroundColor: C.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: 'hidden' },
  hojaCabecera: { backgroundColor: C.surface, paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.border },
  hojaPastilla: { width: 36, height: 4, borderRadius: 2, backgroundColor: bordeCampo },
  hojaTitulo:   { fontSize: 17, fontWeight: '800', color: C.t1, letterSpacing: -0.2 },
  hojaSub:      { fontSize: 12.5, color: C.t3, marginTop: 2 },
  hojaCerrar:   { width: 34, height: 34, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  hojaCerrarTxt:{ color: C.t2, fontSize: 16, fontWeight: '700' },
  hojaPie:      { backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border, paddingHorizontal: 16, paddingVertical: 12 },

  // Indicadores
  kpi:         { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 10, alignItems: 'flex-start' },
  kpiValor:    { fontFamily: F.monoBold, fontSize: 18, color: C.t1 },
  kpiEtiqueta: { fontSize: 11, color: C.t3, marginTop: 2 },

  // Buscador
  buscador:    { ...fila, gap: 8, backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12 },
  buscadorTxt: { flex: 1, paddingVertical: 11, fontSize: 14, color: C.t1 },

  // Pestañas
  pestanas:         { flexDirection: 'row', gap: 4, backgroundColor: C.headerBg, paddingHorizontal: 12, paddingBottom: 10 },
  pestana:          { flex: 1, paddingVertical: 9, paddingHorizontal: 4, alignItems: 'center', borderRadius: 8 },
  pestanaActiva:    { backgroundColor: 'rgba(255,255,255,0.14)' },
  pestanaTxt:       { color: 'rgba(255,255,255,0.65)', fontSize: 12.5, fontWeight: '600' },
  pestanaTxtActiva: { color: C.white, fontWeight: '700' },

  // Lista vacía
  vacioTitulo: { fontSize: 15, fontWeight: '700', color: C.t1, textAlign: 'center' },
  vacioTxt:    { fontSize: 13, color: C.t3, textAlign: 'center', marginTop: 4, lineHeight: 19 },
};
