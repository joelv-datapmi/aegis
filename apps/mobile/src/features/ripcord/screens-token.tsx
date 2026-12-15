import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '@ripcord/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { DefList, EmptyState, GhostButton, MeterBar, PrimaryButton, RiskBadge, Screen, SectionHead, StateBanner, TokenAvatar, TopBar, cardStyle, money, pct } from '@/components/ripcord/ui';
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
  if (!p) return (<Screen><TopBar title="Token" onBack={() => router.back()} /><EmptyState title="Token not in portfolio" body={`${symbol} was not found in the current portfolio.`} actionTitle="Back to Portfolio" onAction={() => router.back()} /></Screen>);

  const isBonk = p.symbol === 'BONK';
  const price = isBonk && mode === 'demo' ? '$0.00001942' : p.priceUsd ? money(p.priceUsd) : '—';

  return (
    <Screen>
      <TopBar title="Token intelligence" sub="Token research" onBack={() => router.back()} right={<RiskBadge level={p.riskLevel} />} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TokenAvatar symbol={p.symbol} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 22, fontWeight: '600', color: colors.ink }}>{p.name}</Text>
          <Text style={{ fontSize: 11, color: colors.ink3 }}>{p.symbol} · SPL token{p.mint ? ` · ${p.mint.slice(0, 4)}…${p.mint.slice(-4)}` : ''}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 16, fontFamily: 'monospace', color: colors.ink }}>{price}</Text>
          <Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.crit }}>{mode === 'demo' ? '-4.8% 24h' : '—'}</Text>
        </View>
      </View>
      <Text style={{ fontSize: 12.5, lineHeight: 19, color: colors.ink2 }}>
        {isBonk ? 'Community memecoin on Solana, routed primarily through Raydium and Orca. ' : ''}Your position is {p.balanceUi?.toLocaleString()} {p.symbol}, roughly {isBonk ? '2.6%' : '—'} of sampled pool depth.
      </Text>

      <View style={[cardStyle, { borderColor: colors.elev + '55', backgroundColor: colors.elevSoft }]}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Ionicons name="alert-circle-outline" size={20} color={colors.elev} />
          <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink, flex: 1 }}>{p.riskLevel === 'critical' ? 'Critical exit risk' : p.riskLevel === 'elevated' ? 'Elevated exit risk' : 'Exit risk'}</Text>
        </View>
        <View style={{ gap: 9, marginTop: 12 }}>
          {[
            [mode === 'demo' ? 'Position size is large relative to the available exit route.' : p.liquidityUsd ? 'Live balance and price loaded for this position.' : 'No live liquidity sample for this position yet.', mode === 'demo' ? '12s' : 'now'],
            [`Estimated price impact at full size is ${p.priceImpactPct ?? '—'}%.`, mode === 'demo' ? '12s' : 'now'],
            [mode === 'demo' ? 'Liquidity sample is recent, so the estimate is current.' : p.liquidityUsd ? 'Liquidity sampled at fetch time.' : 'Exit estimate unavailable until live depth is sampled.', mode === 'demo' ? '12s' : 'now'],
          ].map(([t, time]) => (
            <View key={t} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.elev, marginTop: 6 }} />
              <Text style={{ flex: 1, fontSize: 11.5, lineHeight: 17, color: colors.ink2 }}>{t}</Text>
              <Text style={{ fontSize: 9, fontFamily: 'monospace', color: colors.ink4 }}>{time}</Text>
            </View>
          ))}
        </View>
        <Text style={{ fontSize: 10.5, color: colors.ink3, marginTop: 10 }}>Evidence, not a score. Risk labels explain what moved the estimate; they are not a prediction of price.</Text>
      </View>

      <View>
        <SectionHead title="Market information" action={mode === 'demo' ? 'Demo sample' : 'Live'} />
        <View style={cardStyle}><DefList items={[
          ['Price', price], ['24h change', mode === 'demo' ? '-4.80%' : '—'], ['24h volume', isBonk && mode === 'demo' ? '$1.24M' : '—'], ['Market cap', isBonk && mode === 'demo' ? '$1.32B' : '—'], ['Your position', `${p.balanceUi?.toLocaleString()} ${p.symbol}`],
        ]} /></View>
      </View>

      <View>
        <SectionHead title="Exit Reality" action="Open full view" onAction={() => router.push({ pathname: '/exit-reality/[symbol]', params: { symbol: p.symbol } })} />
        <View style={cardStyle}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 11, color: colors.ink3 }}>Estimated exit</Text>
            <Text style={{ fontSize: 11, color: colors.ink3 }}>Exit gap</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={{ fontSize: 18, fontFamily: 'monospace', color: colors.ink }}>{money(p.estimatedExitUsd)}</Text>
            <Text style={{ fontSize: 14, fontFamily: 'monospace', color: colors.elev }}>{money(p.exitGapUsd)} ({pct(p.exitGapPct)})</Text>
          </View>
          <View style={{ gap: 8, marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ width: 70, fontSize: 10, fontFamily: 'monospace', color: colors.ink4 }}>MARKET</Text><MeterBar pctValue={100} /><Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.ink2 }}>{money(p.marketValueUsd)}</Text></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ width: 70, fontSize: 10, fontFamily: 'monospace', color: colors.signal }}>EXIT</Text><MeterBar pctValue={p.marketValueUsd && p.estimatedExitUsd ? (Number(p.estimatedExitUsd) / Number(p.marketValueUsd)) * 100 : 0} color={colors.signal} /><Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.ink2 }}>{money(p.estimatedExitUsd)}</Text></View>
          </View>
          <View style={{ gap: 8, marginTop: 16 }}>
            <PrimaryButton title="Emergency exit" onPress={() => router.push({ pathname: '/emergency-exit/[symbol]', params: { symbol: p.symbol } })} />
            <GhostButton title="Liquidity pulse" onPress={() => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: p.symbol } })} />
          </View>
        </View>
      </View>

      <View>
        <SectionHead title="Liquidity" />
        <View style={cardStyle}><DefList items={[
          ['History', `${money(p.liquidityUsd)} ${isBonk ? '−8.4% / 24h' : ''}`],
          ['Position impact', `${p.priceImpactPct ?? '—'}% at full size`],
          ['Pool fee tier', mode === 'demo' ? '0.25%' : '—'], ['Pools', isBonk && mode === 'demo' ? 'Raydium · Orca · Meteora' : p.primaryPool ?? '—'],
        ]} /></View>
      </View>

      <View>
        <SectionHead title="Holder concentration" action={mode === 'demo' ? 'Indexed 3m ago' : undefined} />
        <View style={cardStyle}><DefList items={[
          ['Top 10', isBonk ? '38.2% of supply' : '—'], ['Largest holder', isBonk ? '6.4%' : '—'], ['Holder count', isBonk ? '812,430 (+1.2% / 7d)' : '—'],
        ]} />
          <Text style={{ fontSize: 10.5, color: colors.ink4, marginTop: 10, lineHeight: 15 }}>Concentration is shown when indexed data is available. A large holder can change depth without a price move.</Text>
        </View>
      </View>

      {mode === 'demo' ? (
        <>
          <View>
            <SectionHead title="Whale activity" action="Whale Watch" onAction={() => router.push('/whale')} />
            <View style={cardStyle}><DefList items={[
              ['2.4M BONK transferred', '4m · Observed, not a verified sale'],
              ['Top-10 concentration', '+1.3pp · 1h · Indexed change'],
            ]} /></View>
          </View>

          <View>
            <SectionHead title="Historical activity" action="7 days" />
            <View style={cardStyle}><DefList items={[
              ['6h ago', 'Liquidity −$84k · Raydium BONK/SOL'],
              ['2d ago', 'Liquidity +$21k · Orca pool add'],
              ['5d ago', 'Holders +1.2% · Indexed wallet count'],
            ]} /></View>
          </View>
        </>
      ) : null}

      <Pressable accessibilityRole="button" onPress={() => setShowMethod((s) => !s)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
        <Text style={{ fontSize: 12, color: colors.ink2 }}>How is my position sized?</Text>
        <Ionicons name={showMethod ? 'remove' : 'add'} size={16} color={colors.ink4} />
      </Pressable>
      {showMethod ? <Text style={{ fontSize: 11, lineHeight: 17, color: colors.ink3 }}>Balance × sampled price = paper market value. Estimated exit simulates selling the full balance against sampled pool depth (constant-product model) or a live Jupiter quote when requested.</Text> : null}
      <StateBanner title="Research, not advice" body="Historical values are sampled observations, not a complete ledger. Not financial advice." />
      <GhostButton title="Back to Portfolio" onPress={() => router.back()} />
    </Screen>
  );
}
export const _sp = spacing;
