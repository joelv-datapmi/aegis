import { colors, riskColor, spacing, text } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import type { Position } from '@ripcord/contracts';
import {
  AlertRow, Button, CompareBar, EmptyState, Freshness, GapCallout, IconButton, LoadingHero, Note, PageHead, Pill, Screen, Section,
  SegmentBar, StateBanner, TimelineItem, WalletChip, money, pct, severityTone,
  CoinGeckoAttribution,
} from '@/components/ripcord/ui';
import { demoAlerts } from './demo-data';
import { useRc } from './store';
import { usePortfolio } from './use-portfolio';

const LEVELS = ['low', 'moderate', 'elevated', 'critical'] as const;
const LEVEL_LABEL: Record<(typeof LEVELS)[number], string> = { low: 'Healthy liquidity', moderate: 'Moderate', elevated: 'Elevated exit risk', critical: 'Critical' };
const EXPOSURE_SHADES = [1, 0.78, 0.58, 0.42, 0.3, 0.2, 0.14];

/** One-sentence posture summary derived from the positions themselves — never a canned string. */
function postureSummary(positions: Position[]): { title: string; body: string } | null {
  const elevated = positions.filter((p) => p.riskLevel === 'elevated').map((p) => p.symbol);
  const critical = positions.filter((p) => p.riskLevel === 'critical' || p.riskLevel === 'illiquid').map((p) => p.symbol);
  if (!elevated.length && !critical.length) return null;
  const parts = [elevated.length ? `${elevated.length} elevated` : null, critical.length ? `${critical.length} critical` : null].filter(Boolean);
  const join = (xs: string[]) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const body = [
    elevated.length ? `${join(elevated)} ${elevated.length === 1 ? 'carries' : 'carry'} elevated exit cost.` : null,
    critical.length ? `${join(critical)} ${critical.length === 1 ? 'is' : 'are'} critically thin.` : null,
  ].filter(Boolean).join(' ');
  return { title: `${parts.join(' · ')} need${parts.length === 1 && (elevated.length + critical.length) === 1 ? 's' : ''} attention`, body };
}

