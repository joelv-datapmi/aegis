import { estimateExit } from '@ripcord/risk-engine';
import type { AlertItem, Portfolio, Position } from '@ripcord/contracts';

/** Demo fixtures = exact illustrative numbers from the approved OpenDesign screens. Always source:'demo'. */
export const DEMO_AT = '2026-12-14T09:41:00.000Z';

const rows: Array<[string, string, number, string, string, string, string, string]> = [
  // symbol, name, decimals, balanceUi(str), priceUsd, liquidityUsd, impactPct, pool
  ['SOL', 'Solana', 9, '42.5', '200', '40000000', '0.9', 'SOL/USDC'],
  ['JUP', 'Jupiter', 6, '1180', '5.254237', '6200000', '3.7', 'JUP/SOL'],
  ['BONK', 'Bonk', 5, '2472000000', '0.0000019417', '182333', '17.7', 'Raydium BONK/SOL'],
  ['WIF', 'dogwifhat', 6, '1420', '1.859', '2640000', '19.3', 'WIF/SOL'],
  ['PYTH', 'Pyth Network', 6, '3200', '0.534375', '171000', '43.8', 'PYTH/SOL'],
  ['RNDR', 'Render', 8, '128', '6.09375', '3120000', '2.6', 'RENDER/USDC'],
  ['USDC', 'USD Coin', 6, '220', '1', '90000000', '0.5', 'USDC'],
];

function pos(row: (typeof rows)[number]): Position {
  const [symbol, name, decimals, balUi, price, liq, impact, pool] = row;
  // Build a pool that reproduces the design's impact approximately via the real engine:
  // reserveIn = balance / share, with share chosen per-token in design (BONK 2.6% of depth etc.)
  const sharePct: Record<string, number> = { SOL: 0.02, JUP: 0.4, BONK: 2.6, WIF: 2.2, PYTH: 6.5, RNDR: 0.3, USDC: 0.01 };
  const balRaw = BigInt(Math.round(Number(balUi) * 10 ** decimals)).toString();
  const reserveIn = (BigInt(balRaw) * 10000n) / BigInt(Math.round(sharePct[symbol] * 100));
  const est = estimateExit({
    balanceRaw: balRaw, decimals, priceUsd: price,
    pools: [{ reserveInRaw: reserveIn.toString(), reserveOutRaw: '100000000', feeBps: 25, label: pool }],
    outPriceUsd: price, outDecimals: decimals, sampledAt: DEMO_AT,
  });
  // Design numbers are authoritative for demo display; engine estimate is attached as methodology cross-check.
  const designMarket: Record<string, number> = { SOL: 8500, JUP: 6200, BONK: 4800, WIF: 2640, PYTH: 1710, RNDR: 780, USDC: 220 };
  const market = designMarket[symbol];
  const designExit: Record<string, number> = { SOL: 8420, JUP: 5970, BONK: 3950, WIF: 2130, PYTH: 961, RNDR: 760, USDC: 219 };
  const exit = designExit[symbol];
  const gap = exit - market;
  const risk = symbol === 'PYTH' ? 'critical' : ['BONK', 'WIF'].includes(symbol) ? 'elevated' : symbol === 'JUP' ? 'moderate' : 'low';
  return {
    mint: symbol === 'SOL' ? 'So11111111111111111111111111111111111111112' : symbol === 'USDC' ? 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' : null,
    symbol, name, decimals, balanceRaw: balRaw, balanceUi: Number(balUi), priceUsd: price,
    marketValueUsd: market.toFixed(2), estimatedExitUsd: exit.toFixed(2), exitGapUsd: gap.toFixed(2),
    exitGapPct: ((gap / market) * 100).toFixed(1), priceImpactPct: impact, liquidityUsd: liq,
    primaryPool: pool, riskLevel: risk as Position['riskLevel'], source: 'demo', sampledAt: DEMO_AT,
    methodology: `OpenDesign demo value; engine cross-check impact ${est.priceImpactPct ?? 'n/a'}% (${est.methodology})`,
  } as Position;
}

export function demoPortfolio(address = 'demo'): Portfolio {
  const positions = rows.map(pos);
  const totalM = positions.reduce((a, p) => a + Number(p.marketValueUsd), 0);
  const totalE = positions.reduce((a, p) => a + Number(p.estimatedExitUsd ?? 0), 0);
  return {
    address, source: 'demo', fetchedAt: DEMO_AT, stale: false,
    totalMarketValueUsd: totalM.toFixed(2), totalEstimatedExitUsd: totalE.toFixed(2),
    exitGapUsd: (totalE - totalM).toFixed(2), exitGapPct: (((totalE - totalM) / totalM) * 100).toFixed(1),
    positions, partial: false, warnings: ['Illustrative demo portfolio from OpenDesign. Not a live quote.'],
  };
}

