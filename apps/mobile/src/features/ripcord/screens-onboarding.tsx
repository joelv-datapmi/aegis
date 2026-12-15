import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, text } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import { Button, CompareBar, GapCallout, Note, Pill, Screen, StateBanner, Wordmark } from '@/components/ripcord/ui';
import { useRc } from './store';

const STEPS = [
  {
    kicker: 'Exit intelligence for Solana',
    title: "Your portfolio's real exit value.",
    copy: 'Aegis reads liquidity, route depth and holder activity to show what your positions are worth when you actually sell — not just what the market says.',
  },
  {
    kicker: 'Why it matters',
    title: "The price you see isn't the cash you get.",
    copy: 'Selling moves the pool. The larger your position against available liquidity, the further your realised value drifts from the quoted price.',
  },
  {
    kicker: 'Get started',
    title: 'See your exit before you need it.',
    copy: 'Connect a wallet for read-only access, or explore the full product with an illustrative portfolio.',
  },
];

export function OnboardingScreen() {
  const router = useRouter();
  const { completeOnboarding, setMode, showToast } = useRc();
  const wallet = useMobileWallet();
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;

  function enterDemo() { setMode('demo'); completeOnboarding(); router.replace('/overview'); }
  async function connectWallet() {
    try {
      await wallet.connect();
      setMode('live'); completeOnboarding(); router.replace('/overview');
    } catch (e) { showToast(e instanceof Error ? e.message : 'Connection cancelled'); }
  }
  function next() { if (!last) setStep(step + 1); else enterDemo(); }

  return (
    <Screen
      footer={
        <View style={{ gap: spacing.s3 }}>
          <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', marginBottom: spacing.s1 }} accessibilityRole="tablist" accessibilityLabel="Onboarding steps">
            {STEPS.map((_, i) => (
              <Pressable key={i} accessibilityRole="tab" accessibilityState={{ selected: i === step }} accessibilityLabel={`Step ${i + 1} of ${STEPS.length}`} hitSlop={12} onPress={() => setStep(i)}>
                <View style={{ width: i === step ? 22 : 6, height: 6, borderRadius: 99, backgroundColor: i === step ? colors.signal : colors.line2 }} />
              </Pressable>
            ))}
          </View>
          {last ? (
            <>
              <Button title="Connect wallet" icon="link-outline" onPress={() => void connectWallet()} accessibilityHint="Opens your Solana wallet to approve read-only access" />
              <Button title="Explore demo portfolio" variant="quiet" onPress={enterDemo} />
            </>
          ) : (
            <>
              <Button title={step === 1 ? 'See the signal' : 'Continue'} onPress={next} />
              <Button title="Explore demo portfolio" variant="quiet" onPress={enterDemo} />
            </>
          )}
        </View>
      }>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
        <Wordmark />
        {!last ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Skip onboarding and open the demo" hitSlop={12} onPress={enterDemo} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={[text.small, { color: colors.ink2 }]}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={{ marginTop: spacing.s6 }}>
        <Text style={text.kicker}>{STEPS[step].kicker}</Text>
        <Text style={[text.h1, { fontSize: 33, lineHeight: 37, marginTop: spacing.s3 }]} accessibilityRole="header">{STEPS[step].title}</Text>
        <Text style={[text.lead, { marginTop: spacing.s3, maxWidth: 360 }]}>{STEPS[step].copy}</Text>
      </View>

      <View style={{ marginTop: spacing.s4 }}>
        {step === 0 ? <SpreadVisual /> : step === 1 ? <GapVisual /> : <WalletChoices onConnect={() => void connectWallet()} />}
      </View>
    </Screen>
  );
}

function ExampleFrame({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing.s4, backgroundColor: colors.surface, gap: spacing.s3 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={text.micro}>Example position</Text>
        <Pill label="Illustrative" />
      </View>
      {children}
    </View>
  );
}

function SpreadVisual() {
  return (
    <ExampleFrame>
      <CompareBar kind="market" label="Paper market value" value="$50,000.00" />
      <CompareBar kind="exit" label="Estimated exit value" value="$39,240.00" ratio={0.785} valueColor={colors.signal} />
      <GapCallout label="Exit gap · −21.5%" value="−$10,760.00" />
    </ExampleFrame>
  );
}

function GapVisual() {
  return (
    <View style={{ gap: spacing.s3 }}>
      <ExampleFrame>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.s3 }}>
          <View>
            <Text style={text.micro}>Paper value</Text>
            <Text style={[text.valueMd, { marginTop: 6 }]}>$50,000</Text>
          </View>
          <Ionicons name="arrow-forward" size={16} color={colors.ink4} style={{ alignSelf: 'center' }} />
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={text.micro}>Cash on exit</Text>
            <Text style={[text.valueMd, { marginTop: 6, color: colors.signal }]}>$39,240</Text>
          </View>
        </View>
        <Text style={[text.valueXs, { color: colors.crit, fontSize: 12 }]}>−$10,760 · −21.5% lost to pool depth</Text>
      </ExampleFrame>
      <StateBanner title="Market value ≠ exit value" body="Impact scales with your size relative to pool depth. Aegis keeps model estimates separate from live, signable quotes." />
    </View>
  );
}

function WalletChoices({ onConnect }: { onConnect: () => void }) {
  const opts = [
    { name: 'Solana Seeker', sub: 'Native wallet · recommended', icon: 'phone-portrait-outline' as const },
    { name: 'Phantom', sub: 'Mobile Wallet Adapter', icon: 'wallet-outline' as const },
    { name: 'Solflare', sub: 'Mobile Wallet Adapter', icon: 'shield-outline' as const },
  ];
  return (
    <View style={{ gap: spacing.s2 }}>
      {opts.map((o) => (
        <Pressable key={o.name} accessibilityRole="button" accessibilityLabel={`Connect with ${o.name}`} onPress={onConnect} android_ripple={{ color: 'rgba(242,241,235,0.06)' }}
          style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: colors.line2, borderRadius: radius.md, backgroundColor: colors.surface }, pressed ? { backgroundColor: colors.surface2 } : null]}>
          <View style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={o.icon} size={17} color={colors.ink2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={text.bodyStrong}>{o.name}</Text>
            <Text style={[text.small, { fontSize: 11.5 }]}>{o.sub}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.ink4} />
        </Pressable>
      ))}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.s2, alignItems: 'flex-start' }}>
        <Ionicons name="lock-closed-outline" size={15} color={colors.low} style={{ marginTop: 2 }} />
        <Note style={{ flex: 1, color: colors.ink3 }}><Text style={{ color: colors.ink2, fontFamily: text.bodyStrong.fontFamily }}>Read-only by design. </Text>Aegis never holds keys and cannot move funds. Signing always happens in your wallet.</Note>
      </View>
    </View>
  );
}
