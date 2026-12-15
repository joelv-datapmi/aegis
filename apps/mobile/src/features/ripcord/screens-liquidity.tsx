import { colors, spacing } from '@ripcord/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { DefList, EmptyState, Screen, SectionHead, StateBanner, TopBar, cardStyle } from '@/components/ripcord/ui';
import { liquiditySeries, liquidityX } from './demo-data';
import { constantProductSell } from '@ripcord/risk-engine';
import { useRc } from './store';

type Range = '24H' | '7D' | '30D';

export function LiquidityScreen() {
  const { symbol = 'BONK' } = useLocalSearchParams<{ symbol: string }>();
  const router = useRouter();
  const { mode } = useRc();
  const [range, setRange] = useState<Range>('7D');
  const values = liquiditySeries[range];
  const xs = liquidityX[range];

  const chart = useMemo(() => {
    const W = 320, H = 150, L = 38, R = 8, T = 10, B = 26, min = 160, max = 280;
    const stepX = (W - L - R) / (values.length - 1);
    const px = (i: number) => L + i * stepX;
    const py = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
    const pts = values.map((v, i) => [px(i), py(v)] as const);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    void line;
    const points = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    return { points, last, W, H };
  }, [values]);

  const impacts = useMemo(() => {
    // BONK demo pool implied by design: position 247.2M (5dp) = 2.6% of depth; price $0.0000019417
    try {
      return ['$1k', '$4.8k', '$5k', '$10k', '$25k'].map((label, i) => {
        const usd = [1000, 4800, 5000, 10000, 25000][i];
        const raw = Math.floor(usd / 0.0000019417 * 10 ** 5 / 10 ** 5); // UI amount -> raw(5dp) approx
        const r = constantProductSell({ amountInRaw: String(Math.round((usd / 0.0000019417) * 10 ** 5)), pool: { reserveInRaw: String(Math.round((247200000000 / 0.026))), reserveOutRaw: '100000000000', feeBps: 25, label: 'BONK/SOL' } });
        void raw;
        const pctImpact = Number(r.priceImpactBps) / 100;
        return { label, pct: pctImpact.toFixed(1), hot: pctImpact > 15 };
      });
    } catch { return []; }
  }, []);

  if (mode === 'live') {
    return (
      <Screen>
        <TopBar title="Liquidity Pulse" sub={`${symbol} / SOL`} onBack={() => router.back()} />
        <StateBanner title="Live depth not sampled yet" body="Live sampled depth is not wired for this token yet. Demo depth is never shown as live data." />
        <EmptyState title="No live liquidity sample" body="Pool depth for this token has not been sampled in live mode. Exit estimates stay unavailable rather than showing demo depth." />
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title="Liquidity Pulse" sub={`${symbol} / SOL`} onBack={() => router.back()} />
      <View style={cardStyle}>
        <Text style={{ fontSize: 11, color: colors.ink3 }}>Current pool depth</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
          <Text style={{ fontSize: 32, fontWeight: '600', fontFamily: 'monospace', color: colors.ink }}>$182,333</Text>
          <Text style={{ fontSize: 12, fontFamily: 'monospace', color: colors.crit }}>−8.4% / 24h</Text>
        </View>
        <Text style={{ fontSize: 11.5, color: colors.ink3, marginTop: 6, lineHeight: 17 }}>Depth is down $84,120 since yesterday. Your $4,800 position now moves the pool 17.7%.</Text>
      </View>
      <View>
        <SectionHead title="Depth history" action="Observed depth" />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          {(['24H', '7D', '30D'] as Range[]).map((r) => (
            <Pressable key={r} accessibilityRole="button" accessibilityState={{ selected: range === r }} onPress={() => setRange(r)}
              style={[{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface }, range === r ? { backgroundColor: colors.ink, borderColor: colors.ink } : null]}>
              <Text style={{ fontSize: 11, fontFamily: 'monospace', color: range === r ? '#14160f' : colors.ink2 }}>{r}</Text>
            </Pressable>
          ))}
        </View>
        <View style={[cardStyle, { marginTop: 10 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.ink4 }}>$280k</Text>
            <Text style={{ fontSize: 10.5, color: colors.ink3 }}>Latest sample · ${values[values.length - 1].toFixed(1)}k</Text>
            <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.ink4 }}>$160k</Text>
          </View>
          <Svg width="100%" height={150} viewBox={`0 0 ${chart.W} ${chart.H}`}>
            <Polyline points={chart.points} fill="none" stroke={colors.elev} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={chart.last[0]} cy={chart.last[1]} r={4} fill={colors.bg} stroke={colors.elev} strokeWidth={2} />
          </Svg>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.axis}>{xs[0]}</Text>
            <Text style={styles.axis}>{xs[Math.floor(xs.length / 2)]}</Text>
            <Text style={styles.axis}>{xs[xs.length - 1]}</Text>
          </View>
          <Text style={{ fontSize: 10, color: colors.ink4, marginTop: 6 }}>Dashed tail in the design = estimate. Native chart shows observed samples; estimate flag is in the caption.</Text>
        </View>
      </View>

      <View>
        <SectionHead title="Flow" action="24h" />
        <View style={cardStyle}><DefList items={[
          ['Trading volume', '$1.24M'], ['Volume vs 7d avg', '+38%'], ['Pool fee tier', '0.25%'], ['Pools indexed', '3'],
        ]} /></View>
      </View>

      <View>
        <SectionHead title="Position-size impact" action="Modeled" />
        <View style={cardStyle}>
          {impacts.length ? impacts.map((r) => (
            <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <Text style={{ width: 52, fontSize: 11.5, fontFamily: 'monospace', color: colors.ink2 }}>{r.label}</Text>
              <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' }}>
                <View style={{ width: `${Math.min(100, Number(r.pct))}%`, height: '100%', backgroundColor: r.hot ? colors.elev : colors.ink3 }} />
              </View>
              <Text style={{ width: 52, textAlign: 'right', fontSize: 11.5, fontFamily: 'monospace', color: r.hot ? colors.elev : colors.ink2 }}>{r.pct}%</Text>
            </View>
          )) : <Text style={{ fontSize: 12, color: colors.ink4 }}>Impact model unavailable for this pool.</Text>}
          <Text style={{ fontSize: 10.5, color: colors.ink4, marginTop: 10, lineHeight: 15 }}>Highlighted rows cross the 15% impact threshold. Estimates model a constant-product sell against sampled depth; they are not quotes.</Text>
        </View>
      </View>

      <View>
        <SectionHead title="Pool information" action="Sampled 12s ago" />
        <View style={cardStyle}><DefList items={[
          ['Primary pool', 'Raydium BONK/SOL · Concentrated liquidity'],
          ['Total depth', '$182,333'],
          ['Secondary routes', 'Orca · Meteora · Combined $41,208'],
          ['24h pool events', '2 · 1 removal · 1 add'],
        ]} /></View>
      </View>

      <View>
        <SectionHead title="Liquidity events" action="7 days" />
        <View style={cardStyle}>
          <DefList items={[
            ['Depth removed', '−$84,120 · 3h · Raydium BONK/SOL — largest contraction this week · Observed'],
            ['Depth added', '+$21,400 · 2d · Orca BONK/USDC pool · Observed'],
          ]} />
        </View>
      </View>
      <Text style={{ fontSize: 10, color: colors.ink4, textAlign: 'center', lineHeight: 15 }}>Charts use sampled observations and model estimates. Not a guarantee of executable depth.</Text>
    </Screen>
  );
}

const styles = { axis: { fontSize: 9.5, fontFamily: 'monospace', color: colors.ink4 } } as const;
export const _sp6 = spacing;
