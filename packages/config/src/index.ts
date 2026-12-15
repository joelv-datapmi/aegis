/** Shared public config (no secrets). Provider keys exist only in apps/api env. */
export const APP = {
  name: 'Ripcord',
  tagline: 'Know your real exit value.',
  bundleId: 'com.ripcord.app',
  scheme: 'ripcord',
  siwsDomain: 'ripcord.app',
  feeToleranceBps: { tight: 50, default: 100, loose: 200 },
} as const;

export const KNOWN_MINTS = {
  SOL: 'So11111111111111111111111111111111111111112',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
} as const;
