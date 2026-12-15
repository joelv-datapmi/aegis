import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChipRow, EmptyState, Screen, SectionHead, SeverityLabel, StateBanner, TopBar, cardStyle } from '@/components/ripcord/ui';
import { demoAlerts } from './demo-data';
import { useRc } from './store';

type Filter = 'all' | 'critical' | 'elevated' | 'moderate' | 'info';

export function IntelligenceScreen() {
  const router = useRouter();
  const { mode, showToast } = useRc();
  const [filter, setFilter] = useState<Filter>('all');
  const sourceAlerts = mode === 'live' ? [] : demoAlerts;
  const rows = useMemo(() => (filter === 'all' ? sourceAlerts : sourceAlerts.filter((a) => a.severity === filter)), [filter, sourceAlerts]);
  const needAttention = sourceAlerts.filter((a) => a.severity === 'critical' || a.severity === 'elevated').length;

  return (
    <Screen>
      <TopBar title="Intelligence" right={
        <Pressable accessibilityRole="button" onPress={() => showToast('All intelligence marked as read')} hitSlop={8}>
          <Text style={{ fontSize: 12, color: colors.ink3 }}>Mark all read</Text>
        </Pressable>
      } />
      <View>
        <Text style={{ fontSize: 11, fontFamily: 'monospace', letterSpacing: 0.8, color: colors.signal }}>SIGNAL, NOT NOISE</Text>
        <Text style={{ fontSize: 30, fontWeight: '600', color: colors.ink, marginTop: 6 }}>{needAttention} need attention.</Text>
        <Text style={{ fontSize: 12.5, color: colors.ink3, marginTop: 6, lineHeight: 19 }}>Ordered by severity, then recency. Every alert explains what changed and why it matters to your exit.</Text>
      </View>

      {mode === 'demo' ? <View style={[cardStyle, { borderColor: colors.elev + '44' }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>Exit value deterioration</Text>
          <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.ink4 }}>24H</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 10, alignItems: 'baseline' }}>
          <View><Text style={{ fontSize: 10, color: colors.ink4 }}>Portfolio exit value</Text><Text style={{ fontSize: 18, fontFamily: 'monospace', color: colors.ink }}>$22,410.00</Text></View>
          <View><Text style={{ fontSize: 10, color: colors.ink4 }}>Change</Text><Text style={{ fontSize: 16, fontFamily: 'monospace', color: colors.crit }}>−2.1%</Text></View>
        </View>
        <Text style={{ fontSize: 11, color: colors.ink3, marginTop: 8, lineHeight: 16 }}>Driven by BONK and WIF pool depth, not by a market price move.</Text>
      </View> : null}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <NavTab label="Alerts" active onPress={() => undefined} />
        <NavTab label="Whale Watch" onPress={() => router.push('/whale')} />
        <NavTab label="Liquidity Pulse" onPress={() => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: 'BONK' } })} />
      </View>

      <View>
        <SectionHead title="All intelligence" action={`${sourceAlerts.length} events`} />
        <View style={{ marginTop: 10 }}>
          <ChipRow options={[
            { key: 'all', label: 'All' }, { key: 'critical', label: 'Critical' }, { key: 'elevated', label: 'Elevated' }, { key: 'moderate', label: 'Moderate' }, { key: 'info', label: 'Info' },
          ]} value={filter} onChange={(k) => setFilter(k as Filter)} />
        </View>
      </View>

      {mode === 'live' ? <StateBanner title="Live alerts are empty until sampled" body="Live intelligence derives from sampled pool depth, verified swaps and indexed holders. An empty list does not mean zero risk." /> : null}

      {rows.length === 0 ? (
        <EmptyState title="Nothing at this severity" body="There are no events in this filter right now. All still shows the full signal." actionTitle="Show all" onAction={() => setFilter('all')} />
      ) : (
        <View>
          {rows.map((a) => (
            <Pressable key={a.id} accessibilityRole="button" onPress={() => router.push(a.kind === 'pool' || a.kind === 'liquidity' ? '/liquidity/BONK' : '/whale')}
              style={({ pressed }) => [{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.line }, pressed ? { opacity: 0.7 } : null]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <Text style={{ fontSize: 13.5, fontWeight: '500', color: colors.ink, flex: 1 }}>{a.title}</Text>
                <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.ink4 }}>{a.relativeLabel}</Text>
              </View>
              <Text style={{ fontSize: 11.5, color: colors.ink3, marginTop: 3, lineHeight: 17 }}>{a.body}</Text>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 6 }}>
                <SeverityLabel severity={a.severity} />
                <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.ink4 }}>{a.symbol}</Text>
                <Ionicons name="chevron-forward" size={13} color={colors.ink4} />
              </View>
            </Pressable>
          ))}
        </View>
      )}
      <Text style={{ fontSize: 10, color: colors.ink4, textAlign: 'center', lineHeight: 15 }}>Alerts are generated from sampled pool depth, verified swaps and indexed holder sets. Not financial advice.</Text>
    </Screen>
  );
}

function NavTab({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress}
      style={[{ flex: 1, minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }, active ? { backgroundColor: colors.ink, borderColor: colors.ink } : null]}>
      <Text style={{ fontSize: 11.5, fontWeight: '600', color: active ? '#14160f' : colors.ink2 }}>{label}</Text>
    </Pressable>
  );
}
export const _sp4 = spacing;
