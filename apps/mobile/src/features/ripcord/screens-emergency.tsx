import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '@ripcord/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, Text, View } from 'react-native';
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import { getBase64Decoder, getBase64Encoder, getTransactionCodec } from '@solana/kit';
import { BottomSheet, DefList, EmptyState, GhostButton, PrimaryButton, Screen, SectionHead, StateBanner, TokenAvatar, TopBar, cardStyle, money } from '@/components/ripcord/ui';
import { buildExitTransaction, fetchExitQuote, fetchTxStatus } from './api';
import { demoPositions } from './demo-data';
import { useRc } from './store';
import { usePortfolio } from './use-portfolio';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const USDC_DECIMALS = 6;

/** Raw integer string -> UI decimal string. Display only; no float touches the value. */
function formatRaw(raw: string, decimals: number): string {
  if (!/^[0-9]+$/.test(raw)) return '—';
  const padded = raw.padStart(decimals + 1, '0');
  const wholeRaw = decimals === 0 ? padded : padded.slice(0, padded.length - decimals);
  const whole = wholeRaw.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = decimals === 0 ? '' : `.${padded.slice(padded.length - decimals).replace(/0+$/, '')}`;
  return `${whole}${frac.replace(/\.$/, '')}`;
}

type Phase = 'quote' | 'review' | 'pending' | 'confirmed' | 'failed';

