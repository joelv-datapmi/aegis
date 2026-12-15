import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, text } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import {
  ChipRow, EmptyState, Note, Pill, Screen, StateBanner, TabsRail, TimelineItem, TopBar, WalletChip, severityTone,
} from '@/components/ripcord/ui';
import { demoWhales } from './demo-data';
import { useRc } from './store';

type Filter = 'all' | 'transfer' | 'swap' | 'concentration';
const KIND_LABEL: Record<string, string> = { transfer: 'Transfer', swap: 'Verified swap', concentration: 'Indexed', pool: 'Pool event' };

export function WhaleScreen() {
  const router = useRouter();
  const { mode } = useRc();
  const [filter, setFilter] = useState<Filter>('all');
  const source = useMemo(() => (mode === 'live' ? [] : demoWhales), [mode]);
  const rows = useMemo(() => (filter === 'all' ? source : source.filter((w) => w.kind === filter)), [filter, source]);
  const count = (f: Filter) => (f === 'all' ? source.length : source.filter((w) => w.kind === f).length);

  return (
    <Screen>
      <TopBar title="Whale Watch" onBack={() => router.back()} right={<WalletChip label={mode === 'demo' ? 'DEMO' : 'LIVE'} tone={mode === 'demo' ? 'neutral' : 'low'} />} />
      <TabsRail label="Intelligence sections" items={[
        { label: 'Alerts', onPress: () => router.push('/intelligence') },
        { label: 'Whale Watch', active: true },
        { label: 'Liquidity Pulse', onPress: () => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: 'BONK' } }) },
      ]} />

      <View>
        <Text style={text.kicker}>On-chain observations</Text>
        <Text style={[text.h2, { marginTop: 6 }]} accessibilityRole="header">Whales move first.</Text>
        <Text style={[text.body, { marginTop: spacing.s2 }]}>Large movements do not always mean a sale. Each event separates what was observed from what Aegis infers.</Text>
      </View>

      {mode === 'live' ? (
        <>
          <StateBanner title="Live whale events appear once indexed" body="Live events require indexed transfers and swaps; none have been sampled in this session. Demo observations are never shown as live data." />
          <EmptyState icon="water-outline" title="No live whale events sampled" body="An empty list does not mean zero whale activity." />
        </>
      ) : (
        <>
          <ChipRow label="Filter by event type" options={[
            { key: 'all', label: 'All', count: count('all') }, { key: 'transfer', label: 'Transfers', count: count('transfer') },
            { key: 'swap', label: 'Swaps', count: count('swap') }, { key: 'concentration', label: 'Concentration', count: count('concentration') },
          ]} value={filter} onChange={setFilter} />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.s1 }}>
            <Text style={text.micro}>Today · 14 Dec</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
          </View>

          {rows.length === 0 ? (
            <EmptyState icon="funnel-outline" title="No events in this filter" body="Try All to see every observed movement from the last 24 hours." actionTitle="Show all" onAction={() => setFilter('all')} />
          ) : (
            <View>
              {rows.map((w, i) => {
                const facts = (w.observedFact ?? '').split(' · ').filter(Boolean);
                return (
                  <TimelineItem key={w.id} tone={severityTone(w.severity)} title={w.title} time={w.relativeLabel} body={w.body} last={i === rows.length - 1}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 }}>
                      <Pill label={w.severity} tone={severityTone(w.severity)} />
                      <Pill label={KIND_LABEL[w.kind] ?? w.kind} />
                      <Pill label={w.symbol ?? '—'} />
                    </View>
                    {facts.length ? (
                      <View style={{ marginTop: 10, gap: 5 }} accessible accessibilityLabel={`Observed: ${w.observedFact}`}>
                        {facts.map((f) => (
                          <View key={f} style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
                            <Text style={[text.micro, { width: 62 }]}>Observed</Text>
                            <Text style={[text.valueXs, { color: colors.ink2, flex: 1, fontSize: 11 }]}>{f}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                    {w.inference ? (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, padding: 10, borderRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
                        <Ionicons name="bulb-outline" size={14} color={colors.ink3} style={{ marginTop: 1 }} />
                        <Text style={[text.small, { flex: 1, fontSize: 11.5 }]}><Text style={{ color: colors.ink2, fontFamily: text.bodyStrong.fontFamily }}>Inference · </Text>{w.inference}</Text>
                      </View>
                    ) : null}
                  </TimelineItem>
                );
              })}
            </View>
          )}
        </>
      )}
      <Note center>{mode === 'demo' ? 'Times are relative to the 9:41 demo sample. ' : ''}Wallet addresses are abbreviated. Not financial advice.</Note>
    </Screen>
  );
}
