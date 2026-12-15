import { Ionicons } from '@expo/vector-icons';
import { colors, radius, riskColor, spacing } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { RefreshControl, Text, View } from 'react-native';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import { DefList, EmptyState, Freshness, LoadingRows, MeterBar, PrimaryButton, RiskBadge, Screen, SectionHead, SeverityLabel, StateBanner, TopBar, WalletChip, cardStyle, money, money0, pct } from '@/components/ripcord/ui';
import { demoAlerts } from './demo-data';
import { useRc } from './store';
import { usePortfolio } from './use-portfolio';

export function OverviewScreen() {
  const router = useRouter();
  const { mode, showToast } = useRc();
  const q = usePortfolio();
  const wallet = useMobileWallet();
  const addr = wallet.account?.address?.toString();
  const chip = mode === 'demo' ? 'DEMO · 7xKQ…f3Rm' : addr ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : 'NOT CONNECTED';
  const data = q.data;
  const wrap = (
    <Screen>
      <TopBar title="Ripcord" sub={mode === 'demo' ? 'Portfolio · Demo' : 'Portfolio · Mainnet'} right={<WalletChip label={chip} />} />
      <Freshness text={mode === 'demo' ? 'DEMO SAMPLE · 9:41' : 'LIVE VIA API'} />
      {children()}
    </Screen>
  );
  function children() {
    if (mode === 'live' && !addr) return (
      <View style={{ gap: 12, marginTop: 8 }}>
        <StateBanner tone="warn" title="Wallet not connected" body="Connect in the Wallet tab, or switch to demo mode to explore with illustrative data." />
        <PrimaryButton title="Go to Wallet" onPress={() => router.push('/wallet')} />
      </View>
    );
    if (q.isLoading) return <LoadingRows />;
    if (q.isError && !data) return (
      <View style={{ gap: 12, marginTop: 8 }}>
        <StateBanner tone="crit" title="Could not load portfolio" body={q.error instanceof Error ? q.error.message : 'Unknown error'} />
        <PrimaryButton title="Retry" onPress={() => void q.refetch()} />
      </View>
    );
    if (!data) return <EmptyState title="No portfolio" body="Nothing to show yet." />;
    const totalM = Number(data.totalMarketValueUsd ?? 0);
    const totalE = data.totalEstimatedExitUsd ? Number(data.totalEstimatedExitUsd) : null;
    const counts: Record<string, number> = {};
    for (const p of data.positions) counts[p.riskLevel] = (counts[p.riskLevel] ?? 0) + 1;
    const alerts = mode === 'demo' ? demoAlerts.slice(0, 3) : [];
    return (
      <View style={{ gap: spacing.s4 }}>
        {q.isError ? <StateBanner tone="warn" title="Showing saved data — refresh failed" body="Values may be stale. Pull to retry." /> : null}
        {mode === 'demo' ? <StateBanner title="Illustrative demo portfolio" body="OpenDesign sample values. Not a live quote. Not financial advice." /> : null}
        <View style={cardStyle}>
          <Text style={{ fontSize: 11, color: colors.ink3 }}>Total market value</Text>
          <Text style={{ fontSize: 34, fontWeight: '600', color: colors.ink, marginTop: 4 }}>{money(data.totalMarketValueUsd)}</Text>
          <Text style={{ fontSize: 11, color: colors.ink3, marginTop: 10 }}>Estimated exit value</Text>
          <Text style={{ fontSize: 20, fontWeight: '600', color: colors.signal }}>{money(data.totalEstimatedExitUsd)}</Text>
          <View style={{ gap: 8, marginTop: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ width: 44, fontSize: 10, color: colors.ink4, fontFamily: 'monospace' }}>MARKET</Text>
              <MeterBar pctValue={100} color={colors.ink3} />
              <Text style={{ width: 74, textAlign: 'right', fontSize: 11, color: colors.ink2 }}>{money0(data.totalMarketValueUsd)}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ width: 44, fontSize: 10, color: colors.ink4, fontFamily: 'monospace' }}>EXIT</Text>
              <MeterBar pctValue={totalM > 0 && totalE != null ? (totalE / totalM) * 100 : 0} color={colors.signal} />
              <Text style={{ width: 74, textAlign: 'right', fontSize: 11, color: colors.ink2 }}>{money0(data.totalEstimatedExitUsd)}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
            <Text style={{ fontSize: 12, color: colors.ink3 }}>Potential exit gap</Text>
            <Text style={{ fontSize: 13, fontFamily: 'monospace', color: colors.elev }}>{money(data.exitGapUsd)} <Text>{pct(data.exitGapPct)}</Text></Text>
          </View>
          <Text style={{ fontSize: 10.5, color: colors.ink4, marginTop: 8, lineHeight: 15 }}>
            {totalE != null ? 'Exit value is a model estimate based on pool depth. It is not a live quote.' : 'No exit estimate yet — pool depth not sampled for live positions. Use a live quote per token.'}
          </Text>
        </View>

        <View style={cardStyle}>
          <SectionHead title="Risk posture" />
          <View style={{ gap: 9, marginTop: 10 }}>
            {(['low', 'moderate', 'elevated', 'critical'] as const).map((lvl) => (
              <View key={lvl} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: riskColor(lvl) }} />
                <Text style={{ flex: 1, fontSize: 12.5, color: colors.ink2 }}>{lvl === 'low' ? 'Healthy liquidity' : lvl === 'moderate' ? 'Moderate' : lvl === 'elevated' ? 'Elevated exit risk' : 'Critical'}</Text>
                <Text style={{ fontFamily: 'monospace', fontSize: 12, color: colors.ink }}>{counts[lvl] ?? 0}</Text>
              </View>
            ))}
          </View>
          <Text style={{ fontSize: 11.5, color: colors.ink3, marginTop: 12, lineHeight: 17 }}>BONK and WIF carry the most exit cost. PYTH is critically thin.</Text>
        </View>

        <View>
          <SectionHead title="Important alerts" action="Open center" onAction={() => router.push('/intelligence')} />
          {alerts.length === 0 ? <Text style={{ fontSize: 12, color: colors.ink4, marginTop: 8 }}>No alerts sampled yet.</Text> : alerts.map((a) => (
            <PressableRow key={a.id} onPress={() => router.push('/intelligence')}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '500', color: colors.ink, flex: 1 }}>{a.title}</Text>
                <SeverityLabel severity={a.severity} />
              </View>
              <Text style={{ fontSize: 11.5, color: colors.ink3, marginTop: 3, lineHeight: 16 }}>{a.body}</Text>
              <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.ink4, marginTop: 5 }}>{a.symbol} · {a.relativeLabel}</Text>
            </PressableRow>
          ))}
        </View>

        <View>
          <SectionHead title="Exposure" action={`${data.positions.length} assets`} />
          <View style={cardStyle}>
            {data.positions.map((p) => {
              const share = totalM > 0 && p.marketValueUsd ? (Number(p.marketValueUsd) / totalM) * 100 : 0;
              return (
                <View key={p.symbol} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 }}>
                  <Text style={{ width: 52, fontSize: 12, fontFamily: 'monospace', color: colors.ink }}>{p.symbol}</Text>
                  <MeterBar pctValue={share} color={colors.ink3} height={5} />
                  <Text style={{ width: 44, textAlign: 'right', fontSize: 11, fontFamily: 'monospace', color: colors.ink2 }}>{share.toFixed(1)}%</Text>
                </View>
              );
            })}
          </View>
        </View>

        {mode === 'demo' ? (
          <View>
            <SectionHead title="Recent intelligence" action="Whale Watch" onAction={() => router.push('/whale')} />
            <View style={cardStyle}>
              <DefList items={[
                ['Whale Watch', '2.4M BONK transfer observed · 4m'],
                ['Swap', 'WIF → USDC executed · 18m · $31,900'],
                ['Liquidity', 'BONK pool depth fell again · 1h'],
              ]} />
            </View>
          </View>
        ) : null}
        <Text style={{ fontSize: 10, color: colors.ink4, textAlign: 'center' }}>Ripcord estimates are model-based and do not guarantee execution. Not financial advice.</Text>
        <PrimaryButton title="Refresh overview" onPress={async () => { await q.refetch(); showToast('Overview refreshed'); }} />
      </View>
    );
  }
  return wrap;
}

import { Pressable } from 'react-native';
function PressableRow({ children, onPress }: { children: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 12 }, pressed ? { opacity: 0.7 } : null]}>
      {children}
    </Pressable>
  );
}
export { RiskBadge };
