/** Ripcord design tokens — extracted verbatim from OpenDesign assets/ripcord.css (:root). */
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
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;
export const type = {
  xs: 11, sm: 12.5, base: 14, md: 16, lg: 20, xl: 26, xxl: 34, xxxl: 44, display: 54,
} as const;
export const motion = { fast: 150, base: 240 } as const;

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
