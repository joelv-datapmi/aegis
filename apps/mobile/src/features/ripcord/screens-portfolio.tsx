import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { BottomSheet, ChipRow, EmptyState, LoadingRows, RiskBadge, Screen, StateBanner, TokenAvatar, TopBar, money, pct } from '@/components/ripcord/ui';
import { useRc } from './store';
import { usePortfolio } from './use-portfolio';

type Filter = 'all' | 'low' | 'moderate' | 'elevated' | 'critical';
type SortKey = 'market' | 'impact' | 'risk' | 'name';
const SORTS: Array<{ key: SortKey; label: string; hint: string }> = [
  { key: 'market', label: 'Market value', hint: 'Largest paper exposure first' },
  { key: 'impact', label: 'Exit impact', hint: 'Largest estimated loss first' },
  { key: 'risk', label: 'Risk level', hint: 'Critical and elevated first' },
  { key: 'name', label: 'Name', hint: 'Alphabetical order' },
];
const RANK: Record<string, number> = { critical: 4, elevated: 3, moderate: 2, low: 1, illiquid: 5, unknown: 0 };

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

  const sortLabel = SORTS.find((s) => s.key === sort)?.label;

  return (
    <Screen>
      <TopBar
        title="Portfolio" sub={`${q.data?.positions.length ?? 0} positions`}
        right={
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Refresh" hitSlop={8} onPress={() => void refresh()}><Ionicons name="refresh" size={19} color={colors.ink3} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Sort" hitSlop={8} onPress={() => setSortOpen(true)}><Ionicons name="options-outline" size={19} color={colors.ink3} /></Pressable>
          </View>
        }
      />
      {mode === 'demo' ? <StateBanner title="Demo portfolio" body="Illustrative data. Market $24,850 · Exit est. $22,410 · Gap −9.8%" /> : null}
      {q.isError && !q.data ? <StateBanner tone="crit" title="Could not load positions" body={q.error instanceof Error ? q.error.message : undefined} /> : null}
      {q.isError && q.data ? <StateBanner tone="warn" title="Refresh failed — showing saved positions" /> : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, height: 46, paddingHorizontal: 13, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.surface }}>
        <Ionicons name="search-outline" size={16} color={colors.ink3} />
        <TextInput value={search} onChangeText={setSearch} placeholder="Search positions" placeholderTextColor={colors.ink4} style={{ flex: 1, fontSize: 13.5, color: colors.ink }} returnKeyType="search" />
        {search ? <Pressable accessibilityLabel="Clear search" hitSlop={8} onPress={() => setSearch('')}><Ionicons name="close-circle" size={17} color={colors.ink3} /></Pressable> : null}
      </View>

      <ChipRow options={[
        { key: 'all', label: 'All' }, { key: 'low', label: 'Healthy' }, { key: 'moderate', label: 'Moderate' }, { key: 'elevated', label: 'Elevated' }, { key: 'critical', label: 'Critical' },
      ]} value={filter} onChange={setFilter} />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 11, color: colors.ink4, fontFamily: 'monospace' }}>Sorted by {sortLabel?.toLowerCase()}</Text>
        <Text style={{ fontSize: 11, color: colors.ink4, fontFamily: 'monospace' }}>{refreshing ? 'REFRESHING…' : mode === 'demo' ? 'DEMO · 12s ago' : 'LIVE'}</Text>
      </View>

      {q.isLoading || refreshing ? <LoadingRows /> : rows.length === 0 ? (
        <EmptyState title="No positions match" body="Try a different risk filter or search for another token in this wallet." actionTitle="Clear filters" onAction={() => { setFilter('all'); setSearch(''); }} />
      ) : (
        <View>
          {rows.map((p) => (
            <Pressable
              key={p.symbol + (p.mint ?? '')} accessibilityRole="button"
              onPress={() => router.push({ pathname: '/token/[symbol]', params: { symbol: p.symbol } })}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.line }, pressed ? { opacity: 0.7 } : null]}>
              <TokenAvatar symbol={p.symbol} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>{p.symbol}</Text>
                  <Text style={{ fontSize: 11, color: colors.ink3 }}>{p.name}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center', marginTop: 3 }}>
                  <RiskBadge level={p.riskLevel} />
                  <Text style={{ fontSize: 10.5, color: colors.ink4 }}>{p.balanceUi != null ? `${Number(p.balanceUi).toLocaleString()} ${p.symbol}` : ''}</Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text style={{ fontSize: 13.5, fontFamily: 'monospace', color: colors.ink }}>{money(p.marketValueUsd)}</Text>
                <Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.ink3 }}>Exit {money(p.estimatedExitUsd)}</Text>
                <Text style={{ fontSize: 11, fontFamily: 'monospace', color: Number(p.exitGapPct ?? 0) <= -10 ? colors.crit : Number(p.exitGapPct ?? 0) <= -2 ? colors.elev : colors.low }}>{pct(p.exitGapPct)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      <Text style={{ fontSize: 10, color: colors.ink4, textAlign: 'center' }}>{mode === 'demo' ? 'Illustrative demo data.' : 'Live balances via Solana RPC; exit estimates only where depth/quote sampled.'}</Text>

      <BottomSheet visible={sortOpen} onClose={() => setSortOpen(false)} title="Sort positions">
        <View style={{ gap: 4, paddingBottom: 8 }}>
          {SORTS.map((s) => (
            <Pressable key={s.key} accessibilityRole="button" onPress={() => { setSort(s.key); setSortOpen(false); showToast(`Sorted by ${s.label.toLowerCase()}`); }}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.line }, pressed ? { opacity: 0.7 } : null]}>
              <Ionicons name={sort === s.key ? 'radio-button-on' : 'radio-button-off'} size={18} color={sort === s.key ? colors.signal : colors.ink4} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: '500', color: colors.ink }}>{s.label}</Text>
                <Text style={{ fontSize: 11, color: colors.ink3 }}>{s.hint}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </BottomSheet>
    </Screen>
  );
}
export const spacingUnused = spacing;
