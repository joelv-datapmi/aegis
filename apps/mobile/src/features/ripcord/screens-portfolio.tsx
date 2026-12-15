import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, text } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Position } from '@ripcord/contracts';
import {
  BottomSheet, ChipRow, EmptyState, IconButton, LoadingRows, Note, OptionRow, PageHead, RiskBadge, Screen, StateBanner, TokenAvatar,
  money, pct, tokenAmount,
  CoinGeckoAttribution,
} from '@/components/ripcord/ui';
import { useRc } from './store';
import { usePortfolio } from './use-portfolio';

type Filter = 'all' | 'low' | 'moderate' | 'elevated' | 'critical';
type SortKey = 'market' | 'impact' | 'risk' | 'name';
const SORTS: { key: SortKey; label: string; hint: string }[] = [
  { key: 'market', label: 'Market value', hint: 'Largest paper exposure first' },
  { key: 'impact', label: 'Exit impact', hint: 'Largest estimated loss first' },
  { key: 'risk', label: 'Risk level', hint: 'Critical and elevated first' },
  { key: 'name', label: 'Name', hint: 'Alphabetical order' },
];
const RANK: Record<string, number> = { critical: 4, elevated: 3, moderate: 2, low: 1, illiquid: 5, unknown: 0 };

function gapColor(gapPct: string | null | undefined) {
  if (gapPct == null || gapPct === '') return colors.ink4;
  const n = Number(gapPct);
  return n <= -10 ? colors.crit : n <= -2 ? colors.elev : colors.ink3;
}

