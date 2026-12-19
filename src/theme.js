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
