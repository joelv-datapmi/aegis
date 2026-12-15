import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, text } from '@ripcord/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, Text, View } from 'react-native';
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import { getBase64Decoder, getBase64Encoder, getTransactionCodec } from '@solana/kit';
import {
  BottomSheet, Button, DataRow, EmptyState, IconButton, Note, OptionRow, Pill, Screen, Section, Segmented, StateBanner, TokenAvatar, TopBar,
  formatRaw, money, tokenAmount, units2,
  CoinGeckoAttribution,
} from '@/components/ripcord/ui';
import { buildExitTransaction, fetchExitQuote, fetchTxStatus } from './api';
import { demoPositions } from './demo-data';
import { useRc } from './store';
import { usePortfolio } from './use-portfolio';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const USDC_DECIMALS = 6;
const QUOTE_TTL = 45;

type Phase = 'quote' | 'review' | 'pending' | 'confirmed' | 'failed';
/** UI-only progress marker inside the pending phase. Does not affect transaction flow. */
type Stage = 'simulate' | 'prepare' | 'sign' | 'submit' | 'confirm';
const LIVE_STAGES: { key: Stage; label: string; hint: string }[] = [
  { key: 'prepare', label: 'Prepare transaction', hint: 'Aegis builds the Jupiter swap. Nothing is signed yet.' },
  { key: 'sign', label: 'Approve in your wallet', hint: 'Your wallet shows the transaction. Reject there to cancel.' },
  { key: 'submit', label: 'Submit to Solana', hint: 'The signed transaction is sent to the network.' },
  { key: 'confirm', label: 'Confirm on-chain', hint: 'Waiting for the cluster to confirm.' },
];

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
  const [secs, setSecs] = useState(QUOTE_TTL);
  const [expired, setExpired] = useState(false);
  const [quoteEpoch, setQuoteEpoch] = useState(0);
  const [phase, setPhase] = useState<Phase>('quote');
  const [stage, setStage] = useState<Stage>('prepare');
  const [slipOpen, setSlipOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [sig, setSig] = useState<string | null>(null);
  const [liveQuote, setLiveQuote] = useState<{ outUi: string; minUi: string; impact: string; route: string | null } | null>(null);
  const [liveQuoteError, setLiveQuoteError] = useState<string | null>(null);
  const [failMsg, setFailMsg] = useState<string | null>(null);
  const [holding, setHolding] = useState(false);
  const [holdAnim] = useState(() => new Animated.Value(0));
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Quote expiry countdown. Restarts on every new quote (quoteEpoch), so a refreshed quote expires again.
  useEffect(() => {
    const t = setInterval(() => setSecs((s) => {
      if (s <= 1) { setExpired(true); clearInterval(t); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [quoteEpoch]);

  const market = useMemo(() => (Number(p?.marketValueUsd ?? 0) * pctSell) / 100, [p, pctSell]);
  const impact = useMemo(() => Number(p?.priceImpactPct ?? 0) * (pctSell / 100), [p, pctSell]);
  const expected = market * (1 - impact / 100);
  const minimum = expected * (1 - slippage / 10_000);
  // Token amounts are derived in bigint from the raw balance — never float math (plan constraint).
  const amountRawStr = p ? ((BigInt(p.balanceRaw) * BigInt(pctSell)) / 100n).toString() : '0';
  const amountLabel = p ? formatRaw(amountRawStr, p.decimals) : '0';
  const amountShort = p ? tokenAmount((Number(p.balanceUi ?? 0) * pctSell) / 100) : '0';

  async function fetchLiveQuote() {
    if (mode !== 'live' || !p?.mint) return;
    try {
      const r = await fetchExitQuote(p.mint, amountRawStr, slippage);
      setLiveQuote({ outUi: formatRaw(r.outAmountRaw, USDC_DECIMALS), minUi: formatRaw(r.minimumOutRaw, USDC_DECIMALS), impact: r.priceImpactPct ?? '—', route: r.routeLabel });
      setLiveQuoteError(null);
      restartQuoteTimer();
    } catch (e) {
      setLiveQuote(null);
      setLiveQuoteError(e instanceof Error ? e.message : 'Quote unavailable');
    }
  }

  useEffect(() => { void fetchLiveQuote(); }, [mode, p?.mint, amountRawStr, slippage]); // eslint-disable-line react-hooks/exhaustive-deps

  // In live mode the review shows the Jupiter quote itself; demo shows the labelled model numbers.
  const isDemo = mode === 'demo';
  const expectedLabel = !isDemo ? (liveQuote ? `${liveQuote.outUi} USDC` : liveQuoteError ? 'Quote unavailable' : 'Fetching quote…') : `${units2(expected)} USDC`;
  const minimumLabel = !isDemo ? (liveQuote ? `${liveQuote.minUi} USDC` : '—') : `${units2(minimum)} USDC`;
  const impactLabel = !isDemo ? (liveQuote ? `${liveQuote.impact}%` : '—') : `${impact.toFixed(2)}%`;
  const impactExceeded = !isDemo ? (liveQuote ? Number(liveQuote.impact) > 15 : false) : impact > 15;
  const routeLabel = isDemo ? `${p?.symbol ?? symbol} → SOL → USDC` : liveQuote?.route ?? 'Resolved by Jupiter';
  const routeSub = isDemo ? 'Jupiter v6 · demo route' : 'Jupiter · live route';
  const feeLabel = isDemo ? '$0.00021' : 'Shown in wallet';
  const feeSub = isDemo ? '≈ 0.000005 SOL · demo' : 'Exact fee appears before you sign';
  const slipLabel = `${(slippage / 100).toFixed(2)}%`;

  function restartQuoteTimer() { setSecs(QUOTE_TTL); setExpired(false); setQuoteEpoch((e) => e + 1); }

  function refreshQuote() {
    restartQuoteTimer();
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
        setStage('simulate');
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
      setStage('prepare');
      const built = await buildExitTransaction({ walletAddress: address, inputMint: p.mint, outputMint: outMint, amountRaw, slippageBps: slippage });
      // Jupiter returns a base64 string. In @solana/kit codecs, getBase64Encoder().encode(string) yields
      // bytes and getBase64Decoder().decode(bytes) yields base64 (verified against kit 8.x runtime).
      const bytes = getBase64Encoder().encode(built.transactionBase64 as never);
      const codec = getTransactionCodec();
      const tx = codec.decode(bytes as never) as never;
      setStage('sign');
      const signed = await wallet.signTransactions(tx as never);
      const signedB64 = getBase64Decoder().decode(codec.encode(signed as never) as never);
      setStage('submit');
      const signature = await client.rpc.sendTransaction(signedB64 as never, { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 0n }).send();
      setSig(String(signature));
      setStage('confirm');
      // Poll confirmation (bounded).
      for (let i = 0; i < 10; i += 1) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          const st = await fetchTxStatus(String(signature));
          if (st.status === 'confirmed') { setPhase('confirmed'); return; }
          if (st.status === 'failed' || st.status === 'not-found') break;
        } catch { /* keep polling via RPC below */ }
        const rpcStatuses = await client.rpc.getSignatureStatuses([String(signature) as never], { searchTransactionHistory: false }).send() as unknown as ({ confirmationStatus?: string; err?: unknown } | null)[];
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

  if (!p) return (
    <Screen>
      <TopBar title="Emergency exit" onBack={() => router.back()} backIcon="close" backLabel="Close emergency exit" />
      <EmptyState icon="alert-circle-outline" title="No position to exit" body={`No ${mode === 'live' ? 'live' : 'demo'} position found for ${symbol}. Demo data is never substituted in live mode.`} actionTitle="Close" onAction={() => router.back()} />
    </Screen>
  );

  const sheetOpen = phase !== 'quote';
  const closeSheet = () => { if (phase === 'pending') return; if (phase === 'confirmed') { router.replace('/overview'); return; } cancelHold(); setPhase('quote'); setFailMsg(null); };
  const stageIndex = LIVE_STAGES.findIndex((s) => s.key === stage);

  return (
    <Screen
      footer={<>
        <Button title={expired ? 'Refresh quote to continue' : 'Review transaction'} disabled={expired} onPress={() => setPhase('review')}
          accessibilityHint="Opens the final review. Nothing is signed yet." />
        <Button title="Cancel" variant="quiet" onPress={() => router.back()} />
      </>}>
      <TopBar title="Emergency exit" onBack={() => router.back()} backIcon="close" backLabel="Close emergency exit"
        right={<IconButton icon="information-circle-outline" label="How this transaction works" onPress={() => setWhyOpen(true)} plain />} />

      <StateBanner tone="warn" title="You are preparing a swap" body={isDemo
        ? 'Demo mode: approval is simulated. No transaction is built or signed.'
        : 'Review every value. Nothing executes until you approve it in your wallet, and a signed swap cannot be reversed by Aegis.'} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.s1 }}>
        <TokenAvatar symbol={p.symbol} uri={p.logoUrl} size={48} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.s2 }}>
            <Text style={[text.h3, { flexShrink: 1 }]} numberOfLines={1}>{p.name}</Text>
            <Text style={[text.valueSm, { color: colors.ink2 }]}>≈ {money(p.marketValueUsd)}</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.s2 }}>
            <Text style={[text.meta, { flexShrink: 1 }]} numberOfLines={1}>{p.symbol} · Position {tokenAmount(p.balanceUi)}</Text>
            <Pill label={isDemo ? 'Demo' : 'Exit'} tone="signal" />
          </View>
        </View>
      </View>

      <Section first style={{ marginTop: spacing.s3 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.s3 }}>
          <Text style={text.kicker}>Amount to sell</Text>
          <Text style={[text.micro, { textTransform: 'none' }]} numberOfLines={1}>Balance {tokenAmount(p.balanceUi)} {p.symbol}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.s2, marginTop: spacing.s2 }}
          accessible accessibilityLabel={`Selling ${amountLabel} ${p.symbol}, about ${money(market)}`}>
          <Text style={[text.valueXl, { flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55}>{amountShort}</Text>
          <Text style={[text.valueXs, { fontSize: 12 }]}>{p.symbol}</Text>
          <Text style={[text.valueXs, { fontSize: 12, marginLeft: 'auto' }]}>≈ {money(market)}</Text>
        </View>
        <View style={{ marginTop: spacing.s4 }}>
          <Segmented label="Sell percentage" value={String(pctSell) as '25' | '50' | '75' | '100'} onChange={(v) => setPctSell(Number(v))}
            options={[{ key: '25', label: '25%' }, { key: '50', label: '50%' }, { key: '75', label: '75%' }, { key: '100', label: 'MAX' }]} />
        </View>
      </Section>

      <Section>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.s2, gap: spacing.s3 }}>
          <Text style={[text.h3, { flex: 1 }]} accessibilityRole="header">Quote summary</Text>
          <View style={{ alignItems: 'flex-end', gap: 5 }} accessible accessibilityLabel={expired ? 'Quote expired' : `Quote expires in ${secs} seconds`}>
            <Text style={[text.valueXs, { fontSize: 11, color: expired ? colors.crit : colors.signal }]}>{expired ? 'Quote expired' : `Expires in 0:${String(secs).padStart(2, '0')}`}</Text>
            <View style={{ width: 84, height: 3, backgroundColor: colors.surface3, borderRadius: 2, overflow: 'hidden' }}>
              <View style={{ width: `${(secs / QUOTE_TTL) * 100}%`, height: '100%', backgroundColor: expired ? colors.crit : colors.signal }} />
            </View>
          </View>
        </View>
        <Text style={[text.micro, { marginBottom: spacing.s1 }]}>{isDemo ? 'Demo model quote — not signable' : liveQuoteError ? 'Live quote unavailable' : 'Live Jupiter quote'}</Text>
        {liveQuoteError && !isDemo ? <StateBanner tone="crit" title="No live quote" body={`${liveQuoteError} Refresh to retry — the model estimate is not signable.`} style={{ marginVertical: spacing.s2 }} /> : null}
        <View style={expired ? { opacity: 0.45 } : null}>
          <DataRow label="Expected output" value={expectedLabel} sub="Before slippage" />
          <DataRow label="Minimum received" value={minimumLabel} sub={`${slipLabel} slippage protection`} />
          <DataRow label="Price impact" value={impactLabel} color={impactExceeded ? colors.elev : undefined} />
          <DataRow label="Slippage tolerance" value={slipLabel} onPress={() => setSlipOpen(true)} accessibilityHint="Opens slippage options" />
          <DataRow label="Network fee" value={feeLabel} sub={feeSub} prose={!isDemo} />
          <DataRow last label="Swap route" value={routeLabel} sub={routeSub} />
        </View>
        {expired ? (
          <View style={{ gap: spacing.s3, marginTop: spacing.s3 }}>
            <StateBanner tone="crit" title="Quote expired" body="Output and impact are no longer valid. Refresh to get a new executable quote." />
            <Button title="Refresh quote" variant="ghost" icon="refresh" onPress={refreshQuote} />
          </View>
        ) : (
          <StateBanner title="The minimum protects you" body="The swap fails rather than fill below the minimum received. On failure you pay only the network fee." style={{ marginTop: spacing.s4 }} />
        )}
      </Section>

      <Section>
        <DataRow label="Quote source" value={isDemo ? 'Demo model' : 'Jupiter'} sub={isDemo ? 'Illustrative' : 'Live route'} />
        <DataRow last label="Price impact threshold" value="15.00%" sub={impactExceeded ? 'Exceeded · elevated' : 'Within threshold'} color={impactExceeded ? colors.elev : undefined} />
        <Note style={{ marginTop: spacing.s2 }}>Price impact is the difference between the pool price and your average fill. It is separate from slippage tolerance.</Note>
      </Section>

      {/* Review → sign → result. Not dismissable while a transaction is in flight. */}
      <BottomSheet
        visible={sheetOpen} onClose={closeSheet} dismissible={phase !== 'pending'}
        kicker={phase === 'review' ? 'Final review' : phase === 'pending' ? (isDemo ? 'Demo' : 'In progress') : phase === 'failed' ? 'Not completed' : isDemo ? 'Demo result' : 'Confirmed'}
        title={phase === 'review' ? 'Approve exit' : phase === 'pending' ? (isDemo ? 'Simulating exit…' : 'Exiting position…') : phase === 'failed' ? 'Transaction did not complete' : isDemo ? 'Demo exit simulated' : 'Exit confirmed'}
        foot={phase === 'review' ? (
          <View style={{ gap: spacing.s2 }}>
            <Pressable
              accessibilityRole="button" accessibilityLabel={isDemo ? 'Hold to approve the demo exit' : 'Hold to approve and open your wallet to sign'}
              accessibilityHint="Press and hold for one second. Release to cancel." disabled={expired}
              onPressIn={startHold} onPressOut={cancelHold}
              style={{ backgroundColor: expired ? colors.surface3 : colors.danger, borderRadius: radius.pill, minHeight: 56, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: holdAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), backgroundColor: '#ff8a62' }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="finger-print" size={18} color="#fff" />
                <Text style={[text.button, { color: '#fff' }]}>{expired ? 'Quote expired' : holding ? 'Keep holding…' : isDemo ? 'Hold to approve (demo)' : 'Hold to approve & sign'}</Text>
              </View>
            </Pressable>
            <Note center>{expired ? 'Close and refresh the quote to continue.' : isDemo ? 'Hold for one second. Release to cancel. No funds move in demo mode.' : 'Hold for one second, then confirm in your wallet. Release to cancel.'}</Note>
            <Button title="Back to quote" variant="quiet" onPress={closeSheet} />
          </View>
        ) : phase === 'failed' ? (
          <View style={{ gap: spacing.s2 }}>
            <Button title="Try again" onPress={() => { setPhase('review'); setFailMsg(null); }} />
            <Button title="Back to quote" variant="quiet" onPress={() => setPhase('quote')} />
          </View>
        ) : phase === 'confirmed' ? (
          <Button title="Done" variant="primary" onPress={() => router.replace('/overview')} />
        ) : undefined}>

        {phase === 'review' ? (
          <View>
            <DataRow label="You sell" value={`${amountLabel} ${p.symbol}`} />
            <DataRow label="Market value" value={money(market)} />
            <DataRow label="Expected output" value={expectedLabel} />
            <DataRow label="Minimum received" value={minimumLabel} sub="Swap fails below this" />
            <DataRow label="Price impact" value={impactLabel} color={impactExceeded ? colors.elev : undefined} />
            <DataRow label="Slippage" value={slipLabel} />
            <DataRow label="Network fee" value={feeLabel} prose={!isDemo} />
            <DataRow last label="Route" value={routeLabel} sub={routeSub} />
            <StateBanner tone="warn" style={{ marginTop: spacing.s3 }} title={isDemo ? 'Simulation only' : 'This action cannot be undone'}
              body={isDemo ? 'Demo mode never builds or signs a transaction.' : 'Aegis prepares the transaction. Your wallet asks you to sign. Aegis never has custody of your funds.'} />
          </View>
        ) : null}

        {phase === 'pending' ? (
          <View style={{ gap: spacing.s4, paddingVertical: spacing.s2 }} accessibilityLiveRegion="polite">
            {isDemo ? (
              <View style={{ alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s5 }}>
                <ActivityIndicator color={colors.signal} size="large" />
                <Text style={[text.small, { textAlign: 'center' }]}>Simulating a confirmation. No transaction exists and no funds move.</Text>
              </View>
            ) : LIVE_STAGES.map((s, i) => {
              const done = i < stageIndex; const active = i === stageIndex;
              return (
                <View key={s.key} style={{ flexDirection: 'row', gap: spacing.s3, opacity: done || active ? 1 : 0.45 }}
                  accessible accessibilityLabel={`${s.label}: ${done ? 'done' : active ? 'in progress' : 'waiting'}`}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: done ? colors.low : active ? colors.signal : colors.line2, backgroundColor: done ? colors.lowSoft : 'transparent' }}>
                    {done ? <Ionicons name="checkmark" size={13} color={colors.low} /> : active ? <ActivityIndicator size="small" color={colors.signal} style={{ transform: [{ scale: 0.7 }] }} /> : <Text style={text.valueXs}>{i + 1}</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[text.bodyStrong, { fontSize: 13 }]}>{s.label}</Text>
                    {active ? <Text style={[text.small, { fontSize: 11.5, marginTop: 2 }]}>{s.hint}</Text> : null}
                  </View>
                </View>
              );
            })}
            <StateBanner tone="warn" title="Keep this screen open" body={isDemo ? 'Demo confirmation in progress.' : 'Do not submit again while this is in progress.'} />
          </View>
        ) : null}

        {phase === 'failed' ? (
          <View style={{ gap: spacing.s3 }}>
            <StateBanner tone="crit" title="No confirmed exit" body={failMsg ?? 'Unknown error'} />
            {sig ? <DataRow last label="Signature" value={sig} sub="Check an explorer before retrying" /> : null}
          </View>
        ) : null}

        {phase === 'confirmed' ? (
          <View style={{ gap: spacing.s3 }}>
            <View style={{ alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s3 }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: isDemo ? colors.line2 : 'rgba(117,185,154,0.4)', backgroundColor: isDemo ? colors.surface2 : colors.lowSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={isDemo ? 'flask-outline' : 'checkmark'} size={26} color={isDemo ? colors.ink2 : colors.low} />
              </View>
              <Text style={[text.small, { textAlign: 'center', maxWidth: 300 }]}>
                {isDemo ? `Simulation only — no transaction was signed and no funds moved. At this quote about ${units2(expected)} USDC would have been received.` : liveQuote ? `Confirmed on Solana. About ${liveQuote.outUi} USDC expected in your wallet, per the quote at signing.` : 'Confirmed on Solana.'}
              </Text>
            </View>
            <View>
              <DataRow label="Signature" value={isDemo ? 'None · not signed' : (sig ?? '—')} />
              <DataRow label="Price impact" value={impactLabel} />
              <DataRow last label="Status" value={isDemo ? 'Simulated' : 'Confirmed'} color={isDemo ? colors.ink3 : colors.low} />
            </View>
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={slipOpen} onClose={() => setSlipOpen(false)} title="Slippage tolerance">
        <Text style={[text.small, { marginBottom: spacing.s2 }]}>The maximum difference between expected and final output. Lower is safer; higher is more likely to fill.</Text>
        {[
          { bps: 50, label: '0.50%', hint: 'Tight · may fail in volatile depth', tag: 'Strict' },
          { bps: 100, label: '1.00%', hint: 'Recommended for this route', tag: 'Default' },
          { bps: 200, label: '2.00%', hint: 'Higher chance to fill, worse worst-case', tag: 'Loose' },
        ].map((o, i) => (
          <OptionRow key={o.bps} title={o.label} hint={o.hint} selected={slippage === o.bps} last={i === 2} trailing={<Pill label={o.tag} tone={o.bps === 100 ? 'signal' : 'neutral'} />}
            onPress={() => { setSlippage(o.bps); setSlipOpen(false); showToast(`Slippage set to ${o.label}`); }} />
        ))}
      </BottomSheet>

      <BottomSheet visible={whyOpen} onClose={() => setWhyOpen(false)} title="How this transaction works" foot={<Button title="Got it" variant="ghost" onPress={() => setWhyOpen(false)} />}>
        <DataRow label="Expected output" value="Route price before slippage" prose />
        <DataRow label="Minimum received" value="Expected minus slippage · fails below this" prose />
        <DataRow label="Price impact" value="Pool movement caused by your order" prose />
        <DataRow label="Quote expiry" value="45 seconds · depth changes each block" prose />
        <DataRow last label="Signing" value="Only in your wallet, after you hold to approve" prose />
        <Note style={{ marginTop: spacing.s3 }}>Exit estimates and live quotes are different instruments. Only the live quote can be signed, and only until it expires.</Note>
        <CoinGeckoAttribution demo={isDemo} style={{ marginTop: spacing.s2 }} />
      </BottomSheet>
    </Screen>
  );
}
