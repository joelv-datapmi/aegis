import { Ionicons } from '@expo/vector-icons';
import { colors, riskColor, riskLabel, spacing, text } from '@ripcord/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  Button, CompareBar, DataRow, EmptyState, Note, Pill, RiskBadge, Screen, Section, StateBanner, TimelineItem, TokenAvatar, TopBar,
  money, moneyCompact, pct, priceUsd, toneOf, tokenAmount,
  CoinGeckoAttribution,
} from '@/components/ripcord/ui';
import { demoPositions } from './demo-data';
import { usePortfolio } from './use-portfolio';
import { useRc } from './store';

export function TokenScreen() {
  const { symbol = 'BONK' } = useLocalSearchParams<{ symbol: string }>();
  const router = useRouter();
  const { mode } = useRc();
  const q = usePortfolio();
  const [showMethod, setShowMethod] = useState(false);
  const fromLive = q.data?.positions.find((p) => p.symbol === symbol);
  const demo = demoPositions.find((p) => p.symbol === symbol);
  const p = mode === 'live' ? fromLive : demo ?? fromLive;
  if (!p) return (
    <Screen>
      <TopBar title="Token" onBack={() => router.back()} />
      <EmptyState title="Token not in portfolio" body={mode === 'live' && q.isLoading ? 'Loading your live portfolio…' : `${symbol} was not found in the current portfolio.`} actionTitle="Back to Portfolio" onAction={() => router.back()} />
    </Screen>
  );

  const isDemo = mode === 'demo';
  const demoBonk = isDemo && p.symbol === 'BONK'; // OpenDesign BONK fixtures — never shown in live mode.
  const price = demoBonk ? '$0.00001942' : priceUsd(p.priceUsd);
  const hasExit = p.estimatedExitUsd != null && p.estimatedExitUsd !== '';
  const market = Number(p.marketValueUsd ?? 0);
  const tone = toneOf(p.riskLevel);
  const rc = tone === 'neutral' ? colors.ink3 : riskColor(p.riskLevel);
  const goExit = () => router.push({ pathname: '/exit-reality/[symbol]', params: { symbol: p.symbol } });
  const goEmergency = () => router.push({ pathname: '/emergency-exit/[symbol]', params: { symbol: p.symbol } });
  const goLiquidity = () => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: p.symbol } });

  const evidence: [string, string][] = isDemo
    ? [
      ['Position size is large relative to the available exit route.', '12s'],
      [`Estimated price impact at full size is ${p.priceImpactPct ?? '—'}%.`, '12s'],
      ['Liquidity sample is recent, so the estimate is current.', '12s'],
    ]
    : [
      [p.liquidityUsd ? 'Live balance, price and liquidity loaded for this position.' : 'Live balance and price loaded. No liquidity sample yet.', 'now'],
      [p.priceImpactPct ? `Estimated price impact at full size is ${p.priceImpactPct}%.` : 'Price impact not modelled — no depth sample.', 'now'],
      [hasExit ? 'Exit estimate is based on depth sampled at fetch time.' : 'Exit estimate unavailable until live depth is sampled.', 'now'],
    ];

  return (
    <Screen footer={<>
      <Button title="Emergency exit" icon="exit-outline" onPress={goEmergency} />
      <Button title="View Exit Reality" variant="quiet" onPress={goExit} />
    </>}>
      <TopBar title="Token intelligence" onBack={() => router.back()} right={<Pill label={isDemo ? 'Demo sample' : 'Live'} tone={isDemo ? 'neutral' : 'low'} />} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TokenAvatar symbol={p.symbol} uri={p.logoUrl} size={48} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={text.h3} numberOfLines={1}>{p.name}</Text>
          <Text style={[text.meta, { marginTop: 3 }]} numberOfLines={1}>{p.symbol} · SPL{p.mint ? ` · ${p.mint.slice(0, 4)}…${p.mint.slice(-4)}` : ''}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 3 }} accessible accessibilityLabel={`Price ${price}${isDemo ? ', 24 hour change minus 4.8 percent' : ''}`}>
          <Text style={[text.valueSm, { fontSize: 15 }]}>{price}</Text>
          <Text style={[text.valueXs, { color: isDemo ? colors.crit : colors.ink4 }]}>{isDemo ? '−4.8% 24h' : '24h —'}</Text>
        </View>
      </View>

      <Text style={text.body}>
        {demoBonk ? 'Community memecoin on Solana, routed primarily through Raydium and Orca. ' : ''}
        Your position is <Text style={[text.valueSm, { fontSize: 13 }]}>{tokenAmount(p.balanceUi)} {p.symbol}</Text>
        {p.marketValueUsd ? <>, about <Text style={[text.valueSm, { fontSize: 13 }]}>{money(p.marketValueUsd)}</Text></> : null}
        {demoBonk ? ', roughly 2.6% of sampled pool depth.' : '.'}
      </Text>

      {/* Risk evidence — colour follows the actual level; the label is always spelled out. */}
      <View style={{ borderWidth: 1, borderColor: tone === 'neutral' ? colors.line : `${rc}55`, backgroundColor: tone === 'neutral' ? colors.surface : `${rc}14`, borderRadius: 14, padding: spacing.s4 }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Ionicons name={tone === 'low' ? 'shield-checkmark-outline' : 'alert-circle-outline'} size={20} color={rc} />
          <Text style={[text.h4, { flex: 1, fontSize: 16 }]}>{tone === 'neutral' ? 'Exit risk not yet assessed' : `${riskLabel(p.riskLevel)}${p.riskLevel === 'low' ? '' : ' exit risk'}`}</Text>
          <RiskBadge level={p.riskLevel} />
        </View>
        <View style={{ gap: 9, marginTop: 14 }}>
          {evidence.map(([t, time]) => (
            <View key={t} style={{ flexDirection: 'row', gap: 9, alignItems: 'flex-start' }}>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: rc, marginTop: 7 }} />
              <Text style={[text.small, { flex: 1, color: colors.ink2 }]}>{t}</Text>
              <Text style={[text.micro, { textTransform: 'none', marginTop: 2 }]}>{time}</Text>
            </View>
          ))}
        </View>
        <Note style={{ marginTop: spacing.s3 }}>Evidence, not a score. Risk labels explain what moved the estimate; they are not a price prediction.</Note>
      </View>

      <Section title="Exit Reality" action="Open full view" onAction={goExit}>
        <View style={{ gap: spacing.s3 }}>
          <CompareBar kind="market" label="Paper market value" value={money(p.marketValueUsd)} />
          <CompareBar kind="exit" label="Estimated exit value" value={hasExit ? money(p.estimatedExitUsd) : 'Not estimated'} ratio={hasExit && market > 0 ? Number(p.estimatedExitUsd) / market : null} valueColor={hasExit ? colors.signal : colors.ink4} />
        </View>
        <DataRow last label="Potential exit gap" value={hasExit ? `${money(p.exitGapUsd)} · ${pct(p.exitGapPct)}` : '—'} color={hasExit ? (Number(p.exitGapPct) <= -10 ? colors.crit : colors.elev) : undefined} />
      </Section>

      <Section title="Market" meta={isDemo ? 'Demo sample' : 'Live'}>
        <DataRow label="Price" value={price} />
        <DataRow label="24h change" value={isDemo ? '−4.80%' : '—'} color={isDemo ? colors.crit : undefined} />
        <DataRow label="24h volume" value={demoBonk ? '$1.24M' : '—'} />
        <DataRow last label="Market cap" value={demoBonk ? '$1.32B' : '—'} />
        <CoinGeckoAttribution demo={isDemo} style={{ alignSelf: 'flex-start', marginTop: spacing.s2 }} />
      </Section>

      <Section title="Liquidity" action="Pulse" onAction={goLiquidity}>
        <DataRow label="Pool depth" value={moneyCompact(p.liquidityUsd)} sub={demoBonk ? '−8.4% / 24h' : undefined} />
        <DataRow label="Position impact" value={p.priceImpactPct ? `${p.priceImpactPct}%` : '—'} sub="At full position size" color={Number(p.priceImpactPct ?? 0) > 15 ? colors.elev : undefined} />
        <DataRow label="Pool fee tier" value={isDemo ? '0.25%' : '—'} />
        <DataRow last label="Pools" value={demoBonk ? 'Raydium · Orca · Meteora' : p.primaryPool ?? '—'} prose={!demoBonk && !p.primaryPool} />
      </Section>

      <Section title="Holder concentration" meta={demoBonk ? 'Indexed 3m ago' : 'Not indexed'}>
        {demoBonk ? (
          <>
            <DataRow label="Top 10 holders" value="38.2%" sub="of supply" />
            <DataRow label="Largest holder" value="6.4%" />
            <DataRow last label="Holder count" value="812,430" sub="+1.2% / 7d" />
          </>
        ) : <Note>Concentration is shown when indexed holder data is available. It is not available for this token yet.</Note>}
        <Note style={{ marginTop: spacing.s2 }}>A large holder can change depth without a price move.</Note>
      </Section>

      {isDemo ? (
        <Section title="Activity" action="Whale Watch" onAction={() => router.push('/whale')}>
          <TimelineItem tone="elevated" title="2.4M BONK transferred" time="4m" body="Observed transfer, not a verified sale." />
          <TimelineItem tone="moderate" title="Top-10 concentration +1.3pp" time="1h" body="Indexed holder change." />
          <TimelineItem tone="critical" title="Liquidity −$84k" time="6h" body="Raydium BONK/SOL depth removed." />
          <TimelineItem tone="low" title="Liquidity +$21k" time="2d" body="Orca pool add." last />
        </Section>
      ) : null}

      <Section>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showMethod }} onPress={() => setShowMethod((s) => !s)}
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
          <Text style={[text.bodyStrong, { fontSize: 13 }]}>How is my position valued?</Text>
          <Ionicons name={showMethod ? 'remove' : 'add'} size={18} color={colors.ink3} />
        </Pressable>
        {showMethod ? <Text style={[text.small, { marginTop: spacing.s2 }]}>Balance × sampled price = paper market value. Estimated exit simulates selling the full balance against sampled pool depth (constant-product model). A live Jupiter quote replaces the estimate when requested.</Text> : null}
      </Section>
      <StateBanner title="Research, not advice" body="Historical values are sampled observations, not a complete ledger. Not financial advice." />
    </Screen>
  );
}