export function EmergencyExitScreen() {
  const { symbol = 'BONK' } = useLocalSearchParams<{ symbol: string }>();
  const router = useRouter();
  const { mode, showToast } = useRc();
  const wallet = useMobileWallet();
  const { client } = useAppCluster();
  const portfolio = usePortfolio();
  const p = mode === 'live'
    ? portfolio.data?.positions.find((x) => x.symbol === symbol)
    : demoPositions.find((x) => x.symbol === symbol);
  const [pctSell, setPctSell] = useState(100);
  const [slippage, setSlippage] = useState(100); // bps
  const [secs, setSecs] = useState(45);
  const [expired, setExpired] = useState(false);
  const [phase, setPhase] = useState<Phase>('quote');
  const [slipOpen, setSlipOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [sig, setSig] = useState<string | null>(null);
  const [liveQuote, setLiveQuote] = useState<{ outUi: string; minUi: string; impact: string } | null>(null);
  const [liveQuoteError, setLiveQuoteError] = useState<string | null>(null);
  const [failMsg, setFailMsg] = useState<string | null>(null);
  const [holding, setHolding] = useState(false);
  const holdAnim = useRef(new Animated.Value(0)).current;
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setSecs((s) => {
      if (s <= 1) { setExpired(true); clearInterval(t); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, []);

  const market = useMemo(() => (Number(p?.marketValueUsd ?? 0) * pctSell) / 100, [p, pctSell]);
  const impact = useMemo(() => Number(p?.priceImpactPct ?? 0) * (pctSell / 100), [p, pctSell]);
  const expected = market * (1 - impact / 100);
  const minimum = expected * (1 - slippage / 10_000);
  const amountUi = (Number(p?.balanceUi ?? 0) * pctSell) / 100;
  // Token amounts are derived in bigint from the raw balance — never float math (plan constraint).
  const amountRawStr = p ? ((BigInt(p.balanceRaw) * BigInt(pctSell)) / 100n).toString() : '0';
  const amountLabel = p ? formatRaw(amountRawStr, p.decimals) : '0';

  async function fetchLiveQuote() {
    if (mode !== 'live' || !p?.mint) return;
    try {
      const r = await fetchExitQuote(p.mint, amountRawStr, slippage);
      setLiveQuote({ outUi: formatRaw(r.outAmountRaw, USDC_DECIMALS), minUi: formatRaw(r.minimumOutRaw, USDC_DECIMALS), impact: r.priceImpactPct ?? '—' });
      setLiveQuoteError(null);
    } catch (e) {
      setLiveQuote(null);
      setLiveQuoteError(e instanceof Error ? e.message : 'Quote unavailable');
    }
  }

  useEffect(() => { void fetchLiveQuote(); }, [mode, p?.mint, amountRawStr, slippage]); // eslint-disable-line react-hooks/exhaustive-deps

  // In live mode the review shows the Jupiter quote itself; demo shows the labelled model numbers.
  const expectedLabel = mode === 'live' ? (liveQuote ? `${liveQuote.outUi} USDC` : liveQuoteError ? 'Quote unavailable' : 'Fetching quote…') : `${money(expected)} USDC`;
  const minimumLabel = mode === 'live' ? (liveQuote ? `${liveQuote.minUi} USDC · ${(slippage / 100).toFixed(2)}% protection` : '—') : `${money(minimum)} · ${(slippage / 100).toFixed(2)}% protection`;
  const impactLabel = mode === 'live' ? (liveQuote ? `${liveQuote.impact}%` : '—') : `${impact.toFixed(2)}%`;
  const impactExceeded = mode === 'live' ? (liveQuote ? Number(liveQuote.impact) > 15 : false) : impact > 15;

  function refreshQuote() {
    setSecs(45); setExpired(false);
    if (mode === 'live') { void fetchLiveQuote(); showToast('Refreshing quote…'); }
    else showToast('Fresh quote received');
  }

  function startHold() {
    if (expired || phase === 'pending') return;
    setHolding(true);
    Animated.timing(holdAnim, { toValue: 1, duration: 1050, useNativeDriver: false }).start();
    holdTimer.current = setTimeout(() => { setHolding(false); void approve(); }, 1050);
  }
  function cancelHold() {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    setHolding(false);
    holdAnim.setValue(0);
  }

  async function approve() {
    setPhase('pending');
    try {
      if (mode === 'demo') {
        // DEMO ONLY: simulated confirmation, clearly labelled, never claimed as a real tx.
        await new Promise((r) => setTimeout(r, 2100));
        setSig('5Nq2…8cVz (demo)');
        setPhase('confirmed');
        return;
      }
      const address = wallet.account?.address?.toString();
      if (!address || !wallet.account) throw new Error('Wallet not connected. Connect in the Wallet tab first.');
      if (!p?.mint) throw new Error(`No verified mint for ${symbol} in this build — live exit unavailable for this token.`);
      const outMint = USDC_MINT;
      const amountRaw = amountRawStr;
      const built = await buildExitTransaction({ walletAddress: address, inputMint: p.mint, outputMint: outMint, amountRaw, slippageBps: slippage });
      // Jupiter returns a base64 string. In @solana/kit codecs, getBase64Encoder().encode(string) yields
      // bytes and getBase64Decoder().decode(bytes) yields base64 (verified against kit 8.x runtime).
      const bytes = getBase64Encoder().encode(built.transactionBase64 as never);
      const codec = getTransactionCodec();
      const tx = codec.decode(bytes as never) as never;
      const signed = await wallet.signTransactions(tx as never);
      const signedB64 = getBase64Decoder().decode(codec.encode(signed as never) as never);
      const signature = await client.rpc.sendTransaction(signedB64 as never, { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 0n }).send();
      setSig(String(signature));
      // Poll confirmation (bounded).
      for (let i = 0; i < 10; i += 1) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          const st = await fetchTxStatus(String(signature));
          if (st.status === 'confirmed') { setPhase('confirmed'); return; }
          if (st.status === 'failed' || st.status === 'not-found') break;
        } catch { /* keep polling via RPC below */ }
        const rpcStatuses = await client.rpc.getSignatureStatuses([String(signature) as never], { searchTransactionHistory: false }).send() as unknown as Array<{ confirmationStatus?: string; err?: unknown } | null>;
        const s0 = rpcStatuses?.[0];
        if (s0?.err) break;
        if (s0?.confirmationStatus === 'finalized' || s0?.confirmationStatus === 'confirmed') { setPhase('confirmed'); return; }
      }
      setFailMsg('Transaction submitted but not confirmed within 20s. Check your wallet/explorer before retrying — do not double-sell.');
      setPhase('failed');
    } catch (e) {
      setFailMsg(e instanceof Error ? e.message : 'Transaction failed');
      setPhase('failed');
    }
  }

  if (!p) return (<Screen><TopBar title="Emergency exit" onBack={() => router.back()} /><EmptyState title="No position to exit" body={`No ${mode === 'live' ? 'live' : 'demo'} position found for ${symbol}. Demo data is never substituted in live mode.`} /></Screen>);

  return (
    <Screen>
      <TopBar title="Emergency exit" sub="You are signing a swap" onBack={() => router.back()} right={<Ionicons name="shield-outline" size={19} color={colors.ink3} />} />
      <StateBanner tone="warn" title="Review every value. A signed transaction cannot be reversed by Ripcord." body={mode === 'demo' ? 'Demo mode: approval is simulated and no transaction is signed.' : 'Ripcord never has custody. Your wallet will ask you to sign.'} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TokenAvatar symbol={p.symbol} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: colors.ink }}>{p.name}</Text>
          <Text style={{ fontSize: 11, color: colors.ink3 }}>{p.symbol} · Position {p.balanceUi?.toLocaleString()} {p.symbol}</Text>
        </View>
        <Text style={{ fontSize: 12, fontFamily: 'monospace', color: colors.ink3 }}>≈ {money(p.marketValueUsd)}</Text>
      </View>

      <View>
        <SectionHead title="Amount to sell" action={`Balance ${formatRaw(p.balanceRaw, p.decimals)} ${p.symbol}`} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8, gap: 8 }}>
          <Text style={{ fontSize: 24, fontFamily: 'monospace', color: colors.ink, flexShrink: 1 }}>{amountLabel} {p.symbol}</Text>
          <Text style={{ fontSize: 12, color: colors.ink3, flexShrink: 0 }}>≈ {money(market)}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          {[25, 50, 75, 100].map((v) => (
            <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: pctSell === v }} onPress={() => setPctSell(v)}
              style={[{ flex: 1, minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }, pctSell === v ? { backgroundColor: colors.ink, borderColor: colors.ink } : null]}>
              <Text style={{ fontSize: 12, fontFamily: 'monospace', color: pctSell === v ? '#14160f' : colors.ink2 }}>{v === 100 ? 'MAX' : `${v}%`}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {expired && phase === 'quote' ? (
        <View style={{ gap: 10 }}>
          <StateBanner tone="crit" title="Quote expired" body="Output and impact are no longer valid. Refresh to get a new executable quote." />
          <PrimaryButton title="Refresh quote" onPress={refreshQuote} />
        </View>
      ) : null}

      <View>
        <SectionHead title="Quote summary" />
        <View style={cardStyle}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 11, color: colors.ink3 }}>{mode === 'demo' ? 'Demo model quote' : liveQuoteError ? 'Live quote unavailable' : 'Live Jupiter quote'}</Text>
            <Text style={{ fontFamily: 'monospace', fontSize: 10.5, color: expired ? colors.crit : colors.signal }}>{expired ? 'Quote expired' : `Expires in 0:${String(secs).padStart(2, '0')}`}</Text>
          </View>
          <View style={{ height: 3, backgroundColor: colors.surface3, borderRadius: 2, overflow: 'hidden', marginVertical: 10 }}>
            <View style={{ width: `${(secs / 45) * 100}%`, height: '100%', backgroundColor: expired ? colors.crit : colors.signal }} />
          </View>
          {liveQuoteError && mode === 'live' ? <StateBanner tone="crit" title="No live quote" body={`${liveQuoteError} Refresh to retry — the model estimate is not signable.`} /> : null}
          <DefList items={[
            ['Expected output', expectedLabel],
            ['Minimum received', minimumLabel],
            ['Price impact', impactLabel],
            ['Network fee', '0.00021 ≈ 0.000005 SOL'],
            ['Swap route', `${p.symbol} → SOL → USDC · Jupiter`],
          ]} />
          <Pressable accessibilityRole="button" onPress={() => setSlipOpen(true)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 8 }}>
            <Text style={{ fontSize: 12, color: colors.ink2 }}>Slippage tolerance</Text>
            <Text style={{ fontSize: 12, fontFamily: 'monospace', color: colors.ink }}>{(slippage / 100).toFixed(2)}% <Ionicons name="chevron-forward" size={13} color={colors.ink4} /></Text>
          </Pressable>
        </View>
        <Text style={{ fontSize: 10.5, color: colors.ink4, marginTop: 8, lineHeight: 15 }}>Price impact threshold 15.00% — {impactExceeded ? 'Exceeded · elevated' : 'Within threshold'}. Impact is separate from slippage tolerance.</Text>
        <Pressable accessibilityRole="button" onPress={() => setWhyOpen(true)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 10 }}>
          <Ionicons name="information-circle-outline" size={15} color={colors.ink3} /><Text style={{ fontSize: 12, color: colors.ink3 }}>Why these numbers?</Text>
        </Pressable>
      </View>

      {phase === 'quote' ? (
        <View style={{ gap: 8 }}>
          <PrimaryButton title={expired ? 'Refresh quote to continue' : 'Review transaction'} disabled={expired} onPress={() => setPhase('review')} />
          <GhostButton title="Cancel" onPress={() => router.back()} />
        </View>
      ) : null}

      {phase === 'review' ? (
        <View style={[cardStyle, { gap: 10 }]}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>Final review — approve exit</Text>
          <DefList items={[
            ['You sell', `${amountLabel} ${p.symbol}`], ['Market value', money(market)],
            ['Expected output', expectedLabel], ['Minimum received', minimumLabel],
            ['Price impact', impactLabel], ['Slippage', `${(slippage / 100).toFixed(2)}%`],
            ['Network fee', '0.00021'], ['Route', `${p.symbol} → SOL → USDC · Jupiter`],
          ]} />
          <StateBanner tone="warn" title="This action cannot be undone" body="Your wallet will ask you to sign. Ripcord never has custody of your funds." />
          <Pressable
            accessibilityRole="button" accessibilityLabel="Hold to approve and sign"
            onPressIn={startHold} onPressOut={cancelHold}
            style={{ backgroundColor: colors.danger, borderRadius: radius.md, minHeight: 54, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: holdAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), backgroundColor: '#ffa15f' }} />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{holding ? 'Keep holding…' : 'Hold to approve & sign'}</Text>
          </Pressable>
          <Text style={{ fontSize: 11, color: colors.ink4, textAlign: 'center' }}>Hold for one second. Release to cancel.</Text>
          <GhostButton title="Back" onPress={() => setPhase('quote')} />
        </View>
      ) : null}

      {phase === 'pending' ? (
        <View style={[cardStyle, { alignItems: 'center', gap: 12, paddingVertical: 28 }]}>
          <ActivityIndicator color={colors.signal} size="large" />
          <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{mode === 'demo' ? 'Demo confirmation…' : 'Waiting for wallet / Solana confirmation…'}</Text>
          <Text style={{ fontSize: 11.5, color: colors.ink3, textAlign: 'center', lineHeight: 17 }}>Keep this screen open. Do not submit again.</Text>
        </View>
      ) : null}

      {phase === 'failed' ? (
        <View style={{ gap: 10 }}>
          <StateBanner tone="crit" title="Transaction did not complete" body={failMsg ?? 'Unknown error'} />
          <PrimaryButton title="Try again" onPress={() => { setPhase('review'); setFailMsg(null); }} />
          <GhostButton title="Back to quote" onPress={() => setPhase('quote')} />
        </View>
      ) : null}

      {phase === 'confirmed' ? (
        <View style={[cardStyle, { alignItems: 'center', gap: 10, paddingVertical: 24 }]}>
          <View style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: colors.low + '66', backgroundColor: colors.lowSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="checkmark" size={26} color={colors.low} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '600', color: colors.ink }}>Exit complete</Text>
          <Text style={{ fontSize: 12, color: colors.ink3, textAlign: 'center', lineHeight: 18 }}>
            {mode === 'demo' ? `DEMO — simulated only. No funds moved. ${expected.toFixed(2)} USDC would have been received.` : liveQuote ? `${liveQuote.outUi} USDC expected in your wallet (per quote at signing).` : 'Transaction confirmed.'}
          </Text>
          <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
            <DefList items={[['Signature', sig ?? '—'], ['Price impact', impactLabel], ['Network fee', '0.00021'], ['Status', 'Confirmed']]} />
          </View>
          <PrimaryButton title="Done" onPress={() => router.replace('/overview')} />
        </View>
      ) : null}

      <BottomSheet visible={slipOpen} onClose={() => setSlipOpen(false)} title="Slippage tolerance">
        <Text style={{ fontSize: 11.5, color: colors.ink3, lineHeight: 17, marginBottom: 8 }}>The maximum difference between expected and final output. Lower is safer; higher is more likely to fill.</Text>
        {[
          { bps: 50, label: '0.50%', hint: 'Tight · may fail in volatile depth', tag: 'Strict' },
          { bps: 100, label: '1.00%', hint: 'Recommended for this route', tag: 'Default' },
          { bps: 200, label: '2.00%', hint: 'Higher chance to fill, worse worst-case', tag: 'Loose' },
        ].map((o) => (
          <Pressable key={o.bps} accessibilityRole="button" onPress={() => { setSlippage(o.bps); setSlipOpen(false); showToast(`Slippage set to ${o.label}`); }}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line }, pressed ? { opacity: 0.7 } : null]}>
            <Ionicons name={slippage === o.bps ? 'radio-button-on' : 'radio-button-off'} size={18} color={slippage === o.bps ? colors.signal : colors.ink4} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', fontFamily: 'monospace', color: colors.ink }}>{o.label} <Text style={{ fontSize: 11, color: colors.ink3 }}>{o.tag}</Text></Text>
              <Text style={{ fontSize: 11, color: colors.ink3 }}>{o.hint}</Text>
            </View>
          </Pressable>
        ))}
      </BottomSheet>

      <BottomSheet visible={whyOpen} onClose={() => setWhyOpen(false)} title="Why these numbers?" foot={<PrimaryButton title="Got it" onPress={() => setWhyOpen(false)} />}>
        <DefList items={[
          ['Expected output', 'Jupiter route price before your slippage limit'],
          ['Minimum received', 'Expected minus slippage · reverts below this'],
          ['Price impact', 'Pool movement from your order against depth'],
          ['Quote expiry', '45 seconds · depth can change each block'],
        ]} />
        <Text style={{ fontSize: 11, lineHeight: 17, color: colors.ink3, marginTop: 10 }}>Exit estimates and live quotes are different instruments. Only the live quote can be signed, and only until it expires.</Text>
      </BottomSheet>
    </Screen>
  );
}
export const _sp3 = spacing;
