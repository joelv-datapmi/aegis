import { describe, expect, it } from 'vitest';
import { classifyRisk, constantProductSell, dec, dToString, estimateExit, impactAtNotionals, rawToDecimal } from './index.js';

describe('decimal helpers', () => {
  it('parses and formats without floats', () => {
    expect(dToString(dec('4800.00'))).toBe('4800');
    expect(dToString(rawToDecimal(247200000000n, 5))).toBe('2472000');
    expect(dToString(dec('0.00001942'))).toBe('0.00001942');
  });
  it('rejects invalid decimals', () => { expect(() => dec('1e3')).toThrow(); expect(() => dec('')).toThrow(); });
});

describe('constantProductSell', () => {
  const pool = { reserveInRaw: '1000000000000', reserveOutRaw: '1000000000000', feeBps: 25, label: 'Test/SOL' };
  it('tiny trade has near-zero impact', () => {
    const r = constantProductSell({ amountInRaw: '1000000', pool });
    expect(BigInt(r.priceImpactBps)).toBeLessThan(100n);
    expect(BigInt(r.outRaw)).toBeGreaterThan(0n);
  });
  it('large trade impact grows and respects fees', () => {
    const small = constantProductSell({ amountInRaw: '10000000000', pool });
    const large = constantProductSell({ amountInRaw: '200000000000', pool });
    expect(BigInt(large.priceImpactBps)).toBeGreaterThan(BigInt(small.priceImpactBps));
    expect(BigInt(large.feeRaw)).toBeGreaterThan(0n);
  });
  it('zero liquidity throws (never silently zero)', () => {
    expect(() => constantProductSell({ amountInRaw: '1', pool: { ...pool, reserveInRaw: '0' } })).toThrow(/illiquid/);
  });
  it('zero amount returns zero out', () => {
    expect(constantProductSell({ amountInRaw: '0', pool }).outRaw).toBe('0');
  });
  it('invalid raw / fee rejected', () => {
    expect(() => constantProductSell({ amountInRaw: '-1', pool })).toThrow();
    expect(() => constantProductSell({ amountInRaw: '1', pool: { ...pool, feeBps: 10000 } })).toThrow();
  });
});

describe('estimateExit', () => {
  const base = {
    balanceRaw: '4800000000', decimals: 6, priceUsd: '1',
    pools: [{ reserveInRaw: '24000000000', reserveOutRaw: '24000000', feeBps: 25, label: 'T/USDC' }],
    outPriceUsd: '1', outDecimals: 6, sampledAt: '2026-12-14T09:41:00Z',
  };
  it('market value from raw balance and decimals', () => {
    const e = estimateExit(base);
    expect(e.marketValueUsd).toBe('4800');
    expect(e.estimatedExitUsd).not.toBeNull();
    expect(Number(e.exitGapPct!)).toBeLessThan(-5);
    expect(['moderate', 'elevated', 'critical']).toContain(e.riskLevel);
  });
  it('missing depth => illiquid partial, null exit (not zero)', () => {
    const e = estimateExit({ ...base, pools: [] });
    expect(e.riskLevel).toBe('illiquid'); expect(e.estimatedExitUsd).toBeNull(); expect(e.partial).toBe(true);
  });
  it('extreme position vs shallow pool => critical, gap bounded > -100%', () => {
    const e = estimateExit({ ...base, balanceRaw: '24000000000' });
    expect(e.riskLevel).toBe('critical');
    expect(Number(e.exitGapPct!)).toBeGreaterThan(-100);
  });
  it('fees above proceeds clamp exit to zero, gap never below -100%', () => {
    const e = estimateExit({ ...base, feesUsd: '999999' });
    expect(e.estimatedExitUsd).toBe('0');
    expect(Number(e.exitGapPct!)).toBeGreaterThanOrEqual(-100);
  });
  it('large position share elevates a moderate-impact exit', () => {
    expect(classifyRisk({ priceImpactBps: 600n, liquidityUsd: null, positionShareOfDepthBps: 2500n })).toBe('elevated');
    expect(classifyRisk({ priceImpactBps: 600n, liquidityUsd: null })).toBe('moderate');
  });
  it('impactAtNotionals is monotonic', () => {
    const rows = impactAtNotionals({ pool: base.pools[0], inDecimals: 6, priceUsd: '1', notionalsUsd: ['100', '1000', '10000'] });
    expect(Number(rows[2].priceImpactPct)).toBeGreaterThan(Number(rows[0].priceImpactPct));
  });
});
