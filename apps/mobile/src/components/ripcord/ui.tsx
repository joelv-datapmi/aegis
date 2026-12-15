import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, inkInverse, motion, radius, riskColor, riskLabel, riskSoft, spacing, text } from '@ripcord/ui';
import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, Easing, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View,
  type RefreshControlProps, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';
import { GapSymbol } from './brand-mark';

export { formatRaw, money, money0, moneyCompact, pct, priceUsd, signedMoney, tokenAmount, units2 } from './format';

type IconName = keyof typeof Ionicons.glyphMap;
const RIPPLE = { color: 'rgba(242,241,235,0.07)', borderless: false } as const;

/* ── Motion ─────────────────────────────────────────────────────────── */

/** Tracks the OS "remove animations" setting so shimmer and slide-ins can be skipped. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (alive) setReduced(v); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { alive = false; sub.remove(); };
  }, []);
  return reduced;
}

/* ── Layout ─────────────────────────────────────────────────────────── */

/**
 * Page shell. The status-bar inset sits OUTSIDE the scroll view so content never slides under system icons.
 * `footer` renders a pinned action bar (OpenDesign .actionbar). Stack screens own the bottom inset;
 * tab screens (`tabs`) leave it to the tab bar.
 */
export function Screen({ children, scroll = true, footer, tabs, refreshControl }: {
  children: ReactNode; scroll?: boolean; footer?: ReactNode; tabs?: boolean; refreshControl?: React.ReactElement<RefreshControlProps>;
}) {
  const insets = useSafeAreaInsets();
  const bottomInset = tabs ? 0 : insets.bottom;
  const inner = <View style={[styles.screenPad, scroll ? null : { flex: 1 }]}>{children}</View>;
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: footer ? spacing.s6 : spacing.s10 + bottomInset }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={refreshControl}>
          {inner}
        </ScrollView>
      ) : inner}
      {footer ? <View style={[styles.actionbar, { paddingBottom: spacing.s3 + bottomInset }]}>{footer}</View> : null}
    </View>
  );
}

