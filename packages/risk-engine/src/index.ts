/**
 * Ripcord exit-risk engine.
 * Pure bigint / decimal-string math. No floats touch token amounts, fees or USD values.
 * Pool model: constant-product sell with fee, x*y=k — an approximation, labelled as such.
 */

export type RiskLevel = 'low' | 'moderate' | 'elevated' | 'critical' | 'illiquid' | 'unknown';

/** Decimal represented as bigint scaled by 10^scale. */
export interface Decimal { v: bigint; s: number }

export function dec(input: string): Decimal {
  const t = input.trim();
  if (!/^-?[0-9]*(\.[0-9]*)?$/.test(t) || t === '' || t === '-' || t === '.') throw new Error(`invalid decimal: ${input}`);
  const neg = t.startsWith('-');
  const [whole, frac = ''] = (neg ? t.slice(1) : t).split('.');
  const digits = `${whole || '0'}${frac}` || '0';
  let v = BigInt(digits);
  if (neg) v = -v;
  return normalize({ v, s: frac.length });
}
export function normalize(d: Decimal): Decimal {
  let { v, s } = d;
  if (v === 0n) return { v: 0n, s: 0 };
  while (s > 0 && v % 10n === 0n) { v /= 10n; s -= 1; }
  return { v, s };
}
/** Align two decimals to a common scale. */
function align(a: Decimal, b: Decimal): [bigint, bigint, number] {
  const s = Math.max(a.s, b.s);
  return [a.v * 10n ** BigInt(s - a.s), b.v * 10n ** BigInt(s - b.s), s];
}
export function dAdd(a: Decimal, b: Decimal): Decimal { const [x, y, s] = align(a, b); return normalize({ v: x + y, s }); }
export function dSub(a: Decimal, b: Decimal): Decimal { const [x, y, s] = align(a, b); return normalize({ v: x - y, s }); }
export function dMul(a: Decimal, b: Decimal): Decimal { return normalize({ v: a.v * b.v, s: a.s + b.s }); }
/** a / b, truncated to `scale` decimals. Throws on zero divisor. */
export function dDiv(a: Decimal, b: Decimal, scale = 12): Decimal {
  if (b.v === 0n) throw new Error('division by zero');
  const num = a.v * 10n ** BigInt(b.s + scale);
  const den = b.v * 10n ** BigInt(a.s);
  let q = num / den;
  // bigint division truncates toward zero; fine for reporting (documented truncation).
  return normalize({ v: q, s: scale });
}
export function dToString(d: Decimal): string {
  const n = normalize(d);
  const neg = n.v < 0n;
  const digits = (neg ? -n.v : n.v).toString().padStart(n.s + 1, '0');
  const whole = n.s === 0 ? digits : digits.slice(0, digits.length - n.s);
  const frac = n.s === 0 ? '' : `.${digits.slice(digits.length - n.s)}`;
  return `${neg ? '-' : ''}${whole}${frac}`;
}
/** Raw integer token amount -> decimal UI amount. */
export function rawToDecimal(raw: bigint, decimals: number): Decimal {
  if (decimals < 0) throw new Error('decimals must be >= 0');
  return normalize({ v: raw, s: decimals });
}
export function parseRaw(raw: string): bigint {
  if (!/^[0-9]+$/.test(raw)) throw new Error(`invalid raw amount: ${raw}`);
  return BigInt(raw);
}

export interface PoolDepth {
  /** Reserve of the token being sold, smallest units. */
  reserveInRaw: string;
  /** Reserve of the token being bought, smallest units. */
  reserveOutRaw: string;
  feeBps: number;
  label: string;
}

export interface CpSellResult {
  outRaw: string;
  feeRaw: string;
  /** Basis points of price impact vs spot pool price (stringified bigint). */
  priceImpactBps: string;
}

/**
 * Constant-product sell: out = a*R_out / (R_in + a), a = amountIn*(1-fee).
 * Integer (floor) division, matching AMM integer math direction.
 */
export function constantProductSell(args: { amountInRaw: string; pool: PoolDepth }): CpSellResult {
  const amountIn = parseRaw(args.amountInRaw);
  const reserveIn = parseRaw(args.pool.reserveInRaw);
  const reserveOut = parseRaw(args.pool.reserveOutRaw);
  const feeBps = args.pool.feeBps;
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps >= 10_000) throw new Error('feeBps out of range');
  if (amountIn === 0n) return { outRaw: '0', feeRaw: '0', priceImpactBps: '0' };
  if (reserveIn === 0n || reserveOut === 0n) throw new Error('illiquid pool: zero reserve');
  const feeRaw = (amountIn * BigInt(feeBps)) / 10_000n;
  const effectiveIn = amountIn - feeRaw;
  const out = (effectiveIn * reserveOut) / (reserveIn + effectiveIn);
  // impact = 1 - (out/amountIn) / (reserveOut/reserveIn)
  const numerator = amountIn * reserveOut - out * reserveIn;
  const impactBps = numerator <= 0n ? 0n : (numerator * 10_000n) / (amountIn * reserveOut);
  return { outRaw: out.toString(), feeRaw: feeRaw.toString(), priceImpactBps: impactBps.toString() };
}

