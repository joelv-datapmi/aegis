import { colors, spacing, text } from '@ripcord/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BottomSheet, Button, CompareBar, DataRow, EmptyState, GapCallout, Note, Pill, Readout, Screen, Section, StateBanner, TimelineItem, TokenAvatar,
  TopBar, formatRaw, money, moneyCompact, pct, tokenAmount,
  CoinGeckoAttribution,
} from '@/components/ripcord/ui';
import { fetchExitQuote } from './api';
import { demoPositions } from './demo-data';
import { useRc } from './store';
import { usePortfolio } from './use-portfolio';

const USDC_DECIMALS = 6; // exit-quote output mint defaults to USDC server-side

export function ExitRealityScreen() {
  const { symbol = 'BONK' } = useLocalSearchParams<{ symbol: string }>();
  const router = useRouter();
  const { mode } = useRc();
  const q = usePortfolio();
  const p = mode === 'live' ? q.data?.positions.find((x) => x.symbol === symbol) : demoPositions.find((x) => x.symbol === symbol);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quote, setQuote] = useState<{ out: string; min: string; impact: string; route: string; fetchedAt: string } | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [secs, setSecs] = useState(30);
  const [showMethod, setShowMethod] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  function startCountdown() {
    if (timer.current) clearInterval(timer.current);
    setSecs(30);
    timer.current = setInterval(() => setSecs((s) => { if (s <= 1) { if (timer.current) clearInterval(timer.current); return 0; } return s - 1; }), 1000);
  }

  async function getQuote() {
    setQuoteOpen(true); setLoadingQuote(true); setQuoteError(null);
    try {
      if (mode === 'demo' || !p?.mint) {
        // Demo model quote from OpenDesign — explicitly NOT signable.
        setQuote({ out: '3,942.18 USDC', min: '3,902.76 USDC', impact: '17.92%', route: 'BONK → SOL → USDC · Jupiter v6 · 3 hops', fetchedAt: 'demo' });
        startCountdown();
        return;
      }
      const amountRaw = p.balanceRaw;
      const r = await fetchExitQuote(p.mint, amountRaw, 100);
      // Display only: raw integer amounts formatted with the output mint's decimals (string math, no floats).
      setQuote({
        out: `${formatRaw(r.outAmountRaw, USDC_DECIMALS)} USDC`, min: `${formatRaw(r.minimumOutRaw, USDC_DECIMALS)} USDC`,
        impact: r.priceImpactPct ? `${r.priceImpactPct}%` : '—', route: r.routeLabel ?? 'Jupiter', fetchedAt: r.fetchedAt,
      });
      startCountdown();
    } catch (e) {
      setQuoteError(e instanceof Error ? e.message : 'Quote failed');
    } finally { setLoadingQuote(false); }
  }

  if (!p) return (
    <Screen>
      <TopBar title="Exit Reality" onBack={() => router.back()} />
      <EmptyState title="No position" body={mode === 'live' && q.isLoading ? 'Loading your live portfolio…' : `${symbol} is not in the current portfolio.`} actionTitle="Back" onAction={() => router.back()} />
    </Screen>
  );

  const expired = secs <= 0 && quote != null;
  const hasExit = p.estimatedExitUsd != null && p.estimatedExitUsd !== '';
  const market = Number(p.marketValueUsd ?? 0);
  const ratio = hasExit && market > 0 ? Number(p.estimatedExitUsd) / market : null;
  const gapN = Number(p.exitGapPct ?? 0);
  const gapTone = gapN <= -10 ? 'critical' : 'elevated';
  const isDemo = mode === 'demo';
  const goLiquidity = () => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: p.symbol } });

  return (
    <Screen
      footer={<>
        <Button title="Get live exit quote" icon="flash-outline" onPress={() => void getQuote()} loading={loadingQuote} />
        <Button title="View liquidity analysis" variant="quiet" onPress={goLiquidity} />
      </>}>
      <TopBar title="Exit Reality" onBack={() => router.back()} right={<Pill label={hasExit ? 'Model estimate' : 'No estimate'} tone={hasExit ? 'signal' : 'neutral'} />} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TokenAvatar symbol={p.symbol} uri={p.logoUrl} size={48} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={text.h3} numberOfLines={1}>{p.name}</Text>
          <Text style={[text.meta, { marginTop: 3 }]} numberOfLines={1}>{p.symbol} · Solana{p.primaryPool ? ` · ${p.primaryPool}` : ''}</Text>
        </View>
      </View>

      {/* Hero: estimated exit value — or an honest "not estimated" state. */}
      <View accessible accessibilityLabel={hasExit ? `Estimated exit value ${money(p.estimatedExitUsd)}. Paper market value ${money(p.marketValueUsd)}. Gap ${pct(p.exitGapPct)}.` : 'Estimated exit value not available.'} style={{ marginTop: spacing.s2 }}>
        <Text style={text.label}>Estimated exit value</Text>
        {hasExit ? (
          <>
            <Text style={[text.valueXl, { marginTop: 8 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{money(p.estimatedExitUsd)}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.s3, marginTop: 8, flexWrap: 'wrap' }}>
              <Text style={[text.small, { fontSize: 12 }]}>Paper market value <Text style={[text.valueSm, { fontSize: 12.5 }]}>{money(p.marketValueUsd)}</Text></Text>
              <Text style={[text.valueSm, { fontSize: 12.5, color: gapN <= -10 ? colors.crit : colors.elev }]}>{pct(p.exitGapPct)}</Text>
            </View>
          </>
        ) : (
          <>
            <Text style={[text.valueXl, { marginTop: 8, color: colors.ink4 }]}>—</Text>
            <Text style={[text.small, { marginTop: 8 }]}>Pool depth has not been sampled for this position, so Aegis does not model an exit value. A live Jupiter quote below shows what the route would actually return.</Text>
          </>
        )}
      </View>

      <View style={{ gap: spacing.s3 }}>
        <CompareBar kind="market" label="Paper market value" value={money(p.marketValueUsd)} />
        <CompareBar kind="exit" label="Estimated exit value" value={hasExit ? money(p.estimatedExitUsd) : 'Not estimated'} ratio={ratio} valueColor={hasExit ? colors.signal : colors.ink4} />
        {hasExit ? <GapCallout label={`Potential exit gap · ${pct(p.exitGapPct)}`} value={money(p.exitGapUsd)} tone={gapTone} /> : null}
      </View>
      <Note>Estimate only. Selling your full position into current pool depth could cost more or less by the time a live order is routed.</Note>

      <Section>
        <Readout cells={[
          { label: 'Est. price impact', value: p.priceImpactPct != null ? `${Number(p.priceImpactPct).toFixed(2)}%` : '—', color: Number(p.priceImpactPct ?? 0) > 15 ? colors.elev : undefined },
          { label: 'Available liquidity', value: moneyCompact(p.liquidityUsd) },
          { label: 'Estimated fees', value: p.symbol === 'BONK' && isDemo ? '$6.40' : '—' },
          { label: 'Position size', value: tokenAmount(p.balanceUi), unit: p.symbol },
        ]} />
      </Section>

      <Section title="Three values, one position" meta="Only 03 is signable">
        <TimelineItem title="01 · Paper market value" time="Observed" body="Last price × balance. Useful as a reference, not as a promise of cash.">
          <Text style={[text.valueSm, { marginTop: 8 }]}>{money(p.marketValueUsd)}</Text>
        </TimelineItem>
        <TimelineItem tone="elevated" title="02 · Model-based estimate" time={isDemo ? '12s old' : hasExit ? 'Sampled' : 'Unavailable'}
          body={hasExit ? 'Simulates your full size against current AMM depth. This is the value shown above.' : 'Needs a pool-depth sample. Not available for this position yet.'}>
          <View style={{ flexDirection: 'row', gap: spacing.s3, marginTop: 8, alignItems: 'baseline' }}>
            <Text style={[text.valueSm, { color: hasExit ? colors.ink : colors.ink4 }]}>{hasExit ? money(p.estimatedExitUsd) : '—'}</Text>
            {hasExit && p.priceImpactPct ? <Text style={[text.valueXs, { color: colors.elev }]}>{p.priceImpactPct}% impact</Text> : null}
          </View>
        </TimelineItem>
        <TimelineItem tone="low" last title="03 · Live executable quote" time="On demand" body="A routable Jupiter quote with exact minimums and an expiry. Only this can be signed.">
          <View style={{ flexDirection: 'row', gap: spacing.s3, marginTop: 8, alignItems: 'center' }}>
            <Text style={[text.valueSm, { color: quote && !expired ? colors.ink : colors.ink3 }]}>{quote && !expired ? quote.out : 'Get quote'}</Text>
            <Pill label={isDemo ? 'Demo · not signable' : 'Signable'} tone={isDemo ? 'neutral' : 'low'} />
          </View>
        </TimelineItem>
      </Section>

      <Section title="Liquidity" action="Pulse" onAction={goLiquidity}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.s2, marginBottom: spacing.s1 }}>
          <Text style={text.valueLg}>{moneyCompact(p.liquidityUsd)}</Text>
          {p.symbol === 'BONK' && isDemo ? <Text style={[text.valueXs, { color: colors.crit, fontSize: 12 }]}>−8.4% / 24h</Text> : null}
        </View>
        <DataRow label="Primary pool" value={p.primaryPool ?? '—'} />
        <DataRow label="Route availability" value={isDemo ? '3 routes' : 'Jupiter'} sub={isDemo ? 'Jupiter · Raydium · Orca' : 'Resolved when a quote is requested'} />
        <DataRow last label="Depth freshness" value={isDemo ? '12s ago' : p.sampledAt ? 'At fetch' : '—'} sub={isDemo ? 'Depth sample, not a quote' : 'Not a quote'} />
      </Section>

      <Section>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showMethod }} onPress={() => setShowMethod((s) => !s)}
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
          <Text style={[text.bodyStrong, { fontSize: 13 }]}>How the estimate is calculated</Text>
          <Ionicons name={showMethod ? 'remove' : 'add'} size={18} color={colors.ink3} />
        </Pressable>
        {showMethod ? (
          <Text style={[text.small, { marginTop: spacing.s2 }]}>
            Aegis simulates a constant-product sell against sampled pool depth, then aggregates the best routes. It accounts for the pool fee and your full balance, not a small test trade. Sampled depth can change block by block. A live quote supersedes this estimate and may be worse. This screen never implies guaranteed execution.
          </Text>
        ) : null}
      </Section>
      <Note center>{isDemo ? `Sample data for ${p.symbol}, 14 Dec 2026. ` : ''}Not financial advice.</Note>
      <CoinGeckoAttribution demo={isDemo} />

      <BottomSheet
        visible={quoteOpen} onClose={() => setQuoteOpen(false)} kicker={isDemo ? 'Demo · model' : 'Jupiter · live route'} title="Exit quote"
        foot={expired ? (
          <>
            <Button title="Refresh quote" onPress={() => void getQuote()} />
            <Button title="Not now" variant="quiet" onPress={() => setQuoteOpen(false)} />
          </>
        ) : quote && !loadingQuote ? (
          <>
            <Button title="Review in Emergency Exit" onPress={() => { setQuoteOpen(false); router.push({ pathname: '/emergency-exit/[symbol]', params: { symbol: p.symbol } }); }} />
            <Button title="Not now" variant="quiet" onPress={() => setQuoteOpen(false)} />
          </>
        ) : quoteError ? (
          <>
            <Button title="Try again" variant="ghost" onPress={() => void getQuote()} />
            <Button title="Close" variant="quiet" onPress={() => setQuoteOpen(false)} />
          </>
        ) : undefined}>
        {loadingQuote ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.s6, gap: 10 }} accessible accessibilityLabel="Fetching Jupiter route">
            <ActivityIndicator color={colors.signal} />
            <Text style={text.small}>Fetching Jupiter route…</Text>
          </View>
        ) : null}
        {quoteError && !loadingQuote ? <StateBanner tone="crit" title="No live quote" body={`${quoteError} The model estimate is unchanged — it was never a quote.`} /> : null}
        {quote && !loadingQuote && !quoteError ? (
          <View style={{ gap: spacing.s3 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.s3 }}>
              <Text style={[text.bodyStrong, { flex: 1 }]}>Sell {tokenAmount(p.balanceUi)} {p.symbol}</Text>
              <Text style={[text.valueXs, { fontSize: 11.5, color: expired ? colors.crit : colors.signal }]} accessibilityLiveRegion="polite">{expired ? 'Expired' : `Expires 0:${String(secs).padStart(2, '0')}`}</Text>
            </View>
            <View style={{ height: 3, backgroundColor: colors.surface3, borderRadius: 2, overflow: 'hidden' }}>
              <View style={{ width: `${(secs / 30) * 100}%`, height: '100%', backgroundColor: expired ? colors.crit : colors.signal }} />
            </View>
            {expired ? <StateBanner tone="crit" title="Quote expired" body="Pool depth moved outside the quote window. Refresh for current output and impact. Expired values cannot be signed." /> : null}
            <View style={expired ? { opacity: 0.45 } : null}>
              <DataRow label="Expected output" value={quote.out} sub="Before slippage" />
              <DataRow label="Minimum received" value={quote.min} sub="1.00% slippage protection" />
              <DataRow label="Price impact" value={quote.impact} color={Number.parseFloat(quote.impact) > 15 ? colors.elev : undefined} />
              <DataRow label="Route" value={quote.route} prose />
              <DataRow last label="Network and pool fees" value={p.symbol === 'BONK' && isDemo ? '$6.41' : 'Shown in wallet'} prose={!isDemo} />
            </View>
            <StateBanner tone={isDemo ? 'info' : 'ok'} title={isDemo ? 'Demo only — this quote cannot be signed' : 'This quote can be signed'}
              body={isDemo ? 'Connect a wallet in live mode for an executable Jupiter transaction.' : 'Continue to review the exact transaction before your wallet asks you to approve.'} />
          </View>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}