/** Stack-screen header (OpenDesign .topbar): back control, quiet title, optional trailing element. */
export function TopBar({ title, sub, right, onBack, backIcon = 'chevron-back', backLabel = 'Back' }: {
  title: string; sub?: string; right?: ReactNode; onBack?: () => void; backIcon?: IconName; backLabel?: string;
}) {
  return (
    <View style={styles.topbar}>
      {onBack ? <IconButton icon={backIcon} label={backLabel} onPress={onBack} plain /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={text.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {sub ? <Text style={[text.micro, { marginTop: 1 }]} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Tab-root header (OpenDesign .overview-head): kicker over a large display title. */
export function PageHead({ kicker, title, right }: { kicker?: string; title: string; right?: ReactNode }) {
  return (
    <View style={styles.pageHead}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {kicker ? <Text style={text.kicker} numberOfLines={1}>{kicker}</Text> : null}
        <Text style={[text.h1, { marginTop: 6 }]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Text>
      </View>
      {right ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>{right}</View> : null}
    </View>
  );
}

/** Editorial section: hairline above, heading row, content. `first` drops the hairline. */
export function Section({ title, action, onAction, meta, first, children, style }: {
  title?: string; action?: string; onAction?: () => void; meta?: string; first?: boolean; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[first ? null : styles.section, style]}>
      {title ? <SectionHead title={title} action={action} onAction={onAction} meta={meta} /> : null}
      {children}
    </View>
  );
}

export function SectionHead({ title, action, onAction, meta }: { title: string; action?: string; onAction?: () => void; meta?: string }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={[text.h3, { flex: 1 }]} accessibilityRole="header">{title}</Text>
      {action && onAction ? <TextLink label={action} onPress={onAction} /> : null}
      {meta ?? (action && !onAction ? action : null) ? <Text style={text.meta} numberOfLines={1}>{meta ?? action}</Text> : null}
    </View>
  );
}

export function TextLink({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={accessibilityLabel ?? label} onPress={onPress} hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
      style={({ pressed }) => (pressed ? { opacity: 0.6 } : null)}>
      <Text style={styles.textLink}>{label}</Text>
    </Pressable>
  );
}

export function Hairline({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.line }, style]} />;
}

export function Note({ children, center, style }: { children: ReactNode; center?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text style={[text.note, center ? { textAlign: 'center' } : null, style]}>{children}</Text>;
}

/* ── Buttons ────────────────────────────────────────────────────────── */

type ButtonVariant = 'signal' | 'primary' | 'ghost' | 'quiet' | 'danger' | 'dangerSolid';
const BTN: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  signal: { bg: colors.signal, fg: colors.signalInk, border: colors.signal },
  primary: { bg: colors.ink, fg: inkInverse, border: colors.ink },
  ghost: { bg: 'transparent', fg: colors.ink, border: colors.lineStrong },
  quiet: { bg: 'transparent', fg: colors.ink2, border: 'transparent' },
  danger: { bg: colors.critSoft, fg: colors.crit, border: 'rgba(216,108,102,0.32)' },
  dangerSolid: { bg: colors.danger, fg: '#fff', border: colors.danger },
};

export function Button({ title, onPress, variant = 'signal', size = 'md', icon, loading, disabled, style, accessibilityLabel, accessibilityHint }: {
  title: string; onPress?: () => void; variant?: ButtonVariant; size?: 'sm' | 'md'; icon?: IconName; loading?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string; accessibilityHint?: string;
}) {
  const v = BTN[variant];
  const inactive = !!(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: !!loading }} disabled={inactive} onPress={onPress}
      style={({ pressed }) => [
        styles.btn, size === 'sm' ? styles.btnSm : null, variant === 'quiet' ? styles.btnQuiet : null,
        { backgroundColor: v.bg, borderColor: v.border },
        disabled ? { opacity: 0.42 } : pressed ? { opacity: 0.86, transform: [{ scale: 0.985 }] } : null,
        style,
      ]}>
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={17} color={v.fg} /> : null}
          <Text style={[text.button, { color: v.fg }, size === 'sm' ? { fontSize: 13 } : null]} numberOfLines={1}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Signal-orange primary action. Kept as a named export for call-site readability. */
export function PrimaryButton(props: { title: string; onPress?: () => void; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; icon?: IconName }) {
  return <Button variant="signal" {...props} />;
}
export function GhostButton({ title, onPress, danger, style }: { title: string; onPress?: () => void; danger?: boolean; style?: StyleProp<ViewStyle> }) {
  return <Button variant={danger ? 'danger' : 'ghost'} title={title} onPress={onPress} style={style} />;
}

/** 44dp circular icon control (OpenDesign .icon-btn). */
export function IconButton({ icon, label, onPress, plain, color = colors.ink2 }: { icon: IconName; label: string; onPress: () => void; plain?: boolean; color?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} android_ripple={{ color: RIPPLE.color, borderless: true, radius: 22 }}
      style={({ pressed }) => [styles.iconBtn, plain ? { borderColor: 'transparent' } : null, pressed ? { backgroundColor: colors.surface } : null]}>
      <Ionicons name={icon} size={19} color={color} />
    </Pressable>
  );
}

/* ── Status, tags, badges ───────────────────────────────────────────── */

export type Tone = 'neutral' | 'signal' | 'low' | 'moderate' | 'elevated' | 'critical';
const TONE: Record<Tone, { fg: string; bg: string; border: string }> = {
  neutral: { fg: colors.ink3, bg: colors.surface2, border: colors.line },
  signal: { fg: colors.signal, bg: colors.signalSoft, border: 'rgba(242,139,69,0.34)' },
  low: { fg: colors.low, bg: colors.lowSoft, border: 'rgba(117,185,154,0.3)' },
  moderate: { fg: colors.mod, bg: colors.modSoft, border: 'rgba(216,179,107,0.3)' },
  elevated: { fg: colors.elev, bg: colors.elevSoft, border: 'rgba(230,138,77,0.3)' },
  critical: { fg: colors.crit, bg: colors.critSoft, border: 'rgba(216,108,102,0.32)' },
};
export function toneOf(level: string | null | undefined): Tone {
  if (level === 'low' || level === 'moderate' || level === 'elevated' || level === 'critical') return level;
  if (level === 'illiquid') return 'critical';
  return 'neutral';
}

