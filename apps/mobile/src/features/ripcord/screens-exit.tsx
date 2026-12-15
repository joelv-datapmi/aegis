import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '@ripcord/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { BottomSheet, DefList, EmptyState, GhostButton, PrimaryButton, RiskBadge, Screen, SectionHead, StateBanner, TokenAvatar, TopBar, cardStyle, money, pct } from '@/components/ripcord/ui';
import { fetchExitQuote } from './api';
import { demoPositions } from './demo-data';
import { useRc } from './store';
import { usePortfolio } from './use-portfolio';

export function ExitRealityScreen() {
  const { symbol = 'BONK' } = useLocalSearchParams<{ symbol: string }>();
  const router = useRouter();
  const { mode, showToast } = useRc();
  const q = usePortfolio();
  const p = mode === 'live' ? q.data?.positions.find((x) => x.symbol === symbol) : demoPositions.find((x) => x.symbol === symbol);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quote, setQuote] = useState<{ out: string; min: string; impact: string; route: string; fetchedAt: string } | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [secs, setSecs] = useState(30);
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
        setQuote({ out: '3,942.18 USDC', min: '3,902.76', impact: '17.92%', route: 'BONK → SOL → USDC · Jupiter v6 · 3 hops', fetchedAt: 'demo' });
        startCountdown();
        return;
      }
      const amountRaw = p.balanceRaw;
      const r = await fetchExitQuote(p.mint, amountRaw, 100);
      setQuote({ out: `${r.outAmountRaw} (raw)`, min: r.minimumOutRaw, impact: r.priceImpactPct ? `${r.priceImpactPct}%` : '—', route: r.routeLabel ?? 'Jupiter', fetchedAt: r.fetchedAt });
      startCountdown();
    } catch (e) {
      setQuoteError(e instanceof Error ? e.message : 'Quote failed');
    } finally { setLoadingQuote(false); }
  }

  if (!p) return (<Screen><TopBar title="Exit Reality" onBack={() => router.back()} /><EmptyState title="No position" body="This token is not in the current portfolio." /></Screen>);
  const expired = secs <= 0 && quote != null;

  return (
    <Screen>
      <TopBar title="Exit Reality" sub={mode === 'demo' ? 'Model estimate' : 'Live portfolio'} onBack={() => router.back()} right={<RiskBadge level={p.riskLevel} />} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TokenAvatar symbol={p.symbol} size={44} />
        <View>
          <Text style={{ fontSize: 22, fontWeight: '600', color: colors.ink }}>{p.name}</Text>
          <Text style={{ fontSize: 11, color: colors.ink3 }}>{p.symbol} · Solana · {p.primaryPool ?? '—'}</Text>
        </View>
      </View>

      <View style={{ paddingVertical: 8 }}>
        <Text style={{ fontSize: 11, color: colors.ink3 }}>Estimated exit value</Text>
        <Text style={{ fontSize: 44, fontWeight: '600', fontFamily: 'monospace', color: colors.ink, letterSpacing: -1 }}>{money(p.estimatedExitUsd)}</Text>
        <Text style={{ fontSize: 12, color: colors.ink3, marginTop: 4 }}>Paper market value <Text style={{ fontFamily: 'monospace', color: colors.ink2 }}>{money(p.marketValueUsd)}</Text> <Text style={{ color: colors.elev }}>{pct(p.exitGapPct)}</Text></Text>
      </View>

      <View style={cardStyle}>
        <DefList items={[
          ['Paper market value', money(p.marketValueUsd)],
          ['Estimated exit value', money(p.estimatedExitUsd)],
          ['Potential exit gap', `${money(p.exitGapUsd)} · ${pct(p.exitGapPct)}`],
        ]} />
        <Text style={{ fontSize: 10.5, color: colors.ink4, marginTop: 10, lineHeight: 15 }}>Estimate only. Selling your full position into current pool depth could cost more or less by the time a live order is routed.</Text>
      </View>

      <View>
        <SectionHead title="Exit metrics" />
        <View style={[cardStyle, { flexDirection: 'row', flexWrap: 'wrap' }]}>
          {[
            ['Estimated price impact', `${p.priceImpactPct ?? '—'}%`],
            ['Available liquidity', money(p.liquidityUsd)],
            ['Estimated fees', p.symbol === 'BONK' && mode === 'demo' ? '$6.40' : '—'],
            ['Position size', `${p.balanceUi?.toLocaleString()} ${p.symbol}`],
          ].map(([k, v]) => (
            <View key={k} style={{ width: '50%', paddingVertical: 8 }}>
              <Text style={{ fontSize: 10.5, color: colors.ink4 }}>{k}</Text>
              <Text style={{ fontSize: 15, fontFamily: 'monospace', color: colors.ink, marginTop: 3 }}>{v}</Text>
            </View>
          ))}
        </View>
      </View>

      <View>
        <SectionHead title="Three values, one position" action="Read left to right" />
        <View style={{ gap: 10 }}>
          {[
            ['01 · Paper market value', 'Observed', 'Last price × balance. Useful as a reference, not as a promise of cash.', money(p.marketValueUsd)],
            ['02 · Model-based estimate', '12s old', 'Simulates your size against current AMM depth.', `${money(p.estimatedExitUsd)}${p.priceImpactPct ? ` · ${p.priceImpactPct}% impact` : ''}`],
            ['03 · Live executable quote', 'On demand', 'A routable Jupiter quote with exact minimums, fees and an expiry. Only this can be signed.', mode === 'demo' ? 'Demo sheet only — not signable' : 'Get quote below'],
          ].map(([t, tag, body, val]) => (
            <View key={t} style={cardStyle}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>{t}</Text><Text style={{ fontSize: 9.5, fontFamily: 'monospace', color: colors.ink4 }}>{tag.toUpperCase()}</Text></View>
              <Text style={{ fontSize: 11.5, color: colors.ink3, marginTop: 5, lineHeight: 17 }}>{body}</Text>
              <Text style={{ fontSize: 14, fontFamily: 'monospace', color: colors.ink, marginTop: 8 }}>{val}</Text>
            </View>
          ))}
        </View>
      </View>

      <View>
        <SectionHead title="Liquidity" action="Liquidity Pulse" onAction={() => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: p.symbol } })} />
        <View style={cardStyle}>
          <DefList items={[
            ['Depth', `${money(p.liquidityUsd)} ${p.symbol === 'BONK' && mode === 'demo' ? '−8.4% / 24h' : ''}`],
            ['Primary pool', p.primaryPool ?? '—'],
            ['Routes', '3 routes · Jupiter · Raydium · Orca'],
            ['Quote freshness', mode === 'demo' ? '12s ago · depth sample, not a quote' : 'On demand'],
          ]} />
        </View>
      </View>

      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
        <Text style={{ fontSize: 12, fontWeight: '500', color: colors.ink2 }}>How the estimate is calculated</Text>
        <Text style={{ fontSize: 11, lineHeight: 17, color: colors.ink3, marginTop: 6 }}>
          Ripcord simulates a constant-product sell against sampled pool depth, then aggregates the best routes. It accounts for pool fee and your full balance, not a small test trade. Sampled depth and slippage curves can change block by block. A live quote supersedes this estimate and may be worse. This screen never implies guaranteed execution.
        </Text>
      </View>

      <PrimaryButton title="Get live exit quote" onPress={() => void getQuote()} loading={loadingQuote} />
      <GhostButton title="View liquidity analysis" onPress={() => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: p.symbol } })} />
      <Text style={{ fontSize: 10, color: colors.ink4, textAlign: 'center' }}>Sample data for {p.symbol}, 14 Dec 2026. Not financial advice.</Text>

      <BottomSheet
        visible={quoteOpen} onClose={() => setQuoteOpen(false)} title={mode === 'demo' ? 'Demo exit quote (model)' : 'Live exit quote'}
        foot={expired ? (
          <>
            <PrimaryButton title="Refresh quote" onPress={() => void getQuote()} />
            <GhostButton title="Not now" onPress={() => setQuoteOpen(false)} />
          </>
        ) : quote ? (
          <>
            <PrimaryButton title="Review in Emergency Exit" onPress={() => { setQuoteOpen(false); router.push({ pathname: '/emergency-exit/[symbol]', params: { symbol: p.symbol } }); }} />
            <GhostButton title="Not now" onPress={() => setQuoteOpen(false)} />
          </>
        ) : undefined}>
        {loadingQuote ? <View style={{ alignItems: 'center', paddingVertical: 24, gap: 10 }}><ActivityIndicator color={colors.signal} /><Text style={{ color: colors.ink3, fontSize: 12 }}>Fetching Jupiter route…</Text></View> : null}
        {quoteError ? <StateBanner tone="crit" title="No live quote" body={`${quoteError} The model estimate above is unchanged — it was never a quote.`} /> : null}
        {quote && !loadingQuote ? (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>You sell {p.balanceUi?.toLocaleString()} {p.symbol}</Text>
              <Text style={{ fontFamily: 'monospace', fontSize: 11, color: expired ? colors.crit : colors.signal }}>{expired ? 'Expired' : `0:${String(secs).padStart(2, '0')}`}</Text>
            </View>
            <View style={{ height: 3, backgroundColor: colors.surface3, borderRadius: 2, overflow: 'hidden' }}>
              <View style={{ width: `${(secs / 30) * 100}%`, height: '100%', backgroundColor: expired ? colors.crit : colors.signal }} />
            </View>
            {expired ? <StateBanner tone="crit" title="Quote expired" body="Pool depth moved outside the quote window. Refresh to get current output and impact. The expired values cannot be signed." /> : null}
            <DefList items={[
              ['Expected output', quote.out], ['Minimum received', quote.min], ['Price impact', quote.impact], ['Route', quote.route],
              ['Network and pool fees', p.symbol === 'BONK' && mode === 'demo' ? '$6.41' : '—'],
            ]} />
            <StateBanner title={mode === 'demo' ? 'Demo only — this exact quote cannot be signed' : 'This quote can be signed'} body={mode === 'demo' ? 'Switch to a connected wallet for an executable Jupiter transaction.' : 'Continue to the review screen to see the exact transaction before approving.'} />
          </View>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}
export const _sp2 = spacing;