function PositionRow({ p, onPress }: { p: Position; onPress: () => void }) {
  const hasExit = p.estimatedExitUsd != null && p.estimatedExitUsd !== '';
  const hasMarket = p.marketValueUsd != null && p.marketValueUsd !== '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${p.symbol}. Market value ${hasMarket ? money(p.marketValueUsd) : 'unavailable'}. Estimated exit ${hasExit ? `${money(p.estimatedExitUsd)}, ${pct(p.exitGapPct)}` : 'not estimated'}.`}
      accessibilityHint="Opens token intelligence"
      onPress={onPress}
      android_ripple={{ color: 'rgba(242,241,235,0.06)' }}
      style={({ pressed }) => [styles.row, pressed ? { backgroundColor: colors.surface } : null]}>
      <TokenAvatar symbol={p.symbol} uri={p.logoUrl} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[text.bodyStrong, { fontSize: 14 }]} numberOfLines={1}>{p.name}</Text>
        {/* Wraps on narrow screens (320–360 dp) so the token amount moves to its own line instead of truncating. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 7, rowGap: 4, alignItems: 'center', marginTop: 5 }}>
          <RiskBadge level={p.riskLevel} />
          <Text style={[text.valueXs, { color: colors.ink4 }]} numberOfLines={1}>{p.balanceUi != null ? `${tokenAmount(p.balanceUi)} ${p.symbol}` : p.symbol}</Text>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3, flexShrink: 0 }}>
        <Text style={text.valueSm}>{hasMarket ? money(p.marketValueUsd) : '—'}</Text>
        {hasExit ? (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Text style={[text.valueXs, { fontSize: 10.5 }]}>Exit {money(p.estimatedExitUsd)}</Text>
            <Text style={[text.valueXs, { fontSize: 10.5, color: gapColor(p.exitGapPct) }]}>{pct(p.exitGapPct)}</Text>
          </View>
        ) : (
          <Text style={[text.valueXs, { fontSize: 10.5, color: colors.ink4 }]}>{hasMarket ? 'Exit not estimated' : 'No price'}</Text>
        )}
      </View>
    </Pressable>
  );
}

export function PortfolioScreen() {
  const router = useRouter();
  const { mode, showToast } = useRc();
  const q = usePortfolio();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('market');
  const [sortOpen, setSortOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    await q.refetch();
    setRefreshing(false);
    showToast('Positions refreshed');
  }

  const all = q.data?.positions ?? [];
  const rows = useMemo(() => {
    let list = q.data?.positions ?? [];
    if (filter !== 'all') list = list.filter((p) => p.riskLevel === filter);
    const needle = search.trim().toLowerCase();
    if (needle) list = list.filter((p) => `${p.name} ${p.symbol}`.toLowerCase().includes(needle));
    const sorted = [...list];
    if (sort === 'market') sorted.sort((a, b) => Number(b.marketValueUsd ?? 0) - Number(a.marketValueUsd ?? 0));
    if (sort === 'impact') sorted.sort((a, b) => Number(b.priceImpactPct ?? 0) - Number(a.priceImpactPct ?? 0));
    if (sort === 'risk') sorted.sort((a, b) => (RANK[b.riskLevel] ?? 0) - (RANK[a.riskLevel] ?? 0));
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    return sorted;
  }, [q.data, filter, search, sort]);

  const count = (lvl: Filter) => (lvl === 'all' ? all.length : all.filter((p) => p.riskLevel === lvl).length);
  const sortLabel = SORTS.find((s) => s.key === sort)?.label ?? '';
  const d = q.data;

  return (
    <Screen tabs refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.signal} colors={[colors.signal]} progressBackgroundColor={colors.surface2} />}>
      <PageHead
        kicker={`${all.length} ${all.length === 1 ? 'position' : 'positions'} · ${mode === 'demo' ? 'Demo' : 'Live'}`}
        title="Portfolio"
        right={<>
          <IconButton icon="refresh" label="Refresh positions" onPress={() => void refresh()} />
          <IconButton icon="swap-vertical" label={`Sort positions, currently by ${sortLabel.toLowerCase()}`} onPress={() => setSortOpen(true)} />
        </>}
      />

      {d && d.positions.length ? (
        <View style={styles.summary} accessible accessibilityLabel={`Market ${money(d.totalMarketValueUsd)}, estimated exit ${d.totalEstimatedExitUsd ? money(d.totalEstimatedExitUsd) : 'not estimated'}`}>
          <View style={{ flex: 1 }}>
            <Text style={text.micro}>Market</Text>
            <Text style={[text.valueSm, { fontSize: 15, marginTop: 4 }]} numberOfLines={1} adjustsFontSizeToFit>{money(d.totalMarketValueUsd)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={{ flex: 1 }}>
            <Text style={text.micro}>Exit est.</Text>
            <Text style={[text.valueSm, { fontSize: 15, marginTop: 4, color: d.totalEstimatedExitUsd ? colors.signal : colors.ink4 }]} numberOfLines={1} adjustsFontSizeToFit>{d.totalEstimatedExitUsd ? money(d.totalEstimatedExitUsd) : '—'}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={{ flex: 0.8 }}>
            <Text style={text.micro}>Gap</Text>
            <Text style={[text.valueSm, { fontSize: 15, marginTop: 4, color: gapColor(d.exitGapPct) }]} numberOfLines={1} adjustsFontSizeToFit>{pct(d.exitGapPct)}</Text>
          </View>
        </View>
      ) : null}

      {mode === 'demo' ? <StateBanner title="Demo portfolio" body="Illustrative data. Not a live quote. Not financial advice." /> : null}
      {q.isError && !q.data ? <StateBanner tone="crit" title="Could not load positions" body={q.error instanceof Error ? q.error.message : undefined} /> : null}
      {q.isError && q.data ? <StateBanner tone="warn" title="Refresh failed — showing saved positions" /> : null}

      <View style={styles.search}>
        <Ionicons name="search-outline" size={16} color={colors.ink3} />
        <TextInput
          value={search} onChangeText={setSearch} placeholder="Search positions" placeholderTextColor={colors.ink4}
          style={[text.body, { flex: 1, color: colors.ink, paddingVertical: 0 }]} returnKeyType="search" accessibilityLabel="Search positions"
          selectionColor={colors.signal} cursorColor={colors.signal} autoCorrect={false} autoCapitalize="none" />
        {search ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={12} onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={17} color={colors.ink3} />
          </Pressable>
        ) : null}
      </View>

      <ChipRow label="Filter by risk" options={[
        { key: 'all', label: 'All', count: count('all') }, { key: 'low', label: 'Healthy', count: count('low') }, { key: 'moderate', label: 'Moderate', count: count('moderate') },
        { key: 'elevated', label: 'Elevated', count: count('elevated') }, { key: 'critical', label: 'Critical', count: count('critical') },
      ]} value={filter} onChange={setFilter} />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change sort order" onPress={() => setSortOpen(true)} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={text.micro}>Sorted by {sortLabel}</Text>
          <Ionicons name="chevron-down" size={11} color={colors.ink4} />
        </Pressable>
        <Text style={text.micro}>{refreshing ? 'Refreshing…' : mode === 'demo' ? 'Demo sample' : 'Live'}</Text>
      </View>

      <View style={{ marginTop: -spacing.s2 }}>
        {q.isLoading ? <LoadingRows /> : rows.length === 0 ? (
          all.length === 0 && !q.isError
            ? mode === 'live' && !q.address
              ? <EmptyState icon="wallet-outline" title="Wallet not connected" body="Connect a wallet to read live positions, or turn on demo mode for illustrative data." actionTitle="Go to Wallet" onAction={() => router.push('/wallet')} />
              : <EmptyState icon="wallet-outline" title="No positions" body={mode === 'live' ? 'This wallet has no token balances Aegis can read.' : 'Nothing to show yet.'} />
            : <EmptyState title="No positions match" body="Try a different risk filter or search for another token in this wallet." actionTitle="Clear filters" onAction={() => { setFilter('all'); setSearch(''); }} />
        ) : rows.map((p) => (
          <PositionRow key={p.symbol + (p.mint ?? '')} p={p} onPress={() => router.push({ pathname: '/token/[symbol]', params: { symbol: p.symbol } })} />
        ))}
      </View>
      <Note center>{mode === 'demo' ? 'Illustrative demo data. Exit values are model estimates, not quotes.' : 'Live balances via Solana RPC. Exit estimates appear only where depth or a quote was sampled.'}</Note>
      <CoinGeckoAttribution demo={mode === 'demo'} />

      <BottomSheet visible={sortOpen} onClose={() => setSortOpen(false)} title="Sort positions">
        {SORTS.map((s, i) => (
          <OptionRow key={s.key} title={s.label} hint={s.hint} selected={sort === s.key} last={i === SORTS.length - 1}
            onPress={() => { setSort(s.key); setSortOpen(false); showToast(`Sorted by ${s.label.toLowerCase()}`); }} />
        ))}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.line },
  search: { flexDirection: 'row', alignItems: 'center', gap: 9, height: 46, paddingHorizontal: 13, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.surface },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s3, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line },
  summaryDivider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.line },
});