/** Small uppercase mono tag (OpenDesign .pill-tag). Use for provenance: DEMO, OBSERVED, MODEL, SIGNABLE. */
export function Pill({ label, tone = 'neutral', style }: { label: string; tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const t = TONE[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }, style]}>
      <Text style={[text.micro, { color: t.fg }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function StatusDot({ tone = 'neutral', size = 6 }: { tone?: Tone; size?: number }) {
  const t = TONE[tone];
  return (
    <View style={{ width: size + 6, height: size + 6, borderRadius: 99, backgroundColor: tone === 'neutral' ? 'transparent' : t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size, height: size, borderRadius: 99, backgroundColor: tone === 'neutral' ? colors.ink4 : t.fg }} />
    </View>
  );
}

/** Risk level chip — colour + dot + word, so the level never relies on colour alone. */
export function RiskBadge({ level }: { level: string }) {
  const c = riskColor(level);
  return (
    <View accessible accessibilityLabel={`Risk: ${riskLabel(level)}`} style={[styles.riskBadge, { backgroundColor: riskSoft(level), borderColor: TONE[toneOf(level)].border }]}>
      <View style={[styles.dot, { backgroundColor: c }]} />
      <Text style={[text.micro, { color: c }]}>{riskLabel(level)}</Text>
    </View>
  );
}

const SEVERITY_TONE: Record<string, Tone> = { critical: 'critical', elevated: 'elevated', moderate: 'moderate', info: 'neutral', low: 'low' };
export function severityTone(severity: string): Tone { return SEVERITY_TONE[severity] ?? 'neutral'; }
export function SeverityLabel({ severity }: { severity: string }) {
  return <Pill label={severity} tone={severityTone(severity)} />;
}

export function WalletChip({ label, tone = 'low' }: { label: string; tone?: Tone }) {
  return (
    <View style={styles.walletChip} accessible accessibilityLabel={`Wallet ${label}`}>
      <StatusDot tone={tone} size={5} />
      <Text style={[text.micro, { color: colors.ink2, letterSpacing: 0.2 }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function Freshness({ text: label, tone = 'neutral' }: { text: string; tone?: Tone }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <StatusDot tone={tone} size={5} />
      <Text style={[text.micro, { letterSpacing: 0.4 }]}>{label}</Text>
    </View>
  );
}

/* ── Data presentation ─────────────────────────────────────────────── */

/** Label/value row (OpenDesign .data-row). Values are mono + tabular unless `prose`. */
export function DataRow({ label, value, sub, color, prose, onPress, last, accessibilityHint }: {
  label: string; value: ReactNode; sub?: string; color?: string; prose?: boolean; onPress?: () => void; last?: boolean; accessibilityHint?: string;
}) {
  const body = (
    <>
      <Text style={[text.label, { flexShrink: 0, maxWidth: '48%' }]}>{label}</Text>
      <View style={{ flex: 1, alignItems: 'flex-end', minWidth: 0 }}>
        {typeof value === 'string' || typeof value === 'number'
          ? <Text style={[prose ? styles.dataValueProse : styles.dataValue, color ? { color } : null]}>{value}</Text>
          : value}
        {sub ? <Text style={[text.note, { fontSize: 10.5, lineHeight: 14, textAlign: 'right', marginTop: 1 }]}>{sub}</Text> : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={14} color={colors.ink4} /> : null}
    </>
  );
  const rowStyle = [styles.dataRow, last ? { borderBottomWidth: 0 } : null];
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${typeof value === 'string' ? value : ''}`} accessibilityHint={accessibilityHint} onPress={onPress}
      android_ripple={RIPPLE} style={({ pressed }) => [...rowStyle, pressed ? { opacity: 0.75 } : null]}>{body}</Pressable>
  ) : <View style={rowStyle} accessible accessibilityLabel={`${label}: ${typeof value === 'string' ? value : ''}${sub ? `, ${sub}` : ''}`}>{body}</View>;
}

/** Back-compat list of label/value pairs, rendered as data rows. */
export function DefList({ items, prose }: { items: [string, string][]; prose?: boolean }) {
  return <View>{items.map(([k, v], i) => <DataRow key={k} label={k} value={v} prose={prose} last={i === items.length - 1} />)}</View>;
}

/** 2-column instrument readout (OpenDesign .readout). */
export function Readout({ cells }: { cells: { label: string; value: string; unit?: string; color?: string }[] }) {
  return (
    <View style={styles.readout}>
      {cells.map((c, i) => (
        <View key={c.label} accessible accessibilityLabel={`${c.label}: ${c.value}${c.unit ? ` ${c.unit}` : ''}`}
          style={[styles.readoutCell, i % 2 === 0 ? styles.readoutLeft : styles.readoutRight]}>
          <Text style={[text.micro, { color: colors.ink3, marginBottom: 5 }]} numberOfLines={1}>{c.label}</Text>
          <Text style={[text.valueSm, { fontSize: 16, lineHeight: 21 }, c.color ? { color: c.color } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {c.value}{c.unit ? <Text style={[text.valueXs, { fontSize: 11 }]}> {c.unit}</Text> : null}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Hatched track used for "paper market value" — matches the OpenDesign ruler fill. */
function HatchFill() {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id="hatch" patternUnits="userSpaceOnUse" width={5} height={5} patternTransform="rotate(45)">
          <Rect width={5} height={5} fill="#2e332c" />
          <Line x1={0} y1={0} x2={0} y2={5} stroke="#3f453c" strokeWidth={2.4} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#hatch)" />
    </Svg>
  );
}

/** Market-vs-exit comparison bar. `ratio` is exit / market (0..1); null = estimate unavailable. */
export function CompareBar({ label, value, kind, ratio, valueColor }: { label: string; value: string; kind: 'market' | 'exit'; ratio?: number | null; valueColor?: string }) {
  const w = kind === 'market' ? 1 : Math.max(0, Math.min(1, ratio ?? 0));
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6, gap: spacing.s3 }}>
        <Text style={[text.small, { flexShrink: 1 }]}>{label}</Text>
        <Text style={[text.valueSm, valueColor ? { color: valueColor } : null]}>{value}</Text>
      </View>
      <View style={styles.compareTrack}>
        {kind === 'market'
          ? <View style={[StyleSheet.absoluteFill, { borderRadius: 2, borderWidth: 1, borderColor: '#4a5046', overflow: 'hidden' }]}><HatchFill /></View>
          : ratio == null ? null : <View style={{ width: `${w * 100}%`, height: '100%', backgroundColor: colors.signal, borderRadius: 2 }} />}
      </View>
    </View>
  );
}

/** Exit-gap callout (OpenDesign .gap-bracket). */
export function GapCallout({ label, value, tone = 'critical' }: { label: string; value: string; tone?: Tone }) {
  const t = TONE[tone];
  return (
    <View style={[styles.gapBracket, { borderColor: t.border, backgroundColor: t.bg }]} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={[text.small, { color: t.fg, flex: 1 }]}>{label}</Text>
      <Text style={[text.valueSm, { fontSize: 15 }]}>{value}</Text>
    </View>
  );
}

export function MeterBar({ pctValue, color = colors.ink3, height = 6 }: { pctValue: number; color?: string; height?: number }) {
  const w = Math.max(0, Math.min(100, Number.isFinite(pctValue) ? pctValue : 0));
  return (
    <View style={{ height, borderRadius: 2, backgroundColor: colors.surface2, overflow: 'hidden', flex: 1 }}>
      <View style={{ width: `${w}%`, height: '100%', backgroundColor: color, borderRadius: 2 }} />
    </View>
  );
}

/** Proportional segmented bar (risk distribution, exposure). Zero-width segments are skipped. */
export function SegmentBar({ segments, height = 10, label }: { segments: { value: number; color: string }[]; height?: number; label: string }) {
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 3, height }}>
      {total <= 0
        ? <View style={{ flex: 1, borderRadius: 2, backgroundColor: colors.surface2 }} />
        : segments.filter((s) => s.value > 0).map((s, i) => <View key={i} style={{ flex: s.value, borderRadius: 2, backgroundColor: s.color }} />)}
    </View>
  );
}

/* ── Alerts / timeline ─────────────────────────────────────────────── */

const SEV_ICON: Record<string, IconName> = { critical: 'alert-circle', elevated: 'trending-down', moderate: 'remove-circle-outline', info: 'information-circle-outline' };

/** Alert row (OpenDesign .alert-row): severity icon, title, why-it-matters, provenance tags, time. */
export function AlertRow({ title, body, severity, tags, time, onPress, last }: {
  title: string; body?: string; severity: string; tags?: ReactNode; time?: string; onPress?: () => void; last?: boolean;
}) {
  const tone = severityTone(severity);
  const color = tone === 'neutral' ? colors.ink3 : TONE[tone].fg;
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${severity} alert. ${title}. ${body ?? ''}${time ? ` ${time} ago` : ''}`}
      onPress={onPress} android_ripple={onPress ? RIPPLE : undefined}
      style={({ pressed }) => [styles.alertRow, last ? { borderBottomWidth: 0 } : null, pressed ? { opacity: 0.78 } : null]}>
      <Ionicons name={SEV_ICON[severity] ?? 'ellipse-outline'} size={16} color={color} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[text.bodyStrong, { fontSize: 13 }]}>{title}</Text>
        {body ? <Text style={[text.small, { fontSize: 11.5, marginTop: 3 }]}>{body}</Text> : null}
        {tags ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 7 }}>{tags}</View> : null}
      </View>
      {time ? <Text style={[text.micro, { textTransform: 'none' }]}>{time}</Text> : null}
    </Pressable>
  );
}