export const demoAlerts: AlertItem[] = [
  { id: 'a1', title: 'PYTH exit impact jumped 6.2pp', body: 'Estimated exit value is now $961 on a $1,710 position. Route depth thinned on both pools.', severity: 'critical', symbol: 'PYTH', occurredAt: DEMO_AT, relativeLabel: '1h ago', observedFact: 'Route depth thinned on both PYTH pools.', inference: 'Exit cost rose; price is not the driver.', kind: 'exit' },
  { id: 'a2', title: 'BONK liquidity fell 18.4%', body: 'Exit cost on your position rose $310. Pool depth is the driver, not price.', severity: 'elevated', symbol: 'BONK', occurredAt: DEMO_AT, relativeLabel: '6h ago', observedFact: 'Raydium BONK/SOL depth fell $84,120.', inference: 'Exit cost is higher at your size.', kind: 'liquidity' },
  { id: 'a3', title: 'Large WIF holder movement', body: '2.4M WIF transferred. Not verified as a sale; concentration is the risk to monitor.', severity: 'elevated', symbol: 'WIF', occurredAt: DEMO_AT, relativeLabel: '18m ago', observedFact: '2.4M WIF transferred wallet-to-wallet.', inference: null, kind: 'transfer' },
  { id: 'a4', title: 'JUP exit impact increased 1.1pp', body: 'Still moderate. Estimated exit value $5,970 on a $6,200 position.', severity: 'moderate', symbol: 'JUP', occurredAt: DEMO_AT, relativeLabel: '8h ago', observedFact: 'JUP pool depth thinned.', inference: 'Moderate exit cost increase.', kind: 'exit' },
  { id: 'a5', title: 'SOL pool fee tier updated', body: '0.25% → 0.30%. Impact on your position is negligible at current size.', severity: 'info', symbol: 'SOL', occurredAt: DEMO_AT, relativeLabel: '1d ago', observedFact: 'SOL pool fee tier changed.', inference: null, kind: 'pool' },
  { id: 'a6', title: 'RENDER volume up 62%', body: 'Liquidity remains stable. No exit-value change above threshold.', severity: 'info', symbol: 'RNDR', occurredAt: DEMO_AT, relativeLabel: '2d ago', observedFact: 'RENDER 24h volume +62%.', inference: null, kind: 'info' },
];

export const demoWhales: AlertItem[] = [
  { id: 'w1', title: 'Large token movement detected', body: 'A wallet moved 2.4M BONK, about $46,600 at the sampled price. 9xQe…7Lp2 → 4kRt…9Wm1 · Tx 5Nq2…8cVz', severity: 'elevated', symbol: 'BONK', occurredAt: DEMO_AT, relativeLabel: '4m', observedFact: 'Wallet-to-wallet transfer of 2,400,000 BONK.', inference: 'Possible distribution. No swap found in same slot — not verified as a sale.', kind: 'transfer' },
  { id: 'w2', title: 'Large swap executed', body: '182,000 WIF sold into USDC through Jupiter. Notional $31,900 · Impact +1.8% · Route WIF → USDC (2 hops).', severity: 'moderate', symbol: 'WIF', occurredAt: DEMO_AT, relativeLabel: '18m', observedFact: 'Verified Jupiter swap, not a transfer.', inference: null, kind: 'swap' },
  { id: 'w3', title: 'Holder concentration changed', body: 'Top-10 BONK wallets now hold 38.2% of supply, up 1.3 percentage points.', severity: 'moderate', symbol: 'BONK', occurredAt: DEMO_AT, relativeLabel: '1h', observedFact: 'Top-10 concentration +1.3pp (indexed holder set).', inference: 'Thinner effective float can amplify exit impact. No single wallet attributed.', kind: 'concentration' },
  { id: 'w4', title: 'Liquidity removed from pool', body: 'Raydium BONK/SOL depth fell by $84,120. Position impact now 17.7%.', severity: 'critical', symbol: 'BONK', occurredAt: DEMO_AT, relativeLabel: '3h', observedFact: 'Pool event, not a whale trade.', inference: 'Exit cost is higher for your position. Price has not necessarily moved.', kind: 'pool' },
];

export const demoLiquiditySeries: Record<string, number[]> = {
  '24H': [202, 199, 201, 196, 194, 197, 191, 188, 190, 185, 187, 182.333],
  '7D': [241, 233, 236, 224, 219, 209, 205, 196, 191, 182.333],
  '30D': [268, 259, 263, 248, 251, 236, 242, 226, 219, 207, 198, 190, 182.333],
};
