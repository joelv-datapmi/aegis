import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider';
import { createSignInPayload } from '@/features/wallet/util/create-sign-in-payload';
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import { getBase64Decoder } from '@solana/kit';
import { BottomSheet, DefList, GhostButton, PrimaryButton, Screen, SectionHead, StateBanner, TopBar, cardStyle } from '@/components/ripcord/ui';
import { siwsNonce, siwsVerify } from './api';
import { DEMO_ADDRESS } from './demo-data';
import { useRc } from './store';

export function WalletScreen() {
  const router = useRouter();
  const { mode, setMode, prefs, setPref, sessionToken, setSession, showToast } = useRc();
  const wallet = useMobileWallet();
  const { cluster } = useAppCluster();
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const account = wallet.account;
  const address = account?.address?.toString();
  const short = address ? `${address.slice(0, 4)}…${address.slice(-4)}` : DEMO_ADDRESS;

  async function connect() {
    try { await wallet.connect(); showToast('Wallet connected'); }
    catch (e) { showToast(e instanceof Error ? e.message : 'Connection cancelled'); }
  }
  async function disconnect() {
    try { await wallet.disconnect(); setSession(null); showToast('Wallet disconnected'); }
    catch { showToast('Could not disconnect'); }
    setDisconnectOpen(false);
  }
  async function signIn() {
    if (!account) return;
    setBusy(true);
    try {
      const n = await siwsNonce(address as string);
      const session = createSignInSession();
      // Align issued/expiry with the server-issued nonce session.
      session.nonce = n.nonce;
      (session as { issuedAt: Date }).issuedAt = new Date(n.issuedAt);
      const payload = createSignInPayload({
        account, cluster: cluster.id, session,
        statement: n.statement, domain: n.domain,
      });
      const result = await wallet.signIn(payload as never);
      if (result.account?.address?.toString() !== (address as string)) throw new Error('Signed-in account does not match the requested account.');
      // The kit converts the MWA base64 signature string via TextEncoder (UTF-8 bytes of the
      // base64 text, verified in @wallet-ui/core stringToUint8Array + on-device Fake Wallet test).
      // So decode the bytes as text when they are ASCII base64; otherwise treat them as raw
      // signature bytes and base64-encode via the kit codec.
      const sigBytes = result.signature as unknown as Uint8Array;
      const sigText = new TextDecoder().decode(sigBytes);
      const sigB64 = /^[A-Za-z0-9+/]+={0,2}$/.test(sigText) && sigText.length % 4 === 0
        ? sigText
        : getBase64Decoder().decode(sigBytes as never);
      const verified = await siwsVerify({
        address: address as string, domain: payload.domain as string, uri: payload.uri as string, statement: payload.statement as string,
        version: payload.version as string, chainId: payload.chainId as string, nonce: payload.nonce as string,
        issuedAt: payload.issuedAt as string, expirationTime: payload.expirationTime as string,
        notBefore: payload.notBefore as string, requestId: payload.requestId as string,
        resources: payload.resources as string[],
        signatureBase64: sigB64,
      });
      setSession(verified.token);
      setMode('live');
      showToast('Signed in with Solana');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Sign-in failed');
    } finally { setBusy(false); }
  }

  return (
    <Screen>
      <TopBar title="Wallet" sub="Wallet & Settings" right={<Ionicons name="settings-outline" size={19} color={colors.ink3} />} />
      <ScrollView horizontal={false}>
        <View style={{ gap: spacing.s4 }}>
          <View>
            <SectionHead title="Connection" action={account ? 'Connected' : mode === 'demo' ? 'Demo' : 'Disconnected'} />
            <View style={[cardStyle, { marginTop: 10 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="wallet-outline" size={19} color={colors.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>{account ? (account.label ?? 'Mobile wallet') : mode === 'demo' ? 'Demo wallet' : 'No wallet connected'}</Text>
                  <Pressable accessibilityRole="button" onPress={() => { if (address) void Linking.openURL(`solana:${address}`); }} hitSlop={6}>
                    <Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.ink3 }}>{account ? short : mode === 'demo' ? `${DEMO_ADDRESS} · Watch-only` : 'Connect to read live positions'}</Text>
                  </Pressable>
                </View>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: account ? colors.low : colors.ink4 }} />
              </View>
              <View style={{ marginTop: 12 }}>
                <DefList items={[
                  ['Network', `Solana ${cluster.label}`],
                  ['Mode', mode === 'demo' ? 'Demo (illustrative)' : 'Live'],
                  ['Session', sessionToken ? 'SIWS verified' : 'MWA authorization only'],
                ]} />
              </View>
              <View style={{ gap: 8, marginTop: 14 }}>
                {account ? (
                  <>
                    <PrimaryButton title={busy ? 'Signing…' : sessionToken ? 'Re-verify SIWS session' : 'Sign in with Solana'} loading={busy} onPress={() => void signIn()} />
                    <GhostButton title="Disconnect wallet" danger onPress={() => setDisconnectOpen(true)} />
                  </>
                ) : (
                  <PrimaryButton title="Connect wallet" onPress={() => void connect()} />
                )}
                <GhostButton title="Manage cluster" onPress={() => router.push('/settings/cluster')} />
                <GhostButton title="Wallet tools (QA)" onPress={() => router.push('/tools')} />
              </View>
            </View>
          </View>

          <View>
            <SectionHead title="Mode" />
            <View style={[cardStyle, { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
              <Ionicons name="flask-outline" size={20} color={colors.signal} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '500', color: colors.ink }}>Demo mode</Text>
                <Text style={{ fontSize: 11, color: colors.ink3, marginTop: 2, lineHeight: 16 }}>Use illustrative portfolio data. No wallet reads.</Text>
              </View>
              <Switch value={mode === 'demo'} onValueChange={(v) => { setMode(v ? 'demo' : 'live'); showToast(v ? 'Demo mode on — sample data only' : 'Demo mode off — wallet data'); }} trackColor={{ true: colors.signal, false: colors.surface3 }} thumbColor={colors.ink} />
            </View>
          </View>

          <View>
            <SectionHead title="Preferences" />
            <View style={[cardStyle, { marginTop: 10, paddingVertical: 4 }]}>
              <PrefRow icon="alert-circle-outline" title="Exit-risk alerts" desc="Notify when a holding crosses elevated impact." value={prefs.exitAlerts} onChange={(v) => setPref('exitAlerts', v)} />
              <PrefRow icon="pulse-outline" title="Whale activity" desc="Large transfers, verified swaps, concentration shifts." value={prefs.whaleAlerts} onChange={(v) => setPref('whaleAlerts', v)} />
              <PrefRow icon="finger-print-outline" title="Biometric approval" desc="Require fingerprint before preparing a transaction." value={prefs.biometric} onChange={(v) => setPref('biometric', v)} />
              <View style={prefRow}>
                <Ionicons name="cash-outline" size={17} color={colors.ink2} />
                <View style={{ flex: 1 }}><Text style={prefTitle}>Display currency</Text><Text style={prefDesc}>All valuations and quotes.</Text></View>
                <Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.ink2 }}>USD</Text>
              </View>
            </View>
          </View>

          <View>
            <SectionHead title="Data freshness" action="Refresh all" onAction={() => showToast('Freshness is per-screen (demo sample / live fetch).')} />
            <View style={[cardStyle, { marginTop: 10 }]}>
              <DefList items={[
                ['Portfolio values', mode === 'demo' ? '12s ago (sample)' : 'Live on fetch'],
                ['Liquidity depth', mode === 'demo' ? '18s ago (sample)' : 'Not sampled — see warnings'],
                ['Whale index', mode === 'demo' ? '3m ago (sample)' : 'On demand'],
                ['Executable quotes', 'On demand · expire after 45s'],
              ]} />
            </View>
          </View>

          <View>
            <SectionHead title="Security" />
            <Pressable accessibilityRole="button" onPress={() => setSecurityOpen(true)} style={[cardStyle, { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.low} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '500', color: colors.ink }}>Keys never leave your wallet</Text>
                <Text style={{ fontSize: 11, color: colors.ink3, marginTop: 2 }}>Ripcord is read-only until you explicitly approve a transaction.</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.ink4} />
            </Pressable>
            <View style={[cardStyle, { marginTop: 10 }]}>
              <DefList items={[['Session', 'Read access expires after 7 days of inactivity (SIWS session).'], ['Disconnect', 'Removes read access. On-chain funds are untouched.']]} />
            </View>
          </View>

          <Text style={{ fontSize: 10, color: colors.ink4, textAlign: 'center' }}>Ripcord 1.0.0 · Solana {cluster.label} · {mode === 'demo' ? 'Illustrative demo.' : 'Live mode.'} Not financial advice.</Text>
        </View>
      </ScrollView>

      <BottomSheet visible={disconnectOpen} onClose={() => setDisconnectOpen(false)} title="Disconnect this wallet?"
        foot={<><PrimaryButton title="Disconnect wallet" onPress={() => void disconnect()} /><GhostButton title="Keep connected" onPress={() => setDisconnectOpen(false)} /></>}>
        <Text style={{ fontSize: 12, color: colors.ink3, lineHeight: 18 }}>Ripcord will stop reading this address. Your tokens stay in your wallet and no transaction is created.</Text>
        <View style={{ marginTop: 12 }}><DefList items={[['Address', short], ['Access', 'Read-only']]} /></View>
      </BottomSheet>

      <BottomSheet visible={securityOpen} onClose={() => setSecurityOpen(false)} title="Read-only access — how Ripcord protects you" foot={<PrimaryButton title="Close" onPress={() => setSecurityOpen(false)} />}>
        <View style={cardStyle}><DefList items={[
          ['Custody', 'None — no keys, no seed phrase'],
          ['Wallet access', 'Read-only address and positions'],
          ['Signing', 'In your wallet — every transaction reviewed'],
          ['Estimates', 'Model-based — never a guarantee of execution'],
        ]} /></View>
        <Text style={{ fontSize: 11.5, color: colors.ink3, lineHeight: 17, marginTop: 12 }}>Ripcord prepares transactions but cannot approve them. Always verify the wallet prompt matches the review screen.</Text>
      </BottomSheet>
    </Screen>
  );
}

const prefRow = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 58, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line };
const prefTitle = { fontSize: 13, fontWeight: '500' as const, color: colors.ink };
const prefDesc = { fontSize: 10.5, color: colors.ink3, marginTop: 2, lineHeight: 15 };

function PrefRow({ icon, title, desc, value, onChange }: { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={prefRow}>
      <Ionicons name={icon} size={17} color={colors.ink2} />
      <View style={{ flex: 1 }}><Text style={prefTitle}>{title}</Text><Text style={prefDesc}>{desc}</Text></View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.signal, false: colors.surface3 }} thumbColor={colors.ink} />
    </View>
  );
}
export const _r = radius; export const _s = spacing;