/** Timeline entry (OpenDesign .tl-item). */
export function TimelineItem({ title, body, time, tone = 'neutral', last, children, onPress }: {
  title: string; body?: string; time?: string; tone?: Tone; last?: boolean; children?: ReactNode; onPress?: () => void;
}) {
  const content = (
    <>
      <View style={{ width: 14, alignItems: 'center' }}>
        <View style={styles.tlDot}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone === 'neutral' ? colors.ink4 : TONE[tone].fg }} /></View>
        {!last ? <View style={{ flex: 1, width: 1, backgroundColor: colors.line, marginTop: 2 }} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : spacing.s5, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.s2 }}>
          <Text style={[text.bodyStrong, { flex: 1 }]}>{title}</Text>
          {time ? <Text style={[text.micro, { textTransform: 'none' }]}>{time}</Text> : null}
        </View>
        {body ? <Text style={[text.small, { fontSize: 11.5, marginTop: 4 }]}>{body}</Text> : null}
        {children}
      </View>
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', gap: spacing.s3 }, pressed ? { opacity: 0.75 } : null]}>{content}</Pressable>
  ) : <View style={{ flexDirection: 'row', gap: spacing.s3 }}>{content}</View>;
}

/* ── Feedback states ───────────────────────────────────────────────── */

export function StateBanner({ tone = 'info', title, body, style }: { tone?: 'info' | 'warn' | 'crit' | 'ok'; title: string; body?: string; style?: StyleProp<ViewStyle> }) {
  const t = tone === 'crit' ? TONE.critical : tone === 'warn' ? TONE.elevated : tone === 'ok' ? TONE.low : null;
  const icon: IconName = tone === 'info' ? 'information-circle-outline' : tone === 'ok' ? 'checkmark-circle-outline' : 'alert-circle-outline';
  return (
    <View accessible accessibilityRole={tone === 'crit' || tone === 'warn' ? 'alert' : undefined} accessibilityLabel={`${title}. ${body ?? ''}`}
      style={[styles.banner, t ? { backgroundColor: t.bg, borderColor: t.border } : null, style]}>
      <Ionicons name={icon} size={16} color={t ? t.fg : colors.ink3} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={[text.bodyStrong, { fontSize: 12.5, lineHeight: 17 }, t ? { color: t.fg } : null]}>{title}</Text>
        {body ? <Text style={[text.small, { fontSize: 11.5, marginTop: 2 }]}>{body}</Text> : null}
      </View>
    </View>
  );
}

