import type { AlertItem, Position } from '@ripcord/contracts';

/** Exact OpenDesign demo fixtures. Everything here is illustrative sample data, labelled demo in UI. */
export const DEMO_AT = '2026-12-14T09:41:00.000Z';
export const DEMO_ADDRESS = '7xKQ…f3Rm';

type Row = [string, string, number, string, number, string, string, string, string, string];
const ROWS: Row[] = [
  ['SOL', 'Solana', 9, '42.5', 8500, '8420.00', '-0.9', 'Low risk', '40000000', 'SOL/USDC'],
  ['JUP', 'Jupiter', 6, '1180', 6200, '5970.00', '-3.7', 'Moderate', '6200000', 'JUP/SOL'],
  ['BONK', 'Bonk', 5, '2472000000', 4800, '3950.00', '-17.7', 'Elevated', '182333', 'Raydium BONK/SOL'],
  ['WIF', 'dogwifhat', 6, '1420', 2640, '2130.00', '-19.3', 'Elevated', '2640000', 'WIF/SOL'],
  ['PYTH', 'Pyth Network', 6, '3200', 1710, '961.00', '-43.8', 'Critical', '171000', 'PYTH/SOL'],
  ['RNDR', 'Render', 8, '128', 780, '760.00', '-2.6', 'Low risk', '3120000', 'RENDER/USDC'],
  ['USDC', 'USD Coin', 6, '220', 220, '219.00', '-0.5', 'Low risk', '90000000', 'USDC'],
];
const MINTS: Record<string, string | null> = {
  SOL: 'So11111111111111111111111111111111111111112',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
};
const IMPACT: Record<string, string> = { SOL: '0.9', JUP: '3.7', BONK: '17.7', WIF: '19.3', PYTH: '43.8', RNDR: '2.6', USDC: '0.5' };
const LEVEL: Record<string, Position['riskLevel']> = { SOL: 'low', RNDR: 'low', USDC: 'low', JUP: 'moderate', BONK: 'elevated', WIF: 'elevated', PYTH: 'critical' };

export const demoPositions: Position[] = ROWS.map(([symbol, name, decimals, balUi, market, exit, gapPct, , liq, pool]) => ({
  mint: MINTS[symbol] ?? null,
  symbol, name, decimals,
  // BONK: 2,472,000,000 UI × 10^5 dp = 247,200,000,000,000 raw (must match balanceUi/decimals).
  balanceRaw: symbol === 'BONK' ? '247200000000000' : String(Math.round(Number(balUi) * 10 ** decimals)),
  balanceUi: Number(balUi),
  priceUsd: String(market / Number(balUi)),
  marketValueUsd: market.toFixed(2), estimatedExitUsd: exit,
  exitGapUsd: (Number(exit) - market).toFixed(2), exitGapPct: gapPct,
  priceImpactPct: IMPACT[symbol], liquidityUsd: liq, primaryPool: pool,
  riskLevel: LEVEL[symbol], source: 'demo', sampledAt: DEMO_AT,
  methodology: 'OpenDesign illustrative demo — constant-product model against sampled depth. Not a live quote.',
}));

export const demoPortfolioTotals = { market: '24850.00', exit: '22410.00', gapUsd: '-2440.00', gapPct: '-9.8' };

