import { colors, fonts, spacing, text } from '@ripcord/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Path, Stop, Text as SvgText } from 'react-native-svg';
import {
  DataRow, EmptyState, Note, Pill, Screen, Section, Segmented, StateBanner, TabsRail, TimelineItem, TopBar,
} from '@/components/ripcord/ui';
import { liquiditySeries, liquidityX } from './demo-data';
import { constantProductSell } from '@ripcord/risk-engine';
import { useRc } from './store';

type Range = '24H' | '7D' | '30D';
const Y_MIN = 160, Y_MAX = 280, Y_TICKS = [160, 200, 240, 280];

export function LiquidityScreen() {
  const { symbol = 'BONK' } = useLocalSearchParams<{ symbol: string }>();
  const router = useRouter();
  const { mode } = useRc();
  const [range, setRange] = useState<Range>('7D');
  const values = liquiditySeries[range];
  const xs = liquidityX[range];

  const chart = useMemo(() => {
    const W = 340, H = 168, L = 34, R = 10, T = 10, B = 22;
    const stepX = (W - L - R) / (values.length - 1);
    const px = (i: number) => L + i * stepX;
    const py = (v: number) => T + (1 - (v - Y_MIN) / (Y_MAX - Y_MIN)) * (H - T - B);
    const pts = values.map((v, i) => [px(i), py(v)] as const);
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H - B} L${pts[0][0].toFixed(1)} ${H - B} Z`;
    const xTicks = xs.map((label, i) => ({ label, x: L + (i * (W - L - R)) / (xs.length - 1) }));
    return { line, area, last: pts[pts.length - 1], W, H, L, R, B, py, xTicks };
  }, [values, xs]);

  const impacts = useMemo(() => {
    // BONK demo pool implied by design: position 247.2M (5dp) = 2.6% of depth; price $0.0000019417
    try {
      return ['$1k', '$4.8k', '$5k', '$10k', '$25k'].map((label, i) => {
        const usd = [1000, 4800, 5000, 10000, 25000][i];
        const raw = Math.floor(usd / 0.0000019417 * 10 ** 5 / 10 ** 5); // UI amount -> raw(5dp) approx
        // Demo pool calibrated so the user's own $4.8k (2.472B BONK) sell reproduces the 17.7% impact this
        // screen and Exit Reality state: R ≈ 4.705 × position (constant product, 25 bps fee). The previous
        // reserve was ~26× smaller than the position and showed 84–99% impact on every row.
        const DEMO_RESERVE_IN_RAW = String(Math.round(2_472_000_000 * 4.705) * 10 ** 5);
        const r = constantProductSell({ amountInRaw: String(Math.round((usd / 0.0000019417) * 10 ** 5)), pool: { reserveInRaw: DEMO_RESERVE_IN_RAW, reserveOutRaw: '100000000000', feeBps: 25, label: 'BONK/SOL' } });
        void raw;
        const pctImpact = Number(r.priceImpactBps) / 100;
        return { label, pct: pctImpact.toFixed(1), hot: pctImpact > 15, yours: label === '$4.8k' };
      });
    } catch { return []; }
  }, []);

  const rail = (
    <TabsRail label="Intelligence sections" items={[
      { label: 'Alerts', onPress: () => router.push('/intelligence') },
      { label: 'Whale Watch', onPress: () => router.push('/whale') },
      { label: 'Liquidity Pulse', active: true },
    ]} />
  );

  if (mode === 'live') {
    return (
      <Screen>
        <TopBar title="Liquidity Pulse" sub={`${symbol} / SOL`} onBack={() => router.back()} />
        {rail}
        <StateBanner title="Live depth not sampled yet" body="Live sampled depth is not wired for this token yet. Demo depth is never shown as live data." />
        <EmptyState icon="pulse-outline" title="No live liquidity sample" body="Pool depth for this token has not been sampled in live mode. Exit estimates stay unavailable rather than showing demo depth." />
      </Screen>
    );
  }

  const latest = values[values.length - 1];
  const first = values[0];
  const changePct = ((latest - first) / first) * 100;

  return (
    <Screen>
      <TopBar title="Liquidity Pulse" sub={`${symbol} / SOL · Demo sample`} onBack={() => router.back()} right={<Pill label="Thin" tone="signal" />} />
      {rail}

      <View accessible accessibilityLabel="Current pool depth $182,333, down 8.4 percent in 24 hours">
        <Text style={text.meta}>Current pool depth</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.s3, marginTop: 10, flexWrap: 'wrap' }}>
          <Text style={text.valueXl} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>$182,333</Text>
          <Text style={[text.valueSm, { color: colors.crit }]}>−8.4% / 24h</Text>
        </View>
        <Text style={[text.small, { marginTop: spacing.s2 }]}>Depth is down $84,120 since yesterday. Your $4,800 position now moves the pool 17.7%.</Text>
      </View>

      <Section title="Depth history" meta="Observed">
        <Segmented label="Chart range" value={range} onChange={setRange} options={[{ key: '24H', label: '24H' }, { key: '7D', label: '7D' }, { key: '30D', label: '30D' }]} />
        <View style={{ marginTop: spacing.s4 }} accessible accessibilityRole="image"
          accessibilityLabel={`Pool depth over ${range}: from $${first}k to $${latest}k, ${changePct.toFixed(1)} percent.`}>
          <Svg width="100%" height={chart.H} viewBox={`0 0 ${chart.W} ${chart.H}`}>
            <Defs>
              <LinearGradient id="liqFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.ink2} stopOpacity={0.14} />
                <Stop offset="1" stopColor={colors.ink2} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {Y_TICKS.map((v) => (
              <Line key={v} x1={chart.L} x2={chart.W - chart.R} y1={chart.py(v)} y2={chart.py(v)} stroke="#282c27" strokeWidth={1} />
            ))}
            {Y_TICKS.map((v) => (
              <SvgText key={`t${v}`} x={chart.L - 6} y={chart.py(v) + 3} fontSize={8.5} fontFamily={fonts.mono} fill={colors.ink4} textAnchor="end">{`$${v}k`}</SvgText>
            ))}
            <Path d={chart.area} fill="url(#liqFill)" />
            <Path d={chart.line} fill="none" stroke={colors.ink2} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={chart.last[0]} cy={chart.last[1]} r={4.5} fill={colors.signal} stroke={colors.bg} strokeWidth={2} />
            {chart.xTicks.map((t, i) => (
              <SvgText key={t.label} x={t.x} y={chart.H - 6} fontSize={8.5} fontFamily={fonts.mono} fill={colors.ink4}
                textAnchor={i === 0 ? 'start' : i === chart.xTicks.length - 1 ? 'end' : 'middle'}>{t.label}</SvgText>
            ))}
          </Svg>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.s4, marginTop: spacing.s2, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 12, height: 2, borderRadius: 1, backgroundColor: colors.ink2 }} />
            <Text style={[text.note, { fontSize: 10.5 }]}>Observed depth (USD)</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.signal }} />
            <Text style={[text.note, { fontSize: 10.5 }]}>Latest · ${latest.toFixed(1)}k</Text>
          </View>
          <Text style={[text.note, { fontSize: 10.5, marginLeft: 'auto', color: changePct < 0 ? colors.crit : colors.low }]}>{changePct < 0 ? '−' : '+'}{Math.abs(changePct).toFixed(1)}% over {range}</Text>
        </View>
      </Section>

      <Section title="Position-size impact" meta="Modeled">
        {impacts.length ? impacts.map((r, i) => (
          <View key={r.label} accessible accessibilityLabel={`Selling ${r.label}: ${r.pct} percent impact${r.hot ? ', above the 15 percent threshold' : ''}${r.yours ? ', your position size' : ''}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderBottomWidth: i === impacts.length - 1 ? 0 : 1, borderBottomColor: colors.line }}>
            <Text style={[text.valueXs, { width: 46, color: r.yours ? colors.ink : colors.ink2, fontSize: 11.5 }]}>{r.label}</Text>
            <View style={{ flex: 1, height: 6, borderRadius: 2, backgroundColor: colors.surface2, overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, Number(r.pct) * 2)}%`, height: '100%', backgroundColor: r.hot ? colors.elev : colors.ink3 }} />
            </View>
            <Text style={[text.valueXs, { width: 48, textAlign: 'right', color: r.hot ? colors.elev : colors.ink2, fontSize: 11.5 }]}>{r.pct}%</Text>
            <View style={{ width: 34 }}>{r.yours ? <Pill label="You" tone="signal" /> : null}</View>
          </View>
        )) : <Note>Impact model unavailable for this pool.</Note>}
        <Note style={{ marginTop: spacing.s3 }}>Bars scale to a 50% impact ceiling. Orange rows cross the 15% threshold. Estimates model a constant-product sell against sampled depth; they are not quotes.</Note>
      </Section>

      <Section title="Flow" meta="24h">
        <DataRow label="Trading volume" value="$1.24M" />
        <DataRow label="Volume vs 7d avg" value="+38%" />
        <DataRow label="Pool fee tier" value="0.25%" />
        <DataRow last label="Pools indexed" value="3" />
      </Section>

      <Section title="Pool information" meta="Sampled 12s ago">
        <DataRow label="Primary pool" value="Raydium BONK/SOL" sub="Concentrated liquidity" />
        <DataRow label="Total depth" value="$182,333" />
        <DataRow label="Secondary routes" value="$41,208" sub="Orca · Meteora combined" />
        <DataRow last label="24h pool events" value="2" sub="1 removal · 1 add" />
      </Section>

      <Section title="Liquidity events" meta="7 days">
        <TimelineItem tone="critical" title="Depth removed −$84,120" time="3h" body="Raydium BONK/SOL — largest contraction this week. Observed." />
        <TimelineItem tone="low" title="Depth added +$21,400" time="2d" body="Orca BONK/USDC pool. Observed." last />
      </Section>
      <Note center>Charts use sampled observations and model estimates. Not a guarantee of executable depth.</Note>
    </Screen>
  );
}
