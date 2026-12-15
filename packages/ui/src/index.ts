/** Aegis design tokens — extracted verbatim from OpenDesign assets/ripcord.css (:root). */
export const colors = {
  bg: '#0d0e0c', bg2: '#101110', surface: '#171916', surface2: '#1d201d', surface3: '#242823',
  ink: '#f2f1eb', ink2: '#b9bdb4', ink3: '#a6aca2', ink4: '#888e85',
  line: '#2b2f2a', line2: '#3a3f38', lineStrong: '#5c6359',
  signal: '#f28b45', signalInk: '#191006', signalSoft: 'rgba(242,139,69,0.12)',
  low: '#75b99a', lowSoft: 'rgba(117,185,154,0.12)',
  mod: '#d8b36b', modSoft: 'rgba(216,179,107,0.12)',
  elev: '#e68a4d', elevSoft: 'rgba(230,138,77,0.12)',
  crit: '#d86c66', critSoft: 'rgba(216,108,102,0.13)', danger: '#e26a5f',
} as const;

export const spacing = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 20, s6: 24, s8: 32, s10: 40, s12: 48 } as const;
export const radius = { xs: 6, sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;
export const type = {
  xs: 11, sm: 12.5, base: 14, md: 16, lg: 20, xl: 26, xxl: 34, xxxl: 44, display: 54,
} as const;
export const motion = { fast: 150, base: 240 } as const;

/** Inverse ink: text on an `ink` (bone) surface, e.g. active segment or toast. */
export const inkInverse = '#14160f';

/**
 * Font families as registered with expo-font (keys of the useFonts map).
 * OpenDesign: display = Geist, body = Inter, numbers = Geist Mono.
 * Android ignores fontWeight for custom families, so each weight is its own family.
 */
export const fonts = {
  display: 'Geist_500Medium',
  displaySemi: 'Geist_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  mono: 'GeistMono_400Regular',
  monoMedium: 'GeistMono_500Medium',
} as const;

type TextToken = {
  fontFamily: string;
  fontSize: number;
  lineHeight?: number;
  letterSpacing?: number;
  color: string;
  textTransform?: 'uppercase';
  fontVariant?: ['tabular-nums'];
  includeFontPadding?: boolean;
};
const tnum: ['tabular-nums'] = ['tabular-nums'];

/**
 * Type ramp — mirrors the OpenDesign classes (.h1…, .meta, .kicker, .value-*).
 * letter-spacing em values are converted to px at each size.
 * Financial values always use the mono ramp with tabular numerals.
 */
export const text = {
  h1: { fontFamily: fonts.display, fontSize: 30, lineHeight: 33, letterSpacing: -1.1, color: colors.ink, includeFontPadding: false },
  h2: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, letterSpacing: -0.78, color: colors.ink, includeFontPadding: false },
  h3: { fontFamily: fonts.display, fontSize: 19, lineHeight: 24, letterSpacing: -0.38, color: colors.ink, includeFontPadding: false },
  h4: { fontFamily: fonts.display, fontSize: 15, lineHeight: 20, letterSpacing: -0.08, color: colors.ink },
  title: { fontFamily: fonts.display, fontSize: 18, lineHeight: 23, letterSpacing: -0.36, color: colors.ink },
  lead: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: colors.ink2 },
  body: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20, color: colors.ink2 },
  bodyStrong: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 19, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.ink3 },
  label: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17, color: colors.ink3 },
  note: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 17, color: colors.ink4 },
  button: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 18, color: colors.ink },
  meta: { fontFamily: fonts.mono, fontSize: 10.5, lineHeight: 15, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.ink3 },
  kicker: { fontFamily: fonts.mono, fontSize: 10, lineHeight: 14, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.ink3 },
  micro: { fontFamily: fonts.mono, fontSize: 9.5, lineHeight: 13, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.ink4 },
  valueXl: { fontFamily: fonts.mono, fontSize: 42, lineHeight: 46, letterSpacing: -2.2, color: colors.ink, fontVariant: tnum, includeFontPadding: false },
  valueLg: { fontFamily: fonts.mono, fontSize: 26, lineHeight: 30, letterSpacing: -1, color: colors.ink, fontVariant: tnum, includeFontPadding: false },
  valueMd: { fontFamily: fonts.mono, fontSize: 18, lineHeight: 23, letterSpacing: -0.4, color: colors.ink, fontVariant: tnum },
  valueSm: { fontFamily: fonts.mono, fontSize: 13.5, lineHeight: 18, letterSpacing: -0.15, color: colors.ink, fontVariant: tnum },
  valueXs: { fontFamily: fonts.mono, fontSize: 11, lineHeight: 15, color: colors.ink3, fontVariant: tnum },
} satisfies Record<string, TextToken>;

export type RiskTone = 'low' | 'moderate' | 'elevated' | 'critical' | 'illiquid' | 'unknown';
export function riskColor(level: string): string {
  switch (level) {
    case 'low': return colors.low;
    case 'moderate': return colors.mod;
    case 'elevated': return colors.elev;
    case 'critical': return colors.crit;
    default: return colors.ink4;
  }
}
export function riskSoft(level: string): string {
  switch (level) {
    case 'low': return colors.lowSoft;
    case 'moderate': return colors.modSoft;
    case 'elevated': return colors.elevSoft;
    case 'critical': return colors.critSoft;
    default: return colors.surface2;
  }
}
export function riskLabel(level: string): string {
  return { low: 'Low risk', moderate: 'Moderate', elevated: 'Elevated', critical: 'Critical', illiquid: 'Illiquid', unknown: 'Unknown' }[level] ?? level;
}
