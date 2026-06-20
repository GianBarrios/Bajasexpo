/**
 * theme.js — Sistema de diseño unificado PAHOSA
 * Todos los módulos deben importar desde aquí.
 */

// ─── Colores ──────────────────────────────────────────────────────────────────
export const C = {
  // Brand
  headerBg:    '#0D2818',   // Header principal
  tabBg:       '#163D25',   // Barra de tabs
  primary:     '#1A6B35',   // Botones / acciones principales
  primaryDark: '#145228',   // Hover / activo
  accent:      '#27AE60',   // Acentos, checkmarks activos

  // Superficies
  bg:       '#EFF4F1',      // Fondo de página
  surface:  '#FFFFFF',      // Tarjetas y paneles
  surface2: '#F5F9F6',      // Superficie secundaria

  // Texto
  t1: '#0E1C13',            // Texto principal
  t2: '#3D5248',            // Texto secundario
  t3: '#7A9688',            // Texto muted / meta

  // Bordes
  border:  '#CCDAD3',       // Borde estándar
  borderL: '#E4EEE9',       // Borde suave

  // Semánticos
  success:  '#166534',
  successBg:'#DCFCE7',
  warning:  '#92400E',
  warningBg:'#FEF3C7',
  error:    '#991B1B',
  errorBg:  '#FEE2E2',
  info:     '#1E40AF',
  infoBg:   '#DBEAFE',

  // Overlay
  overlay: 'rgba(0,0,0,0.52)',
  white:   '#FFFFFF',
  disabled:'#A0ADB6',
};

// ─── Tipografía ───────────────────────────────────────────────────────────────
export const T = {
  xs:   10,
  sm:   12,
  base: 14,
  md:   15,
  lg:   17,
  xl:   20,
};

// ─── Radio de borde ───────────────────────────────────────────────────────────
export const R = {
  sm:   6,
  md:   10,
  lg:   14,
  xl:   20,
};

// ─── Sombras ─────────────────────────────────────────────────────────────────
export const SH = {
  card: {
    elevation: 2,
    shadowColor: '#1A3325',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
  },
  fab: {
    elevation: 5,
    shadowColor: '#0D2818',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
  },
  modal: {
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
  },
};

// ─── Componentes compartidos ──────────────────────────────────────────────────
export const SHARED = {
  // Header de pantalla
  header: {
    backgroundColor: C.headerBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  headerTitle: {
    color: C.white,
    fontSize: T.lg,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.13)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconTxt: { color: C.white, fontSize: 18 },

  // Botón "← Volver" — píldora ancha para texto
  headerBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    gap: 4,
  },
  headerBackTxt: {
    color: C.white,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
  },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: C.tabBg,
    borderBottomWidth: 0,
  },
  tab: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabActiva: { borderBottomColor: C.accent },
  tabTxt: { color: 'rgba(255,255,255,0.55)', fontSize: T.sm, fontWeight: '600' },
  tabTxtActivo: { color: C.white, fontWeight: '700', fontSize: T.sm },

  // Tarjeta
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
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
    borderColor: C.borderL,
    paddingHorizontal: 12,
    ...SH.card,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: T.base,
    color: C.t1,
  },

  // Sección título
  sectionTitle: {
    fontSize: T.xs,
    fontWeight: '800',
    color: C.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 14,
    paddingLeft: 8,
    borderLeftWidth: 3,
    borderLeftColor: C.accent,
  },

  // Input de campo
  inputLabel: {
    fontSize: T.xs,
    fontWeight: '700',
    color: C.t2,
    marginBottom: 5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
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
    letterSpacing: 0.3,
  },
  btnDisabled: { backgroundColor: C.disabled, ...{ elevation: 0, shadowOpacity: 0 } },

  // Badge de estado
  badge: {
    borderRadius: R.xl,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  badgeTxt: { fontSize: T.xs, fontWeight: '700' },

  // Vacío / empty state
  emptyWrap: {
    flex: 1, alignItems: 'center',
    justifyContent: 'center', padding: 40,
  },
  emptyIcoWrap: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: C.successBg,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 18,
  },
  emptyIco:    { fontSize: 40 },
  emptyTitle:  { fontSize: T.md, fontWeight: '700', color: C.t1, textAlign: 'center', marginBottom: 8 },
  emptySub:    { fontSize: T.sm, color: C.t3, textAlign: 'center', lineHeight: 20, marginBottom: 28 },
};
