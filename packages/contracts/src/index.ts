import { z } from 'zod';

export const riskLevelSchema = z.enum(['low', 'moderate', 'elevated', 'critical', 'illiquid', 'unknown']);
export type RiskLevel = z.infer<typeof riskLevelSchema>;

export const solanaAddressSchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, 'invalid Solana address');

export const positionSchema = z.object({
  mint: z.string().nullable(),
  symbol: z.string(),
  name: z.string(),
  decimals: z.number().int().min(0).max(18),
  balanceRaw: z.string().regex(/^[0-9]+$/),
  balanceUi: z.number().nullable(),
  priceUsd: z.string().nullable(),
  marketValueUsd: z.string().nullable(),
  estimatedExitUsd: z.string().nullable(),
  exitGapUsd: z.string().nullable(),
  exitGapPct: z.string().nullable(),
  priceImpactPct: z.string().nullable(),
  liquidityUsd: z.string().nullable(),
  primaryPool: z.string().nullable(),
  /** Token icon URL from CoinGecko onchain token data. Absent or null: the client shows the ticker badge. */
  logoUrl: z.string().url().nullable().optional(),
  riskLevel: riskLevelSchema,
  source: z.enum(['live', 'demo']),
  sampledAt: z.string(),
  methodology: z.string(),
});
export type Position = z.infer<typeof positionSchema>;

export const portfolioSchema = z.object({
  address: z.string(),
  source: z.enum(['live', 'demo']),
  fetchedAt: z.string(),
  stale: z.boolean(),
  totalMarketValueUsd: z.string().nullable(),
  totalEstimatedExitUsd: z.string().nullable(),
  exitGapUsd: z.string().nullable(),
  exitGapPct: z.string().nullable(),
  positions: z.array(positionSchema),
  partial: z.boolean(),
  warnings: z.array(z.string()),
});
export type Portfolio = z.infer<typeof portfolioSchema>;

export const alertSchema = z.object({
  id: z.string(), title: z.string(), body: z.string(), severity: z.enum(['critical', 'elevated', 'moderate', 'info']),
  symbol: z.string().nullable(), occurredAt: z.string(), relativeLabel: z.string(),
  observedFact: z.string(), inference: z.string().nullable(), kind: z.enum(['exit', 'liquidity', 'transfer', 'swap', 'concentration', 'pool', 'info']),
});
export type AlertItem = z.infer<typeof alertSchema>;

export const dashboardSchema = z.object({
  portfolio: portfolioSchema,
  riskCounts: z.record(z.string(), z.number()),
  alerts: z.array(alertSchema),
  exposure: z.array(z.object({ symbol: z.string(), sharePct: z.string() })),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

export const exitQuoteSchema = z.object({
  source: z.enum(['jupiter-live', 'demo-model', 'pool-model']),
  inputMint: z.string(), outputMint: z.string(), amountRaw: z.string(),
  outAmountRaw: z.string().nullable(), minimumOutRaw: z.string().nullable(),
  outAmountUi: z.string().nullable(), minimumOutUi: z.string().nullable(),
  priceImpactPct: z.string().nullable(), routeLabel: z.string().nullable(),
  slippageBps: z.number().int(), fetchedAt: z.string(), expiresAt: z.string(),
  quoteResponse: z.unknown().optional(),
});
export type ExitQuote = z.infer<typeof exitQuoteSchema>;

export const exitTransactionRequestSchema = z.object({
  walletAddress: solanaAddressSchema,
  inputMint: z.string().min(1), outputMint: z.string().min(1),
  amountRaw: z.string().regex(/^[1-9][0-9]*$/),
  slippageBps: z.number().int().min(1).max(5000).default(100),
});
export type ExitTransactionRequest = z.infer<typeof exitTransactionRequestSchema>;

export const siwsNonceRequestSchema = z.object({ address: solanaAddressSchema });
export const siwsVerifyRequestSchema = z.object({
  address: solanaAddressSchema, domain: z.string().min(1), uri: z.string().min(1),
  statement: z.string().min(1), version: z.string().default('1'), chainId: z.string().min(1),
  nonce: z.string().min(8), issuedAt: z.string().min(1), expirationTime: z.string().min(1),
  notBefore: z.string().min(1).optional(), requestId: z.string().min(1).optional(),
  resources: z.array(z.string().min(1)).optional(),
  signatureBase64: z.string().min(1),
});
export type SiwsVerifyRequest = z.infer<typeof siwsVerifyRequestSchema>;

export const apiErrorSchema = z.object({ error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }) });
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

export const healthSchema = z.object({ ok: z.literal(true), service: z.string(), time: z.string(), providers: z.object({ coingecko: z.string(), jupiter: z.string(), solanaRpc: z.string() }) });