export function OverviewScreen() {
  const router = useRouter();
  const { mode, showToast } = useRc();
  const q = usePortfolio();
  const wallet = useMobileWallet();
  const [refreshing, setRefreshing] = useState(false);
  const addr = wallet.account?.address?.toString();
  const chip = mode === 'demo' ? 'DEMO · 7xKQ…f3Rm' : addr ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : 'Not connected';
  const data = q.data;

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    await q.refetch();
    setRefreshing(false);
    showToast('Overview refreshed');
  }

  return (
    <Screen tabs refreshControl={mode === 'live' && addr ? <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.signal} colors={[colors.signal]} progressBackgroundColor={colors.surface2} /> : undefined}>
      <PageHead
        kicker={mode === 'demo' ? 'Portfolio · Demo' : 'Portfolio · Mainnet'}
        title="Overview"
        right={<>
          <WalletChip label={chip} tone={mode === 'demo' ? 'neutral' : addr ? 'low' : 'neutral'} />
          {data ? <IconButton icon="refresh" label="Refresh overview" onPress={() => void refresh()} /> : null}
        </>}
      />
      <Freshness tone={mode === 'live' && q.isError ? 'elevated' : mode === 'live' && q.address ? 'low' : 'neutral'}
        text={refreshing || q.isFetching ? 'Refreshing…' : mode === 'demo' ? 'Demo sample · 9:41' : !q.address ? 'No wallet · no live data' : q.isError ? 'Refresh failed' : 'Live via API'} />
      {body()}
    </Screen>
  );

  function body() {
    if (mode === 'live' && !addr) return (
      <View style={{ gap: spacing.s3, marginTop: spacing.s2 }}>
        <StateBanner tone="warn" title="Wallet not connected" body="Connect a wallet to read live positions, or switch to demo mode to explore with illustrative data." />
        <Button title="Go to Wallet" onPress={() => router.push('/wallet')} />
      </View>
    );
    if (q.isLoading) return <LoadingHero />;
    if (q.isError && !data) return (
      <View style={{ gap: spacing.s3, marginTop: spacing.s2 }}>
        <StateBanner tone="crit" title="Could not load portfolio" body={q.error instanceof Error ? q.error.message : 'Unknown error'} />
        <Button title="Retry" variant="ghost" onPress={() => void q.refetch()} />
      </View>
    );
    if (!data) return <EmptyState title="No portfolio" body="Nothing to show yet." />;

    const totalM = Number(data.totalMarketValueUsd ?? 0);
    const totalE = data.totalEstimatedExitUsd != null && data.totalEstimatedExitUsd !== '' ? Number(data.totalEstimatedExitUsd) : null;
    const hasEstimate = totalE != null && Number.isFinite(totalE);
    const counts: Record<string, number> = {};
    for (const p of data.positions) counts[p.riskLevel] = (counts[p.riskLevel] ?? 0) + 1;
    const alerts = mode === 'demo' ? demoAlerts.slice(0, 3) : [];
    const posture = postureSummary(data.positions);
    const priced = data.positions
      .map((p) => ({ symbol: p.symbol, value: Number(p.marketValueUsd ?? 0) }))
      .filter((p) => Number.isFinite(p.value) && p.value > 0)
      .sort((a, b) => b.value - a.value);
    const unpriced = data.positions.length - priced.length;

    return (
      <View style={{ gap: spacing.s4 }}>
        {q.isError ? <StateBanner tone="warn" title="Showing saved data — refresh failed" body="Values may be stale. Pull down to retry." /> : null}
        {mode === 'demo' ? <StateBanner title="Illustrative demo portfolio" body="OpenDesign sample values. Not a live quote. Not financial advice." /> : null}
        {data.partial ? <StateBanner tone="warn" title="Partial portfolio" body="Some positions could not be priced. Totals cover priced positions only." /> : null}

        {/* Hero: the two numbers that matter, market vs what you would actually get. */}
        <View accessible accessibilityLabel={`Total market value ${money(data.totalMarketValueUsd)}. Estimated exit value ${hasEstimate ? money(totalE) : 'not available'}.`} style={{ marginTop: spacing.s2 }}>
          <Text style={text.meta}>Total market value</Text>
          <Text style={[text.valueXl, { marginTop: 10 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{money(data.totalMarketValueUsd)}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.s2, marginTop: spacing.s2, flexWrap: 'wrap' }}>
            <Text style={[text.small, { fontSize: 12 }]}>Estimated exit value</Text>
            {hasEstimate
              ? <Text style={[text.valueMd, { color: colors.signal }]}>{money(totalE)}</Text>
              : <Pill label="Not estimated" />}
          </View>
        </View>

        {totalM > 0 ? (
          <View style={{ gap: spacing.s3 }}>
            <CompareBar kind="market" label="Paper market value" value={money(totalM)} />
            <CompareBar kind="exit" label="Estimated exit value" value={hasEstimate ? money(totalE) : 'Unavailable'} ratio={hasEstimate ? totalE / totalM : null} valueColor={hasEstimate ? colors.signal : colors.ink4} />
            {hasEstimate && data.exitGapUsd != null
              ? <GapCallout label={`Potential exit gap · ${pct(data.exitGapPct)}`} value={money(data.exitGapUsd)} tone={Number(data.exitGapPct) <= -10 ? 'critical' : 'elevated'} />
              : null}
          </View>
        ) : (
          <StateBanner title="No priced holdings" body={data.positions.length ? 'Positions were found, but none have a market price yet. Values appear once a price is available.' : 'This wallet holds no tokens Aegis can read.'} />
        )}
        <Note>{hasEstimate
          ? (mode === 'demo' ? 'Exit value is a model estimate based on sampled pool depth at 9:41. It is not a live quote.' : 'Exit value is a model estimate based on sampled pool depth. It is not a live quote.')
          : 'No exit estimate yet — pool depth has not been sampled for these positions. Request a live quote from any token.'}</Note>

        <Section title="Risk posture" action={data.positions.length ? 'All positions' : undefined} onAction={() => router.push('/portfolio')}>
          <SegmentBar
            label={`${data.positions.length} positions: ${LEVELS.map((l) => `${counts[l] ?? 0} ${LEVEL_LABEL[l].toLowerCase()}`).join(', ')}`}
            segments={LEVELS.map((l) => ({ value: counts[l] ?? 0, color: riskColor(l) }))} />
          <View style={{ gap: 9, marginTop: 14 }}>
            {LEVELS.map((lvl) => (
              <View key={lvl} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: riskColor(lvl) }} />
                <Text style={[text.small, { flex: 1 }]}>{LEVEL_LABEL[lvl]}</Text>
                <Text style={[text.valueSm, { fontSize: 12.5 }]}>{counts[lvl] ?? 0}</Text>
              </View>
            ))}
            {counts.unknown ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink4 }} />
                <Text style={[text.small, { flex: 1 }]}>Not yet assessed</Text>
                <Text style={[text.valueSm, { fontSize: 12.5 }]}>{counts.unknown}</Text>
              </View>
            ) : null}
          </View>
          {posture ? <StateBanner tone="warn" title={posture.title} body={posture.body} style={{ marginTop: spacing.s4 }} /> : null}
        </Section>

        <Section title="Important alerts" action="Open center" onAction={() => router.push('/intelligence')}>
          {alerts.length === 0 ? (
            <Note>{mode === 'live' ? 'No alerts sampled for this wallet yet. An empty list does not mean zero risk.' : 'No alerts.'}</Note>
          ) : alerts.map((a, i) => (
            <AlertRow key={a.id} title={a.title} body={a.body} severity={a.severity} time={a.relativeLabel} last={i === alerts.length - 1}
              tags={<><Pill label={a.severity} tone={severityTone(a.severity)} /><Text style={[text.micro, { textTransform: 'none' }]}>{a.symbol}</Text></>}
              onPress={() => router.push('/intelligence')} />
          ))}
        </Section>

        <Section title="Exposure" meta={`${data.positions.length} ${data.positions.length === 1 ? 'asset' : 'assets'}`}>
          {priced.length === 0 ? <Note>Exposure appears once positions have a market price.</Note> : (
            <>
              <SegmentBar height={8} label={`Portfolio distribution by market value: ${priced.map((p) => `${p.symbol} ${((p.value / totalM) * 100).toFixed(1)} percent`).join(', ')}`}
                segments={priced.map((p, i) => ({ value: p.value, color: `rgba(242,241,235,${EXPOSURE_SHADES[Math.min(i, EXPOSURE_SHADES.length - 1)]})` }))} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginTop: 14 }}>
                {priced.map((p, i) => (
                  <View key={p.symbol} style={{ width: '50%', paddingRight: i % 2 === 0 ? 18 : 0, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 1, backgroundColor: `rgba(242,241,235,${EXPOSURE_SHADES[Math.min(i, EXPOSURE_SHADES.length - 1)]})` }} />
                    <Text style={[text.valueXs, { color: colors.ink2, fontSize: 11.5 }]} numberOfLines={1}>{p.symbol}</Text>
                    <Text style={[text.valueXs, { marginLeft: 'auto', fontSize: 11.5 }]}>{((p.value / totalM) * 100).toFixed(1)}%</Text>
                  </View>
                ))}
              </View>
              {unpriced > 0 ? <Note style={{ marginTop: spacing.s3 }}>{unpriced} {unpriced === 1 ? 'position has' : 'positions have'} no market price and {unpriced === 1 ? 'is' : 'are'} excluded.</Note> : null}
            </>
          )}
        </Section>

        {mode === 'demo' ? (
          <Section title="Recent intelligence" action="Whale Watch" onAction={() => router.push('/whale')}>
            <TimelineItem tone="elevated" title="2.4M BONK transfer observed" time="4m" body="Wallet 9xQe…7Lp2 → 4kRt…9Wm1. Not verified as a sale." onPress={() => router.push('/whale')} />
            <TimelineItem title="WIF → USDC swap executed" time="18m" body="Verified Jupiter route, $31,900 notional, +1.8% impact." onPress={() => router.push('/whale')} />
            <TimelineItem tone="critical" title="BONK pool depth fell again" time="1h" body="Raydium BONK/SOL −$84k. Position impact now 17.7%." last
              onPress={() => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: 'BONK' } })} />
          </Section>
        ) : null}

        <Note center style={{ marginTop: spacing.s4 }}>Aegis estimates are model-based and do not guarantee execution. Not financial advice.</Note>
        <CoinGeckoAttribution demo={mode === 'demo'} />
      </View>
    );
  }
}