export function classifyRisk(args: {
  priceImpactBps: bigint;
  liquidityUsd: Decimal | null;
  positionShareOfDepthBps?: bigint;
}): RiskLevel {
  if (args.liquidityUsd !== null && args.liquidityUsd.v === 0n) return 'illiquid';
  const b = args.priceImpactBps;
  if (b >= 3_000n) return 'critical';
  if (b >= 1_500n || (args.positionShareOfDepthBps !== undefined && args.positionShareOfDepthBps >= 2_000n)) return 'elevated';
  if (b >= 500n) return 'moderate';
  return 'low';
}

export interface PositionInput {
  balanceRaw: string;
  decimals: number;
  priceUsd: string;
  /** Pools containing the sold token; the estimator uses the deepest (by reserveIn) and labels it. */
  pools: PoolDepth[];
  /** Buy-token price in USD (decimal string). Required for a USD exit estimate. */
  outPriceUsd: string | null;
  outDecimals: number;
  /** Fixed/known fees charged outside the pool fee, USD. */
  feesUsd?: string;
  sampledAt: string;
}

export interface ExitEstimate {
  marketValueUsd: string;
  estimatedExitUsd: string | null;
  exitGapUsd: string | null;
  exitGapPct: string | null;
  priceImpactPct: string | null;
  priceImpactBps: string | null;
  liquidityUsd: string | null;
  riskLevel: RiskLevel;
  methodology: string;
  sampledAt: string;
  poolLabel: string | null;
  partial: boolean;
}

export function estimateExit(input: PositionInput): ExitEstimate {
  const method = 'constant-product pool model against sampled depth (approximation, not a live quote)';
  const balance = parseRaw(input.balanceRaw);
  const price = dec(input.priceUsd);
  const market = dMul(rawToDecimal(balance, input.decimals), price);
  const base: Omit<ExitEstimate, 'estimatedExitUsd' | 'exitGapUsd' | 'exitGapPct' | 'priceImpactPct' | 'priceImpactBps' | 'riskLevel' | 'partial'> = {
    marketValueUsd: dToString(market), liquidityUsd: null, methodology: method, sampledAt: input.sampledAt, poolLabel: null,
  };
  if (balance === 0n) return { ...base, estimatedExitUsd: '0', exitGapUsd: '0', exitGapPct: '0', priceImpactPct: '0', priceImpactBps: '0', riskLevel: 'low', partial: false };
  const pools = input.pools.filter((p) => { try { return parseRaw(p.reserveInRaw) > 0n && parseRaw(p.reserveOutRaw) > 0n; } catch { return false; } });
  if (pools.length === 0 || input.outPriceUsd === null) {
    return { ...base, estimatedExitUsd: null, exitGapUsd: null, exitGapPct: null, priceImpactPct: null, priceImpactBps: null, riskLevel: 'illiquid', partial: true };
  }
  pools.sort((a, b) => {
    const x = parseRaw(b.reserveInRaw), y = parseRaw(a.reserveInRaw);
    return x > y ? 1 : x < y ? -1 : 0;
  });
  const pool = pools[0];
  const sell = constantProductSell({ amountInRaw: input.balanceRaw, pool });
  const outUsd = dMul(rawToDecimal(parseRaw(sell.outRaw), input.outDecimals), dec(input.outPriceUsd));
  const fees = dec(input.feesUsd ?? '0');
  const rawExit = dSub(outUsd, fees);
  const exitUsd = rawExit.v < 0n ? dec('0') : rawExit;
  const gap = dSub(exitUsd, market);
  const gapPct = market.v === 0n ? dec('0') : dMul(dDiv(gap, market, 12), dec('100'));
  const impactBps = parseRaw(sell.priceImpactBps);
  const reserveIn = parseRaw(pool.reserveInRaw);
  const shareBps = reserveIn === 0n ? 0n : (balance * 10_000n) / (reserveIn + balance);
  const liquidityUsd = dMul(rawToDecimal(reserveIn, input.decimals), price);
  return {
    ...base,
    estimatedExitUsd: dToString(exitUsd),
    exitGapUsd: dToString(gap),
    exitGapPct: dToString(gapPct),
    priceImpactPct: dToString(dDiv(dec(sell.priceImpactBps), dec('100'), 8)),
    priceImpactBps: sell.priceImpactBps,
    liquidityUsd: dToString(liquidityUsd),
    riskLevel: classifyRisk({ priceImpactBps: impactBps, liquidityUsd, positionShareOfDepthBps: shareBps }),
    poolLabel: pool.label,
    partial: false,
  };
}

/** Impact table for position-size analysis: pct impact at several USD notionals. */
export function impactAtNotionals(args: {
  pool: PoolDepth;
  inDecimals: number;
  priceUsd: string;
  notionalsUsd: string[];
}): Array<{ notionalUsd: string; priceImpactPct: string }> {
  const price = dec(args.priceUsd);
  return args.notionalsUsd.map((n) => {
    const ui = dDiv(dec(n), price, 12);
    // raw = ui * 10^inDecimals (integer truncation)
    const scaled = normalize({ v: ui.v * 10n ** BigInt(args.inDecimals), s: ui.s });
    const raw = (scaled.v / 10n ** BigInt(scaled.s)).toString();
    const r = constantProductSell({ amountInRaw: raw, pool: args.pool });
    return { notionalUsd: n, priceImpactPct: dToString(dDiv(dec(r.priceImpactBps), dec('100'), 8)) };
  });
}
