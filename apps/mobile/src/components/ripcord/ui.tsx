import { Ionicons } from '@expo/vector-icons';
import { colors, radius, riskColor, riskLabel, riskSoft, spacing, type } from '@ripcord/ui';
import type { ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const money = (v: string | number | null | undefined) =>
  v == null || v === '' ? '—' : `$${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const money0 = (v: string | number | null | undefined) =>
  v == null || v === '' ? '—' : `$${Math.round(Number(v)).toLocaleString('en-US')}`;
export const pct = (v: string | number | null | undefined, signed = true) => {
  if (v == null || v === '') return '—';
  const n = Number(v);
  return `${signed && n > 0 ? '+' : ''}${n.toFixed(1)}%`;
};
export const MONO = 'monospace';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  // Non-scroll screens rely on flex:1 children (e.g. onboarding hero); without flex:1 here they collapse to 0 height.
  // paddingTop also clears the status bar under edge-to-edge rendering.
  const inner = <View style={[styles.screenPad, scroll ? null : { flex: 1 }, { paddingTop: spacing.s3 + insets.top }]}>{children}</View>;
  return (
    <View style={styles.screen}>
      {scroll ? <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>{inner}</ScrollView> : inner}
    </View>
  );
}

export function TopBar({ title, sub, right, onBack }: { title: string; sub?: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <View style={styles.topbar}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={onBack} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
          </Pressable>
        ) : null}
        <View>
          <Text style={styles.topTitle}>{title}</Text>
          {sub ? <Text style={styles.topSub}>{sub}</Text> : null}
        </View>
      </View>
      {right}
    </View>
  );
}

export function WalletChip({ label }: { label: string }) {
  return (
    <View style={styles.chip}>
      <View style={[styles.dot, { backgroundColor: colors.low }]} />
      <Text style={styles.chipText}>{label}</Text>
    </View>
  );
}

export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <Text style={styles.linkText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function PrimaryButton({ title, onPress, disabled, loading, style }: { title: string; onPress?: () => void; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!disabled, busy: !!loading }} disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => [styles.btnPrimary, disabled ? { opacity: 0.45 } : pressed ? { opacity: 0.8 } : null, style]}>
      {loading ? <ActivityIndicator color={colors.signalInk} /> : <Text style={styles.btnPrimaryText}>{title}</Text>}
    </Pressable>
  );
}

export function GhostButton({ title, onPress, danger }: { title: string; onPress?: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.btnGhost, pressed ? { opacity: 0.75 } : null]}>
      <Text style={[styles.btnGhostText, danger ? { color: colors.crit } : null]}>{title}</Text>
    </Pressable>
  );
}

export function RiskBadge({ level }: { level: string }) {
  return (
    <View style={[styles.riskBadge, { backgroundColor: riskSoft(level), borderColor: riskColor(level) + '55' }]}>
      <View style={[styles.dot, { backgroundColor: riskColor(level) }]} />
      <Text style={[styles.riskBadgeText, { color: riskColor(level) }]}>{riskLabel(level)}</Text>
    </View>
  );
}

export function SeverityLabel({ severity }: { severity: string }) {
  const c = severity === 'critical' ? colors.crit : severity === 'elevated' ? colors.elev : severity === 'moderate' ? colors.mod : colors.ink3;
  return <Text style={{ color: c, fontFamily: MONO, fontSize: 9.5, letterSpacing: 0.4 }}>{severity.toUpperCase()}</Text>;
}

export function MeterBar({ pctValue, color = colors.ink3, height = 6 }: { pctValue: number; color?: string; height?: number }) {
  const w = Math.max(0, Math.min(100, pctValue));
  return (
    <View style={{ height, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden', flex: 1 }}>
      <View style={{ width: `${w}%`, height: '100%', backgroundColor: color, borderRadius: 3 }} />
    </View>
  );
}

export function StateBanner({ tone = 'info', title, body }: { tone?: 'info' | 'warn' | 'crit'; title: string; body?: string }) {
  const c = tone === 'crit' ? colors.crit : tone === 'warn' ? colors.elev : colors.ink3;
  const bg = tone === 'crit' ? colors.critSoft : tone === 'warn' ? colors.elevSoft : colors.surface;
  return (
    <View style={[styles.banner, { backgroundColor: bg, borderColor: c + '44' }]}>
      <Ionicons name={tone === 'info' ? 'information-circle-outline' : 'alert-circle-outline'} size={16} color={c} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.bannerTitle, tone !== 'info' ? { color: c } : null]}>{title}</Text>
        {body ? <Text style={styles.bannerBody}>{body}</Text> : null}
      </View>
    </View>
  );
}

export function LoadingRows() {
  return (
    <View>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.skelRow}>
          <View style={[styles.skelBadge, { opacity: 0.5 + i * 0.15 }]} />
          <View style={{ flex: 1 }}>
            <View style={[styles.skelLine, { width: `${70 - i * 10}%` }]} />
            <View style={[styles.skelLine, { width: '45%' }]} />
          </View>
          <View style={[styles.skelLine, { width: 64 }]} />
        </View>
      ))}
      <Text style={styles.caption}>Loading positions…</Text>
    </View>
  );
}

export function EmptyState({ title, body, actionTitle, onAction }: { title: string; body: string; actionTitle?: string; onAction?: () => void }) {
  return (
    <View style={styles.empty}>
      <Ionicons name="search-outline" size={34} color={colors.ink4} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {actionTitle ? <PrimaryButton title={actionTitle} onPress={onAction} /> : null}
    </View>
  );
}

export function DefList({ items }: { items: Array<[string, string]> }) {
  return (
    <View style={{ gap: 10 }}>
      {items.map(([k, v]) => (
        <View key={k} style={{ flexDirection: 'row', gap: 10 }}>
          <Text style={styles.defKey}>{k}</Text>
          <Text style={styles.defVal}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

export function ChipRow<T extends string>({ options, value, onChange }: { options: Array<{ key: T; label: string }>; value: T; onChange: (k: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onChange(o.key)}
            style={[styles.filterChip, active ? styles.filterChipActive : null]}>
            <Text style={[styles.filterChipText, active ? { color: colors.signalInk } : null]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function BottomSheet({ visible, onClose, title, children, foot }: { visible: boolean; onClose: () => void; title: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close sheet" />
      <View style={styles.sheet}>
        <View style={styles.grab} />
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={20} color={colors.ink3} />
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>{children}</ScrollView>
        {foot ? <View style={styles.sheetFoot}>{foot}</View> : null}
      </View>
    </Modal>
  );
}

export function TokenAvatar({ symbol, size = 38 }: { symbol: string; size?: number }) {
  const tones: Record<string, string> = { SOL: colors.surface3, BONK: '#3a2d1d', WIF: '#2d2438', JUP: '#1d2f33', PYTH: '#26331f', RNDR: '#33201d', USDC: '#1d2b3d' };
  return (
    <View style={{ width: size, height: size, borderRadius: radius.sm + 1, backgroundColor: tones[symbol] ?? colors.surface3, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.ink, fontSize: size * 0.32, fontWeight: '700' }}>{symbol.slice(0, 1)}</Text>
    </View>
  );
}

export function Freshness({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Ionicons name="time-outline" size={12} color={colors.ink4} />
      <Text style={styles.freshText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenPad: { paddingHorizontal: spacing.s5, paddingTop: spacing.s3, gap: spacing.s4 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.s2 },
  topTitle: { fontSize: type.lg, fontWeight: '600', color: colors.ink, letterSpacing: -0.3 },
  topSub: { fontSize: 11, color: colors.ink3, marginTop: 1 },
  iconBtn: { padding: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 30, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill },
  chipText: { fontFamily: MONO, fontSize: 9.5, color: colors.ink2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: spacing.s2, gap: spacing.s3 },
  sectionTitle: { fontSize: type.base, fontWeight: '600', color: colors.ink, flexShrink: 1 },
  linkText: { fontSize: 12, color: colors.ink3, flexShrink: 1, textAlign: 'right' },
  btnPrimary: { backgroundColor: colors.signal, borderRadius: radius.md, minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.s4 },
  btnPrimaryText: { color: colors.signalInk, fontSize: 14, fontWeight: '700' },
  btnGhost: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.s4, backgroundColor: colors.surface },
  btnGhostText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  riskBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  riskBadgeText: { fontSize: 9.5, fontFamily: MONO, letterSpacing: 0.3 },
  banner: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.sm, borderWidth: 1 },
  bannerTitle: { fontSize: 12, fontWeight: '500', color: colors.ink },
  bannerBody: { fontSize: 10.5, lineHeight: 16, color: colors.ink3, marginTop: 2 },
  caption: { fontSize: 10.5, color: colors.ink4, marginTop: 8 },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  skelBadge: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.surface3 },
  skelLine: { height: 9, borderRadius: 5, backgroundColor: colors.surface3, marginVertical: 4 },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '500', color: colors.ink },
  emptyBody: { fontSize: 12, lineHeight: 18, color: colors.ink3, textAlign: 'center', maxWidth: 270 },
  defKey: { width: 110, fontSize: 11, color: colors.ink4 },
  defVal: { flex: 1, fontSize: 11, color: colors.ink2 },
  filterChip: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.surface },
  filterChipActive: { backgroundColor: colors.signal, borderColor: colors.signal },
  filterChipText: { fontSize: 11.5, color: colors.ink2, fontWeight: '500' },
  scrim: { flex: 1, backgroundColor: 'rgba(4,5,4,0.66)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderTopColor: colors.line2, paddingHorizontal: spacing.s5, paddingBottom: 24, maxHeight: '88%' },
  grab: { width: 36, height: 4, borderRadius: 99, backgroundColor: colors.line2, alignSelf: 'center', marginTop: 10, marginBottom: 4 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  sheetTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  sheetFoot: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14, gap: 8 },
  freshText: { fontFamily: MONO, fontSize: 9, letterSpacing: 0.4, color: colors.ink4 },
});

export const cardStyle: StyleProp<ViewStyle> = {
  backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing.s4,
};
export const dividerStyle: ViewStyle = { height: 1, backgroundColor: colors.line };
export const titleStyle = { fontSize: type.md, fontWeight: '600', color: colors.ink } as const;
export const bodyStyle = { fontSize: 12.5, lineHeight: 19, color: colors.ink3 } as const;
export const bigValueStyle = { fontSize: 42, fontWeight: '600', color: colors.ink, letterSpacing: -1, fontFamily: MONO } as const;
