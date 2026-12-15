import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, text } from '@ripcord/ui';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider';
import { createSignInPayload } from '@/features/wallet/util/create-sign-in-payload';
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import { getBase64Decoder } from '@solana/kit';
import { BottomSheet, Button, DataRow, Note, PageHead, Screen, Section, StatusDot } from '@/components/ripcord/ui';
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain';
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token';
import type { Address } from '@solana/kit';
import Constants from 'expo-constants';
import { siwsNonce, siwsVerify } from './api';

const APP_VERSION = Constants.expoConfig?.version ?? '1.1.0';
import { DEMO_ADDRESS } from './demo-data';
import { useRc } from './store';

type IconName = keyof typeof Ionicons.glyphMap;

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

  const status = account
    ? { label: sessionToken ? 'Verified' : 'Connected', tone: 'low' as const }
    : mode === 'demo' ? { label: 'Demo', tone: 'neutral' as const } : { label: 'Not connected', tone: 'neutral' as const };

  return (
    <Screen tabs>
      <PageHead kicker="Wallet & settings" title="Wallet" />

      {/* Identity */}
      <View style={styles.identity}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={styles.walletIcon}><Ionicons name="wallet-outline" size={20} color={colors.ink} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[text.bodyStrong, { fontSize: 15 }]} numberOfLines={1}>{account ? (account.label ?? 'Mobile wallet') : mode === 'demo' ? 'Demo wallet' : 'No wallet connected'}</Text>
            {account ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Address ${address}. Open in wallet app`} onPress={() => { if (address) void Linking.openURL(`solana:${address}`); }} hitSlop={8}>
                <Text style={[text.valueXs, { fontSize: 12, marginTop: 3 }]}>{short}</Text>
              </Pressable>
            ) : (
              <Text style={[text.small, { marginTop: 3 }]}>{mode === 'demo' ? `${DEMO_ADDRESS} · watch-only sample` : 'Connect to read live positions'}</Text>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }} accessible accessibilityLabel={`Status: ${status.label}`}>
            <StatusDot tone={status.tone} size={6} />
            <Text style={[text.micro, { color: status.tone === 'low' ? colors.low : colors.ink3 }]}>{status.label}</Text>
          </View>
        </View>

        <View style={{ marginTop: spacing.s3 }}>
          <DataRow label="Wallet cluster" value={`Solana ${cluster.label}`} sub="Signing and wallet authorization" />
          <DataRow label="Data mode" value={mode === 'demo' ? 'Demo' : 'Live'} sub={mode === 'demo' ? 'Illustrative sample' : 'Wallet balances via RPC'} />
          {account ? <SeekerRows address={account.address} /> : null}
          <DataRow last label="Session" value={sessionToken ? 'SIWS verified' : account ? 'Wallet authorized' : '—'}
            sub={sessionToken ? 'Signed message verified by API' : account ? 'Not yet verified with a signature' : undefined}
            color={sessionToken ? colors.low : undefined} />
        </View>

        <View style={{ gap: spacing.s2, marginTop: spacing.s4 }}>
          {account ? (
            <>
              <Button title={busy ? 'Waiting for wallet…' : sessionToken ? 'Re-verify with Solana' : 'Sign in with Solana'} icon={busy ? undefined : 'shield-checkmark-outline'} loading={busy}
                variant={sessionToken ? 'ghost' : 'signal'} onPress={() => void signIn()}
                accessibilityHint="Your wallet asks you to sign a message. No transaction is created." />
              {!sessionToken ? <Note center>Signing a message proves ownership. It is not a transaction and costs nothing.</Note> : null}
            </>
          ) : (
            <Button title="Connect wallet" icon="link-outline" onPress={() => void connect()} />
          )}
        </View>
      </View>

      <Section title="Mode">
        <SettingsRow icon="flask-outline" iconColor={colors.signal} title="Demo mode" desc="Use illustrative portfolio data. No wallet reads." last
          end={<Switch accessibilityLabel="Demo mode" value={mode === 'demo'} onValueChange={(v) => { setMode(v ? 'demo' : 'live'); showToast(v ? 'Demo mode on — sample data only' : 'Demo mode off — wallet data'); }}
            trackColor={{ true: colors.signal, false: colors.surface3 }} thumbColor={mode === 'demo' ? colors.signalInk : colors.ink3} />} />
      </Section>

      <Section title="Alerts & approvals">
        <SettingsRow icon="alert-circle-outline" title="Exit-risk alerts" desc="When a holding crosses elevated impact."
          end={<Switch accessibilityLabel="Exit-risk alerts" value={prefs.exitAlerts} onValueChange={(v) => setPref('exitAlerts', v)} trackColor={{ true: colors.signal, false: colors.surface3 }} thumbColor={prefs.exitAlerts ? colors.signalInk : colors.ink3} />} />
        <SettingsRow icon="pulse-outline" title="Whale activity" desc="Large transfers, verified swaps, concentration shifts."
          end={<Switch accessibilityLabel="Whale activity alerts" value={prefs.whaleAlerts} onValueChange={(v) => setPref('whaleAlerts', v)} trackColor={{ true: colors.signal, false: colors.surface3 }} thumbColor={prefs.whaleAlerts ? colors.signalInk : colors.ink3} />} />
        <SettingsRow icon="finger-print-outline" title="Biometric approval" desc="Require fingerprint before preparing a transaction."
          end={<Switch accessibilityLabel="Biometric approval" value={prefs.biometric} onValueChange={(v) => setPref('biometric', v)} trackColor={{ true: colors.signal, false: colors.surface3 }} thumbColor={prefs.biometric ? colors.signalInk : colors.ink3} />} />
        <SettingsRow icon="cash-outline" title="Display currency" desc="All valuations and quotes." last end={<Text style={[text.valueXs, { color: colors.ink2 }]}>USD</Text>} />
      </Section>

      <Section title="Data freshness">
        <DataRow label="Portfolio values" value={mode === 'demo' ? '12s ago' : 'On fetch'} sub={mode === 'demo' ? 'Sample' : 'Live'} />
        <DataRow label="Liquidity depth" value={mode === 'demo' ? '18s ago' : 'Not sampled'} sub={mode === 'demo' ? 'Sample' : 'See per-token warnings'} />
        <DataRow label="Whale index" value={mode === 'demo' ? '3m ago' : 'On demand'} sub={mode === 'demo' ? 'Sample' : undefined} />
        <DataRow last label="Executable quotes" value="On demand" sub="Expire after 30–45s" />
      </Section>

      <Section title="Security">
        <SettingsRow icon="shield-checkmark-outline" iconColor={colors.low} title="Keys never leave your wallet" desc="Aegis is read-only until you explicitly approve a transaction." onPress={() => setSecurityOpen(true)} />
        <SettingsRow icon="server-outline" title="Cluster" desc={`Solana ${cluster.label} · RPC and wallet authorization`} onPress={() => router.push('/settings/cluster')} />
        <SettingsRow icon="construct-outline" title="Wallet tools" desc="QA actions: sign message, sign and send." onPress={() => router.push('/tools')} last={!account} />
        {account ? (
          <SettingsRow icon="log-out-outline" iconColor={colors.crit} title="Disconnect wallet" titleColor={colors.crit} desc="Removes read access. Funds are untouched." onPress={() => setDisconnectOpen(true)} last />
        ) : null}
      </Section>

      <Note center style={{ marginTop: spacing.s2 }}>Aegis {APP_VERSION} · Solana {cluster.label} · {mode === 'demo' ? 'Illustrative demo.' : 'Live mode.'} Not financial advice.</Note>

      <BottomSheet visible={disconnectOpen} onClose={() => setDisconnectOpen(false)} title="Disconnect this wallet?"
        foot={<>
          <Button title="Disconnect wallet" variant="danger" icon="log-out-outline" onPress={() => void disconnect()} />
          <Button title="Keep connected" variant="quiet" onPress={() => setDisconnectOpen(false)} />
        </>}>
        <Text style={[text.small, { marginBottom: spacing.s2 }]}>Aegis will stop reading this address and clear the verified session. Your tokens stay in your wallet and no transaction is created.</Text>
        <DataRow label="Address" value={short} />
        <DataRow last label="Access" value="Read-only" />
      </BottomSheet>

      <BottomSheet visible={securityOpen} onClose={() => setSecurityOpen(false)} kicker="Security" title="How Aegis protects you" foot={<Button title="Close" variant="ghost" onPress={() => setSecurityOpen(false)} />}>
        <DataRow label="Custody" value="None — no keys, no seed phrase" prose />
        <DataRow label="Wallet access" value="Read-only address and positions" prose />
        <DataRow label="Signing" value="In your wallet — every transaction reviewed" prose />
        <DataRow last label="Estimates" value="Model-based — never a guarantee of execution" prose />
        <Note style={{ marginTop: spacing.s3 }}>Aegis prepares transactions but cannot approve them. Always check that the wallet prompt matches the review screen.</Note>
      </BottomSheet>
    </Screen>
  );
}

/** Settings row (OpenDesign .settings-row): icon box · title/description · trailing control or chevron. */
function SettingsRow({ icon, iconColor = colors.ink2, title, titleColor, desc, end, onPress, last }: {
  icon: IconName; iconColor?: string; title: string; titleColor?: string; desc?: string; end?: ReactNode; onPress?: () => void; last?: boolean;
}) {
  const body = (
    <>
      <View style={styles.rowIcon}><Ionicons name={icon} size={16} color={iconColor} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[text.bodyStrong, { fontSize: 13.5 }, titleColor ? { color: titleColor } : null]}>{title}</Text>
        {desc ? <Text style={[text.small, { fontSize: 11.5, marginTop: 2 }]}>{desc}</Text> : null}
      </View>
      {end ?? (onPress ? <Ionicons name="chevron-forward" size={15} color={colors.ink4} /> : null)}
    </>
  );
  const style = [styles.row, last ? { borderBottomWidth: 0 } : null];
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${desc ?? ''}`} onPress={onPress} android_ripple={{ color: 'rgba(242,241,235,0.06)' }}
      style={({ pressed }) => [...style, pressed ? { opacity: 0.8 } : null]}>{body}</Pressable>
  ) : <View style={style}>{body}</View>;
}

const styles = StyleSheet.create({
  identity: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.surface, padding: spacing.s4, marginTop: spacing.s2 },
  walletIcon: { width: 42, height: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowIcon: { width: 32, height: 32, borderRadius: 9, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
});

/** Seeker identity: primary .skr domain and Seeker Genesis Token ownership (always read from mainnet). */
function SeekerRows({ address }: { address: Address }) {
  const skr = useGetPrimarySkrDomain(address);
  const genesis = useHasSeekerGenesisToken(address);
  return (
    <>
      <DataRow label=".skr domain" value={skr.isLoading ? 'Checking…' : skr.isError ? 'Unavailable' : skr.data ?? 'None'} sub="Seeker name service · mainnet" />
      <DataRow label="Seeker Genesis Token" value={genesis.isLoading ? 'Checking…' : genesis.isError ? 'Unavailable' : genesis.data ? 'Seeker verified' : 'Not held'}
        sub="Checked on mainnet" color={genesis.data ? colors.low : undefined} />
    </>
  );
}