/** Shimmer-free pulse skeleton; static when reduce-motion is on. */
export function Skeleton({ width, height = 9, radius: r = 5, style }: { width: number | `${number}%`; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0.55)); // state, not ref: read during render
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.55, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduced, pulse]);
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: colors.surface3, opacity: pulse }, style]} />;
}

export function LoadingRows({ label = 'Loading positions…', count = 3 }: { label?: string; count?: number }) {
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.skelRow}>
          <Skeleton width={38} height={38} radius={11} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width={`${62 - i * 8}%`} />
            <Skeleton width="38%" />
          </View>
          <View style={{ alignItems: 'flex-end', gap: 8 }}>
            <Skeleton width={72} />
            <Skeleton width={48} />
          </View>
        </View>
      ))}
      <Note style={{ marginTop: spacing.s3 }}>{label}</Note>
    </View>
  );
}

/** Hero-number placeholder that preserves layout while the first fetch runs. */
export function LoadingHero() {
  return (
    <View style={{ gap: 12, paddingVertical: 8 }} accessible accessibilityLabel="Loading portfolio" accessibilityState={{ busy: true }}>
      <Skeleton width={110} />
      <Skeleton width="72%" height={40} radius={6} />
      <Skeleton width="52%" height={14} />
      <View style={{ gap: 10, marginTop: 8 }}><Skeleton width="100%" height={10} radius={2} /><Skeleton width="88%" height={10} radius={2} /></View>
    </View>
  );
}