export const demoAlerts: AlertItem[] = [
  { id: 'a1', title: 'PYTH exit impact jumped 6.2pp', body: 'Estimated exit value is now $961 on a $1,710 position. Route depth thinned on both pools.', severity: 'critical', symbol: 'PYTH', occurredAt: DEMO_AT, relativeLabel: '1h', observedFact: 'Route depth thinned on both PYTH pools.', inference: 'Exit cost rose; price is not the driver.', kind: 'exit' },
  { id: 'a2', title: 'BONK liquidity fell 18.4%', body: 'Exit cost on your position rose $310. Pool depth is the driver, not price.', severity: 'elevated', symbol: 'BONK', occurredAt: DEMO_AT, relativeLabel: '6h', observedFact: 'Raydium BONK/SOL depth fell $84,120.', inference: 'Exit cost is higher at your size.', kind: 'liquidity' },
  { id: 'a3', title: 'Large WIF holder movement', body: '2.4M WIF transferred. Not verified as a sale; concentration is the risk to monitor.', severity: 'elevated', symbol: 'WIF', occurredAt: DEMO_AT, relativeLabel: '18m', observedFact: '2.4M WIF transferred wallet-to-wallet.', inference: null, kind: 'transfer' },
  { id: 'a4', title: 'JUP exit impact increased 1.1pp', body: 'Still moderate. Estimated exit value $5,970 on a $6,200 position.', severity: 'moderate', symbol: 'JUP', occurredAt: DEMO_AT, relativeLabel: '8h', observedFact: 'JUP pool depth thinned.', inference: 'Moderate exit cost increase.', kind: 'exit' },
  { id: 'a5', title: 'SOL pool fee tier updated', body: '0.25% → 0.30%. Impact on your position is negligible at current size.', severity: 'info', symbol: 'SOL', occurredAt: DEMO_AT, relativeLabel: '1d', observedFact: 'SOL pool fee tier changed.', inference: null, kind: 'pool' },
  { id: 'a6', title: 'RENDER volume up 62%', body: 'Liquidity remains stable. No exit-value change above threshold.', severity: 'info', symbol: 'RNDR', occurredAt: DEMO_AT, relativeLabel: '2d', observedFact: 'RENDER 24h volume +62%.', inference: null, kind: 'info' },
];

export const demoWhales: AlertItem[] = [
  { id: 'w1', title: 'Large token movement detected', body: 'A wallet moved 2.4M BONK, about $46,600 at the sampled price.', severity: 'elevated', symbol: 'BONK', occurredAt: DEMO_AT, relativeLabel: '4m', observedFact: '9xQe…7Lp2 → 4kRt…9Wm1 · 2,400,000 BONK · Tx 5Nq2…8cVz', inference: 'Possible distribution. No swap found in the same slot, so this is not verified as a sale.', kind: 'transfer' },
  { id: 'w2', title: 'Large swap executed', body: '182,000 WIF sold into USDC through Jupiter. Verified swap, not a transfer.', severity: 'moderate', symbol: 'WIF', occurredAt: DEMO_AT, relativeLabel: '18m', observedFact: 'Notional $31,900 · Impact +1.8% · Route WIF → USDC (2 hops)', inference: null, kind: 'swap' },
  { id: 'w3', title: 'Holder concentration changed', body: 'Top-10 BONK wallets now hold 38.2% of supply, up 1.3 percentage points.', severity: 'moderate', symbol: 'BONK', occurredAt: DEMO_AT, relativeLabel: '1h', observedFact: 'Change +1.3pp · Top 10: 38.2% of supply · Source: indexed holder set', inference: 'Thinner effective float can amplify exit impact. No single wallet was attributed.', kind: 'concentration' },
  { id: 'w4', title: 'Liquidity removed from pool', body: 'Raydium BONK/SOL depth fell by $84,120. This is a pool event, not a whale trade.', severity: 'critical', symbol: 'BONK', occurredAt: DEMO_AT, relativeLabel: '3h', observedFact: 'Pool: Raydium BONK/SOL · Depth −$84,120 · Impact 17.7% at your size', inference: 'Exit cost is higher for your position. Price has not necessarily moved.', kind: 'pool' },
];

export const liquiditySeries: Record<string, number[]> = {
  '24H': [202, 199, 201, 196, 194, 197, 191, 188, 190, 185, 187, 182.3],
  '7D': [241, 233, 236, 224, 219, 209, 205, 196, 191, 182.3],
  '30D': [268, 259, 263, 248, 251, 236, 242, 226, 219, 207, 198, 190, 182.3],
};
export const liquidityX: Record<string, string[]> = {
  '24H': ['00', '04', '08', '12', '16', '20', 'now'],
  '7D': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  '30D': ['Nov 15', 'Nov 22', 'Nov 29', 'Dec 7', 'Today'],
};
