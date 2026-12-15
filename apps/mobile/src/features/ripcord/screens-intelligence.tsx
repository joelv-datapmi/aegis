import { colors, spacing, text } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import {
  AlertRow, ChipRow, EmptyState, Note, PageHead, Pill, Screen, Section, StateBanner, TabsRail, TextLink, severityTone,
} from '@/components/ripcord/ui';
import { demoAlerts } from './demo-data';
import { useRc } from './store';

type Filter = 'all' | 'critical' | 'elevated' | 'moderate' | 'info';
const RANK: Record<string, number> = { critical: 3, elevated: 2, moderate: 1, info: 0 };
// Provenance per alert kind: was this observed on-chain, or is it Aegis's model?
const KIND_TAG: Record<string, { label: string; tone: 'neutral' | 'signal' }> = {
  exit: { label: 'Model', tone: 'signal' }, liquidity: { label: 'Observed', tone: 'neutral' }, transfer: { label: 'Observed', tone: 'neutral' },
  pool: { label: 'Observed', tone: 'neutral' }, swap: { label: 'Verified', tone: 'neutral' }, info: { label: 'Observed', tone: 'neutral' },
};

export function IntelligenceScreen() {
  const router = useRouter();
  const { mode, showToast } = useRc();
  const [filter, setFilter] = useState<Filter>('all');
  const sourceAlerts = useMemo(() => (mode === 'live' ? [] : [...demoAlerts].sort((a, b) => (RANK[b.severity] ?? 0) - (RANK[a.severity] ?? 0))), [mode]);
  const rows = useMemo(() => (filter === 'all' ? sourceAlerts : sourceAlerts.filter((a) => a.severity === filter)), [filter, sourceAlerts]);
  const needAttention = sourceAlerts.filter((a) => a.severity === 'critical' || a.severity === 'elevated').length;
  const count = (f: Filter) => (f === 'all' ? sourceAlerts.length : sourceAlerts.filter((a) => a.severity === f).length);
  const target = (kind: string, sym: string) => (kind === 'pool' || kind === 'liquidity'
    ? () => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: sym } })
    : kind === 'exit' ? () => router.push({ pathname: '/exit-reality/[symbol]', params: { symbol: sym } })
      : () => router.push('/whale'));

  return (
    <Screen tabs>
      <PageHead kicker="Signal, not noise" title="Intelligence"
        right={sourceAlerts.length ? <TextLink label="Mark all read" onPress={() => showToast('All intelligence marked as read')} /> : null} />
      <TabsRail label="Intelligence sections" items={[
        { label: 'Alerts', active: true },
        { label: 'Whale Watch', onPress: () => router.push('/whale') },
        { label: 'Liquidity Pulse', onPress: () => router.push({ pathname: '/liquidity/[symbol]', params: { symbol: 'BONK' } }) },
      ]} />

      <View>
        <Text style={text.h2} accessibilityRole="header">
          {mode === 'live' ? 'No sampled alerts yet.' : needAttention === 0 ? 'Nothing needs attention.' : `${needAttention} need${needAttention === 1 ? 's' : ''} attention.`}
        </Text>
        <Text style={[text.body, { marginTop: spacing.s2 }]}>Ordered by severity, then recency. Every alert explains what changed and why it matters to your exit.</Text>
      </View>

      {mode === 'demo' ? (
        <Section title="Exit value deterioration" meta="24h">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: spacing.s3 }}>
            <View>
              <Text style={[text.micro, { color: colors.ink3, marginBottom: 5 }]}>Portfolio exit value</Text>
              <Text style={text.valueLg}>$22,410.00</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[text.micro, { color: colors.ink3, marginBottom: 5 }]}>Change</Text>
              <Text style={[text.valueMd, { color: colors.crit }]}>−2.1%</Text>
            </View>
          </View>
          <Text style={[text.small, { marginTop: spacing.s2 }]}>Driven by BONK and WIF pool depth, not by a market price move.</Text>
        </Section>
      ) : null}

      <Section title="All intelligence" meta={`${sourceAlerts.length} ${sourceAlerts.length === 1 ? 'event' : 'events'}`}>
        {mode === 'live' ? (
          <StateBanner title="Live alerts appear once sampled" body="Live intelligence derives from sampled pool depth, verified swaps and indexed holders. An empty list does not mean zero risk." />
        ) : (
          <>
            <ChipRow label="Filter intelligence by severity" options={[
              { key: 'all', label: 'All', count: count('all') }, { key: 'critical', label: 'Critical', count: count('critical') },
              { key: 'elevated', label: 'Elevated', count: count('elevated') }, { key: 'moderate', label: 'Moderate', count: count('moderate') },
              { key: 'info', label: 'Info', count: count('info') },
            ]} value={filter} onChange={setFilter} />
            <View style={{ marginTop: spacing.s2 }}>
              {rows.length === 0 ? (
                <EmptyState icon="funnel-outline" title="Nothing at this severity" body="There are no events in this filter right now." actionTitle="Show all" onAction={() => setFilter('all')} />
              ) : rows.map((a, i) => {
                const tag = KIND_TAG[a.kind] ?? KIND_TAG.info;
                return (
                  <AlertRow key={a.id} title={a.title} body={a.body} severity={a.severity} time={a.relativeLabel} last={i === rows.length - 1}
                    onPress={target(a.kind, a.symbol ?? 'BONK')}
                    tags={<>
                      <Pill label={a.severity} tone={severityTone(a.severity)} />
                      <Pill label={tag.label} tone={tag.tone} />
                      <Text style={[text.micro, { textTransform: 'none' }]}>{a.symbol}</Text>
                    </>} />
                );
              })}
            </View>
          </>
        )}
      </Section>
      <Note center>Alerts are generated from sampled pool depth, verified swaps and indexed holder sets. Not financial advice.</Note>
    </Screen>
  );
}