export function EmptyState({ title, body, actionTitle, onAction, icon = 'search-outline' }: { title: string; body: string; actionTitle?: string; onAction?: () => void; icon?: IconName }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyArt}><Ionicons name={icon} size={24} color={colors.ink3} /></View>
      <Text style={[text.h4, { fontSize: 17, textAlign: 'center' }]}>{title}</Text>
      <Text style={[text.small, { textAlign: 'center', maxWidth: 280 }]}>{body}</Text>
      {actionTitle ? <Button variant="ghost" size="sm" title={actionTitle} onPress={onAction} style={{ marginTop: spacing.s2, alignSelf: 'center' }} /> : null}
    </View>
  );
}

/* ── Selection controls ────────────────────────────────────────────── */

/** Pill segmented control (OpenDesign .segmented). Mono labels; one option active. */
export function Segmented<T extends string>({ options, value, onChange, label, mono = true }: {
  options: { key: T; label: string }[]; value: T; onChange: (k: T) => void; label: string; mono?: boolean;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable key={o.key} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={o.label} onPress={() => onChange(o.key)}
            style={({ pressed }) => [styles.segment, active ? { backgroundColor: colors.ink } : pressed ? { backgroundColor: colors.surface3 } : null]}>
            <Text style={[mono ? text.valueXs : text.small, { fontSize: mono ? 11 : 12, color: active ? inkInverse : colors.ink3 }, !mono ? { fontFamily: text.button.fontFamily } : null]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Underlined section rail (OpenDesign .tabs-rail) — links between sibling screens, not filters. */
export function TabsRail({ items, label }: { items: { label: string; active?: boolean; onPress?: () => void }[]; label: string }) {
  return (
    <View style={styles.tabsRail} accessibilityRole="tablist" accessibilityLabel={label}>
      {items.map((it) => (
        <Pressable key={it.label} accessibilityRole="tab" accessibilityState={{ selected: !!it.active }} disabled={it.active} onPress={it.onPress}
          hitSlop={{ top: 10, bottom: 4 }} style={({ pressed }) => [styles.tabsRailItem, pressed ? { opacity: 0.7 } : null]}>
          <Text style={[text.bodyStrong, { fontSize: 12.5, color: it.active ? colors.ink : colors.ink3 }]}>{it.label}</Text>
          <View style={{ height: 2, marginTop: 10, backgroundColor: it.active ? colors.ink : 'transparent', borderRadius: 1 }} />
        </Pressable>
      ))}
    </View>
  );
}

/** Horizontally scrolling filter chips (OpenDesign .chip-rail) — never wraps on narrow screens. */
export function ChipRow<T extends string>({ options, value, onChange, label = 'Filter' }: { options: { key: T; label: string; count?: number }[]; value: T; onChange: (k: T) => void; label?: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.s2, paddingVertical: 2 }} accessibilityLabel={label} style={{ flexGrow: 0, marginHorizontal: -spacing.s5 }}>
      <View style={{ width: spacing.s5 - spacing.s2 }} />
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable key={o.key} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${o.label}${o.count != null ? `, ${o.count}` : ''}`} onPress={() => onChange(o.key)} hitSlop={{ top: 6, bottom: 6 }}
            style={({ pressed }) => [styles.chip, active ? styles.chipActive : pressed ? { backgroundColor: colors.surface } : null]}>
            <Text style={[styles.chipText, active ? { color: inkInverse } : null]}>{o.label}</Text>
            {o.count != null ? <Text style={[text.valueXs, { fontSize: 10.5, color: active ? inkInverse : colors.ink4 }]}>{o.count}</Text> : null}
          </Pressable>
        );
      })}
      <View style={{ width: spacing.s5 - spacing.s2 }} />
    </ScrollView>
  );
}

/** Radio option row for sheets. */
export function OptionRow({ title, hint, selected, onPress, trailing, last }: { title: string; hint?: string; selected: boolean; onPress: () => void; trailing?: ReactNode; last?: boolean }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} android_ripple={RIPPLE}
      style={({ pressed }) => [styles.optionRow, last ? { borderBottomWidth: 0 } : null, pressed ? { opacity: 0.8 } : null]}>
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={19} color={selected ? colors.signal : colors.ink4} />
      <View style={{ flex: 1 }}>
        <Text style={text.bodyStrong}>{title}</Text>
        {hint ? <Text style={[text.small, { fontSize: 11.5, marginTop: 1 }]}>{hint}</Text> : null}
      </View>
      {trailing}
    </Pressable>
  );
}

/* ── Sheet ─────────────────────────────────────────────────────────── */

/** Bottom sheet (OpenDesign .sheet): scrim fades, panel slides. Honors bottom inset and reduce-motion. */
export function BottomSheet({ visible, onClose, title, kicker, children, foot, dismissible = true }: {
  visible: boolean; onClose: () => void; title: string; kicker?: string; children: ReactNode; foot?: ReactNode; dismissible?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [y] = useState(() => new Animated.Value(40));
  useEffect(() => {
    if (!visible) { y.setValue(40); return; }
    if (reduced) { y.setValue(0); return; }
    Animated.timing(y, { toValue: 0, duration: motion.base, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [visible, reduced, y]);
  const close = dismissible ? onClose : () => undefined;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close sheet" accessibilityRole="button">
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(4,5,4,0.7)' }]} />
        </Pressable>
        <Animated.View style={[styles.sheet, { paddingBottom: spacing.s5 + insets.bottom, transform: [{ translateY: y }] }]} accessibilityViewIsModal>
          <View style={styles.grab} />
          <View style={styles.sheetHead}>
            <View style={{ flex: 1 }}>
              {kicker ? <Text style={[text.kicker, { marginBottom: 6 }]}>{kicker}</Text> : null}
              <Text style={text.h3} accessibilityRole="header">{title}</Text>
            </View>
            {dismissible ? <IconButton icon="close" label="Close" onPress={onClose} plain color={colors.ink3} /> : null}
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingBottom: spacing.s2 }}>{children}</ScrollView>
          {foot ? <View style={styles.sheetFoot}>{foot}</View> : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

/* ── Identity ──────────────────────────────────────────────────────── */

/**
 * Token identity tile (OpenDesign .token-badge). Shows the token icon when the API supplies one
 * (`logoUrl`); otherwise, or if the image fails to load, the neutral ticker badge.
 */
export function TokenAvatar({ symbol, size = 38, uri }: { symbol: string; size?: number; uri?: string | null }) {
  const [failedUri, setFailedUri] = useState<string | null>(null); // per-URI, so a new logo URL gets a fresh try
  const label = symbol.length > 5 ? symbol.slice(0, 4) : symbol;
  const fontSize = size >= 46 ? (label.length > 4 ? 9.5 : 11) : label.length > 4 ? 8 : 9.5;
  const imageUri = uri && failedUri !== uri ? uri : null;
  return (
    <View importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size >= 46 ? 14 : 11, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} onError={() => setFailedUri(imageUri)} resizeMode="cover" style={{ width: size, height: size }} />
      ) : (
        <Text style={[text.micro, { color: colors.ink2, fontSize, letterSpacing: 0.3 }]} numberOfLines={1}>{label}</Text>
      )}
    </View>
  );
}

/** Aegis wordmark: the Gap symbol + the name in Geist Medium, uppercase, +0.14 em tracking (master lockup spec). */
export function Wordmark({ large }: { large?: boolean }) {
  const size = large ? 15 : 13;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: large ? 10 : 8 }} accessible accessibilityRole="image" accessibilityLabel="Aegis">
      <GapSymbol width={large ? 24 : 20} />
      <Text style={{ fontFamily: fonts.display, fontSize: size, letterSpacing: size * 0.14, color: colors.ink }}>AEGIS</Text>
    </View>
  );
}

/** CoinGecko attribution link (brand.coingecko.com attribution guide: "Data provided by CoinGecko", linked, near the data). */
export const COINGECKO_URL = 'https://www.coingecko.com/?utm_source=aegis&utm_medium=referral';
export function CoinGeckoAttribution({ demo, style }: { demo?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={() => void Linking.openURL(COINGECKO_URL)} accessibilityRole="link"
      accessibilityLabel={demo ? 'Demo sample. Live market data provided by CoinGecko. Opens coingecko.com' : 'Data provided by CoinGecko. Opens coingecko.com'}
      hitSlop={8} style={[{ alignSelf: 'center', paddingVertical: 4 }, style]}>
      <Text style={[text.note, { textAlign: 'center' }]}>
        {demo ? 'Demo sample · live market data provided by ' : 'Data provided by '}
        <Text style={{ color: colors.ink2, textDecorationLine: 'underline' }}>CoinGecko</Text>
      </Text>
    </Pressable>
  );
}

export function Toast({ message }: { message: string | null }) {
  const insets = useSafeAreaInsets();
  if (!message) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, { bottom: 74 + insets.bottom }]}>
      <Ionicons name="checkmark" size={15} color={inkInverse} />
      <Text style={[text.bodyStrong, { fontSize: 12.5, color: inkInverse, flex: 1 }]}>{message}</Text>
    </View>
  );
}

/* ── Styles ────────────────────────────────────────────────────────── */

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenPad: { paddingHorizontal: spacing.s5, paddingTop: spacing.s2, gap: spacing.s4 },
  actionbar: { paddingHorizontal: spacing.s5, paddingTop: spacing.s3, gap: spacing.s1, backgroundColor: colors.bg2, borderTopWidth: 1, borderTopColor: colors.line },
  topbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2, minHeight: 52, marginLeft: -10 },
  pageHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.s3, paddingTop: spacing.s2 },
  section: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.s5, marginTop: spacing.s2 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.s3, marginBottom: spacing.s3 },
  textLink: { fontFamily: text.bodyStrong.fontFamily, fontSize: 12, color: colors.ink2, textDecorationLine: 'underline', textDecorationColor: colors.ink4 },
  btn: { minHeight: 52, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.s6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s2 },
  btnSm: { minHeight: 44, paddingHorizontal: spacing.s4 },
  btnQuiet: { minHeight: 44 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.xs, alignSelf: 'flex-start' },
  dot: { width: 5, height: 5, borderRadius: 3 },
  riskBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  walletChip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 30, paddingLeft: 6, paddingRight: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, maxWidth: 170 },
  dataRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s3, minHeight: 46, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  dataValue: { ...text.valueSm, fontSize: 13, textAlign: 'right' },
  dataValueProse: { ...text.small, color: colors.ink2, textAlign: 'right' },
  readout: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: colors.line },
  readoutCell: { width: '50%', paddingTop: 13, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  readoutLeft: { paddingRight: 14, borderRightWidth: 1, borderRightColor: colors.line },
  readoutRight: { paddingLeft: 14 },
  compareTrack: { height: 10, borderRadius: 2, backgroundColor: colors.surface2, overflow: 'hidden' },
  gapBracket: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.sm, borderWidth: 1 },
  alertRow: { flexDirection: 'row', gap: spacing.s3, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line, alignItems: 'flex-start' },
  tlDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  banner: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingVertical: 11, borderRadius: radius.sm, borderWidth: 1, borderColor: 'rgba(142,148,139,0.22)', backgroundColor: colors.surface },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  empty: { alignItems: 'center', paddingVertical: spacing.s8, paddingHorizontal: spacing.s5, gap: spacing.s2 },
  emptyArt: { width: 56, height: 56, borderRadius: 16, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.s2 },
  segmented: { flexDirection: 'row', gap: 3, padding: 3, backgroundColor: colors.surface2, borderRadius: radius.pill },
  segment: { flex: 1, minHeight: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  tabsRail: { flexDirection: 'row', gap: 20, borderBottomWidth: 1, borderBottomColor: colors.line, marginTop: spacing.s1 },
  tabsRailItem: { paddingTop: 6, marginBottom: -1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 13, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.pill },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: text.bodyStrong.fontFamily, fontSize: 12, color: colors.ink2 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderTopColor: colors.line2, paddingHorizontal: spacing.s5, maxHeight: '90%' },
  grab: { width: 36, height: 4, borderRadius: 99, backgroundColor: colors.line2, alignSelf: 'center', marginTop: 10, marginBottom: 4 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 10, paddingBottom: 12, gap: spacing.s3, marginRight: -10 },
  sheetFoot: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14, gap: spacing.s2 },
  toast: { position: 'absolute', left: spacing.s5, right: spacing.s5, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.ink },
});
