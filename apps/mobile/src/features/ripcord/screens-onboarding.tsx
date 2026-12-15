import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import { PrimaryButton, Screen, StateBanner } from '@/components/ripcord/ui';
import { useRc } from './store';

const STEPS = [
  {
    title: "Your portfolio's real exit value.",
    copy: 'Ripcord reads liquidity, route depth and holder activity so you know what your positions are worth when you actually sell — not just what the market says.',
    visual: 'spread' as const,
  },
  {
    title: "The price you see isn't the cash you get.",
    copy: 'Selling moves the pool. The larger your position against available liquidity, the further your realised value drifts from the quoted price.',
    visual: 'gap' as const,
  },
  {
    title: 'See your exit before you need it.',
    copy: 'Connect a watch-only wallet, or explore the full product with illustrative portfolio data.',
    visual: 'wallets' as const,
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
    <Screen scroll={false}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 26, height: 26, borderRadius: 7, backgroundColor: colors.signal, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="exit-outline" size={15} color={colors.signalInk} />
          </View>
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>Ripcord</Text>
          <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.ink4 }}>· Solana exit intelligence</Text>
        </View>
        {!last ? <Pressable accessibilityRole="button" hitSlop={10} onPress={enterDemo}><Text style={{ fontSize: 12, color: colors.ink3 }}>Skip</Text></Pressable> : <View style={{ width: 32 }} />}
      </View>

      <View style={{ flex: 1, paddingTop: 22 }}>
        <Text style={{ fontSize: 34, lineHeight: 40, fontWeight: '600', color: colors.ink, letterSpacing: -0.5 }}>{STEPS[step].title}</Text>
        <Text style={{ fontSize: 13, lineHeight: 20, color: colors.ink2, marginTop: 12, maxWidth: 330 }}>{STEPS[step].copy}</Text>
        <View style={{ marginTop: 28 }}>
          {step === 0 ? <SpreadVisual /> : step === 1 ? <GapVisual /> : <WalletChoices onConnect={() => void connectWallet()} onDemo={enterDemo} />}
        </View>
        {step < 2 ? <Text style={{ fontSize: 10.5, color: colors.ink4, marginTop: 10 }}>Illustrative example — not a quote.</Text> : null}
      </View>

      <View style={{ paddingBottom: 20, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
          {STEPS.map((_, i) => (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Step ${i + 1}`} hitSlop={10} onPress={() => setStep(i)}>
              <View style={{ width: i === step ? 20 : 6, height: 6, borderRadius: 99, backgroundColor: i === step ? colors.signal : colors.line2 }} />
            </Pressable>
          ))}
        </View>
        <PrimaryButton title={last ? 'Continue with demo' : step === 1 ? 'See the signal' : 'Explore demo'} onPress={next} />
        {!last ? (
          <Pressable accessibilityRole="button" onPress={enterDemo} style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Text style={{ fontSize: 12, color: colors.ink3 }}>Open demo portfolio</Text>
          </Pressable>
        ) : null}
        <Text style={{ fontSize: 10, color: colors.ink4, textAlign: 'center', lineHeight: 15 }}>Illustrative data only. Exit estimates are model-based and do not guarantee execution.</Text>
      </View>
    </Screen>
  );
}

function SpreadVisual() {
  return (
    <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 16, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View><Text style={lbl}>Paper market value</Text><Text style={num}>$50,000</Text></View>
        <View style={{ alignItems: 'flex-end' }}><Text style={lbl}>Estimated exit</Text><Text style={[num, { color: colors.signal }]}>$39,240</Text></View>
      </View>
      <View style={{ gap: 8, marginTop: 16 }}>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.surface3, overflow: 'hidden' }}><View style={{ width: '100%', height: '100%', backgroundColor: colors.ink3 }} /></View>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.surface3, overflow: 'hidden' }}><View style={{ width: '78.5%', height: '100%', backgroundColor: colors.signal }} /></View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
        <Text style={{ fontSize: 10, color: colors.ink4 }}>Exit gap</Text>
        <Text style={{ fontSize: 12, fontFamily: 'monospace', color: colors.elev }}>−$10,760 · −21.5%</Text>
      </View>
    </View>
  );
}
function GapVisual() {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 16, backgroundColor: colors.surface }}>
        <Text style={lbl}>Paper market value</Text>
        <Text style={num}>$50,000</Text>
        <Text style={[lbl, { marginTop: 14 }]}>Estimated exit value</Text>
        <Text style={[num, { color: colors.signal }]}>$39,240</Text>
        <Text style={{ fontSize: 12, fontFamily: 'monospace', color: colors.elev, marginTop: 10 }}>−$10,760 · −21.5%</Text>
      </View>
      <StateBanner body="Impact scales with your size relative to pool depth. Routes can split, fail or expire before execution. Ripcord separates estimates from live, signable quotes." title="Market value ≠ exit value" />
    </View>
  );
}
function WalletChoices({ onConnect, onDemo }: { onConnect: () => void; onDemo: () => void }) {
  const opts = [
    { mark: 'S', name: 'Solana Seeker', sub: 'Native wallet · recommended', icon: 'phone-portrait-outline' as const },
    { mark: 'P', name: 'Phantom', sub: 'Browser and mobile wallet', icon: 'wallet-outline' as const },
    { mark: 'S', name: 'Solflare', sub: 'Hardware and mobile', icon: 'shield-outline' as const },
  ];
  return (
    <View style={{ gap: 10 }}>
      {opts.map((o) => (
        <Pressable key={o.name} accessibilityRole="button" onPress={onConnect} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, padding: 12, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.surface }, pressed ? { borderColor: colors.line2, backgroundColor: colors.surface2 } : null]}>
          <View style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.ink2 }}>{o.mark}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '500', color: colors.ink }}>{o.name}</Text>
            <Text style={{ fontSize: 10, color: colors.ink3 }}>{o.sub}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.ink4} />
        </Pressable>
      ))}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, backgroundColor: colors.surface }}>
        <Ionicons name="lock-closed-outline" size={15} color={colors.low} />
        <Text style={{ flex: 1, fontSize: 11, lineHeight: 16, color: colors.ink3 }}><Text style={{ color: colors.ink2, fontWeight: '600' }}>Read-only by design. </Text>Ripcord never holds keys and cannot move funds. Signing happens in your wallet.</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onDemo} style={{ alignItems: 'center', paddingVertical: 10 }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.signal }}>Explore demo</Text>
      </Pressable>
    </View>
  );
}
const lbl = { fontSize: 8.5, fontFamily: 'monospace', letterSpacing: 0.8, color: colors.ink4 } as const;
const num = { fontSize: 20, fontFamily: 'monospace', color: colors.ink, marginTop: 4 } as const;
export const _sp7 = spacing;
