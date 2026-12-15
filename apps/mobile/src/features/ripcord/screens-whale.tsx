import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChipRow, EmptyState, Screen, SeverityLabel, StateBanner, TopBar, cardStyle } from '@/components/ripcord/ui';
import { demoWhales } from './demo-data';
import { useRc } from './store';

type Filter = 'all' | 'transfer' | 'swap' | 'concentration';
const KIND_LABEL: Record<string, string> = { transfer: 'Transfer', swap: 'Verified swap', concentration: 'Indexed', pool: 'Pool event' };

export function WhaleScreen() {
  const router = useRouter();
  const { mode } = useRc();
  const [filter, setFilter] = useState<Filter>('all');
  const rows = useMemo(() => {
    const source = mode === 'live' ? [] : demoWhales;
    return filter === 'all' ? source : source.filter((w) => w.kind === filter);
  }, [filter, mode]);

  return (
    <Screen>
      <TopBar title="Whale Watch" sub="On-chain observations" onBack={() => router.back()} right={
        <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4 }}>
          <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: mode === 'demo' ? colors.ink4 : colors.low }} />
          <Text style={{ fontSize: 9.5, fontFamily: 'monospace', color: mode === 'demo' ? colors.ink3 : colors.low }}>{mode === 'demo' ? 'DEMO' : 'LIVE'}</Text>
        </View>
      } />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Segment label="Alerts" onPress={() => router.push('/intelligence')} />
        <Segment label="Whale Watch" active onPress={() => undefined} />
        <Segment label="Liquidity Pulse" onPress={() => router.push('/liquidity/BONK')} />
      </View>
      <View>
        <Text style={{ fontSize: 28, fontWeight: '600', color: colors.ink }}>Whales move first.</Text>
        <Text style={{ fontSize: 12.5, color: colors.ink3, marginTop: 6, lineHeight: 19 }}>Large movements do not always mean a sale. Each event separates what was observed from what Ripcord infers.</Text>
      </View>
      <ChipRow options={[
        { key: 'all', label: 'All' }, { key: 'transfer', label: 'Transfers' }, { key: 'swap', label: 'Swaps' }, { key: 'concentration', label: 'Concentration' },
      ]} value={filter} onChange={(k) => setFilter(k as Filter)} />

      <Text style={{ fontSize: 10.5, fontFamily: 'monospace', letterSpacing: 0.6, color: colors.ink4 }}>TODAY · 14 DEC</Text>
      {mode === 'live' ? <StateBanner title="Live whale events are empty until sampled" body="Live events require indexed transfers/swaps; none sampled yet in this session. Demo observations are never shown as live data." /> : null}

      {rows.length === 0 ? (
        mode === 'live'
          ? <EmptyState title="No live whale events sampled" body="Nothing has been sampled for this session yet. An empty list does not mean zero whale activity." />
          : <EmptyState title="No events in this filter" body="Try All to see every observed movement from the last 24 hours." actionTitle="Show all" onAction={() => setFilter('all')} />
      ) : rows.map((w) => (
        <View key={w.id} style={cardStyle}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink, flex: 1 }}>{w.title}</Text>
            <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.ink4 }}>{w.relativeLabel}</Text>
          </View>
          <Text style={{ fontSize: 12, color: colors.ink2, marginTop: 5, lineHeight: 18 }}>{w.body}</Text>
          <Text style={{ fontSize: 11.5, color: colors.ink3, marginTop: 8, lineHeight: 17 }}>{w.observedFact}</Text>
          {w.inference ? (
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 9, padding: 9, borderRadius: 7, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line }}>
              <Ionicons name="information-circle-outline" size={13} color={colors.ink4} style={{ marginTop: 1 }} />
              <Text style={{ flex: 1, fontSize: 10.5, lineHeight: 16, color: colors.ink3 }}><Text style={{ fontWeight: '600', color: colors.ink2 }}>Inference: </Text>{w.inference}</Text>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 10 }}>
            <SeverityLabel severity={w.severity} />
            <Text style={{ fontSize: 9.5, fontFamily: 'monospace', color: colors.ink3, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 }}>{KIND_LABEL[w.kind] ?? w.kind}</Text>
            <Text style={{ fontSize: 9.5, fontFamily: 'monospace', color: colors.ink4 }}>Observed</Text>
          </View>
        </View>
      ))}
      <Text style={{ fontSize: 10, color: colors.ink4, textAlign: 'center', lineHeight: 15 }}>Observed times are relative to 9:41. Wallet labels are abbreviated for privacy. Not financial advice.</Text>
    </Screen>
  );
}

function Segment({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress}
      style={[{ flex: 1, minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }, active ? { backgroundColor: colors.ink, borderColor: colors.ink } : null]}>
      <Text style={{ fontSize: 11, fontWeight: '600', color: active ? '#14160f' : colors.ink2 }}>{label}</Text>
    </Pressable>
  );
}
export const _sp5 = spacing;
