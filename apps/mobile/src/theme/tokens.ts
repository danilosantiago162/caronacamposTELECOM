/** Tokens visuais tirados do mockup (azul-marinho + azul de destaque, cards brancos). */
export const colors = {
  navy: '#1B2A4E',
  navyDeep: '#132040',
  primary: '#2563EB',
  primaryPressed: '#1D4FC4',
  primarySoft: '#E6EEFD',
  background: '#F2F4F8',
  surface: '#FFFFFF',
  border: '#E1E6EF',
  text: '#1B2A4E',
  textMuted: '#6B7590',
  textOnDark: '#FFFFFF',
  textOnDarkMuted: '#A9B4CF',
  danger: '#D93A3A',
  dangerSoft: '#FDECEC',
  success: '#1F9D61',
  successSoft: '#E5F6EE',
  warning: '#B7791F',
  warningSoft: '#FDF4E3',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const typography = {
  hero: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '800' as const },
  heading: { fontSize: 17, fontWeight: '700' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, fontWeight: '600' as const },
  caption: { fontSize: 13, fontWeight: '400' as const },
  overline: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 1.2 },
};
